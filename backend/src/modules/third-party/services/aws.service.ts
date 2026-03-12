import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { S3 } from 'aws-sdk';

export interface UploadOptions {
  file: Buffer | string;
  key: string;
  bucket?: string;
  contentType?: string;
  acl?: 'private' | 'public-read' | 'public-read-write' | 'authenticated-read';
  metadata?: Record<string, string>;
}

export interface PresignedUrlOptions {
  key: string;
  bucket?: string;
  expiresIn?: number; // seconds
  contentType?: string;
}

@Injectable()
export class AwsService {
  private readonly logger = new Logger(AwsService.name);
  private readonly s3: S3 | null = null;
  private readonly defaultBucket: string | null = null;
  private readonly isConfigured: boolean = false;

  constructor(private readonly configService: ConfigService) {
    const accessKeyId = this.configService.get<string>('AWS_ACCESS_KEY_ID');
    const secretAccessKey = this.configService.get<string>(
      'AWS_SECRET_ACCESS_KEY',
    );
    const region = this.configService.get<string>('AWS_REGION');
    const bucket = this.configService.get<string>('AWS_S3_BUCKET');

    if (!accessKeyId || !secretAccessKey || !region || !bucket) {
      this.logger.warn('AWS configuration is incomplete. AWS S3 functionality will be disabled.');
      this.logger.warn('Required environment variables: AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY, AWS_REGION, AWS_S3_BUCKET');
      return;
    }

    this.s3 = new S3({
      accessKeyId,
      secretAccessKey,
      region,
    });
    this.defaultBucket = bucket;
    this.isConfigured = true;
    this.logger.log('AWS S3 service initialized successfully');
  }

  /**
   * Upload a file to S3
   * @param options Upload options including file content, key, etc.
   * @returns Promise resolving to the uploaded file URL and key
   */
  async uploadFile(
    options: UploadOptions,
  ): Promise<{ url: string; key: string }> {
    if (!this.isConfigured || !this.s3 || !this.defaultBucket) {
      throw new Error('AWS S3 is not configured. Please check your AWS configuration.');
    }

    try {
      const bucket = options.bucket || this.defaultBucket!;
      this.logger.debug(`Uploading file to S3: ${options.key}`);

      const params: S3.PutObjectRequest = {
        Bucket: bucket,
        Key: options.key,
        Body: options.file,
        ContentType: options.contentType,
        ACL: options.acl || 'private',
        Metadata: options.metadata,
      };

      await this.s3!.putObject(params).promise();

      const url = this.s3!.getSignedUrl('getObject', {
        Bucket: bucket,
        Key: options.key,
        Expires: 60 * 60, // 1 hour
      });

      return { url, key: options.key };
    } catch (error) {
      this.logger.error(
        `Failed to upload file to S3: ${error.message}`,
        error.stack,
      );
      throw error;
    }
  }

  /**
   * Generate a pre-signed URL for direct file upload
   * @param options Options for generating the pre-signed URL
   * @returns Promise resolving to the pre-signed URL and key
   */
  async getPresignedUploadUrl(
    options: PresignedUrlOptions,
  ): Promise<{ url: string; key: string }> {
    if (!this.isConfigured || !this.s3 || !this.defaultBucket) {
      throw new Error('AWS S3 is not configured. Please check your AWS configuration.');
    }

    try {
      const bucket = options.bucket || this.defaultBucket!;
      this.logger.debug(`Generating pre-signed URL for: ${options.key}`);

      const url = this.s3!.getSignedUrl('putObject', {
        Bucket: bucket,
        Key: options.key,
        Expires: options.expiresIn || 3600, // Default 1 hour
        ContentType: options.contentType,
      });

      return { url, key: options.key };
    } catch (error) {
      this.logger.error(
        `Failed to generate pre-signed URL: ${error.message}`,
        error.stack,
      );
      throw error;
    }
  }

  /**
   * Delete a file from S3
   * @param key The key of the file to delete
   * @param bucket Optional bucket name, uses default if not provided
   * @returns Promise resolving when the file is deleted
   */
  async deleteFile(key: string, bucket?: string): Promise<void> {
    if (!this.isConfigured || !this.s3 || !this.defaultBucket) {
      throw new Error('AWS S3 is not configured. Please check your AWS configuration.');
    }

    try {
      const targetBucket = bucket || this.defaultBucket!;
      this.logger.debug(`Deleting file from S3: ${key}`);

      await this.s3!.deleteObject({
        Bucket: targetBucket,
        Key: key,
      }).promise();

      this.logger.debug(`Successfully deleted file from S3: ${key}`);
    } catch (error) {
      this.logger.error(
        `Failed to delete file from S3: ${error.message}`,
        error.stack,
      );
      throw error;
    }
  }

  /**
   * Check if a file exists in S3
   * @param key The key of the file to check
   * @param bucket Optional bucket name, uses default if not provided
   * @returns Promise resolving to true if the file exists, false otherwise
   */
  async fileExists(key: string, bucket?: string): Promise<boolean> {
    if (!this.isConfigured || !this.s3 || !this.defaultBucket) {
      throw new Error('AWS S3 is not configured. Please check your AWS configuration.');
    }

    try {
      const targetBucket = bucket || this.defaultBucket!;
      this.logger.debug(`Checking if file exists in S3: ${key}`);

      await this.s3!.headObject({
        Bucket: targetBucket,
        Key: key,
      }).promise();

      return true;
    } catch (error) {
      if (error.code === 'NotFound' || error.statusCode === 404) {
        return false;
      }
      this.logger.error(
        `Error checking if file exists in S3: ${error.message}`,
        error.stack,
      );
      throw error;
    }
  }
}
