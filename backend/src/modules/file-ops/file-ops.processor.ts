import { Process, Processor } from '@nestjs/bull';
import { Job } from 'bullmq';
import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { FileOpsService } from './file-ops.service';
import { TenantNotificationService } from '../tenant-notification/tenant-notification.service';
import { Project } from '../project/entities/project.entity';
import { ImportTokensResponseDto } from './dto/import-tokens.dto';
import * as fs from 'fs';
import * as path from 'path';
import { Cron, CronExpression } from '@nestjs/schedule';

export interface ImportJobData {
  projectId: string;
  userId: string;
  environment: 'production' | 'sandbox';
  filePath: string;
  importOptions?: {
    vapidPublicKey?: string;
    vapidPrivateKey?: string;
    tags?: string[];
    email?: string;
  };
  fileName?: string;
  fileSizeMB?: number;
}

@Injectable()
@Processor('file-ops')
export class FileOpsProcessor {
  private readonly logger = new Logger(FileOpsProcessor.name);
  private readonly FILE_CHECK_RETRIES = 20; // Increased from 5 to 20
  private readonly FILE_CHECK_DELAY = 2000; // Increased from 500ms to 2 seconds
  private readonly MAX_FILE_SIZE_MB = 500; // 500MB limit for imports
  private readonly MAX_MEMORY_USAGE_MB = 1024; // 1GB memory limit per job

  /**
   * Safely update job progress with error handling
   */
  private async updateJobProgress(
    job: Job<ImportJobData>,
    progress: number,
  ): Promise<void> {
    try {
      if (typeof job.updateProgress === 'function') {
        await job.updateProgress(progress);
      } else {
        this.logger.debug(
          `Job progress update not available, progress would be: ${progress}%`,
        );
      }
    } catch (progressError) {
      this.logger.warn(
        `Could not update job progress to ${progress}%: ${progressError.message}`,
      );
    }
  }

  constructor(
    private readonly fileOpsService: FileOpsService,
    private readonly tenantNotificationService: TenantNotificationService,
    @InjectRepository(Project)
    private readonly projectRepository: Repository<Project>,
  ) {}

  /**
   * Scheduled cleanup of stuck import jobs and temp files
   * Runs every hour to prevent resource accumulation
   */
  @Cron(CronExpression.EVERY_HOUR)
  async scheduledCleanup() {
    this.logger.log('Running scheduled cleanup for file-ops queue...');

    try {
      const result = await this.fileOpsService.cleanupStuckImportJobs();

      if (
        result.activeJobsRemoved > 0 ||
        result.waitingJobsRemoved > 0 ||
        result.tempDirsCleaned > 0
      ) {
        this.logger.log(
          `Scheduled cleanup completed: ${result.activeJobsRemoved} active jobs, ${result.waitingJobsRemoved} waiting jobs, ${result.tempDirsCleaned} temp directories removed`,
        );
      }
    } catch (error) {
      this.logger.error(
        `Error during scheduled cleanup: ${error.message}`,
        error.stack,
      );
    }
  }

  @Process({ name: 'import-csv', concurrency: 5 }) // Optimized for 50+ tenants with file size limits
  async handleImportCsv(job: Job<ImportJobData>) {
    const {
      projectId,
      userId,
      environment,
      filePath,
      importOptions,
      fileName,
      fileSizeMB,
    } = job.data;
    const startTime = Date.now();

    // Update job progress to prevent stalling
    await this.updateJobProgress(job, 10);

    // Validate file size before processing
    if (fileSizeMB && fileSizeMB > this.MAX_FILE_SIZE_MB) {
      const error = `File size ${fileSizeMB}MB exceeds maximum allowed size of ${this.MAX_FILE_SIZE_MB}MB`;
      this.logger.error(
        `CSV import rejected for project ${projectId}: ${error}`,
      );
      await this.createFailureNotification(projectId, fileName, error);
      throw new Error(error);
    }

    this.logger.log(
      `Starting CSV import job for project ${projectId}, file: ${fileName || path.basename(filePath)}, size: ${fileSizeMB || 'unknown'}MB`,
    );

    try {
      // Update progress before processing
      await this.updateJobProgress(job, 20);

      const result = await this.processImportJob(job);

      // Update progress to 90% before cleanup
      await this.updateJobProgress(job, 90);

      // Log performance metrics
      const processingDuration = Math.round((Date.now() - startTime) / 1000);
      const rowsPerSecond = result.total
        ? Math.round(result.total / processingDuration)
        : 0;

      this.logger.log(
        `CSV import completed successfully for project ${projectId}: ${result.imported} imported, ${result.updated} updated, ${result.failed} failed, ${result.duplicates || 0} duplicates, duration: ${processingDuration}s, throughput: ${rowsPerSecond} rows/sec`,
      );

      // Clean up the temporary file and directory after successful processing
      await this.cleanupTempFiles(filePath);

      // Update progress to 100% completion
      await this.updateJobProgress(job, 100);

      return result;
    } catch (error) {
      this.logger.error(
        `CSV import failed for project ${projectId}: ${error.message}`,
        error.stack,
      );

      // Calculate processing duration
      const processingDuration = Math.round((Date.now() - startTime) / 1000);

      // Clean up the temporary file and directory on error
      await this.cleanupTempFiles(filePath);

      // Create failure notification
      await this.createFailureNotification(projectId, fileName, error.message);

      throw error;
    }
  }

