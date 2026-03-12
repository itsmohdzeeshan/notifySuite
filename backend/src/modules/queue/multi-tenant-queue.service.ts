import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bull';
import { Queue, Job } from 'bullmq';
import { RedisService } from '../redis/redis.service';
import { ConfigService } from '@nestjs/config';

export interface MultiTenantJobData {
  tenantId: string;
  jobType: string;
  payload: any;
  priority?: number;
  delay?: number;
  attempts?: number;
  backoff?: {
    type: 'exponential' | 'fixed';
    delay: number;
  };
}

export interface TenantQueueConfig {
  maxConcurrency: number;
  maxJobsPerTenant: number;
  cleanupInterval: number;
  maxTenantQueues: number;
}

@Injectable()
export class MultiTenantQueueService implements OnModuleDestroy {
  private readonly logger = new Logger(MultiTenantQueueService.name);
  private readonly tenantQueues = new Map<string, Queue>();
  private readonly tenantQueueConfig: TenantQueueConfig;
  private readonly cleanupTimer: NodeJS.Timeout;
  private readonly healthCheckTimer: NodeJS.Timeout;

  constructor(
    @InjectQueue('notifications') private sharedQueue: Queue,
    private redisService: RedisService,
    private configService: ConfigService,
  ) {
    this.tenantQueueConfig = {
      maxConcurrency: 10,
      maxJobsPerTenant: 1000,
      cleanupInterval: 30 * 60 * 1000, // 30 minutes
      maxTenantQueues: 50,
    };

    // Start cleanup timer
    this.cleanupTimer = setInterval(
      () => this.cleanupInactiveQueues(),
      this.tenantQueueConfig.cleanupInterval,
    );

    // Start health check timer
    this.healthCheckTimer = setInterval(
      () => this.healthCheck(),
      5 * 60 * 1000, // 5 minutes
    );
  }

  /**
   * Get or create a tenant-specific queue
   */
  private async getTenantQueue(tenantId: string): Promise<Queue> {
    // Check if queue exists in memory
    if (this.tenantQueues.has(tenantId)) {
      return this.tenantQueues.get(tenantId)!;
    }

    // Check if we've reached the maximum number of tenant queues
    if (this.tenantQueues.size >= this.tenantQueueConfig.maxTenantQueues) {
      this.logger.warn(
        `Maximum tenant queues reached (${this.tenantQueueConfig.maxTenantQueues}). Using shared queue for tenant ${tenantId}`,
      );
      return this.sharedQueue;
    }

    // Check if tenant queue exists in Redis
    const exists = await this.redisService.tenantQueueExists(tenantId);
    
    if (exists) {
      // Queue exists, create Queue instance
      const queue = await this.createQueueInstance(tenantId);
      this.tenantQueues.set(tenantId, queue);
      await this.redisService.updateTenantQueueLastAccessed(tenantId);
      return queue;
    }

    // Create new tenant-specific queue
    const queue = await this.createQueueInstance(tenantId);
    this.tenantQueues.set(tenantId, queue);
    
    // Store tenant queue info
    await this.redisService.createTenantQueue(tenantId, `notifications-${tenantId}`);
    
    this.logger.log(
      `Created tenant-specific queue for tenant ${tenantId}. Total tenant queues: ${this.tenantQueues.size}`,
    );

    return queue;
  }

  /**
   * Create a new Queue instance for a tenant
   */
  private async createQueueInstance(tenantId: string): Promise<Queue> {
    const queueName = `notifications-${tenantId}`;
    const redisClient = this.redisService.getClient();

    return new Queue(queueName, {
      connection: {
        host: redisClient.options.host,
        port: redisClient.options.port,
        password: redisClient.options.password,
        db: redisClient.options.db,
        ...(redisClient.options.tls && { 
          tls: {
            rejectUnauthorized: false,
            servername: redisClient.options.host
          }
        }),
      },
      defaultJobOptions: {
        removeOnComplete: true,
        removeOnFail: true,
        attempts: 3,
        backoff: {
          type: 'exponential',
          delay: 1000,
        },
      },
      // Add rate limiting per tenant
    //   limiter: {
    //     max: 1000, // Max 1000 jobs per duration
    //     duration: 1000, // Per second
    //     groupKey: 'tenant', // Rate limit per tenant
    //   },
    });
  }

