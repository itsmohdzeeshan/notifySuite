import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bull';
import { Queue } from 'bullmq';
import { Campaign } from '../campaign/entities/campaign.entity';
import { CampaignJobData } from '../campaign/campaign.service';
import { RedisService } from '../redis/redis.service';

// Define Notification interface if not imported
interface Notification {
  id?: string;
  tenantId?: string;
  projectId?: string;
  environment?: 'production' | 'sandbox';
  [key: string]: any;
}

export interface BatchNotificationJobData {
  tenantId: string;
  projectId: string;
  environment: 'production' | 'sandbox';
  composeNotificationDto: any;
  filter: any;
  totalSubscribers: number;
  createdAt: Date;
}

export interface CampaignSegmentEvaluationJobData {
  campaignId: string;
  tenantId: string;
  projectId: string;
  environment: 'production' | 'sandbox';
  filter: any;
  totalSubscribers: number;
  createdAt: Date;
}

@Injectable()
export class QueueService implements OnModuleDestroy {
  private readonly logger = new Logger(QueueService.name);
  private readonly MAX_TENANT_QUEUES = 200; // Increased for better multi-tenant support
  private readonly QUEUE_CLEANUP_INTERVAL = 30 * 60 * 1000; // 30 minutes
  private cleanupTimer: NodeJS.Timeout;
  private healthMonitoringTimer: NodeJS.Timeout;

  constructor(
    @InjectQueue('notifications') private notificationsQueue: Queue,
    @InjectQueue('file-ops') private fileOpsQueue: Queue,
    private redisService: RedisService,
  ) {
    // Start cleanup timer for inactive tenant queues
    this.startQueueCleanup();
    // Start queue health monitoring
    this.startQueueHealthMonitoring();
  }

  /**
   * Get or create a tenant-specific queue for notifications
   * Uses RedisService to track tenant queues instead of in-memory Map
   */
  private async getTenantQueue(tenantId: string): Promise<Queue> {
    const queueName = `notifications-${tenantId}`;

    try {
      // Check if tenant queue exists
      const exists = await this.redisService.tenantQueueExists(tenantId);

      if (exists) {
        // Queue exists, create Queue instance using RedisService connection
        const redisClient = this.redisService.getClient();
        const tenantQueue = new Queue(queueName, {
          connection: {
            host: redisClient.options.host,
            port: redisClient.options.port,
            password: redisClient.options.password,
            db: redisClient.options.db,
            ...(redisClient.options.tls && { tls: redisClient.options.tls }),
          },
          defaultJobOptions: {
            removeOnComplete: true, // Remove completed jobs immediately
            removeOnFail: true,     // Remove failed jobs immediately
            attempts: 3,
            backoff: {
              type: 'exponential',
              delay: 1000,
            },
          },
        });

        // Update last accessed time
        await this.redisService.updateTenantQueueLastAccessed(tenantId);

        return tenantQueue;
      }

      // Check if we've reached the maximum number of tenant queues
      const totalTenantQueues = await this.redisService.getTotalTenantQueues();
      if (totalTenantQueues >= this.MAX_TENANT_QUEUES) {
        this.logger.warn(
          `Maximum tenant queues reached (${this.MAX_TENANT_QUEUES}). Using shared queue for tenant ${tenantId}`,
        );
        return this.notificationsQueue;
      }

      // Create new tenant-specific queue with proper isolation
      const redisClient = this.redisService.getClient();
      const tenantQueue = new Queue(queueName, {
        connection: {
          host: redisClient.options.host,
          port: redisClient.options.port,
          password: redisClient.options.password,
          db: redisClient.options.db,
          ...(redisClient.options.tls && { tls: redisClient.options.tls }),
        },
        defaultJobOptions: {
          removeOnComplete: 50, // Keep some for monitoring
          removeOnFail: 20,     // Keep some for debugging
          attempts: 3,
          backoff: {
            type: 'exponential',
            delay: 1000,
          },
        },
      });

      // Store tenant queue info using RedisService
      await this.redisService.createTenantQueue(tenantId, queueName);

      this.logger.log(
        `Created tenant-specific queue for tenant ${tenantId}. Total tenant queues: ${totalTenantQueues + 1}`,
      );

      return tenantQueue;
    } catch (error) {
      this.logger.error(
        `Error creating/getting tenant queue for ${tenantId}: ${error.message}`,
      );
      // Fallback to shared queue
      return this.notificationsQueue;
    }
  }