  /**
   * Process import job with improved error handling and performance monitoring
   */
  private async processImportJob(
    job: Job<ImportJobData>,
  ): Promise<ImportTokensResponseDto> {
    const {
      projectId,
      userId,
      environment,
      filePath,
      importOptions,
      fileName,
      fileSizeMB,
    } = job.data;
    const startTime = Date.now();

    // Update progress - file check phase
    await this.updateJobProgress(job, 30);

    // Check if file exists before processing with improved retry logic
    const { fileBuffer, actualFilePath } = await this.waitForFile(
      filePath,
      job,
    );

    // Update progress - file found, starting import
    await this.updateJobProgress(job, 50);

    // Process the CSV import with the actual file path for true streaming
    const result = await this.fileOpsService.importTokens(
      projectId,
      fileBuffer,
      userId,
      environment,
      importOptions,
      actualFilePath, // Pass the actual file path for true streaming
    );

    // Update progress - import completed
    await this.updateJobProgress(job, 80);

    // Calculate processing duration
    const processingDuration = Math.round((Date.now() - startTime) / 1000);

    // Create success notification
    await this.createSuccessNotification(
      projectId,
      fileName,
      result,
      processingDuration,
    );

    return result;
  }

  /**
   * Wait for file to be available with improved retry logic
   */
  private async waitForFile(
    filePath: string,
    job?: Job<ImportJobData>,
  ): Promise<{ fileBuffer: Buffer; actualFilePath: string }> {
    let fileExists = false;
    let retryCount = 0;

    this.logger.log(`Waiting for file: ${filePath}`);

    // First, try to find the file in various possible locations
    const possiblePaths = [
      filePath,
      // Try job-specific directory
      path.join(
        '/tmp',
        'notifysuite',
        'uploads',
        path.basename(path.dirname(filePath)),
        'assembled.csv',
      ),
      // Try with job ID as directory name
      path.join(
        '/tmp',
        'notifysuite',
        'uploads',
        path.basename(path.dirname(filePath)).split('-')[0],
        'assembled.csv',
      ),
    ];

    // Check all possible paths first
    for (const possiblePath of possiblePaths) {
      if (fs.existsSync(possiblePath)) {
        this.logger.log(`Found file at: ${possiblePath}`);
        const fileBuffer = await this.readFileWithVerification(possiblePath);
        return { fileBuffer, actualFilePath: possiblePath };
      }
    }

    // Check if directory exists first
    const dirPath = path.dirname(filePath);
    if (!fs.existsSync(dirPath)) {
      // Check if this might be an old UUID-based path that was moved
      const dirName = path.basename(dirPath);
      if (dirName.includes('-') && dirName.length === 36) {
        // This looks like a UUID - check if there's a job ID directory
        const parentDir = path.dirname(dirPath);
        if (fs.existsSync(parentDir)) {
          try {
            const possibleJobDirs = fs.readdirSync(parentDir);
            this.logger.warn(
              `Directory ${dirPath} not found. This might be an old UUID path. Available directories: ${possibleJobDirs.join(', ')}`,
            );

            // Look for a job directory that might contain our file
            for (const jobDir of possibleJobDirs) {
              const jobFilePath = path.join(parentDir, jobDir, 'assembled.csv');
              if (fs.existsSync(jobFilePath)) {
                this.logger.log(`Found file in job directory: ${jobFilePath}`);
                const fileBuffer =
                  await this.readFileWithVerification(jobFilePath);
                return { fileBuffer, actualFilePath: jobFilePath };
              }
            }
          } catch (listError) {
            this.logger.warn(
              `Cannot list parent directory: ${listError.message}`,
            );
          }
        }
      }

      // Try to find the file in the job-specific directory
      const jobId = path.basename(dirPath);
      const jobDir = path.join('/tmp', 'notifysuite', 'uploads', jobId);
      const jobFilePath = path.join(jobDir, 'assembled.csv');

      if (fs.existsSync(jobFilePath)) {
        this.logger.log(`Found file in job directory: ${jobFilePath}`);
        const fileBuffer = await this.readFileWithVerification(jobFilePath);
        return { fileBuffer, actualFilePath: jobFilePath };
      }

      throw new Error(`Upload directory not found: ${dirPath}`);
    }

    // List files in directory for debugging
    try {
      const files = fs.readdirSync(dirPath);
      this.logger.log(`Files in directory: ${files.join(', ')}`);
    } catch (dirError) {
      this.logger.warn(`Cannot read directory ${dirPath}: ${dirError.message}`);
    }

    while (!fileExists && retryCount < this.FILE_CHECK_RETRIES) {
      if (fs.existsSync(filePath)) {
        fileExists = true;
        this.logger.log(`File found on attempt ${retryCount + 1}: ${filePath}`);
        const fileBuffer = await this.readFileWithVerification(filePath);
        return { fileBuffer, actualFilePath: filePath };
      } else {
        retryCount++;

        // Update progress every few retries to prevent stalling
        if (job && retryCount % 5 === 0) {
          const progress = Math.min(35 + retryCount * 2, 45); // Progress from 35% to 45%
          await this.updateJobProgress(job, progress);
        }

        if (retryCount < this.FILE_CHECK_RETRIES) {
          this.logger.warn(
            `File not found on attempt ${retryCount}/${this.FILE_CHECK_RETRIES}, retrying in ${this.FILE_CHECK_DELAY}ms...`,
          );

          // Check if file is being created (partial file exists)
          const partialFile = filePath + '.tmp';
          if (fs.existsSync(partialFile)) {
            this.logger.log(`Partial file found: ${partialFile}`);
          }

          await new Promise((resolve) =>
            setTimeout(resolve, this.FILE_CHECK_DELAY),
          );
        }
      }
    }

    if (!fileExists) {
      // Provide more detailed error information
      let errorDetails = `Assembled file not found after ${this.FILE_CHECK_RETRIES} attempts (${(this.FILE_CHECK_RETRIES * this.FILE_CHECK_DELAY) / 1000}s): ${filePath}`;

      // Check if directory still exists
      if (!fs.existsSync(dirPath)) {
        errorDetails += `\nUpload directory was deleted: ${dirPath}`;
      } else {
        // List what's actually in the directory
        try {
          const files = fs.readdirSync(dirPath);
          errorDetails += `\nFiles in directory: ${files.join(', ')}`;
        } catch (listError) {
          errorDetails += `\nCannot list directory contents: ${listError.message}`;
        }
      }

      // Try to find the file in job-specific directory as last resort
      const jobId = path.basename(dirPath);
      const jobDir = path.join('/tmp', 'notifysuite', 'uploads', jobId);
      const jobFilePath = path.join(jobDir, 'assembled.csv');

      if (fs.existsSync(jobFilePath)) {
        this.logger.log(
          `Found file in job directory as fallback: ${jobFilePath}`,
        );
        const fileBuffer = await this.readFileWithVerification(jobFilePath);
        return { fileBuffer, actualFilePath: jobFilePath };
      }

      this.logger.error(errorDetails);
      throw new Error(errorDetails);
    }

    const fileBuffer = await this.readFileWithVerification(filePath);
    return { fileBuffer, actualFilePath: filePath };
  }

