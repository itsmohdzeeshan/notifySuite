import { Injectable, Logger } from '@nestjs/common';
import { Queue, Worker } from 'bullmq';
import { RedisService } from '../redis/redis.service';
import { CampaignService } from '../campaign/campaign.service';
import { SubscriberService } from '../subscriber/subscriber.service';
import { ProjectService } from '../project/project.service';
import { FirebaseService } from '../firebase/firebase.service';
import { WebPushService } from '../web-push/web-push.service';
import { UsageService } from '../usage/services/usage.service';
import { TenantSubscriptionService } from '../tenant-subscription/tenant-subscription.service';
import { SubscriptionPlan } from '../tenant-subscription/tenant-subscription.entity';

interface TenantQueueConfig {
  tenantId: string;
  concurrency: number;
  maxJobs: number;
  priority: 'high' | 'normal' | 'low';
}

@Injectable()
export class TenantQueueManagerService {
  private readonly logger = new Logger(TenantQueueManagerService.name);
  private readonly tenantWorkers = new Map<string, Worker>();
  private readonly tenantQueues = new Map<string, Queue>();
  private readonly tenantConfigs = new Map<string, TenantQueueConfig>();

  constructor(
    private readonly redisService: RedisService,
    private readonly campaignService: CampaignService,
    private readonly subscriberService: SubscriberService,
    private readonly projectService: ProjectService,
    private readonly firebaseService: FirebaseService,
    private readonly webPushService: WebPushService,
    private readonly usageService: UsageService,
    private readonly tenantSubscriptionService: TenantSubscriptionService,
  ) {}

  /**
   * Create or get tenant-specific queue with proper isolation
   */
  async getTenantQueue(tenantId: string): Promise<Queue> {
    // Return existing queue if available
    if (this.tenantQueues.has(tenantId)) {
      return this.tenantQueues.get(tenantId)!;
    }

    // Create new tenant queue
    const queue = await this.createTenantQueue(tenantId);
    this.tenantQueues.set(tenantId, queue);
    
    // Create worker for this tenant
    await this.createTenantWorker(tenantId, queue);

    return queue;
  }

  /**
   * Create tenant-specific queue with proper configuration
   */
  private async createTenantQueue(tenantId: string): Promise<Queue> {
    const queueName = `notifications-${tenantId}`;
    const redisClient = this.redisService.getClient();

    const queue = new Queue(queueName, {
      connection: {
        host: redisClient.options.host!,
        port: redisClient.options.port!,
        password: redisClient.options.password!,
        db: redisClient.options.db!,
        ...(redisClient.options.tls && { tls: redisClient.options.tls }),
      },
      defaultJobOptions: {
        removeOnComplete: 50,
        removeOnFail: 20,
        attempts: 3,
        backoff: {
          type: 'exponential',
          delay: 1000,
        },
      },
    });

    this.logger.log(`Created isolated queue for tenant ${tenantId}`);
    return queue;
  }