  /**
   * Queue a notification for immediate processing
   */
  async queueNotification(notification: Notification): Promise<void> {
    const tenantId = (notification as any).tenantId || 'default';
    const queue = await this.getTenantQueue(tenantId);

    await queue.add('send-notification', notification, {
      priority: 1, // Higher priority than file-ops
      attempts: 3,
      backoff: {
        type: 'exponential',
        delay: 1000,
      },
      removeOnComplete: 10,
      removeOnFail: 5,
    });

    // Update job count in Redis
    await this.updateTenantQueueJobCount(tenantId, 1);
  }

  /**
   * Queue a batch notification job for processing large subscriber lists
   */
  async queueBatchNotification(
    jobData: BatchNotificationJobData,
  ): Promise<any> {
    const queue = await this.getTenantQueue(jobData.tenantId);

    const job = await queue.add('process-batch-notification', jobData, {
      priority: 1, // Higher priority than file-ops
      attempts: 3,
      backoff: {
        type: 'exponential',
        delay: 2000,
      },
      removeOnComplete: 10,
      removeOnFail: 5,
    });

    // Update job count in Redis
    await this.updateTenantQueueJobCount(jobData.tenantId, 1);

    return job;
  }

  /**
   * Queue a campaign segment evaluation job
   */
  async queueCampaignSegmentEvaluation(
    jobData: CampaignSegmentEvaluationJobData,
  ): Promise<any> {
    // FIXED: Use tenant-specific queue for campaign jobs to prevent blocking
    const queue = await this.getTenantQueue(jobData.tenantId);
    
    const job = await queue.add(
      'evaluate-campaign-segment',
      jobData,
      {
        priority: 2, // Highest priority
        attempts: 3,
        backoff: {
          type: 'exponential',
          delay: 2000,
        },
        removeOnComplete: 10,
        removeOnFail: 5,
      },
    );

    // Update job count in Redis for tenant tracking
    await this.updateTenantQueueJobCount(jobData.tenantId, 1);

    this.logger.log(`Queued campaign segment evaluation for tenant ${jobData.tenantId} using tenant-specific queue`);
    return job;
  }

  /**
   * Queue a campaign delivery job for a batch of subscribers
   */
  async queueCampaignDelivery(jobData: CampaignJobData): Promise<any> {
    // FIXED: Use tenant-specific queue for campaign jobs to prevent blocking
    const queue = await this.getTenantQueue(jobData.tenantId);
    
    const job = await queue.add(
      'deliver-campaign-batch',
      jobData,
      {
        priority: 1,
        attempts: 3,
        backoff: {
          type: 'exponential',
          delay: 1000,
        },
        // FIXED: Keep jobs longer for proper completion tracking
        removeOnComplete: 100, // Increased from 10 to 100
        removeOnFail: 50,      // Increased from 5 to 50
      },
    );

    // Update job count in Redis for tenant tracking
    await this.updateTenantQueueJobCount(jobData.tenantId, 1);

    this.logger.log(`Queued campaign delivery for tenant ${jobData.tenantId} using tenant-specific queue`);
    return job;
  }

