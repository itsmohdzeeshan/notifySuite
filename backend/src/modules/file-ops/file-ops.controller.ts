import {
  Controller,
  Post,
  Get,
  Param,
  Body,
  Query,
  UseGuards,
  Request,
  Res,
  UseInterceptors,
  UploadedFile,
  BadRequestException,
  UsePipes,
  ValidationPipe,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiConsumes,
  ApiBody,
} from '@nestjs/swagger';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { FileOpsService } from './file-ops.service';
import { TenantNotificationService } from '../tenant-notification/tenant-notification.service';
import { Project } from '../project/entities/project.entity';
import { ExportTokensDto } from './dto/export-tokens.dto';
import { ImportTokensResponseDto } from './dto/import-tokens.dto';
import { Response } from 'express';
import { Transform } from 'class-transformer';
import fs from 'fs';
import path from 'path';
import { v4 as uuidv4 } from 'uuid';
import { Logger } from '@nestjs/common';

@ApiTags('File Operations')
@Controller('file-ops')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
export class FileOpsController {
  private readonly logger = new Logger(FileOpsController.name);

  constructor(
    private readonly fileOpsService: FileOpsService,
    private readonly tenantNotificationService: TenantNotificationService,
    @InjectRepository(Project)
    private readonly projectRepository: Repository<Project>,
  ) {}