  /**
   * Create tenant-specific worker with proper concurrency
   */
  private async createTenantWorker(tenantId: string, queue: Queue): Promise<void> {
    const redisClient = this.redisService.getClient();
    
    // Determine concurrency and rate limits based on tenant subscription tier
    const concurrency = await this.getTenantConcurrency(tenantId);
    const rateLimit = await this.getTenantRateLimit(tenantId);

    const worker = new Worker(
      queue.name,
      async (job) => {
        this.logger.log(`Processing job ${job.name} for tenant ${tenantId}`);
        
        switch (job.name) {
          case 'deliver-campaign-batch':
            return await this.handleCampaignDelivery(job, tenantId);
          case 'send-notification':
            return await this.handleNotification(job, tenantId);
          case 'evaluate-campaign-segment':
            return await this.handleCampaignSegmentEvaluation(job, tenantId);
          default:
            this.logger.warn(`Unknown job type: ${job.name} for tenant ${tenantId}`);
            return { success: false, error: 'Unknown job type' };
        }
      },
      {
        connection: {
          host: redisClient.options.host!,
          port: redisClient.options.port!,
          password: redisClient.options.password!,
          db: redisClient.options.db!,
          ...(redisClient.options.tls && { tls: redisClient.options.tls }),
        },
        concurrency, // Tenant-specific concurrency
        // TENANT-SPECIFIC rate limiting
        limiter: {
          max: rateLimit,
          duration: 1000, // Per second
        },
        // TENANT-SPECIFIC worker settings for better job handling
        lockDuration: 60000, // 60 seconds lock duration
        stalledInterval: 30000, // Check for stalled jobs every 30 seconds
      }
    );

    // Error handling
    worker.on('error', (error) => {
      this.logger.error(`Worker error for tenant ${tenantId}:`, error);
    });

    worker.on('failed', (job, error) => {
      this.logger.error(`Job failed for tenant ${tenantId}:`, error);
    });

    worker.on('completed', (job) => {
      this.logger.debug(`Job completed for tenant ${tenantId}: ${job.id}`);
    });

    this.tenantWorkers.set(tenantId, worker);
    this.logger.log(`Created worker for tenant ${tenantId} with concurrency ${concurrency} and rate limit ${rateLimit}/sec`);
  }

  /**
   * Get tenant-specific concurrency based on subscription tier
   */
  private async getTenantConcurrency(tenantId: string): Promise<number> {
    try {
      const subscription = await this.tenantSubscriptionService.getCurrentSubscription(tenantId);
      
      if (!subscription || subscription.status !== 'active') {
        // Default to free tier if no active subscription
        return this.getConcurrencyForPlan(SubscriptionPlan.FREE);
      }

      return this.getConcurrencyForPlan(subscription.plan);
    } catch (error) {
      this.logger.warn(`Failed to get subscription for tenant ${tenantId}, using free tier defaults: ${error instanceof Error ? error.message : String(error)}`);
      return this.getConcurrencyForPlan(SubscriptionPlan.FREE);
    }
  }

  /**
   * Get concurrency limit based on subscription plan
   */
  private getConcurrencyForPlan(plan: SubscriptionPlan): number {
    const concurrencyLimits = {
      [SubscriptionPlan.FREE]: 2,           // Free tier: 2 concurrent jobs
      [SubscriptionPlan.BASIC]: 5,          // Basic tier: 5 concurrent jobs
      [SubscriptionPlan.PROFESSIONAL]: 10,  // Professional tier: 10 concurrent jobs
      [SubscriptionPlan.ENTERPRISE]: 20,    // Enterprise tier: 20 concurrent jobs
    };

    return concurrencyLimits[plan] || concurrencyLimits[SubscriptionPlan.FREE];
  }

  /**
   * Get tenant-specific rate limit based on subscription tier
   */
  private async getTenantRateLimit(tenantId: string): Promise<number> {
    try {
      const subscription = await this.tenantSubscriptionService.getCurrentSubscription(tenantId);
      
      if (!subscription || subscription.status !== 'active') {
        // Default to free tier if no active subscription
        return this.getRateLimitForPlan(SubscriptionPlan.FREE);
      }

      return this.getRateLimitForPlan(subscription.plan);
    } catch (error) {
      this.logger.warn(`Failed to get subscription for tenant ${tenantId}, using free tier defaults: ${error instanceof Error ? error.message : String(error)}`);
      return this.getRateLimitForPlan(SubscriptionPlan.FREE);
    }
  }

  /**
   * Get rate limit based on subscription plan (jobs per second)
   */
  private getRateLimitForPlan(plan: SubscriptionPlan): number {
    const rateLimits = {
      [SubscriptionPlan.FREE]: 50,           // Free tier: 50 jobs per second
      [SubscriptionPlan.BASIC]: 100,         // Basic tier: 100 jobs per second
      [SubscriptionPlan.PROFESSIONAL]: 200,  // Professional tier: 200 jobs per second
      [SubscriptionPlan.ENTERPRISE]: 500,    // Enterprise tier: 500 jobs per second
    };

    return rateLimits[plan] || rateLimits[SubscriptionPlan.FREE];
  }