  /**
   * Queue multiple campaign delivery jobs in bulk for better Redis performance
   */
  async queueCampaignDeliveryBulk(jobDataArray: CampaignJobData[]): Promise<any[]> {
    if (jobDataArray.length === 0) {
      return [];
    }

    // Group jobs by tenant and use tenant-specific queues
    const jobsByTenant = new Map<string, CampaignJobData[]>();
    
    // Group jobs by tenant
    for (const jobData of jobDataArray) {
      const tenantJobs = jobsByTenant.get(jobData.tenantId) || [];
      tenantJobs.push(jobData);
      jobsByTenant.set(jobData.tenantId, tenantJobs);
    }

    const allJobs: any[] = [];

    // Process each tenant's jobs separately
    for (const [tenantId, tenantJobData] of jobsByTenant) {
      try {
        const queue = await this.getTenantQueue(tenantId);
        
        // Prepare bulk job data for this tenant
        const bulkJobs = tenantJobData.map(jobData => ({
          name: 'deliver-campaign-batch',
          data: jobData,
          opts: {
            priority: 1,
            attempts: 3,
            backoff: {
              type: 'exponential',
              delay: 1000,
            },
            // Keep jobs longer for proper completion tracking
            removeOnComplete: 100, // Increased from 10 to 100
            removeOnFail: 50,      // Increased from 5 to 50
          },
        }));

        // Use addBulk for better Redis performance
        const tenantJobs = await queue.addBulk(bulkJobs);
        allJobs.push(...tenantJobs);

        // Update job count for this tenant
        await this.updateTenantQueueJobCount(tenantId, tenantJobData.length);
        
        this.logger.log(`Queued ${tenantJobData.length} campaign delivery jobs for tenant ${tenantId} using tenant-specific queue`);
      } catch (error) {
        this.logger.error(`Failed to queue jobs for tenant ${tenantId}:`, error);
        // Continue with other tenants
      }
    }

    return allJobs;
  }

  async scheduleNotification(
    notification: Notification,
    scheduledFor: Date,
  ): Promise<void> {
    const delay = scheduledFor.getTime() - Date.now();
    const tenantId = (notification as any).tenantId || 'default';
    const queue = await this.getTenantQueue(tenantId);

    await queue.add('send-notification', notification, {
      priority: 1,
      delay: Math.max(0, delay),
      attempts: 3,
      backoff: {
        type: 'exponential',
        delay: 1000,
      },
    });

    // Update job count in Redis
    await this.updateTenantQueueJobCount(tenantId, 1);
  }

  /**
   * Schedule a campaign
   */
  async scheduleCampaign(
    campaign: Campaign,
    scheduledFor: Date,
  ): Promise<void> {
    const delay = scheduledFor.getTime() - Date.now();

    // Use shared notifications queue for campaign jobs since processor listens to it
    await this.notificationsQueue.add(
      'activate-campaign',
      { campaignId: campaign.id, tenantId: campaign.tenantId },
      {
        priority: 2, // Highest priority
        delay: Math.max(0, delay),
        attempts: 3,
        backoff: {
          type: 'exponential',
          delay: 2000,
        },
      },
    );

    // Update job count in Redis for tenant tracking
    await this.updateTenantQueueJobCount(campaign.tenantId, 1);
  }

  /**
   * Schedule a recurring notification
   */
  async scheduleRecurringNotification(
    notification: Notification,
    cronExpression: string,
  ): Promise<void> {
    const tenantId = (notification as any).tenantId || 'default';
    const queue = await this.getTenantQueue(tenantId);

    await queue.add('send-notification', notification, {
      priority: 1,
      repeat: {
        pattern: cronExpression,
      },
      attempts: 3,
      backoff: {
        type: 'exponential',
        delay: 1000,
      },
    });

    // Update job count in Redis
    await this.updateTenantQueueJobCount(tenantId, 1);
  }

  /**
   * Update tenant queue job count using RedisService
   */
  private async updateTenantQueueJobCount(
    tenantId: string,
    increment: number = 1,
  ): Promise<void> {
    try {
      await this.redisService.updateTenantQueueJobCount(tenantId, increment);
    } catch (error) {
      this.logger.error(
        `Error updating job count for tenant ${tenantId}: ${error.message}`,
      );
    }
  }

  /**
   * Get job status from any tenant queue
   */
  async getJobStatus(
    jobId: string,
    tenantId?: string,
  ): Promise<{
    id: string;
    status: string;
    progress: number;
    result?: any;
    error?: string;
    createdAt: Date;
    processedAt?: Date;
    failedAt?: Date;
  } | null> {
    try {
      let job: any = null;

      // Try tenant-specific queue first if tenantId is provided
      if (tenantId) {
        const queue = await this.getTenantQueue(tenantId);
        job = await queue.getJob(jobId);
      }

      // If not found in tenant queue, try shared queue
      if (!job) {
        job = await this.notificationsQueue.getJob(jobId);
      }

      // If still not found, try file-ops queue
      if (!job) {
        job = await this.fileOpsQueue.getJob(jobId);
      }

      if (!job) {
        return null;
      }

      return await this.extractJobStatus(job);
    } catch (error) {
      this.logger.error(
        `Error getting job status for job ${jobId}: ${error.message}`,
      );
      return null;
    }
  }