  @Post(':projectId/tokens/import-chunk')
  @ApiOperation({
    summary: 'Upload a chunk of CSV file',
    description:
      'Upload a chunk of a large CSV file for import. Use this for files larger than 10MB.',
  })
  @ApiResponse({
    status: 201,
    description: 'Chunk uploaded successfully',
  })
  @ApiResponse({
    status: 400,
    description: 'Bad request - Invalid chunk data',
  })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        chunk: {
          type: 'string',
          format: 'binary',
          description: 'File chunk data',
        },
        uploadId: {
          type: 'string',
          description: 'Unique upload ID for this file',
        },
        chunkIndex: {
          type: 'number',
          description: 'Index of this chunk (0-based)',
        },
        totalChunks: {
          type: 'number',
          description: 'Total number of chunks',
        },
        fileName: {
          type: 'string',
          description: 'Original file name',
        },
        fileSizeMB: {
          type: 'number',
          description: 'File size in MB',
        },
      },
    },
  })
  @UseInterceptors(FileInterceptor('chunk'))
  async uploadChunk(
    @Param('projectId') projectId: string,
    @UploadedFile() chunk: any,
    @Body() body: any,
    @Request() req,
  ): Promise<{ message: string; uploadId: string }> {
    if (!chunk) {
      throw new BadRequestException('No chunk uploaded');
    }

    const { uploadId, chunkIndex, totalChunks, fileName, fileSizeMB } = body;

    if (!uploadId || chunkIndex === undefined || !totalChunks) {
      throw new BadRequestException(
        'uploadId, chunkIndex, and totalChunks are required',
      );
    }

    // Create upload directory
    const uploadDir = path.join('/tmp', 'notifysuite', 'uploads', uploadId);
    try {
      if (!fs.existsSync(uploadDir)) {
        fs.mkdirSync(uploadDir, { recursive: true });
      }
    } catch (error) {
      throw new BadRequestException(
        `Failed to create upload directory: ${error.message}`,
      );
    }

    // Save chunk
    const chunkPath = path.join(uploadDir, `chunk_${chunkIndex}`);
    try {
      fs.writeFileSync(chunkPath, chunk.buffer);
    } catch (error) {
      throw new BadRequestException(
        `Failed to save chunk ${chunkIndex}: ${error.message}`,
      );
    }

    // Create upload started notification for the first chunk
    if (chunkIndex === 0 && fileName && fileSizeMB) {
      try {
        const project = await this.projectRepository.findOne({
          where: { id: projectId },
          relations: ['tenant'],
        });

        if (project) {
          this.logger.log(
            `Creating upload started notification for project ${projectId}, tenant ${project.tenant_id}, file ${fileName}`,
          );
          await this.tenantNotificationService.createFileUploadStartedNotification(
            project.tenant_id,
            projectId,
            fileName,
            fileSizeMB,
            totalChunks,
          );
          this.logger.log(`Upload started notification created successfully`);
        } else {
          this.logger.warn(
            `Cannot create upload started notification: project not found for ${projectId}`,
          );
        }
      } catch (notificationError) {
        this.logger.error(
          `Failed to create upload started notification: ${notificationError.message}`,
          notificationError.stack,
        );
      }
    }

    return {
      message: 'Chunk uploaded successfully',
      uploadId,
    };
  }

  @Post(':projectId/tokens/import-finalize')
  @ApiOperation({
    summary: 'Finalize CSV import after all chunks uploaded',
    description: 'Assemble all uploaded chunks and start background processing',
  })
  @ApiResponse({
    status: 201,
    description: 'Import job started successfully',
    schema: {
      type: 'object',
      properties: {
        jobId: { type: 'string' },
        message: { type: 'string' },
      },
    },
  })
  async finalizeImport(
    @Param('projectId') projectId: string,
    @Body()
    body: {
      uploadId: string;
      totalChunks: number;
      vapidPublicKey?: string;
      vapidPrivateKey?: string;
      fileName?: string;
      fileSizeMB?: number;
      tags?: string[];
      email?: string;
    },
    @Request() req,
  ): Promise<{ jobId: string; message: string }> {
    const {
      uploadId,
      totalChunks,
      vapidPublicKey,
      vapidPrivateKey,
      fileName,
      fileSizeMB,
      tags,
      email,
    } = body;

    if (!uploadId || !totalChunks) {
      throw new BadRequestException('uploadId and totalChunks are required');
    }

    const uploadDir = path.join('/tmp', 'notifysuite', 'uploads', uploadId);

    this.logger.log(
      `Finalizing import for uploadId: ${uploadId}, totalChunks: ${totalChunks}`,
    );

    // Check if upload directory exists
    if (!fs.existsSync(uploadDir)) {
      throw new BadRequestException(
        `Upload directory not found for uploadId: ${uploadId}`,
      );
    }

    // Clean up any existing job directories and old files before starting
    const tempJobId = uploadId.split('-')[0]; // Use first part of upload ID as temp job ID
    const jobDir = path.join('/tmp', 'notifysuite', 'uploads', tempJobId);

    try {
      // Clean up any existing job directory from previous attempts
      if (fs.existsSync(jobDir)) {
        fs.rmSync(jobDir, { recursive: true, force: true });
        this.logger.log(`Cleaned up existing job directory: ${jobDir}`);
      }

      // Clean up any other potential job directories that might exist
      const uploadsDir = path.join('/tmp', 'notifysuite', 'uploads');
      if (fs.existsSync(uploadsDir)) {
        const entries = fs.readdirSync(uploadsDir, { withFileTypes: true });
        for (const entry of entries) {
          if (
            entry.isDirectory() &&
            entry.name !== uploadId &&
            entry.name !== tempJobId
          ) {
            const oldDir = path.join(uploadsDir, entry.name);
            try {
              fs.rmSync(oldDir, { recursive: true, force: true });
              this.logger.log(`Cleaned up old directory: ${oldDir}`);
            } catch (cleanupError) {
              this.logger.warn(
                `Failed to clean up old directory ${oldDir}: ${cleanupError.message}`,
              );
            }
          }
        }
      }
    } catch (cleanupError) {
      this.logger.warn(
        `Failed to clean up old directories: ${cleanupError.message}`,
      );
    }

    // Check if all chunks exist
    for (let i = 0; i < totalChunks; i++) {
      const chunkPath = path.join(uploadDir, `chunk_${i}`);
      if (!fs.existsSync(chunkPath)) {
        throw new BadRequestException(
          `Missing chunk ${i} for uploadId: ${uploadId}`,
        );
      }
    }

    // Assemble file with improved error handling
    const assembledFilePath = path.join(uploadDir, 'assembled.csv');

    try {
      this.logger.log(`Starting file assembly: ${assembledFilePath}`);

      // Check available disk space before assembly
      const diskSpace = require('fs').statfsSync('/tmp');
      const availableMB = (diskSpace.bavail * diskSpace.bsize) / (1024 * 1024);
      this.logger.log(`Available disk space: ${availableMB.toFixed(2)}MB`);

      if (availableMB < 100) {
        throw new Error(
          `Insufficient disk space: ${availableMB.toFixed(2)}MB available, need at least 100MB`,
        );
      }

      // Use synchronous write for better reliability
      const writeStream = fs.createWriteStream(assembledFilePath);
      let totalBytesWritten = 0;
      let chunksProcessed = 0;

      // Read and write chunks in order with better error handling
      for (let i = 0; i < totalChunks; i++) {
        const chunkPath = path.join(uploadDir, `chunk_${i}`);
        this.logger.log(
          `Processing chunk ${i + 1}/${totalChunks}: ${chunkPath}`,
        );

        // Verify chunk exists and is readable
        if (!fs.existsSync(chunkPath)) {
          throw new Error(`Chunk ${i} not found: ${chunkPath}`);
        }

        const chunkStats = fs.statSync(chunkPath);
        if (chunkStats.size === 0) {
          throw new Error(`Chunk ${i} is empty: ${chunkPath}`);
        }

        try {
          const chunkData = fs.readFileSync(chunkPath);
          writeStream.write(chunkData);
          totalBytesWritten += chunkData.length;
          chunksProcessed++;

          this.logger.log(
            `Chunk ${i + 1} written: ${(chunkData.length / 1024 / 1024).toFixed(2)}MB, total: ${(totalBytesWritten / 1024 / 1024).toFixed(2)}MB`,
          );
        } catch (chunkError) {
          throw new Error(`Failed to read chunk ${i}: ${chunkError.message}`);
        }
      }

      writeStream.end();

      // Wait for file to be written with increased timeout
      await new Promise<void>((resolve, reject) => {
        const timeout = setTimeout(() => {
          reject(new Error('File write timeout after 60 seconds'));
        }, 120000); // Increased from 30 to 60 seconds

        writeStream.on('finish', () => {
          clearTimeout(timeout);
          resolve();
        });
        writeStream.on('error', (error) => {
          clearTimeout(timeout);
          reject(error);
        });
      });

      // Verify file was written correctly with multiple checks
      if (!fs.existsSync(assembledFilePath)) {
        throw new Error('Assembled file was not created');
      }

      const stats = fs.statSync(assembledFilePath);
      const actualFileSizeMB =
        Math.round((stats.size / 1024 / 1024) * 100) / 100;

      // Verify file size is reasonable
      if (stats.size === 0) {
        throw new Error('Assembled file is empty');
      }

      if (stats.size < totalBytesWritten * 0.9) {
        // Allow 10% tolerance
        throw new Error(
          `Assembled file size mismatch: expected ~${(totalBytesWritten / 1024 / 1024).toFixed(2)}MB, got ${actualFileSizeMB}MB`,
        );
      }

      this.logger.log(
        `File assembled successfully: ${assembledFilePath}, size: ${actualFileSizeMB}MB, total bytes: ${stats.size}, chunks processed: ${chunksProcessed}/${totalChunks}`,
      );

      // Add a longer delay to ensure file is fully flushed to disk
      await new Promise((resolve) => setTimeout(resolve, 5000)); // Increased from 2 to 5 seconds

      // Final verification - try to read the first few bytes
      try {
        const testRead = fs.readFileSync(assembledFilePath, {
          encoding: 'utf8',
          flag: 'r',
        });
        if (testRead.length === 0) {
          throw new Error('Assembled file appears to be empty on read test');
        }
        this.logger.log(
          `File read test successful: ${testRead.length} characters read`,
        );
      } catch (readError) {
        throw new Error(`File read test failed: ${readError.message}`);
      }

      // Move the assembled file to a job-specific directory for better tracking
      // We'll use a temporary job ID based on the upload ID for the directory
      const tempJobId = uploadId.split('-')[0]; // Use first part of upload ID as temp job ID
      const jobDir = path.join('/tmp', 'notifysuite', 'uploads', tempJobId);
      const jobFilePath = path.join(jobDir, 'assembled.csv');

      try {
        // Create job directory
        if (!fs.existsSync(jobDir)) {
          fs.mkdirSync(jobDir, { recursive: true });
        }

        // Move the assembled file to job directory
        fs.renameSync(assembledFilePath, jobFilePath);
        this.logger.log(
          `Moved assembled file to job directory: ${jobFilePath}`,
        );

        // Clean up the original upload directory
        fs.rmSync(uploadDir, { recursive: true, force: true });
        this.logger.log(`Cleaned up original upload directory: ${uploadDir}`);
      } catch (moveError) {
        this.logger.warn(
          `Failed to move file to job directory: ${moveError.message}`,
        );
        // Continue with the original file path if move fails
      }

      // Now enqueue the import job with the correct file path
      const { jobId } = await this.fileOpsService.enqueueImportJob(
        projectId,
        req.user.id,
        req.environment,
        jobFilePath, // Use the job directory path
        {
          vapidPublicKey,
          vapidPrivateKey,
          tags,
          email,
        },
        fileName || 'imported-tokens.csv',
        actualFileSizeMB,
      );

      this.logger.log(`Import job enqueued successfully: ${jobId}`);

      return {
        jobId,
        message: `Import job started successfully. File size: ${actualFileSizeMB}MB`,
      };
    } catch (error) {
      this.logger.error(
        `Failed to finalize import: ${error.message}`,
        error.stack,
      );

      // Comprehensive cleanup on error
      try {
        // Clean up assembled file if it exists
        if (fs.existsSync(assembledFilePath)) {
          fs.unlinkSync(assembledFilePath);
          this.logger.log(
            `Cleaned up failed assembled file: ${assembledFilePath}`,
          );
        }

        // Clean up job directory if it was created
        if (fs.existsSync(jobDir)) {
          fs.rmSync(jobDir, { recursive: true, force: true });
          this.logger.log(`Cleaned up job directory on error: ${jobDir}`);
        }

        // Clean up upload directory if assembly failed
        if (fs.existsSync(uploadDir)) {
          fs.rmSync(uploadDir, { recursive: true, force: true });
          this.logger.log(`Cleaned up upload directory on error: ${uploadDir}`);
        }
      } catch (cleanupError) {
        this.logger.warn(
          `Failed to clean up files on error: ${cleanupError.message}`,
        );
      }

      throw new BadRequestException(
        `Failed to finalize import: ${error.message}`,
      );
    }
  }

  @Get(':projectId/tokens/import-status/:jobId')
  @ApiOperation({
    summary: 'Get import job status',
    description: 'Check the status of a background CSV import job',
  })
  @ApiResponse({
    status: 200,
    description: 'Job status retrieved successfully',
  })
  @ApiResponse({
    status: 404,
    description: 'Job not found',
  })
  async getImportStatus(
    @Param('projectId') projectId: string,
    @Param('jobId') jobId: string,
    @Request() req,
  ) {
    return await this.fileOpsService.getJobStatus(jobId);
  }

  @Post(':projectId/tokens/import-cleanup')
  @ApiOperation({
    summary: 'Clean up stuck import jobs and temp files',
    description:
      'Manually clean up stuck import jobs and temporary files to free up resources',
  })
  @ApiResponse({
    status: 200,
    description: 'Cleanup completed successfully',
    schema: {
      type: 'object',
      properties: {
        activeJobsRemoved: { type: 'number' },
        waitingJobsRemoved: { type: 'number' },
        tempFilesCleaned: { type: 'number' },
        tempDirsCleaned: { type: 'number' },
        message: { type: 'string' },
      },
    },
  })
  async cleanupImportJobs(
    @Param('projectId') projectId: string,
    @Request() req,
  ) {
    const result = await this.fileOpsService.cleanupStuckImportJobs();

    return {
      ...result,
      message: `Cleanup completed: ${result.activeJobsRemoved} active jobs, ${result.waitingJobsRemoved} waiting jobs, ${result.tempDirsCleaned} temp directories removed`,
    };
  }

  @Post(':projectId/tokens/import')
  @ApiOperation({
    summary: 'Import tokens from CSV file',
    description:
      'Import subscriber tokens from a CSV file. All imports are processed in the background.',
  })
  @ApiResponse({
    status: 201,
    description: 'Import job started successfully',
    schema: {
      type: 'object',
      properties: {
        jobId: { type: 'string' },
        message: { type: 'string' },
      },
    },
  })
  @ApiResponse({
    status: 400,
    description: 'Bad request - Invalid file format or data',
  })
  @ApiResponse({
    status: 404,
    description: 'Project not found',
  })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        file: {
          type: 'string',
          format: 'binary',
          description: 'CSV file containing token data',
        },
        vapidPublicKey: {
          type: 'string',
          description: 'VAPID public key for web push',
        },
        vapidPrivateKey: {
          type: 'string',
          description: 'VAPID private key for web push',
        },
        tags: {
          type: 'array',
          items: { type: 'string' },
          description: 'Tags to apply to all imported subscribers',
        },
      },
    },
  })
  @UseInterceptors(FileInterceptor('file'))
  async importTokens(
    @Param('projectId') projectId: string,
    @UploadedFile() file: any,
    @Request() req,
  ): Promise<{ jobId: string; message: string }> {
    if (!file) {
      throw new BadRequestException('No file uploaded');
    }

    if (!file.mimetype.includes('csv') && !file.originalname.endsWith('.csv')) {
      throw new BadRequestException('File must be a CSV file');
    }

    // Parse tags from request body
    const tags = req.body.tags ? JSON.parse(req.body.tags) : undefined;

    // Calculate file size
    const fileSizeMB =
      Math.round((file.buffer.length / 1024 / 1024) * 100) / 100;

    // Create temporary file for background processing
    const tempUploadId = uuidv4();
    const tempUploadDir = path.join(
      '/tmp',
      'notifysuite',
      'uploads',
      tempUploadId,
    );

    try {
      // Create upload directory
      if (!fs.existsSync(tempUploadDir)) {
        fs.mkdirSync(tempUploadDir, { recursive: true });
      }

      // Save file as assembled.csv
      const assembledFilePath = path.join(tempUploadDir, 'assembled.csv');
      fs.writeFileSync(assembledFilePath, file.buffer);

      this.logger.log(
        `File saved for background processing: ${assembledFilePath}, size: ${fileSizeMB}MB`,
      );

      const { jobId } = await this.fileOpsService.enqueueImportJob(
        projectId,
        req.user.id,
        req.environment,
        assembledFilePath,
        {
          vapidPublicKey: req.body.vapidPublicKey,
          vapidPrivateKey: req.body.vapidPrivateKey,
          tags,
          email: req.body.email,
        },
        file.originalname,
        fileSizeMB,
      );

      this.logger.log(`Import job enqueued successfully: ${jobId}`);

      // Move the assembled file to a job-specific directory for better tracking
      const jobDir = path.join('/tmp', 'notifysuite', 'uploads', jobId);
      const jobFilePath = path.join(jobDir, 'assembled.csv');

      try {
        // Create job directory
        if (!fs.existsSync(jobDir)) {
          fs.mkdirSync(jobDir, { recursive: true });
        }

        // Move the assembled file to job directory
        fs.renameSync(assembledFilePath, jobFilePath);
        this.logger.log(
          `Moved assembled file to job directory: ${jobFilePath}`,
        );

        // Clean up the temporary upload directory
        fs.rmSync(tempUploadDir, { recursive: true, force: true });
        this.logger.log(
          `Cleaned up temporary upload directory: ${tempUploadDir}`,
        );
      } catch (moveError) {
        this.logger.warn(
          `Failed to move file to job directory: ${moveError.message}`,
        );
        // Continue with the original file path if move fails
      }

      return {
        jobId,
        message: `Import job started successfully. File size: ${fileSizeMB}MB. Use the job ID to check status.`,
      };
    } catch (error) {
      this.logger.error(
        `Failed to start import job: ${error.message}`,
        error.stack,
      );

      // Clean up temp file if it exists
      const assembledFilePath = path.join(tempUploadDir, 'assembled.csv');
      if (fs.existsSync(assembledFilePath)) {
        try {
          fs.unlinkSync(assembledFilePath);
          this.logger.log(
            `Cleaned up failed assembled file: ${assembledFilePath}`,
          );
        } catch (cleanupError) {
          this.logger.warn(
            `Failed to clean up assembled file: ${cleanupError.message}`,
          );
        }
      }

      throw new BadRequestException(
        `Failed to start import job: ${error.message}`,
      );
    }
  }

  @Get(':projectId/tokens/export')
  @ApiOperation({
    summary: 'Export tokens to CSV or JSON',
    description:
      'Export subscriber tokens with optional filtering. Supports CSV and JSON formats.',
  })
  @ApiResponse({
    status: 200,
    description: 'Tokens exported successfully',
  })
  @ApiResponse({
    status: 404,
    description: 'Project not found',
  })
  @UsePipes(new ValidationPipe({ transform: true }))
  async exportTokens(
    @Param('projectId') projectId: string,
    @Query() exportDto: ExportTokensDto,
    @Request() req,
    @Res() res: Response,
  ): Promise<void> {
    try {
      const result = await this.fileOpsService.exportTokens(
        projectId,
        exportDto,
        req.environment,
      );

      res.setHeader('Content-Type', result.contentType);
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="${result.filename}"`,
      );
      res.send(result.data);
    } catch (error) {
      // Handle errors manually to avoid JSON wrapping
      if (error instanceof Error) {
        res.status(400).json({
          statusCode: 400,
          message: error.message,
          timestamp: new Date().toISOString(),
        });
      } else {
        res.status(500).json({
          statusCode: 500,
          message: 'Internal server error',
          timestamp: new Date().toISOString(),
        });
      }
    }
  }

  /**
   * Validate imported tokens by sending test notifications
   */
  @Post(':projectId/validate-tokens')
  @UseGuards(JwtAuthGuard)
  async validateImportedTokens(
    @Param('projectId') projectId: string,
    @Query('environment') environment,
    @Query('batchSize') batchSize: number = 10,
  ) {
    try {
      const validationResults =
        await this.fileOpsService.validateImportedTokens(
          projectId,
          environment,
          batchSize,
        );

      return {
        success: true,
        message: 'Token validation completed',
        results: validationResults,
      };
    } catch (error) {
      this.logger.error(
        `Token validation failed: ${error.message}`,
        error.stack,
      );
      throw new BadRequestException(
        `Token validation failed: ${error.message}`,
      );
    }
  }
}