  /**
   * Read file with verification and error handling (async version)
   */
  private async readFileWithVerification(filePath: string): Promise<Buffer> {
    // Wait a bit more to ensure file is fully written
    await new Promise((resolve) => setTimeout(resolve, 2000)); // Increased from 1 to 2 seconds

    // Verify file is readable and not empty (async)
    try {
      const stats = await fs.promises.stat(filePath);
      if (stats.size === 0) {
        throw new Error(`File exists but is empty: ${filePath}`);
      }

      // Check memory usage before reading large files
      const fileSizeMB = stats.size / 1024 / 1024;
      if (fileSizeMB > this.MAX_MEMORY_USAGE_MB) {
        throw new Error(
          `File size ${fileSizeMB.toFixed(2)}MB exceeds memory limit of ${this.MAX_MEMORY_USAGE_MB}MB`,
        );
      }

      this.logger.log(
        `File verified: ${filePath}, size: ${fileSizeMB.toFixed(2)}MB`,
      );
    } catch (statError) {
      throw new Error(`Cannot stat file ${filePath}: ${statError.message}`);
    }

    // Read the assembled file (async)
    try {
      const fileBuffer = await fs.promises.readFile(filePath);
      this.logger.log(
        `Successfully read file: ${filePath}, size: ${(fileBuffer.length / 1024 / 1024).toFixed(2)}MB`,
      );
      return fileBuffer;
    } catch (readError) {
      throw new Error(`Cannot read file ${filePath}: ${readError.message}`);
    }
  }