  /**
   * Extract job status from a job object
   */
  private async extractJobStatus(job: any): Promise<{
    id: string;
    status: string;
    progress: number;
    result?: any;
    error?: string;
    createdAt: Date;
    processedAt?: Date;
    failedAt?: Date;
  }> {
    const state = await job.getState();
    let progress = 0;

    // Debug logging
    this.logger.debug(`Extracting status for job ${job.id}: raw state = ${state}, job.name = ${job.name}`);

    // For batch notifications, calculate progress from job data
    if (job.name === 'process-batch-notification' && job.data) {
      const { totalSubscribers } = job.data;
      if (job.returnvalue && totalSubscribers) {
        progress =
          job.returnvalue.progress ||
          Math.round((job.returnvalue.totalProcessed / totalSubscribers) * 100);
      }
    } else if (job.name === 'evaluate-campaign-segment' && job.data) {
      const { totalSubscribers } = job.data;
      if (job.returnvalue && totalSubscribers) {
        progress =
          job.returnvalue.progress ||
          Math.round(
            (job.returnvalue.processedSubscribers / totalSubscribers) * 100,
          );
      }
    } else {
      const jobProgress = job.progress;
      progress = typeof jobProgress === 'number' ? jobProgress : 0;
    }

    const result = {
      id: job.id,
      status: state,
      progress: Math.min(progress, 100),
      result: job.returnvalue,
      error: job.failedReason,
      createdAt: job.timestamp ? new Date(job.timestamp) : new Date(),
      processedAt: job.processedOn ? new Date(job.processedOn) : undefined,
      failedAt: job.finishedOn ? new Date(job.finishedOn) : undefined,
    };

    // Debug logging
    this.logger.debug(`Extracted status for job ${job.id}: ${JSON.stringify(result)}`);

    return result;
  }

  /**
   * Get campaign jobs by campaign ID
   */
  async getCampaignJobs(
    campaignId: string,
    limit: number = 1000,
  ): Promise<
    Array<{
      id: string;
      name: string;
      status: string;
      progress: number;
      createdAt: Date;
      data: any;
    }>
  > {
    const allJobs: Array<{
      id: string;
      name: string;
      status: string;
      progress: number;
      createdAt: Date;
      data: any;
    }> = [];

    try {
      // Get jobs from shared notifications queue
      const sharedJobs = await this.notificationsQueue.getJobs(
        ['active', 'waiting', 'delayed', 'completed', 'failed'],
        0,
        -1,
      );
      const campaignJobs = sharedJobs.filter(
        (job) => job.data && job.data.campaignId === campaignId,
      );

      for (const job of campaignJobs) {
        const status = await this.extractJobStatus(job);
        allJobs.push({
          id: status.id,
          name: job.name,
          status: status.status,
          progress: status.progress,
          createdAt: status.createdAt,
          data: job.data,
        });
      }

      // Sort by creation date (newest first) and limit results
      return allJobs
        .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
        .slice(0, limit);
    } catch (error) {
      this.logger.error(
        `Error getting campaign jobs for campaign ${campaignId}: ${error.message}`,
      );
      return [];
    }
  }