  /**
   * Handle campaign delivery for specific tenant
   */
  private async handleCampaignDelivery(job: any, tenantId: string): Promise<any> {
    // Implementation similar to existing but tenant-isolated
    this.logger.log(`Processing campaign delivery for tenant ${tenantId}`);
    
    // Add your campaign delivery logic here
    
    return {
      success: true,
      tenantId,
      processedAt: new Date(),
    };
  }

  /**
   * Handle notification for specific tenant
   */
  private async handleNotification(job: any, tenantId: string): Promise<any> {
    this.logger.log(`Processing notification for tenant ${tenantId}`);
    
    // Add your notification logic here
    
    return {
      success: true,
      tenantId,
      processedAt: new Date(),
    };
  }

  /**
   * Handle campaign segment evaluation for specific tenant
   */
  private async handleCampaignSegmentEvaluation(job: any, tenantId: string): Promise<any> {
    this.logger.log(`Processing campaign segment evaluation for tenant ${tenantId}`);
    
    // Add your segment evaluation logic here
    
    return {
      success: true,
      tenantId,
      processedAt: new Date(),
    };
  }

  /**
   * Get tenant queue statistics
   */
  async getTenantQueueStats(tenantId: string): Promise<{
    waiting: number;
    active: number;
    completed: number;
    failed: number;
    delayed: number;
  }> {
    const queue = this.tenantQueues.get(tenantId);
    if (!queue) {
      return { waiting: 0, active: 0, completed: 0, failed: 0, delayed: 0 };
    }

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
   * Cleanup tenant resources
   */
  async cleanupTenant(tenantId: string): Promise<void> {
    const worker = this.tenantWorkers.get(tenantId);
    if (worker) {
      await worker.close();
      this.tenantWorkers.delete(tenantId);
    }

    const queue = this.tenantQueues.get(tenantId);
    if (queue) {
      await queue.close();
      this.tenantQueues.delete(tenantId);
    }

    this.logger.log(`Cleaned up resources for tenant ${tenantId}`);
  }

  /**
   * Get all active tenant IDs
   */
  getActiveTenants(): string[] {
    return Array.from(this.tenantQueues.keys());
  }

  /**
   * Update tenant concurrency when subscription changes
   */
  async updateTenantConcurrency(tenantId: string): Promise<void> {
    const worker = this.tenantWorkers.get(tenantId);
    if (!worker) {
      this.logger.warn(`No worker found for tenant ${tenantId} to update concurrency`);
      return;
    }

    try {
      const newConcurrency = await this.getTenantConcurrency(tenantId);
      const newRateLimit = await this.getTenantRateLimit(tenantId);
      
      // Close existing worker
      await worker.close();
      this.tenantWorkers.delete(tenantId);
      
      // Get the queue and recreate worker with new settings
      const queue = this.tenantQueues.get(tenantId);
      if (queue) {
        await this.createTenantWorker(tenantId, queue);
        this.logger.log(`Updated concurrency for tenant ${tenantId} to ${newConcurrency} and rate limit to ${newRateLimit}/sec`);
      }
    } catch (error) {
      this.logger.error(`Failed to update concurrency for tenant ${tenantId}: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  /**
   * Get tenant queue configuration
   */
  async getTenantQueueConfig(tenantId: string): Promise<{
    concurrency: number;
    rateLimit: number;
    plan: SubscriptionPlan;
  } | null> {
    try {
      const subscription = await this.tenantSubscriptionService.getCurrentSubscription(tenantId);
      const plan = subscription?.plan || SubscriptionPlan.FREE;
      
      return {
        concurrency: this.getConcurrencyForPlan(plan),
        rateLimit: this.getRateLimitForPlan(plan),
        plan,
      };
    } catch (error) {
      this.logger.warn(`Failed to get queue config for tenant ${tenantId}: ${error instanceof Error ? error.message : String(error)}`);
      return null;
    }
  }
}