  /**
   * Add a job to a tenant-specific queue
   */
  async addJob(jobData: MultiTenantJobData): Promise<Job> {
    const { tenantId, jobType, payload, priority = 1, delay, attempts, backoff } = jobData;
    
    const queue = await this.getTenantQueue(tenantId);
    
    const jobOptions: any = {
      priority,
      attempts: attempts || 3,
      backoff: backoff || {
        type: 'exponential',
        delay: 1000,
      },
      removeOnComplete: 10,
      removeOnFail: 5,
      // Add tenant metadata
      jobId: `${tenantId}-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
    };

    if (delay) {
      jobOptions.delay = delay;
    }

    const job = await queue.add(jobType, {
      ...payload,
      tenantId,
      _tenantId: tenantId, // For rate limiting
    }, jobOptions);

    // Update job count in Redis
    await this.redisService.updateTenantQueueJobCount(tenantId, 1);

    this.logger.log(`Added job ${jobType} to tenant ${tenantId} queue`);
    return job;
  }

  /**
   * Add multiple jobs in bulk for better performance
   */
  async addJobsBulk(jobsData: MultiTenantJobData[]): Promise<Job[]> {
    if (jobsData.length === 0) {
      return [];
    }

    // Group jobs by tenant
    const jobsByTenant = new Map<string, MultiTenantJobData[]>();
    
    for (const jobData of jobsData) {
      const tenantJobs = jobsByTenant.get(jobData.tenantId) || [];
      tenantJobs.push(jobData);
      jobsByTenant.set(jobData.tenantId, tenantJobs);
    }

    const allJobs: Job[] = [];

    // Process each tenant's jobs separately
    for (const [tenantId, tenantJobData] of jobsByTenant) {
      try {
        const queue = await this.getTenantQueue(tenantId);
        
        // Prepare bulk job data for this tenant
        const bulkJobs = tenantJobData.map(jobData => ({
          name: jobData.jobType,
          data: {
            ...jobData.payload,
            tenantId,
            _tenantId: tenantId,
          },
          opts: {
            priority: jobData.priority || 1,
            attempts: jobData.attempts || 3,
            backoff: jobData.backoff || {
              type: 'exponential',
              delay: 1000,
            },
            removeOnComplete: 10,
            removeOnFail: 5,
            delay: jobData.delay,
            jobId: `${tenantId}-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
          },
        }));

        // Use addBulk for better Redis performance
        const tenantJobs = await queue.addBulk(bulkJobs);
        allJobs.push(...tenantJobs);

        // Update job count for this tenant
        await this.redisService.updateTenantQueueJobCount(tenantId, tenantJobData.length);
        
        this.logger.log(`Added ${tenantJobData.length} jobs to tenant ${tenantId} queue`);
      } catch (error) {
        this.logger.error(`Failed to add jobs for tenant ${tenantId}:`, error);
        // Continue with other tenants
      }
    }

    return allJobs;
  }

  /**
   * Get queue statistics for a tenant
   */
  async getTenantQueueStats(tenantId: string): Promise<{
    waiting: number;
    active: number;
    completed: number;
    failed: number;
    delayed: number;
  }> {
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
    };
  }

  /**
   * Get all tenant queue statistics
   */
  async getAllTenantQueueStats(): Promise<Map<string, any>> {
    const stats = new Map<string, any>();
    const tenantIds = await this.redisService.getAllTenantQueueIds();

    for (const tenantId of tenantIds) {
      try {
        const tenantStats = await this.getTenantQueueStats(tenantId);
        const queueInfo = await this.redisService.getTenantQueueInfo(tenantId);
        
        stats.set(tenantId, {
          ...tenantStats,
          queueInfo,
        });
      } catch (error) {
        this.logger.error(`Failed to get stats for tenant ${tenantId}:`, error);
      }
    }

    return stats;
  }

  /**
   * Clean up inactive tenant queues
   */
  private async cleanupInactiveQueues(): Promise<void> {
    try {
      const inactiveTenants = await this.redisService.getInactiveTenantQueues(24); // 24 hours

      for (const tenantId of inactiveTenants) {
        // Remove from memory
        const queue = this.tenantQueues.get(tenantId);
        if (queue) {
          await queue.close();
          this.tenantQueues.delete(tenantId);
        }

        // Remove from Redis
        await this.redisService.deleteTenantQueue(tenantId);
        
        this.logger.log(`Cleaned up inactive queue for tenant ${tenantId}`);
      }
    } catch (error) {
      this.logger.error('Failed to cleanup inactive queues:', error);
    }
  }

  /**
   * Health check for all tenant queues
   */
  private async healthCheck(): Promise<void> {
    try {
      const stats = await this.getAllTenantQueueStats();
      let totalJobs = 0;

      for (const [tenantId, tenantStats] of stats) {
        totalJobs += tenantStats.waiting + tenantStats.active + tenantStats.delayed;
      }

      this.logger.log(`Health check: ${this.tenantQueues.size} active tenant queues, ${totalJobs} total jobs`);
    } catch (error) {
      this.logger.error('Health check failed:', error);
    }
  }

  /**
   * Get all active tenant queue names
   */
  async getActiveTenantQueueNames(): Promise<string[]> {
    return Array.from(this.tenantQueues.keys());
  }

  /**
   * Close a specific tenant queue
   */
  async closeTenantQueue(tenantId: string): Promise<void> {
    const queue = this.tenantQueues.get(tenantId);
    if (queue) {
      await queue.close();
      this.tenantQueues.delete(tenantId);
      await this.redisService.deleteTenantQueue(tenantId);
      this.logger.log(`Closed queue for tenant ${tenantId}`);
    }
  }

  /**
   * Cleanup on module destroy
   */
  async onModuleDestroy(): Promise<void> {
    // Clear timers
    if (this.cleanupTimer) {
      clearInterval(this.cleanupTimer);
    }
    if (this.healthCheckTimer) {
      clearInterval(this.healthCheckTimer);
    }

    // Close all tenant queues
    for (const [tenantId, queue] of this.tenantQueues) {
      try {
        await queue.close();
        this.logger.log(`Closed queue for tenant ${tenantId}`);
      } catch (error) {
        this.logger.error(`Failed to close queue for tenant ${tenantId}:`, error);
      }
    }

    this.tenantQueues.clear();
  }
}