  /**
   * Get project jobs from all queues
   */
  async getProjectJobs(
    projectId: string,
    limit: number = 50,
  ): Promise<
    Array<{
      id: string;
      name: string;
      status: string;
      progress: number;
      createdAt: Date;
      data: any;
    }>
  > {
    const allJobs: Array<{
      id: string;
      name: string;
      status: string;
      progress: number;
      createdAt: Date;
      data: any;
    }> = [];

    try {
      // Get jobs from shared notifications queue
      const sharedJobs = await this.notificationsQueue.getJobs(
        ['active', 'waiting', 'delayed', 'completed', 'failed'],
        0,
        -1,
      );
      const projectJobs = sharedJobs.filter(
        (job) =>
          job.data &&
          (job.data.projectId === projectId || job.data.tenantId === projectId),
      );

      for (const job of projectJobs) {
        const status = await this.extractJobStatus(job);
        allJobs.push({
          id: status.id,
          name: job.name,
          status: status.status,
          progress: status.progress,
          createdAt: status.createdAt,
          data: job.data,
        });
      }

      // Get jobs from tenant-specific queues using RedisService
      const tenantIds = await this.redisService.getAllTenantQueueIds();
      for (const tenantId of tenantIds) {
        try {
          const queue = await this.getTenantQueue(tenantId);
          const tenantJobs = await queue.getJobs(
            ['active', 'waiting', 'delayed', 'completed', 'failed'],
            0,
            -1,
          );
          const projectTenantJobs = tenantJobs.filter(
            (job) =>
              job.data &&
              (job.data.projectId === projectId ||
                job.data.tenantId === projectId),
          );

          for (const job of projectTenantJobs) {
            const status = await this.extractJobStatus(job);
            allJobs.push({
              id: status.id,
              name: job.name,
              status: status.status,
              progress: status.progress,
              createdAt: status.createdAt,
              data: job.data,
            });
          }
        } catch (error) {
          this.logger.error(
            `Error getting jobs from tenant queue ${tenantId}: ${error.message}`,
          );
        }
      }

      // Get jobs from file-ops queue
      const fileOpsJobs = await this.fileOpsQueue.getJobs(
        ['active', 'waiting', 'delayed', 'completed', 'failed'],
        0,
        -1,
      );
      const projectFileOpsJobs = fileOpsJobs.filter(
        (job) => job.data && job.data.projectId === projectId,
      );

      for (const job of projectFileOpsJobs) {
        const status = await this.extractJobStatus(job);
        allJobs.push({
          id: status.id,
          name: job.name,
          status: status.status,
          progress: status.progress,
          createdAt: status.createdAt,
          data: job.data,
        });
      }

      // Sort by creation date (newest first) and limit results
      return allJobs
        .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
        .slice(0, limit);
    } catch (error) {
      this.logger.error(
        `Error getting project jobs for project ${projectId}: ${error.message}`,
      );
      return [];
    }
  }

  /**
   * Clean up old jobs from all queues
   */
  async cleanupOldJobs(): Promise<{
    completedRemoved: number;
    failedRemoved: number;
    waitingRemoved: number;
    totalRemoved: number;
  }> {
    let totalCompleted = 0;
    let totalFailed = 0;
    let totalWaiting = 0;

    try {
      // Clean up shared notifications queue
      const sharedCompleted = await this.cleanOldJobs(
        this.notificationsQueue,
        'completed',
        24 * 60 * 60 * 1000,
      );
      const sharedFailed = await this.cleanOldJobs(
        this.notificationsQueue,
        'failed',
        7 * 24 * 60 * 60 * 1000,
      );
      const sharedWaiting = await this.cleanOldJobs(
        this.notificationsQueue,
        'wait',
        24 * 60 * 60 * 1000,
      );

      totalCompleted += sharedCompleted.length;
      totalFailed += sharedFailed.length;
      totalWaiting += sharedWaiting.length;

      // Clean up tenant-specific queues using RedisService
      const tenantIds = await this.redisService.getAllTenantQueueIds();
      for (const tenantId of tenantIds) {
        try {
          const queue = await this.getTenantQueue(tenantId);
          const tenantCompleted = await this.cleanOldJobs(
            queue,
            'completed',
            24 * 60 * 60 * 1000,
          );
          const tenantFailed = await this.cleanOldJobs(
            queue,
            'failed',
            7 * 24 * 60 * 60 * 1000,
          );
          const tenantWaiting = await this.cleanOldJobs(
            queue,
            'wait',
            24 * 60 * 60 * 1000,
          );

          totalCompleted += tenantCompleted.length;
          totalFailed += tenantFailed.length;
          totalWaiting += tenantWaiting.length;
        } catch (error) {
          this.logger.error(
            `Error cleaning up tenant queue ${tenantId}: ${error.message}`,
          );
        }
      }

      // Clean up file-ops queue
      const fileOpsCompleted = await this.cleanOldJobs(
        this.fileOpsQueue,
        'completed',
        24 * 60 * 60 * 1000,
      );
      const fileOpsFailed = await this.cleanOldJobs(
        this.fileOpsQueue,
        'failed',
        7 * 24 * 60 * 60 * 1000,
      );
      const fileOpsWaiting = await this.cleanOldJobs(
        this.fileOpsQueue,
        'wait',
        24 * 60 * 60 * 1000,
      );

      totalCompleted += fileOpsCompleted.length;
      totalFailed += fileOpsFailed.length;
      totalWaiting += fileOpsWaiting.length;

      const totalRemoved = totalCompleted + totalFailed + totalWaiting;

      this.logger.log(
        `Queue cleanup completed: ${totalCompleted} completed, ${totalFailed} failed, ${totalWaiting} waiting jobs removed`,
      );

      return {
        completedRemoved: totalCompleted,
        failedRemoved: totalFailed,
        waitingRemoved: totalWaiting,
        totalRemoved,
      };
    } catch (error) {
      this.logger.error(`Error during queue cleanup: ${error.message}`);
      return {
        completedRemoved: 0,
        failedRemoved: 0,
        waitingRemoved: 0,
        totalRemoved: 0,
      };
    }
  }

