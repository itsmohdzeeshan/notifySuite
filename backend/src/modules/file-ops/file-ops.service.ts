import {
  Injectable,
  Logger,
  BadRequestException,
  NotFoundException,
  forwardRef,
  Inject,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { InjectQueue } from '@nestjs/bull';
import { Queue } from 'bullmq';
import {
  Repository,
  In,
  Between,
  Like,
  DataSource,
  QueryRunner,
} from 'typeorm';
import {
  Subscriber,
  SubscriberType,
  SubscriberStatus,
} from '../subscriber/entities/subscriber.entity';
import {
  SubscriberToken,
  SubscriberTokenType,
} from '../subscriber/entities/subscriber-token.entity';
import { Project } from '../project/entities/project.entity';
import { TenantService } from '../tenant/tenant.service';
import { TenantNotificationService } from '../tenant-notification/tenant-notification.service';
import { SubscriberService } from '../subscriber/subscriber.service';
import {
  ImportTokensResponseDto,
  ImportTokenDto,
} from './dto/import-tokens.dto';
import { ExportTokensDto } from './dto/export-tokens.dto';
import csv from 'csv-parser';
import { Readable } from 'stream';
import { ImportJobData } from './file-ops.processor';
import pLimit from 'p-limit';
import fs from 'fs';
import path from 'path';

@Injectable()
export class FileOpsService {
  private readonly logger = new Logger(FileOpsService.name);
  private readonly MAX_FILE_SIZE = 1024 * 1024 * 1024; // 1GB
  private readonly BATCH_SIZE = 1000; // Increased for better DB efficiency
  private readonly MAX_PARALLEL = 8; // Increased for more parallelism
  private readonly CONCURRENCY_LIMIT = pLimit(8); // Concurrency control for DB operations
  private readonly STREAMING_CHUNK_SIZE = 64 * 1024; // 64KB chunks for streaming
  private readonly STREAMING_BATCH_SIZE = 1000; // Smaller batches for streaming
  private readonly MEMORY_THRESHOLD_MB = 50; // Use streaming for files > 50MB

  constructor(
    @InjectRepository(Subscriber)
    private subscriberRepository: Repository<Subscriber>,
    @InjectRepository(SubscriberToken)
    private subscriberTokenRepository: Repository<SubscriberToken>,
    @InjectRepository(Project)
    private projectRepository: Repository<Project>,
    @InjectQueue('file-ops') private fileOpsQueue: Queue,
    private tenantService: TenantService,
    private dataSource: DataSource,
    private tenantNotificationService: TenantNotificationService,
    private subscriberService: SubscriberService,
  ) {}

  /**
   * Enqueue a CSV import job for background processing
   */
  async enqueueImportJob(
    projectId: string,
    userId: string,
    environment: 'production' | 'sandbox',
    filePath: string,
    importOptions?: {
      vapidPublicKey?: string;
      vapidPrivateKey?: string;
      tags?: string[];
      email?: string;
    },
    fileName?: string,
    fileSizeMB?: number,
  ): Promise<{ jobId: string }> {
    // Calculate actual file size from disk for more accurate timeout
    let actualFileSizeMB = fileSizeMB;
    try {
      if (fs.existsSync(filePath)) {
        const stats = fs.statSync(filePath);
        actualFileSizeMB = Math.round((stats.size / 1024 / 1024) * 100) / 100;
        this.logger.log(
          `Actual file size: ${actualFileSizeMB}MB (reported: ${fileSizeMB || 'unknown'}MB)`,
        );
      }
    } catch (error) {
      this.logger.warn(
        `Could not determine actual file size: ${error.message}`,
      );
    }

    const jobData: ImportJobData = {
      projectId,
      userId,
      environment,
      filePath,
      importOptions,
      fileName,
      fileSizeMB: actualFileSizeMB,
    };

    // Calculate timeout based on actual file size
    const timeout = this.calculateJobTimeout(actualFileSizeMB);

    const job = await this.fileOpsQueue.add('import-csv', jobData, {
      attempts: 3,
      backoff: {
        type: 'exponential',
        delay: 2000,
      },
      removeOnComplete: 100,
      removeOnFail: 50,
    });

    const jobId = job.id?.toString() || 'unknown';
    this.logger.log(
      `Enqueued CSV import job ${jobId} for project ${projectId} with timeout: ${Math.round(timeout / 60000)} minutes`,
    );

    // Create notification for import started
    if (fileName && actualFileSizeMB) {
      try {
        const project = await this.projectRepository.findOne({
          where: { id: projectId },
          relations: ['tenant'],
        });

        if (project) {
          const estimatedRows = Math.ceil(
            (actualFileSizeMB * 1024 * 1024) / 100,
          ); // Rough estimate: 100 bytes per row
          await this.tenantNotificationService.createFileImportStartedNotification(
            project.tenant_id,
            projectId,
            fileName,
            actualFileSizeMB,
            estimatedRows,
          );
        }
      } catch (notificationError) {
        this.logger.warn(
          `Failed to create import started notification: ${notificationError.message}`,
        );
      }
    }

    return { jobId };
  }

  /**
   * Calculate job timeout based on file size with more conservative estimates
   */
  private calculateJobTimeout(fileSizeMB?: number): number {
    if (!fileSizeMB) return 300 * 60 * 1000; // 5 hours default

    // Base timeout: 15 minutes for small files (increased from 10)
    const baseTimeout = 15 * 60 * 1000;

    // Additional time per MB: 90 seconds per MB (increased from 60)
    const additionalTime = fileSizeMB * 90 * 1000;

    // Cap at maximum timeout (5 hours)
    const maxTimeout = 300 * 60 * 1000;
    return Math.min(baseTimeout + additionalTime, maxTimeout);
  }

  /**
   * Get job status
   */
  async getJobStatus(jobId: string): Promise<{
    id: string;
    status: string;
    progress?: number;
    result?: any;
    error?: string;
  }> {
    const job = await this.fileOpsQueue.getJob(jobId);

    if (!job) {
      throw new NotFoundException('Job not found');
    }

    const state = await job.getState();
    const progress = await job.progress();
    const result = job.returnvalue;
    const failedReason = job.failedReason;

    return {
      id: job.id,
      status: state,
      progress: typeof progress === 'number' ? progress : undefined,
      result: result || undefined,
      error: failedReason || undefined,
    };
  }

  /**
   * Clean up stuck import jobs and temp files with improved robustness
   * Only deletes temp directories for jobs that have definitively completed or failed
   */
  async cleanupStuckImportJobs(): Promise<{
    activeJobsRemoved: number;
    waitingJobsRemoved: number;
    tempFilesCleaned: number;
    tempDirsCleaned: number;
  }> {
    const result = {
      activeJobsRemoved: 0,
      waitingJobsRemoved: 0,
      tempFilesCleaned: 0,
      tempDirsCleaned: 0,
    };

    try {
      // Get all jobs from the queue to cross-reference with temp directories
      const allJobs = await this.fileOpsQueue.getJobs(
        ['active', 'waiting', 'completed', 'failed'],
        0,
        -1,
      );
      const jobIds = new Set(allJobs.map((job) => job.id?.toString()));

      this.logger.log(
        `Found ${allJobs.length} total jobs in queue, ${jobIds.size} unique job IDs`,
      );

      // Get stuck active jobs (older than 6 hours instead of 2 hours)
      const activeJobs = await this.fileOpsQueue.getJobs(['active'], 0, -1);
      const sixHoursAgo = Date.now() - 6 * 60 * 60 * 1000;

      for (const job of activeJobs) {
        if (job.timestamp && job.timestamp < sixHoursAgo) {
          await job.remove();
          result.activeJobsRemoved++;
          this.logger.log(
            `Removed stuck active job: ${job.id} (age: ${Math.round((Date.now() - job.timestamp) / 60000)} minutes)`,
          );
        }
      }

      // Get stuck waiting jobs (older than 3 hours instead of 1 hour)
      const waitingJobs = await this.fileOpsQueue.getJobs(['waiting'], 0, -1);
      const threeHoursAgo = Date.now() - 3 * 60 * 60 * 1000;

      for (const job of waitingJobs) {
        if (job.timestamp && job.timestamp < threeHoursAgo) {
          await job.remove();
          result.waitingJobsRemoved++;
          this.logger.log(
            `Removed stuck waiting job: ${job.id} (age: ${Math.round((Date.now() - job.timestamp) / 60000)} minutes)`,
          );
        }
      }

      // Clean up old temp files and directories with job existence checks
      const tempDir = '/tmp/notifysuite';
      if (fs.existsSync(tempDir)) {
        const uploadsDir = path.join(tempDir, 'uploads');
        if (fs.existsSync(uploadsDir)) {
          const uploadDirs = fs.readdirSync(uploadsDir);
          const sixHoursAgo = Date.now() - 6 * 60 * 60 * 1000; // Increased from 1 hour to 6 hours

          this.logger.log(
            `Checking ${uploadDirs.length} temp directories for cleanup`,
          );

          for (const uploadDir of uploadDirs) {
            const uploadPath = path.join(uploadsDir, uploadDir);

            try {
              const stats = fs.statSync(uploadPath);

              // Only clean directories older than 6 hours
              if (stats.mtime.getTime() < sixHoursAgo) {
                // Check if this directory corresponds to a job that still exists
                const jobId = uploadDir; // Directory name is the job ID
                const jobStillExists = jobIds.has(jobId);

                if (!jobStillExists) {
                  // Job no longer exists, safe to clean up
                  fs.rmSync(uploadPath, { recursive: true, force: true });
                  result.tempDirsCleaned++;
                  this.logger.log(
                    `Cleaned up temp directory for completed/failed job: ${uploadPath} (age: ${Math.round((Date.now() - stats.mtime.getTime()) / 60000)} minutes)`,
                  );
                } else {
                  this.logger.debug(
                    `Skipping temp directory ${uploadPath} - job ${jobId} still exists in queue`,
                  );
                }
              } else {
                this.logger.debug(
                  `Skipping temp directory ${uploadPath} - too recent (age: ${Math.round((Date.now() - stats.mtime.getTime()) / 60000)} minutes)`,
                );
              }
            } catch (cleanupError) {
              this.logger.warn(
                `Failed to process temp directory ${uploadPath}: ${cleanupError.message}`,
              );
            }
          }
        }
      }

      this.logger.log(
        `Cleanup completed: ${result.activeJobsRemoved} active jobs, ${result.waitingJobsRemoved} waiting jobs, ${result.tempDirsCleaned} temp directories removed`,
      );
    } catch (error) {
      this.logger.error(`Error during cleanup: ${error.message}`, error.stack);
    }

    return result;
  }

  /**
   * Import tokens from CSV file with improved large file handling
   */
  async importTokens(
    projectId: string,
    fileBuffer: Buffer,
    userId: string,
    environment: 'production' | 'sandbox',
    importOptions?: {
      vapidPublicKey?: string;
      vapidPrivateKey?: string;
      tags?: string[];
      email?: string;
    },
    filePath?: string, // Optional file path for true streaming
  ): Promise<ImportTokensResponseDto> {
    // Check file size
    if (fileBuffer.length > this.MAX_FILE_SIZE) {
      throw new BadRequestException(
        `File size exceeds maximum limit of ${this.MAX_FILE_SIZE / 1024 / 1024}MB`,
      );
    }

    const project = await this.projectRepository.findOne({
      where: { id: projectId },
      relations: ['tenant'],
    });

    if (!project) {
      throw new NotFoundException('Project not found');
    }

    const result: ImportTokensResponseDto = {
      total: 0,
      imported: 0,
      updated: 0,
      failed: 0,
      subscribersCreated: 0,
      errors: [],
      duplicates: 0,
      validated: 0,
      invalid: 0,
      validationErrors: [],
    };

    try {
      const fileSizeMB = (fileBuffer.length / 1024 / 1024).toFixed(2);
      this.logger.log(
        `Importing file of size: ${fileSizeMB}MB for project ${projectId} to ${environment} environment with tags: ${importOptions?.tags?.join(', ') || 'none'}`,
      );

      // Use true file streaming if file path is provided and file is large
      if (
        filePath &&
        fileBuffer.length > this.MEMORY_THRESHOLD_MB * 1024 * 1024
      ) {
        this.logger.log(
          `Using true file streaming import for large file (${fileSizeMB}MB)`,
        );
        const batchResult = await this.importTokensFromFile(
          filePath,
          project,
          environment,
          result,
          importOptions,
        );
        result.duplicates = batchResult.duplicates;
        return result;
      }
      // Use buffer streaming for large files (lowered threshold for better memory management)
      else if (fileBuffer.length > this.MEMORY_THRESHOLD_MB * 1024 * 1024) {
        // 50MB threshold
        this.logger.log(
          `Using buffer streaming import for large file (${fileSizeMB}MB)`,
        );
        const batchResult = await this.importTokensStreaming(
          fileBuffer,
          project,
          environment,
          result,
          importOptions,
        );
        result.duplicates = batchResult.duplicates;
        return result;
      } else {
        this.logger.log(
          `Using in-memory import for small file (${fileSizeMB}MB)`,
        );
        const batchResult = await this.importTokensInMemory(
          fileBuffer,
          project,
          environment,
          result,
          importOptions,
        );
        result.duplicates = batchResult.duplicates;
        return result;
      }
    } catch (error) {
      this.logger.error(
        `Import failed for project ${projectId}: ${error.message}`,
        error.stack,
      );
      throw new BadRequestException(`Import failed: ${error.message}`);
    }
  }

  /**
   * Enhanced streaming import for large files with memory-efficient processing
   */
  private async importTokensStreaming(
    fileBuffer: Buffer,
    project: Project,
    environment: 'production' | 'sandbox',
    result: ImportTokensResponseDto,
    importOptions?: {
      vapidPublicKey?: string;
      vapidPrivateKey?: string;
      tags?: string[];
      email?: string;
    },
  ): Promise<ImportTokensResponseDto> {
    this.logger.log(
      `Starting enhanced streaming import for file size: ${(fileBuffer.length / 1024 / 1024).toFixed(2)}MB`,
    );

    const startTime = Date.now();
    const tokens: ImportTokenDto[] = [];
    let processedCount = 0;
    let batchCount = 0;
    let rowsPerSecond = 0;
    let lastProgressLog = Date.now();
    let memoryUsage = process.memoryUsage();

    try {
      // Create a readable stream from buffer with backpressure control
      const stream = Readable.from(fileBuffer, {
        highWaterMark: this.STREAMING_CHUNK_SIZE,
        objectMode: false,
      }).pipe(csv());

      // Process stream with enhanced error handling and memory management
      for await (const data of stream) {
        processedCount++;

        try {
          // Convert string boolean to actual boolean
          if (data.active !== undefined) {
            data.active = data.active === '1' || data.active === 'true';
          }

          // Validate that we have either a token or endpoint
          const tokenData = data as ImportTokenDto;
          const identifier = this.getTokenIdentifier(tokenData);
          if (!identifier || identifier.trim() === '') {
            result.failed++;
            result.errors.push(
              `Row ${processedCount}: Token or endpoint is required`,
            );
            continue;
          }

          tokens.push(tokenData);

          // Apply VAPID keys if provided
          if (importOptions?.vapidPublicKey && !tokenData.vapidPublicKey)
            tokenData.vapidPublicKey = importOptions.vapidPublicKey;
          if (importOptions?.vapidPrivateKey && !tokenData.vapidPrivateKey)
            tokenData.vapidPrivateKey = importOptions.vapidPrivateKey;

          // Process batch when it reaches the streaming batch size limit
          if (tokens.length >= this.STREAMING_BATCH_SIZE) {
            const batch = tokens.splice(0, this.STREAMING_BATCH_SIZE);
            batchCount++;

            const batchStartTime = Date.now();
            this.logger.log(
              `Processing streaming batch ${batchCount} (${processedCount} rows processed so far)`,
            );

            try {
              const batchResult = await this.CONCURRENCY_LIMIT(() =>
                this.processTokenBatchBulk(
                  batch,
                  project,
                  environment,
                  importOptions?.tags,
                  importOptions,
                ),
              );

              result.imported += batchResult.imported;
              result.updated += batchResult.updated;
              result.failed += batchResult.failed;
              result.subscribersCreated += batchResult.subscribersCreated;
              result.errors.push(...batchResult.errors);
              result.duplicates =
                (result.duplicates || 0) + (batchResult.duplicates || 0);
              result.validated += batchResult.validated || 0;
              result.invalid += batchResult.invalid || 0;
              result.validationErrors.push(
                ...(batchResult.validationErrors || []),
              );

              const batchDuration = Date.now() - batchStartTime;
              const batchRowsPerSecond = Math.round(
                (batch.length / batchDuration) * 1000,
              );

              this.logger.log(
                `Streaming batch ${batchCount} completed in ${batchDuration}ms (${batchRowsPerSecond} rows/sec): ${batchResult.imported} imported, ${batchResult.updated} updated, ${batchResult.failed} failed, ${batchResult.duplicates} duplicates`,
              );

              // Memory management - force garbage collection if needed
              if (batchCount % 10 === 0) {
                const currentMemory = process.memoryUsage();
                const memoryIncrease =
                  currentMemory.heapUsed - memoryUsage.heapUsed;
                this.logger.log(
                  `Memory usage: ${(currentMemory.heapUsed / 1024 / 1024).toFixed(2)}MB (change: ${(memoryIncrease / 1024 / 1024).toFixed(2)}MB)`,
                );

                // Force garbage collection if memory usage is high
                if (currentMemory.heapUsed > 800 * 1024 * 1024) {
                  // 800MB - increased threshold
                  if (global.gc) {
                    global.gc();
                    this.logger.log('Forced garbage collection');
                  }
                }
                memoryUsage = currentMemory;
              }
            } catch (batchError) {
              this.logger.error(
                `Streaming batch ${batchCount} failed: ${batchError.message}`,
                batchError.stack,
              );
              result.failed += batch.length;
              result.errors.push(
                `Streaming batch ${batchCount} failed: ${batchError.message}`,
              );

              // Continue processing other batches even if one fails
              continue;
            }
          }

          // Log progress every 1000 rows with memory usage
          if (processedCount % 1000 === 0) {
            const now = Date.now();
            const elapsed = now - lastProgressLog;
            rowsPerSecond = Math.round((1000 / elapsed) * 1000);
            const currentMemory = process.memoryUsage();
            this.logger.log(
              `Progress: ${processedCount} rows processed (${rowsPerSecond} rows/sec), Memory: ${(currentMemory.heapUsed / 1024 / 1024).toFixed(2)}MB`,
            );
            lastProgressLog = now;
          }
        } catch (error) {
          result.failed++;
          result.errors.push(`Row ${processedCount}: ${error.message}`);

          // Continue processing other rows even if one fails
          continue;
        }
      }

      // Process remaining tokens
      if (tokens.length > 0) {
        batchCount++;
        this.logger.log(
          `Processing final streaming batch ${batchCount} with ${tokens.length} tokens`,
        );

        try {
          const batchResult = await this.CONCURRENCY_LIMIT(() =>
            this.processTokenBatchBulk(
              tokens,
              project,
              environment,
              importOptions?.tags,
              importOptions,
            ),
          );
          result.imported += batchResult.imported;
          result.updated += batchResult.updated;
          result.failed += batchResult.failed;
          result.subscribersCreated += batchResult.subscribersCreated;
          result.errors.push(...batchResult.errors);
          result.duplicates =
            (result.duplicates || 0) + (batchResult.duplicates || 0);
          result.validated += batchResult.validated || 0;
          result.invalid += batchResult.invalid || 0;
          result.validationErrors.push(...(batchResult.validationErrors || []));

          this.logger.log(
            `Final streaming batch completed: ${batchResult.imported} imported, ${batchResult.updated} updated, ${batchResult.failed} failed, ${batchResult.duplicates} duplicates`,
          );
        } catch (batchError) {
          this.logger.error(
            `Final streaming batch failed: ${batchError.message}`,
            batchError.stack,
          );
          result.failed += tokens.length;
          result.errors.push(
            `Final streaming batch failed: ${batchError.message}`,
          );
        }
      }

      const totalDuration = Date.now() - startTime;
      const avgRowsPerSecond = Math.round(
        (processedCount / totalDuration) * 1000,
      );
      const finalMemory = process.memoryUsage();

      result.total = processedCount;
      this.logger.log(
        `Enhanced streaming import completed in ${totalDuration}ms (${avgRowsPerSecond} avg rows/sec): ${result.imported} imported, ${result.updated} updated, ${result.failed} failed, ${result.duplicates} duplicates, total rows: ${processedCount}, total batches: ${batchCount}, final memory: ${(finalMemory.heapUsed / 1024 / 1024).toFixed(2)}MB`,
      );

      return result;
    } catch (error) {
      this.logger.error(
        `Enhanced streaming import failed: ${error.message}`,
        error.stack,
      );
      throw error;
    }
  }

  /**
   * True file streaming import - reads directly from file without loading into memory
   */
  private async importTokensFromFile(
    filePath: string,
    project: Project,
    environment: 'production' | 'sandbox',
    result: ImportTokensResponseDto,
    importOptions?: {
      vapidPublicKey?: string;
      vapidPrivateKey?: string;
      tags?: string[];
      email?: string;
    },
  ): Promise<ImportTokensResponseDto> {
    this.logger.log(`Starting true file streaming import from: ${filePath}`);

    const startTime = Date.now();
    const tokens: ImportTokenDto[] = [];
    let processedCount = 0;
    let batchCount = 0;
    let rowsPerSecond = 0;
    let lastProgressLog = Date.now();
    let memoryUsage = process.memoryUsage();

    try {
      // Create file read stream with backpressure control
      const fileStream = fs.createReadStream(filePath, {
        highWaterMark: this.STREAMING_CHUNK_SIZE,
        encoding: 'utf8',
      });

      // Pipe to CSV parser
      const csvStream = fileStream.pipe(csv());

      // Process stream with enhanced error handling and memory management
      for await (const data of csvStream) {
        processedCount++;

        try {
          // Convert string boolean to actual boolean
          if (data.active !== undefined) {
            data.active = data.active === '1' || data.active === 'true';
          }

          // Validate that we have either a token or endpoint
          const tokenData = data as ImportTokenDto;
          const identifier = this.getTokenIdentifier(tokenData);
          if (!identifier || identifier.trim() === '') {
            result.failed++;
            result.errors.push(
              `Row ${processedCount}: Token or endpoint is required`,
            );
            continue;
          }

          tokens.push(tokenData);

          // Apply VAPID keys if provided
          if (importOptions?.vapidPublicKey && !tokenData.vapidPublicKey)
            tokenData.vapidPublicKey = importOptions.vapidPublicKey;
          if (importOptions?.vapidPrivateKey && !tokenData.vapidPrivateKey)
            tokenData.vapidPrivateKey = importOptions.vapidPrivateKey;

          // Process batch when it reaches the streaming batch size limit
          if (tokens.length >= this.STREAMING_BATCH_SIZE) {
            const batch = tokens.splice(0, this.STREAMING_BATCH_SIZE);
            batchCount++;

            const batchStartTime = Date.now();
            this.logger.log(
              `Processing file streaming batch ${batchCount} (${processedCount} rows processed so far)`,
            );

            try {
              const batchResult = await this.CONCURRENCY_LIMIT(() =>
                this.processTokenBatchBulk(
                  batch,
                  project,
                  environment,
                  importOptions?.tags,
                  importOptions,
                ),
              );

              result.imported += batchResult.imported;
              result.updated += batchResult.updated;
              result.failed += batchResult.failed;
              result.subscribersCreated += batchResult.subscribersCreated;
              result.errors.push(...batchResult.errors);
              result.duplicates =
                (result.duplicates || 0) + (batchResult.duplicates || 0);
              result.validated += batchResult.validated || 0;
              result.invalid += batchResult.invalid || 0;
              result.validationErrors.push(
                ...(batchResult.validationErrors || []),
              );

              const batchDuration = Date.now() - batchStartTime;
              const batchRowsPerSecond = Math.round(
                (batch.length / batchDuration) * 1000,
              );

              this.logger.log(
                `File streaming batch ${batchCount} completed in ${batchDuration}ms (${batchRowsPerSecond} rows/sec): ${batchResult.imported} imported, ${batchResult.updated} updated, ${batchResult.failed} failed, ${batchResult.duplicates} duplicates`,
              );

              // Memory management - force garbage collection if needed
              if (batchCount % 10 === 0) {
                const currentMemory = process.memoryUsage();
                const memoryIncrease =
                  currentMemory.heapUsed - memoryUsage.heapUsed;
                this.logger.log(
                  `Memory usage: ${(currentMemory.heapUsed / 1024 / 1024).toFixed(2)}MB (change: ${(memoryIncrease / 1024 / 1024).toFixed(2)}MB)`,
                );

                // Force garbage collection if memory usage is high
                if (currentMemory.heapUsed > 800 * 1024 * 1024) {
                  // 800MB - increased threshold
                  if (global.gc) {
                    global.gc();
                    this.logger.log('Forced garbage collection');
                  }
                }
                memoryUsage = currentMemory;
              }
            } catch (batchError) {
              this.logger.error(
                `File streaming batch ${batchCount} failed: ${batchError.message}`,
                batchError.stack,
              );
              result.failed += batch.length;
              result.errors.push(
                `File streaming batch ${batchCount} failed: ${batchError.message}`,
              );

              // Continue processing other batches even if one fails
              continue;
            }
          }

          // Log progress every 1000 rows with memory usage
          if (processedCount % 1000 === 0) {
            const now = Date.now();
            const elapsed = now - lastProgressLog;
            rowsPerSecond = Math.round((1000 / elapsed) * 1000);
            const currentMemory = process.memoryUsage();
            this.logger.log(
              `Progress: ${processedCount} rows processed (${rowsPerSecond} rows/sec), Memory: ${(currentMemory.heapUsed / 1024 / 1024).toFixed(2)}MB`,
            );
            lastProgressLog = now;
          }
        } catch (error) {
          result.failed++;
          result.errors.push(`Row ${processedCount}: ${error.message}`);

          // Continue processing other rows even if one fails
          continue;
        }
      }

      // Process remaining tokens
      if (tokens.length > 0) {
        batchCount++;
        this.logger.log(
          `Processing final file streaming batch ${batchCount} with ${tokens.length} tokens`,
        );

        try {
          const batchResult = await this.CONCURRENCY_LIMIT(() =>
            this.processTokenBatchBulk(
              tokens,
              project,
              environment,
              importOptions?.tags,
              importOptions,
            ),
          );
          result.imported += batchResult.imported;
          result.updated += batchResult.updated;
          result.failed += batchResult.failed;
          result.subscribersCreated += batchResult.subscribersCreated;
          result.errors.push(...batchResult.errors);
          result.duplicates =
            (result.duplicates || 0) + (batchResult.duplicates || 0);
          result.validated += batchResult.validated || 0;
          result.invalid += batchResult.invalid || 0;
          result.validationErrors.push(...(batchResult.validationErrors || []));

          this.logger.log(
            `Final file streaming batch completed: ${batchResult.imported} imported, ${batchResult.updated} updated, ${batchResult.failed} failed, ${batchResult.duplicates} duplicates`,
          );
        } catch (batchError) {
          this.logger.error(
            `Final file streaming batch failed: ${batchError.message}`,
            batchError.stack,
          );
          result.failed += tokens.length;
          result.errors.push(
            `Final file streaming batch failed: ${batchError.message}`,
          );
        }
      }

      const totalDuration = Date.now() - startTime;
      const avgRowsPerSecond = Math.round(
        (processedCount / totalDuration) * 1000,
      );
      const finalMemory = process.memoryUsage();

      result.total = processedCount;
      this.logger.log(
        `True file streaming import completed in ${totalDuration}ms (${avgRowsPerSecond} avg rows/sec): ${result.imported} imported, ${result.updated} updated, ${result.failed} failed, ${result.duplicates} duplicates, total rows: ${processedCount}, total batches: ${batchCount}, final memory: ${(finalMemory.heapUsed / 1024 / 1024).toFixed(2)}MB`,
      );

      return result;
    } catch (error) {
      this.logger.error(
        `True file streaming import failed: ${error.message}`,
        error.stack,
      );
      throw error;
    }
  }

  /**
   * In-memory import for smaller files with limited parallelism
   */
  private async importTokensInMemory(
    fileBuffer: Buffer,
    project: Project,
    environment: 'production' | 'sandbox',
    result: ImportTokensResponseDto,
    importOptions?: {
      vapidPublicKey?: string;
      vapidPrivateKey?: string;
      tags?: string[];
      email?: string;
    },
  ): Promise<ImportTokensResponseDto> {
    const tokens = await this.parseCSV(fileBuffer);
    result.total = tokens.length;

    // Apply VAPID keys if provided
    if (importOptions?.vapidPublicKey && importOptions.vapidPrivateKey) {
      for (const token of tokens) {
        if (importOptions.vapidPublicKey && !token.vapidPublicKey)
          token.vapidPublicKey = importOptions.vapidPublicKey;
        if (importOptions.vapidPrivateKey && !token.vapidPrivateKey)
          token.vapidPrivateKey = importOptions.vapidPrivateKey;
      }
    }

    // Prepare batches
    const batches: ImportTokenDto[][] = [];
    for (let i = 0; i < tokens.length; i += this.BATCH_SIZE) {
      batches.push(tokens.slice(i, i + this.BATCH_SIZE));
    }

    // Process batches with limited parallelism
    const startTime = Date.now();
    await this.processBatchesWithConcurrency(batches, async (batch) => {
      const batchResult = await this.processTokenBatchBulk(
        batch,
        project,
        environment,
        importOptions?.tags,
        importOptions,
      );
      result.imported += batchResult.imported;
      result.updated += batchResult.updated;
      result.failed += batchResult.failed;
      result.subscribersCreated += batchResult.subscribersCreated;
      result.errors.push(...batchResult.errors);
      result.duplicates =
        (result.duplicates || 0) + (batchResult.duplicates || 0);
      result.validated += batchResult.validated || 0;
      result.invalid += batchResult.invalid || 0;
      result.validationErrors.push(...(batchResult.validationErrors || []));
    });

    const totalDuration = Date.now() - startTime;
    const avgRowsPerSecond = Math.round((tokens.length / totalDuration) * 1000);

    this.logger.log(
      `Import completed in ${totalDuration}ms (${avgRowsPerSecond} avg rows/sec): ${result.imported} imported, ${result.updated} updated, ${result.failed} failed`,
    );
    return result;
  }

  /**
   * Helper: Process batches with limited parallelism
   */
  private async processBatchesWithConcurrency<T>(
    batches: T[][],
    processBatch: (batch: T[]) => Promise<void>,
  ): Promise<void> {
    const promises = batches.map((batch) =>
      this.CONCURRENCY_LIMIT(() => processBatch(batch)),
    );
    await Promise.all(promises);
  }

  /**
   * Parse CSV buffer to array of objects
   */
  private async parseCSV(buffer: Buffer): Promise<ImportTokenDto[]> {
    return new Promise((resolve, reject) => {
      const results: ImportTokenDto[] = [];
      const stream = Readable.from(buffer);

      stream
        .pipe(csv())
        .on('data', (data: any) => {
          // Convert string boolean to actual boolean
          if (data.active !== undefined) {
            data.active = data.active === '1' || data.active === 'true';
          }
          results.push(data as ImportTokenDto);
        })
        .on('end', () => resolve(results))
        .on('error', reject);
    });
  }

  /**
   * Bulk upsert processing with token validation during import
   */
  private async processTokenBatchBulk(
    tokens: ImportTokenDto[],
    project: Project,
    environment: 'production' | 'sandbox',
    tags?: string[],
    importOptions?: {
      vapidPublicKey?: string;
      vapidPrivateKey?: string;
      tags?: string[];
      email?: string;
    },
  ): Promise<{
    imported: number;
    updated: number;
    failed: number;
    subscribersCreated: number;
    errors: string[];
    duplicates: number;
    validated: number;
    invalid: number;
    validationErrors: string[];
  }> {
    const result = {
      imported: 0,
      updated: 0,
      failed: 0,
      subscribersCreated: 0,
      errors: [] as string[],
      duplicates: 0,
      validated: 0,
      invalid: 0,
      validationErrors: [] as string[],
    };

    const queryRunner = this.dataSource.createQueryRunner();
    let connectionAcquired = false;

    try {
      await queryRunner.connect();
      connectionAcquired = true;
      await queryRunner.startTransaction();

      // Get project configuration for validation
      const projectConfig = {
        id: project.id,
        firebaseConfig:
          project.domainConfig?.[environment]?.firebaseConfig || {},
        vapidKey:
          project.domainConfig?.[environment]?.webPushConfig?.vapidPublicKey,
      };

      // Prepare data for bulk operations
      const subscriberData: Array<{
        identifier: string;
        type: SubscriberType;
        status: SubscriberStatus;
        projectId: string;
        tenantId: string;
        environment: string;
        deviceInfo: any;
        metadata: any;
        subscribedAt: Date;
        lastActive: Date;
        createdAt: Date;
        updatedAt: Date;
        tags: string[];
      }> = [];

      const tokenData: Array<{
        subscriberId: string;
        type: SubscriberTokenType;
        token: string;
        endpoint?: string;
        deviceInfo: any;
        appVersion: string;
        lastUsedAt: Date;
        createdAt: Date;
        updatedAt: Date;
        webPushData?: any;
        identifier: string; // Add identifier to track which subscriber this token belongs to
      }> = [];

      // Process tokens and validate them before creating entries
      for (const tokenDataItem of tokens) {
        try {
          const identifier = this.getTokenIdentifier(tokenDataItem);
          console.log('identifier', identifier);
          if (!identifier || identifier.trim() === '') {
            result.failed++;
            result.errors.push(`Invalid token/endpoint: ${identifier}`);
            continue;
          }

          this.logger.log(
            `Processing token: ${identifier.substring(0, 20)}...`,
          );

          // Build deviceInfo from all available fields
          const deviceInfo: any = {
            os: {
              name: tokenDataItem.operating_system || 'unknown',
              version: tokenDataItem.version || 'unknown',
            },
            browser: {
              name: tokenDataItem.browser_name || 'unknown',
              version: tokenDataItem.version || 'unknown',
              platform: tokenDataItem.platform || 'unknown',
            },
            geo: {
              ip: tokenDataItem.ip || 'unknown',
              city: tokenDataItem.city || 'unknown',
              state: tokenDataItem.state || 'unknown',
              region: tokenDataItem.region || 'unknown',
              country: tokenDataItem.country || 'unknown',
              timezone: tokenDataItem.timezone || 'unknown',
            },
            time: {
              timezone: tokenDataItem.timezone || 'unknown',
            },
            screen: {
              width: '',
              height: '',
              devicePixelRatio: '',
            },
            additional: {},
            connection: {},
            deviceType: {},
          };

          // Determine token type and prepare token data for validation
          const tokenType = this.determineTokenType(tokenDataItem);
          const tokenValue = this.isWebPushToken(tokenDataItem)
            ? tokenDataItem.endpoint || ''
            : tokenDataItem.token || '';

          this.logger.log(
            `Token type: ${tokenType}, Token value: ${tokenValue.substring(0, 20)}...`,
          );

          // Validate the token before creating entries
          try {
            const webPushData = this.isWebPushToken(tokenDataItem)
              ? {
                  endpoint: tokenDataItem.endpoint || '',
                  keys: {
                    p256dh: tokenDataItem.p256dh || '',
                    auth: tokenDataItem.auth || '',
                  },
                  vapidPublicKey: tokenDataItem.vapidPublicKey || undefined,
                  vapidPrivateKey: tokenDataItem.vapidPrivateKey || undefined,
                  mailto: tokenDataItem.email
                    ? `mailto:${tokenDataItem.email}`
                    : importOptions?.email
                      ? `mailto:${importOptions.email}`
                      : undefined,
                  domain: tokenDataItem.domain || undefined,
                }
              : undefined;

            this.logger.log(`Starting validation for token: ${identifier}`);

            const isValid = await this.subscriberService.validateTokenBasic(
              tokenValue,
              tokenType,
              projectConfig,
              webPushData,
            );

            this.logger.log(
              `Validation result for ${identifier}: ${isValid ? 'VALID' : 'INVALID'}`,
            );

            if (isValid) {
              result.validated++;
              this.logger.log(
                `Adding valid token to import list: ${identifier}`,
              );

              // Only create subscriber and token entries for valid tokens
              subscriberData.push({
                identifier,
                type: SubscriberType.DEVICE,
                status:
                  tokenDataItem.active !== false
                    ? SubscriberStatus.ACTIVE
                    : SubscriberStatus.INACTIVE,
                projectId: project.id,
                tenantId: project.tenant_id,
                environment,
                deviceInfo,
                metadata: {
                  importedFrom: 'csv_import',
                  originalData: tokenDataItem,
                  deviceInfo,
                  webPushData: {
                    endpoint: tokenDataItem.endpoint,
                    p256dh: tokenDataItem.p256dh,
                    auth: tokenDataItem.auth,
                    state: tokenDataItem.state,
                    platform: tokenDataItem.platform,
                  },
                },
                subscribedAt: tokenDataItem.created_at
                  ? new Date(tokenDataItem.created_at)
                  : new Date(),
                lastActive: tokenDataItem.created_at
                  ? new Date(tokenDataItem.created_at)
                  : new Date(),
                createdAt: tokenDataItem.created_at
                  ? new Date(tokenDataItem.created_at)
                  : new Date(),
                updatedAt: new Date(),
                tags: tags || [], // Apply tags to all subscribers
              });

              // Prepare token data for valid tokens
              tokenData.push({
                subscriberId: '', // Will be filled after subscriber creation
                type: tokenType,
                token: tokenValue,
                endpoint: tokenDataItem.endpoint,
                deviceInfo: {
                  browser: { name: tokenDataItem.browser_name },
                  os: { name: tokenDataItem.operating_system },
                  geo: {
                    ip: tokenDataItem.ip,
                    country: tokenDataItem.country,
                    state: tokenDataItem.state,
                  },
                },
                appVersion: tokenDataItem.version || '',
                lastUsedAt: tokenDataItem.created_at
                  ? new Date(tokenDataItem.created_at)
                  : new Date(),
                createdAt: tokenDataItem.created_at
                  ? new Date(tokenDataItem.created_at)
                  : new Date(),
                updatedAt: new Date(),
                identifier, // Store the identifier to match with subscriber later
                webPushData: this.isWebPushToken(tokenDataItem)
                  ? {
                      endpoint: tokenDataItem.endpoint || '',
                      keys: {
                        p256dh: tokenDataItem.p256dh || '',
                        auth: tokenDataItem.auth || '',
                      },
                      vapidPublicKey: tokenDataItem.vapidPublicKey || undefined,
                      vapidPrivateKey:
                        tokenDataItem.vapidPrivateKey || undefined,
                      mailto: tokenDataItem.email
                        ? `mailto:${tokenDataItem.email}`
                        : undefined,
                      domain: tokenDataItem.domain || undefined,
                      subscriptionId: undefined,
                      pushSubscription: {
                        endpoint: tokenDataItem.endpoint || '',
                        keys: {
                          p256dh: tokenDataItem.p256dh || '',
                          auth: tokenDataItem.auth || '',
                        },
                      },
                    }
                  : undefined,
              });

              this.logger.log(
                `Token data added. Total tokens to import: ${tokenData.length}`,
              );
            } else {
              result.invalid++;
              result.validationErrors.push(
                `Token validation failed for ${identifier}`,
              );
              this.logger.warn(`Token validation failed for ${identifier}`);
            }
          } catch (validationError) {
            result.invalid++;
            result.validationErrors.push(
              `Validation error for ${identifier}: ${validationError.message}`,
            );
            this.logger.error(
              `Validation error for ${identifier}: ${validationError.message}`,
            );
          }
        } catch (error) {
          result.failed++;
          result.errors.push(`Token processing error: ${error.message}`);
          this.logger.error(`Token processing error: ${error.message}`);
        }
      }

      this.logger.log(
        `Processing complete. Subscribers to create: ${subscriberData.length}, Tokens to create: ${tokenData.length}`,
      );

      if (subscriberData.length === 0) {
        this.logger.warn(
          `No valid subscribers to create - all tokens failed validation`,
        );
        await queryRunner.rollbackTransaction();
        return result;
      }

      // Log the identifiers for debugging
      this.logger.log(
        `Subscriber identifiers: ${subscriberData.map((s) => s.identifier).join(', ')}`,
      );
      this.logger.log(
        `Token identifiers: ${tokenData.map((t) => t.identifier).join(', ')}`,
      );

      // Bulk upsert subscribers (only for valid tokens)
      const subscriberIdentifiers = subscriberData.map((s) => s.identifier);
      const existingSubscribers = await queryRunner.manager.find(Subscriber, {
        where: {
          identifier: In(subscriberIdentifiers),
          projectId: project.id,
          environment,
        },
      });

      const existingSubscriberMap = new Map(
        existingSubscribers.map((s) => [s.identifier, s]),
      );
      const newSubscribers: any[] = [];
      const updatedSubscribers: any[] = [];

      for (const subscriber of subscriberData) {
        const existing = existingSubscriberMap.get(subscriber.identifier);
        if (existing) {
          // For existing subscribers, merge tags instead of replacing
          const existingTags = existing.tags || [];
          const newTags = tags || [];
          const mergedTags = [...new Set([...existingTags, ...newTags])]; // Remove duplicates

          updatedSubscribers.push({
            id: existing.id,
            ...subscriber,
            tags: mergedTags,
            updatedAt: new Date(),
          });
        } else {
          newSubscribers.push(subscriber);
        }
      }

      // Insert new subscribers
      let savedNewSubscribers: any[] = [];
      if (newSubscribers.length > 0) {
        this.logger.log(
          `Creating ${newSubscribers.length} new subscribers with tags: ${tags?.join(', ') || 'none'}`,
        );
        savedNewSubscribers = await queryRunner.manager.save(
          Subscriber,
          newSubscribers,
        );
        result.subscribersCreated = savedNewSubscribers.length;
        this.logger.log(
          `Successfully created ${savedNewSubscribers.length} subscribers`,
        );
      }

      // Update existing subscribers
      let savedUpdatedSubscribers: any[] = [];
      if (updatedSubscribers.length > 0) {
        this.logger.log(
          `Updating ${updatedSubscribers.length} existing subscribers with merged tags`,
        );
        savedUpdatedSubscribers = await queryRunner.manager.save(
          Subscriber,
          updatedSubscribers,
        );
        this.logger.log(
          `Successfully updated ${savedUpdatedSubscribers.length} subscribers`,
        );
      }

      // Create a combined map of all subscribers (new + existing) for token mapping
      const allSubscribers = [
        ...savedNewSubscribers,
        ...savedUpdatedSubscribers,
      ];
      const identifierToSubscriberId = new Map();

      for (const subscriber of allSubscribers) {
        identifierToSubscriberId.set(subscriber.identifier, subscriber.id);
        this.logger.log(
          `Subscriber mapping: ${subscriber.identifier} -> ${subscriber.id}`,
        );
      }

      // Update token data with subscriber IDs using the stored identifier
      for (let i = 0; i < tokenData.length; i++) {
        const tokenIdentifier = tokenData[i].identifier; // Use the stored identifier
        const subscriberId = identifierToSubscriberId.get(tokenIdentifier);
        if (subscriberId) {
          tokenData[i].subscriberId = subscriberId;
          this.logger.log(
            `Assigned subscriber ID ${subscriberId} to token ${i} with identifier ${tokenIdentifier}`,
          );
        } else {
          this.logger.warn(
            `No subscriber ID found for token ${i} with identifier ${tokenIdentifier}`,
          );
          // Log more details for debugging
          this.logger.warn(
            `Available identifiers: ${Array.from(identifierToSubscriberId.keys()).join(', ')}`,
          );
        }
      }

      // Filter out tokens that don't have a subscriberId (shouldn't happen, but safety check)
      const validTokenData = tokenData.filter(
        (t) => t.subscriberId && t.subscriberId.trim() !== '',
      );

      this.logger.log(
        `Token data before filtering: ${tokenData.length}, after filtering: ${validTokenData.length}`,
      );

      if (validTokenData.length !== tokenData.length) {
        this.logger.warn(
          `Filtered out ${tokenData.length - validTokenData.length} tokens without subscriberId`,
        );
      }

      // Bulk upsert tokens using raw SQL for better performance (only valid tokens)
      if (validTokenData.length > 0) {
        this.logger.log(`Creating ${validTokenData.length} tokens`);
        const tokenValues = validTokenData.map((t) => ({
          subscriberId: t.subscriberId,
          type: t.type,
          token: t.token,
          deviceInfo: t.deviceInfo || {},
          appVersion: t.appVersion || '',
          lastUsedAt: t.lastUsedAt,
          createdAt: t.createdAt,
          updatedAt: t.updatedAt,
          webPushData: t.webPushData || null,
          lastValidationStatus: 'valid', // Already validated, so mark as valid
          validationAttempts: 0,
        }));

        // Use bulk upsert with ON CONFLICT
        const upsertResult = await this.bulkUpsertTokens(
          queryRunner,
          tokenValues,
        );
        result.imported = upsertResult.inserted;
        result.updated = upsertResult.updated;
        result.duplicates = upsertResult.duplicates;

        this.logger.log(
          `Token creation result: ${upsertResult.inserted} inserted, ${upsertResult.updated} updated, ${upsertResult.duplicates} duplicates`,
        );
      } else {
        this.logger.warn(`No valid tokens to create`);
      }

      await queryRunner.commitTransaction();
      return result;
    } catch (error) {
      if (connectionAcquired) {
        await queryRunner.rollbackTransaction();
      }

      this.logger.error(`Bulk processing error: ${error.message}`, error.stack);
      result.failed = tokens.length;
      result.errors.push(`Bulk processing error: ${error.message}`);
      return result;
    } finally {
      if (connectionAcquired) {
        await queryRunner.release();
      }
    }
  }

  /**
   * Bulk upsert tokens using raw SQL for optimal performance
   */
  private async bulkUpsertTokens(
    queryRunner: QueryRunner,
    tokens: any[],
  ): Promise<{
    inserted: number;
    updated: number;
    duplicates: number;
  }> {
    if (tokens.length === 0) {
      return { inserted: 0, updated: 0, duplicates: 0 };
    }

    // First, check which tokens already exist to determine inserts vs updates
    const tokenValues = tokens.map((t) => t.token);
    const existingTokens = await queryRunner.query(
      'SELECT token FROM subscriber_tokens WHERE token = ANY($1)',
      [tokenValues],
    );

    const existingTokenSet = new Set(existingTokens.map((t) => t.token));
    const newTokens = tokens.filter((t) => !existingTokenSet.has(t.token));
    const updateTokens = tokens.filter((t) => existingTokenSet.has(t.token));

    this.logger.log(
      `Bulk upsert: ${newTokens.length} new tokens, ${updateTokens.length} existing tokens to update`,
    );

    const values = tokens.map((token) => ({
      subscriberId: token.subscriberId,
      type: token.type,
      token: token.token,
      deviceInfo: token.deviceInfo || {},
      appVersion: token.appVersion || '',
      lastUsedAt: token.lastUsedAt,
      createdAt: token.createdAt,
      updatedAt: token.updatedAt,
      webPushData: token.webPushData || null,
      lastValidationStatus: 'valid', // Set as valid since tokens are already validated during import
      validationAttempts: 0,
    }));

    // Build the bulk upsert query
    const columns = [
      'subscriberId',
      'type',
      'token',
      'deviceInfo',
      'appVersion',
      'lastUsedAt',
      'createdAt',
      'updatedAt',
      'webPushData',
      'lastValidationStatus',
      'validationAttempts',
    ];

    const placeholders = values
      .map((_, rowIndex) => {
        const rowPlaceholders = columns.map(
          (_, colIndex) => `$${rowIndex * columns.length + colIndex + 1}`,
        );
        return `(${rowPlaceholders.join(', ')})`;
      })
      .join(', ');

    const conflictColumns = ['token'];
    const updateColumns = columns.filter(
      (col) => !conflictColumns.includes(col),
    );

    const updateClause = updateColumns
      .map((col) => `${col} = EXCLUDED.${col}`)
      .join(', ');

    const query = `
      INSERT INTO subscriber_tokens ("${columns.join('", "')}")
      VALUES ${placeholders}
      ON CONFLICT ("token") DO UPDATE SET
        ${updateColumns.map((col) => `"${col}" = EXCLUDED."${col}"`).join(', ')}
      RETURNING id, token;
    `;

    const flatValues = values.flatMap((value) =>
      columns.map((col) => value[col]),
    );

    try {
      const result = await queryRunner.query(query, flatValues);
      return {
        inserted: newTokens.length,
        updated: updateTokens.length,
        duplicates: 0, // Duplicates are handled by ON CONFLICT
      };
    } catch (error) {
      this.logger.error(`Bulk upsert failed: ${error.message}`, error.stack);
      throw error;
    }
  }

  /**
   * Export tokens with streaming for large datasets
   */
  async exportTokens(
    projectId: string,
    exportDto: ExportTokensDto,
    environment: 'production' | 'sandbox',
  ): Promise<{ data: string; filename: string; contentType: string }> {
    const project = await this.projectRepository.findOne({
      where: { id: projectId },
    });

    if (!project) {
      throw new NotFoundException('Project not found');
    }

    // Build query with filters
    const queryBuilder = this.subscriberTokenRepository
      .createQueryBuilder('token')
      .leftJoinAndSelect('token.subscriber', 'subscriber')
      .where('subscriber.projectId = :projectId', { projectId })
      .andWhere('subscriber.environment = :environment', { environment });

    // Apply filters
    if (exportDto.tokenType) {
      queryBuilder.andWhere('token.type = :tokenType', {
        tokenType: exportDto.tokenType,
      });
    }

    if (exportDto.subscriberStatus) {
      queryBuilder.andWhere('subscriber.status = :status', {
        status: exportDto.subscriberStatus,
      });
    }

    if (exportDto.country) {
      queryBuilder.andWhere("token.deviceInfo->>'country' ILIKE :country", {
        country: `%${exportDto.country}%`,
      });
    }

    if (exportDto.platform) {
      queryBuilder.andWhere("token.deviceInfo->>'platform' ILIKE :platform", {
        platform: `%${exportDto.platform}%`,
      });
    }

    if (exportDto.browser) {
      queryBuilder.andWhere("token.deviceInfo->>'browser' ILIKE :browser", {
        browser: `%${exportDto.browser}%`,
      });
    }

    if (exportDto.os) {
      queryBuilder.andWhere("token.deviceInfo->>'os' ILIKE :os", {
        os: `%${exportDto.os}%`,
      });
    }

    if (exportDto.startDate || exportDto.endDate) {
      const startDate = exportDto.startDate
        ? new Date(exportDto.startDate)
        : new Date(0);
      const endDate = exportDto.endDate
        ? new Date(exportDto.endDate)
        : new Date();
      queryBuilder.andWhere('token.createdAt BETWEEN :startDate AND :endDate', {
        startDate,
        endDate,
      });
    }

    // Get total count first
    const totalCount = await queryBuilder.getCount();

    // For large datasets, use streaming export
    if (totalCount > 10000) {
      // 10k threshold
      return await this.exportTokensStreaming(
        queryBuilder,
        exportDto,
        projectId,
      );
    } else {
      return await this.exportTokensInMemory(
        queryBuilder,
        exportDto,
        projectId,
      );
    }
  }

  /**
   * Streaming export for large datasets
   */
  private async exportTokensStreaming(
    queryBuilder: any,
    exportDto: ExportTokensDto,
    projectId: string,
  ): Promise<{ data: string; filename: string; contentType: string }> {
    const filename = `tokens-export-${projectId}-${new Date().toISOString().split('T')[0]}.${exportDto.format}`;
    const contentType =
      exportDto.format === 'json' ? 'application/json' : 'text/csv';

    if (exportDto.format === 'json') {
      // For JSON, we need to stream in chunks
      const jsonData: any[] = [];
      let offset = 0;
      const limit = 1000;

      while (true) {
        const tokens = await queryBuilder.skip(offset).take(limit).getMany();

        if (tokens.length === 0) break;

        const formattedTokens = tokens.map((token) =>
          this.formatTokenForExport(token, exportDto),
        );
        jsonData.push(...formattedTokens);
        offset += limit;

        this.logger.log(`Exported ${jsonData.length} tokens so far...`);
      }

      return {
        data: JSON.stringify(jsonData, null, 2),
        filename,
        contentType,
      };
    } else {
      // For CSV, build incrementally
      const headers = [
        'token',
        'type',
        'appVersion',
        'lastUsedAt',
        'createdAt',
        'subscriberId',
        'subscriberStatus',
      ];

      if (exportDto.includeDeviceInfo) {
        headers.push(
          'browser',
          'os',
          'platform',
          'ip',
          'country',
          'state',
          'city',
          'region',
          'timezone',
          'endpoint',
          'p256dh',
          'auth',
          'url',
          'vapidPublicKey',
          'vapidPrivateKey',
          'domain',
          'email',
        );
      }

      if (exportDto.includeUsageHistory) {
        headers.push('usageHistory');
      }

      const csvData = [headers.join(',')];
      let offset = 0;
      const limit = 1000;

      while (true) {
        const tokens = await queryBuilder.skip(offset).take(limit).getMany();

        if (tokens.length === 0) break;

        const rows = tokens.map((token) => {
          const row = [
            token.token,
            token.type,
            token.appVersion || '',
            token.lastUsedAt?.toISOString() || '',
            token.createdAt?.toISOString() || '',
            token.subscriberId,
            token.subscriber?.status || '',
          ];

          if (exportDto.includeDeviceInfo) {
            const deviceInfo = token.subscriber?.metadata?.deviceInfo || {};
            const geo = deviceInfo.geo || {};
            const browser = deviceInfo.browser || {};
            const os = deviceInfo.os || {};
            row.push(
              browser.name || token.deviceInfo?.browser?.name || '',
              os.name || token.deviceInfo?.os?.name || '',
              token.deviceInfo?.platform || '',
              geo.ip || token.deviceInfo?.geo?.ip || '',
              geo.country || token.deviceInfo?.geo?.country || '',
              geo.state || token.deviceInfo?.geo?.state || '',
              geo.city || '',
              geo.region || '',
              geo.timezone || '',
              token.webPushData?.endpoint || '',
              token.webPushData?.keys?.p256dh || '',
              token.webPushData?.keys?.auth || '',
              token.webPushData?.endpoint || '',
              token.webPushData?.vapidPublicKey || '',
              token.webPushData?.vapidPrivateKey || '',
              token.webPushData?.domain || '',
              token.webPushData?.mailto || '', // Add email field
            );
          }

          if (exportDto.includeUsageHistory && token.usageHistory) {
            row.push(JSON.stringify(token.usageHistory || []));
          }

          return row.map((cell) => `"${cell}"`).join(',');
        });

        csvData.push(...rows);
        offset += limit;

        this.logger.log(`Exported ${csvData.length - 1} rows so far...`);
      }

      return {
        data: csvData.join('\n'),
        filename,
        contentType,
      };
    }
  }

  /**
   * In-memory export for smaller datasets
   */
  private async exportTokensInMemory(
    queryBuilder: any,
    exportDto: ExportTokensDto,
    projectId: string,
  ): Promise<{ data: string; filename: string; contentType: string }> {
    const tokens = await queryBuilder.getMany();

    if (exportDto.format === 'json') {
      const jsonData = tokens.map((token) =>
        this.formatTokenForExport(token, exportDto),
      );
      const filename = `tokens-export-${projectId}-${new Date().toISOString().split('T')[0]}.json`;
      return {
        data: JSON.stringify(jsonData, null, 2),
        filename,
        contentType: 'application/json',
      };
    } else {
      const csvData = await this.convertToCSV(tokens, exportDto);
      const filename = `tokens-export-${projectId}-${new Date().toISOString().split('T')[0]}.csv`;
      return {
        data: csvData,
        filename,
        contentType: 'text/csv',
      };
    }
  }

  /**
   * Trigger token validation after import
   * This method validates imported tokens by sending test notifications
   */
  async validateImportedTokens(
    projectId: string,
    environment: 'production' | 'sandbox',
    batchSize: number = 10,
  ): Promise<{
    total: number;
    valid: number;
    invalid: number;
    errors: number;
    results: Array<{ tokenId: string; valid: boolean; error?: string }>;
  }> {
    this.logger.log(
      `Starting validation of imported tokens for project ${projectId}`,
    );

    // Get project configuration
    const project = await this.projectRepository.findOne({
      where: { id: projectId },
      relations: ['tenant'],
    });

    if (!project) {
      throw new NotFoundException('Project not found');
    }

    // Get project configuration for validation
    const projectConfig = {
      id: project.id,
      firebaseConfig: project.domainConfig?.[environment]?.firebaseConfig || {},
      vapidKey:
        project.domainConfig?.[environment]?.webPushConfig?.vapidPublicKey,
    };

    // Get all pending tokens for this project
    const pendingTokens = await this.subscriberTokenRepository.find({
      where: {
        lastValidationStatus: 'pending',
        subscriber: {
          projectId: project.id,
          environment,
        },
      },
      relations: ['subscriber'],
      order: { createdAt: 'ASC' },
    });

    this.logger.log(`Found ${pendingTokens.length} pending tokens to validate`);

    if (pendingTokens.length === 0) {
      return {
        total: 0,
        valid: 0,
        invalid: 0,
        errors: 0,
        results: [],
      };
    }

    // Validate tokens using the subscriber service
    const validationResults =
      await this.subscriberService.bulkValidateImportedTokens(
        pendingTokens,
        projectConfig,
        batchSize,
      );

    this.logger.log(
      `Token validation completed: ${validationResults.valid} valid, ${validationResults.invalid} invalid, ${validationResults.errors} errors`,
    );

    return validationResults;
  }

  /**
   * Re-validate existing tokens that are marked as valid but might be failing
   * This method helps clean up tokens that were incorrectly validated during import
   */
  async revalidateExistingTokens(
    projectId: string,
    environment: 'production' | 'sandbox',
    batchSize: number = 10,
  ): Promise<{
    total: number;
    valid: number;
    invalid: number;
    errors: number;
    results: Array<{ tokenId: string; valid: boolean; error?: string }>;
  }> {
    this.logger.log(
      `Starting re-validation of existing tokens for project ${projectId}`,
    );

    // Use the subscriber service to re-validate tokens
    return await this.subscriberService.revalidateExistingTokens(
      projectId,
      environment,
      batchSize,
    );
  }

  /**
   * Get the appropriate identifier for a token (token field or endpoint for web-push)
   */
  private getTokenIdentifier(tokenData: ImportTokenDto): string {
    // For web-push tokens, use endpoint as identifier if no token is provided
    if (this.isWebPushToken(tokenData)) {
      console.log('isWebPushToken', tokenData);
      return tokenData.endpoint || tokenData.token || '';
    }

    // For FCM tokens, use a hash of the token to create a consistent identifier
    if (
      tokenData.token &&
      (tokenData.token.includes('APA91') || tokenData.token.includes('fcm'))
    ) {
      // Create a hash of the token to use as identifier
      const crypto = require('crypto');
      return crypto.createHash('md5').update(tokenData.token).digest('hex');
    }

    // For traditional tokens, use token field
    return tokenData.token || '';
  }

  /**
   * Check if token data represents a web-push token
   */
  private isWebPushToken(tokenData: ImportTokenDto): boolean {
    return !!(tokenData.endpoint && tokenData.p256dh && tokenData.auth);
  }

  /**
   * Determine token type based on token format
   */
  private determineTokenType(tokenData: ImportTokenDto): SubscriberTokenType {
    if (this.isWebPushToken(tokenData)) {
      return SubscriberTokenType.WEB_PUSH;
    }

    const token = tokenData.token || '';
    if (token.includes('APA91') || token.includes('fcm')) {
      return SubscriberTokenType.FCM;
    } else if (token.includes('wns') || token.includes('endpoint')) {
      return SubscriberTokenType.WEB_PUSH;
    } else if (token.length === 64) {
      return SubscriberTokenType.APNS;
    } else {
      return SubscriberTokenType.FCM; // Default to FCM
    }
  }

  /**
   * Format token for export
   */
  private formatTokenForExport(
    token: SubscriberToken,
    exportDto: ExportTokensDto,
  ): any {
    const baseData = {
      token: token.token,
      type: token.type,
      appVersion: token.appVersion,
      lastUsedAt: token.lastUsedAt,
      createdAt: token.createdAt,
      subscriberId: token.subscriberId,
      subscriberStatus: token.subscriber?.status,
    };

    // Flatten device info from subscriber.metadata.deviceInfo if available
    const deviceInfo = token.subscriber?.metadata?.deviceInfo || {};
    const geo = deviceInfo.geo || {};
    const browser = deviceInfo.browser || {};
    const os = deviceInfo.os || {};

    if (exportDto.includeDeviceInfo) {
      Object.assign(baseData, {
        browser: browser.name || token.deviceInfo?.browser?.name || '',
        os: os.name || token.deviceInfo?.os?.name || '',
        platform: token.deviceInfo?.browser?.platform || '',
        ip: geo.ip || token.deviceInfo?.geo?.ip || '',
        country: geo.country || token.deviceInfo?.geo?.country || '',
        state: geo.state || token.deviceInfo?.geo?.state || '',
        city: geo.city || '',
        region: geo.region || '',
        timezone: geo.timezone || '',
        endpoint: token.webPushData?.endpoint || '',
        p256dh: token.webPushData?.keys?.p256dh || '',
        auth: token.webPushData?.keys?.auth || '',
        url: token.webPushData?.endpoint || '',
        vapidPublicKey: token.webPushData?.vapidPublicKey || '',
        vapidPrivateKey: token.webPushData?.vapidPrivateKey || '',
        domain: token.webPushData?.domain || '',
        email: token.webPushData?.mailto || '', // Add email field
      });
    }

    if (exportDto.includeUsageHistory && token.usageHistory) {
      baseData['usageHistory'] = token.usageHistory;
    }

    return baseData;
  }

  /**
   * Convert tokens to CSV format
   */
  private async convertToCSV(
    tokens: SubscriberToken[],
    exportDto: ExportTokensDto,
  ): Promise<string> {
    if (tokens.length === 0) return '';

    const headers = [
      'token',
      'type',
      'appVersion',
      'lastUsedAt',
      'createdAt',
      'subscriberId',
      'subscriberStatus',
    ];
    if (exportDto.includeDeviceInfo) {
      headers.push(
        'browser',
        'os',
        'platform',
        'ip',
        'country',
        'state',
        'city',
        'region',
        'timezone',
        'endpoint',
        'p256dh',
        'auth',
        'url',
        'vapidPublicKey',
        'vapidPrivateKey',
        'domain',
        'email',
      );
    }
    if (exportDto.includeUsageHistory) {
      headers.push('usageHistory');
    }

    const rows = tokens.map((token) => {
      const deviceInfo = token.subscriber?.metadata?.deviceInfo || {};
      const geo = deviceInfo.geo || {};
      const browser = deviceInfo.browser || {};
      const os = deviceInfo.os || {};
      const row = [
        token.token,
        token.type,
        token.appVersion || '',
        token.lastUsedAt?.toISOString() || '',
        token.createdAt?.toISOString() || '',
        token.subscriberId,
        token.subscriber?.status || '',
      ];
      if (exportDto.includeDeviceInfo) {
        row.push(
          browser.name || token.deviceInfo?.browser?.name || '',
          os.name || token.deviceInfo?.os?.name || '',
          token.deviceInfo?.browser?.platform || '',
          geo.ip || token.deviceInfo?.geo?.ip || '',
          geo.country || token.deviceInfo?.geo?.country || '',
          geo.state || token.deviceInfo?.geo?.state || '',
          geo.city || '',
          geo.region || '',
          geo.timezone || '',
          deviceInfo.endpoint || token.webPushData?.endpoint || '',
          deviceInfo.p256dh || token.webPushData?.keys?.p256dh || '',
          deviceInfo.auth || token.webPushData?.keys?.auth || '',
          deviceInfo.url || token.webPushData?.endpoint || '',
          token.webPushData?.vapidPublicKey || '',
          token.webPushData?.vapidPrivateKey || '',
          token.webPushData?.domain || '',
          token.webPushData?.mailto || '', // Add email field
        );
      }
      if (exportDto.includeUsageHistory) {
        row.push(JSON.stringify(token.usageHistory || []));
      }
      return row.map((cell) => `"${cell}"`).join(',');
    });

    return [headers.join(','), ...rows].join('\n');
  }
}