  /**
   * Clean up temporary files with improved error handling
   * Now handles job-based directory structure
   */
  private async cleanupTempFiles(filePath: string): Promise<void> {
    const dirPath = path.dirname(filePath);

    try {
      if (fs.existsSync(dirPath)) {
        // Add a small delay before cleanup to ensure file operations are complete
        await new Promise((resolve) => setTimeout(resolve, 2000));

        const dirName = path.basename(dirPath);
        this.logger.log(
          `Cleaning up temp directory for job ${dirName}: ${dirPath}`,
        );

        fs.rmSync(dirPath, { recursive: true, force: true });
        this.logger.log(`Successfully cleaned up temp directory: ${dirPath}`);
      } else {
        this.logger.debug(`Temp directory already cleaned up: ${dirPath}`);
      }
    } catch (cleanupError) {
      this.logger.warn(
        `Failed to clean up temp directory ${dirPath}: ${cleanupError.message}`,
      );
      // Don't throw error for cleanup failures - this shouldn't fail the job
    }
  }

  /**
   * Create failure notification with improved error handling
   */
  private async createFailureNotification(
    projectId: string,
    fileName?: string,
    errorMessage?: string,
  ): Promise<void> {
    try {
      const project = await this.projectRepository.findOne({
        where: { id: projectId },
        relations: ['tenant'],
      });

      if (project && fileName) {
        this.logger.log(
          `Creating failure notification for project ${projectId}, tenant ${project.tenant_id}, file ${fileName}`,
        );
        await this.tenantNotificationService.createFileImportFailedNotification(
          project.tenant_id,
          projectId,
          fileName,
          errorMessage || 'Unknown error occurred during import',
        );
        this.logger.log(`Failure notification created successfully`);
      } else {
        this.logger.warn(
          `Cannot create failure notification: project=${!!project}, fileName=${!!fileName}`,
        );
      }
    } catch (notificationError) {
      this.logger.error(
        `Failed to create import failed notification: ${notificationError.message}`,
        notificationError.stack,
      );
      // Don't throw error for notification failures
    }
  }

  /**
   * Create success notification with improved error handling
   */
  private async createSuccessNotification(
    projectId: string,
    fileName?: string,
    result?: ImportTokensResponseDto,
    processingDuration?: number,
  ): Promise<void> {
    try {
      const project = await this.projectRepository.findOne({
        where: { id: projectId },
        relations: ['tenant'],
      });

      if (project && fileName && result) {
        this.logger.log(
          `Creating success notification for project ${projectId}, tenant ${project.tenant_id}, file ${fileName}`,
        );
        await this.tenantNotificationService.createFileImportCompletedNotification(
          project.tenant_id,
          projectId,
          fileName,
          {
            ...result,
            duplicates: result.duplicates || 0,
          },
          processingDuration || 0,
        );
        this.logger.log(`Success notification created successfully`);
      } else {
        this.logger.warn(
          `Cannot create success notification: project=${!!project}, fileName=${!!fileName}, result=${!!result}`,
        );
      }
    } catch (notificationError) {
      this.logger.error(
        `Failed to create import completed notification: ${notificationError.message}`,
        notificationError.stack,
      );
      // Don't throw error for notification failures
    }
  }
}