  /**
   * Helper method to clean old jobs from a specific queue
   */
  private async cleanOldJobs(
    queue: Queue,
    type: 'completed' | 'failed' | 'wait',
    maxAge: number,
  ): Promise<any[]> {
    try {
      const jobs = await queue.getJobs([type], 0, -1);
      const oldJobs = jobs.filter((job) => {
        const jobTime = job.finishedOn || job.timestamp;
        return jobTime && Date.now() - jobTime > maxAge;
      });

      if (oldJobs.length > 0) {
        await Promise.all(oldJobs.map((job) => job.remove()));
      }

      return oldJobs;
    } catch (error) {
      this.logger.error(`Error cleaning ${type} jobs: ${error.message}`);
      return [];
    }
  }

  /**
   * Get comprehensive queue statistics with health monitoring
   */
  async getQueueStats(): Promise<{
    shared: {
      waiting: number;
      active: number;
      completed: number;
      failed: number;
      delayed: number;
    };
    tenants: {
      [tenantId: string]: {
        waiting: number;
        active: number;
        completed: number;
        failed: number;
        delayed: number;
      };
    };
    fileOps: {
      waiting: number;
      active: number;
      completed: number;
      failed: number;
      delayed: number;
    };
    totalTenantQueues: number;
    health: {
      status: 'healthy' | 'warning' | 'critical';
      issues: string[];
      recommendations: string[];
    };
  }> {
    const stats = {
      shared: { waiting: 0, active: 0, completed: 0, failed: 0, delayed: 0 },
      tenants: {} as Record<string, {
        waiting: number;
        active: number;
        completed: number;
        failed: number;
        delayed: number;
      }>,
      fileOps: { waiting: 0, active: 0, completed: 0, failed: 0, delayed: 0 },
      totalTenantQueues: 0,
      health: {
        status: 'healthy' as 'healthy' | 'warning' | 'critical',
        issues: [] as string[],
        recommendations: [] as string[],
      },
    };

    try {
      // Get shared notifications queue stats
      const sharedWaiting = await this.notificationsQueue.getWaiting();
      const sharedActive = await this.notificationsQueue.getActive();
      const sharedCompleted = await this.notificationsQueue.getCompleted();
      const sharedFailed = await this.notificationsQueue.getFailed();
      const sharedDelayed = await this.notificationsQueue.getDelayed();

      stats.shared = {
        waiting: sharedWaiting.length,
        active: sharedActive.length,
        completed: sharedCompleted.length,
        failed: sharedFailed.length,
        delayed: sharedDelayed.length,
      };

      // Get tenant-specific queue stats using RedisService
      const tenantIds = await this.redisService.getAllTenantQueueIds();
      stats.totalTenantQueues = tenantIds.length;

      for (const tenantId of tenantIds) {
        try {
          const queue = await this.getTenantQueue(tenantId);
          const tenantWaiting = await queue.getWaiting();
          const tenantActive = await queue.getActive();
          const tenantCompleted = await queue.getCompleted();
          const tenantFailed = await queue.getFailed();
          const tenantDelayed = await queue.getDelayed();

          stats.tenants[tenantId] = {
            waiting: tenantWaiting.length,
            active: tenantActive.length,
            completed: tenantCompleted.length,
            failed: tenantFailed.length,
            delayed: tenantDelayed.length,
          };
        } catch (error) {
          this.logger.error(
            `Error getting stats for tenant queue ${tenantId}: ${error.message}`,
          );
          stats.tenants[tenantId] = {
            waiting: 0,
            active: 0,
            completed: 0,
            failed: 0,
            delayed: 0,
          };
        }
      }

      // Get file-ops queue stats
      const fileOpsWaiting = await this.fileOpsQueue.getWaiting();
      const fileOpsActive = await this.fileOpsQueue.getActive();
      const fileOpsCompleted = await this.fileOpsQueue.getCompleted();
      const fileOpsFailed = await this.fileOpsQueue.getFailed();
      const fileOpsDelayed = await this.fileOpsQueue.getDelayed();

      stats.fileOps = {
        waiting: fileOpsWaiting.length,
        active: fileOpsActive.length,
        completed: fileOpsCompleted.length,
        failed: fileOpsFailed.length,
        delayed: fileOpsDelayed.length,
      };

      // FIXED: Health monitoring and recommendations
      const totalWaiting = stats.shared.waiting + Object.values(stats.tenants).reduce((sum, tenant) => sum + tenant.waiting, 0) + stats.fileOps.waiting;
      const totalActive = stats.shared.active + Object.values(stats.tenants).reduce((sum, tenant) => sum + tenant.active, 0) + stats.fileOps.active;
      const totalFailed = stats.shared.failed + Object.values(stats.tenants).reduce((sum, tenant) => sum + tenant.failed, 0) + stats.fileOps.failed;

      // Health checks
      if (totalWaiting > 1000) {
        stats.health.status = 'critical';
        stats.health.issues.push(`High queue backlog: ${totalWaiting} jobs waiting`);
        stats.health.recommendations.push('Consider scaling up queue workers or reducing job load');
      } else if (totalWaiting > 500) {
        stats.health.status = 'warning';
        stats.health.issues.push(`Moderate queue backlog: ${totalWaiting} jobs waiting`);
        stats.health.recommendations.push('Monitor queue performance and consider scaling if needed');
      }

      if (totalFailed > 100) {
        stats.health.status = 'critical';
        stats.health.issues.push(`High failure rate: ${totalFailed} failed jobs`);
        stats.health.recommendations.push('Investigate job failures and fix underlying issues');
      } else if (totalFailed > 50) {
        stats.health.status = 'warning';
        stats.health.issues.push(`Moderate failure rate: ${totalFailed} failed jobs`);
        stats.health.recommendations.push('Review failed jobs and address common failure patterns');
      }

      if (totalActive > 50) {
        stats.health.status = 'warning';
        stats.health.issues.push(`High active jobs: ${totalActive} jobs currently processing`);
        stats.health.recommendations.push('Monitor job processing times and consider optimizing job logic');
      }

      if (stats.totalTenantQueues > this.MAX_TENANT_QUEUES) {
        stats.health.status = 'warning';
        stats.health.issues.push(`Too many tenant queues: ${stats.totalTenantQueues} (max: ${this.MAX_TENANT_QUEUES})`);
        stats.health.recommendations.push('Consider cleaning up inactive tenant queues');
      }

    } catch (error) {
      this.logger.error(`Error getting queue stats: ${error.message}`);
      stats.health.status = 'critical';
      stats.health.issues.push(`Failed to get queue statistics: ${error.message}`);
      stats.health.recommendations.push('Check Redis connection and queue service health');
    }

    return stats;
  }

  /**
   * FIXED: Monitor queue health and trigger automatic recovery
   */
  async monitorQueueHealth(): Promise<{
    status: 'healthy' | 'warning' | 'critical';
    actions: string[];
    issues: string[];
  }> {
    const stats = await this.getQueueStats();
    const actions: string[] = [];
    const issues: string[] = [];

    // Automatic recovery actions
    if (stats.health.status === 'critical') {
      this.logger.warn('Queue health is critical, initiating recovery actions');

      // Clean up old jobs to free up memory
      try {
        const cleanupResult = await this.cleanupOldJobs();
        actions.push(`Cleaned up ${cleanupResult.totalRemoved} old jobs`);
        this.logger.log(`Queue cleanup completed: ${cleanupResult.totalRemoved} jobs removed`);
      } catch (error) {
        issues.push(`Failed to cleanup old jobs: ${error.message}`);
      }

      // Clean up inactive tenant queues
      try {
        const cleanedCount = await this.redisService.cleanupInactiveTenantQueues(12, 10); // More aggressive cleanup
        if (cleanedCount > 0) {
          actions.push(`Cleaned up ${cleanedCount} inactive tenant queues`);
          this.logger.log(`Tenant queue cleanup completed: ${cleanedCount} queues removed`);
        }
      } catch (error) {
        issues.push(`Failed to cleanup tenant queues: ${error.message}`);
      }
    }

    return {
      status: stats.health.status,
      actions,
      issues: [...stats.health.issues, ...issues],
    };
  }

  /**
   * Start periodic cleanup of inactive tenant queues
   */
  private startQueueCleanup(): void {
    this.cleanupTimer = setInterval(async () => {
      await this.cleanupInactiveTenantQueues();
    }, this.QUEUE_CLEANUP_INTERVAL);
  }

  /**
   * FIXED: Start queue health monitoring
   */
  private startQueueHealthMonitoring(): void {
    // Monitor queue health every 5 minutes
    this.healthMonitoringTimer = setInterval(async () => {
      try {
        const healthResult = await this.monitorQueueHealth();
        if (healthResult.status !== 'healthy') {
          this.logger.warn(`Queue health check: ${healthResult.status}`, {
            actions: healthResult.actions,
            issues: healthResult.issues,
          });
        }
      } catch (error) {
        this.logger.error('Error in queue health monitoring:', error);
      }
    }, 5 * 60 * 1000); // Every 5 minutes
  }

  /**
   * Clean up inactive tenant queues to free memory using RedisService
   */
  private async cleanupInactiveTenantQueues(): Promise<void> {
    try {
      const cleanedCount = await this.redisService.cleanupInactiveTenantQueues(
        24,
        5,
      );
      if (cleanedCount > 0) {
        this.logger.log(`Cleaned up ${cleanedCount} inactive tenant queues`);
      }
    } catch (error) {
      this.logger.error(`Error during tenant queue cleanup: ${error.message}`);
    }
  }

  /**
   * Get tenant-specific queue statistics
   */
  async getTenantQueueStats(tenantId: string): Promise<{
    waiting: number;
    active: number;
    completed: number;
    failed: number;
    delayed: number;
    exists: boolean;
  }> {
    try {
      const exists = await this.redisService.tenantQueueExists(tenantId);
      
      if (!exists) {
        return {
          waiting: 0,
          active: 0,
          completed: 0,
          failed: 0,
          delayed: 0,
          exists: false,
        };
      }

      const queue = await this.getTenantQueue(tenantId);
      
      const [waiting, active, completed, failed, delayed] = await Promise.all([
        queue.getWaiting(),
        queue.getActive(),
        queue.getCompleted(),
        queue.getFailed(),
        queue.getDelayed(),
      ]);

      return {
        waiting: waiting.length,
        active: active.length,
        completed: completed.length,
        failed: failed.length,
        delayed: delayed.length,
        exists: true,
      };
    } catch (error) {
      this.logger.error(`Error getting tenant queue stats for ${tenantId}:`, error);
      return {
        waiting: 0,
        active: 0,
        completed: 0,
        failed: 0,
        delayed: 0,
        exists: false,
      };
    }
  }

  /**
   * Get all active tenant queue IDs
   */
  async getActiveTenantQueueIds(): Promise<string[]> {
    try {
      return await this.redisService.getAllTenantQueueIds();
    } catch (error) {
      this.logger.error('Error getting active tenant queue IDs:', error);
      return [];
    }
  }

  /**
   * Cleanup on module destroy
   */
  async onModuleDestroy(): Promise<void> {
    if (this.cleanupTimer) {
      clearInterval(this.cleanupTimer);
    }
    if (this.healthMonitoringTimer) {
      clearInterval(this.healthMonitoringTimer);
    }
  }
}
