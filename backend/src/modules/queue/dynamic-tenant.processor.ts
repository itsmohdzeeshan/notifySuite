import { Injectable, Logger, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { Processor } from '@nestjs/bull';
import { Job, Worker } from 'bullmq';
import { CampaignService, CampaignJobData } from '../campaign/campaign.service';
import { SubscriberService } from '../subscriber/subscriber.service';
import { FirebaseService } from '../firebase/firebase.service';
import { WebPushService } from '../web-push/web-push.service';
import { ProjectService } from '../project/project.service';
import { CampaignEventType } from '../campaign/entities/campaign-event.entity';
import { SubscriberTokenType } from '../subscriber/entities/subscriber-token.entity';
import { UsageService } from '../usage/services/usage.service';
import { MultiTenantQueueService } from './multi-tenant-queue.service';
import { RedisService } from '../redis/redis.service';

@Injectable()
@Processor('notifications') // Listen to shared queue only (for fallback)
export class DynamicTenantProcessor implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(DynamicTenantProcessor.name);
  private tenantWorkers = new Map<string, Worker>();
  private workerCheckInterval: NodeJS.Timeout;

  constructor(
    private readonly campaignService: CampaignService,
    private readonly subscriberService: SubscriberService,
    private readonly firebaseService: FirebaseService,
    private readonly webPushService: WebPushService,
    private readonly projectService: ProjectService,
    private readonly usageService: UsageService,
    private readonly multiTenantQueueService: MultiTenantQueueService,
    private readonly redisService: RedisService,
  ) {}

  async onModuleInit() {
    this.logger.log('DynamicTenantProcessor initialized - creating dynamic workers for tenant queues');
    
    // Start checking for tenant-specific queues and create workers for them
    this.workerCheckInterval = setInterval(() => {
      this.checkAndCreateTenantWorkers();
    }, 10000); // Check every 10 seconds
  }

  async onModuleDestroy() {
    this.logger.log('DynamicTenantProcessor destroyed');
    
    if (this.workerCheckInterval) {
      clearInterval(this.workerCheckInterval);
    }

    // Close all tenant workers gracefully
    const workerClosePromises = Array.from(this.tenantWorkers.entries()).map(async ([tenantId, worker]) => {
      try {
        await worker.close();
        this.logger.log(`Closed worker for tenant ${tenantId}`);
      } catch (error) {
        this.logger.warn(`Failed to close worker for tenant ${tenantId}:`, error.message);
        // Don't throw during shutdown
      }
    });

    try {
      await Promise.allSettled(workerClosePromises);
    } catch (error) {
      this.logger.warn('Error during worker cleanup:', error.message);
    }

    this.tenantWorkers.clear();
  }

  /**
   * Check for tenant-specific queues and create workers for them
   */
  private async checkAndCreateTenantWorkers() {
    try {
      const tenantIds = await this.redisService.getAllTenantQueueIds();
      this.logger.debug(`Found ${tenantIds.length} tenant queues to check: ${tenantIds.join(', ')}`);
      
      for (const tenantId of tenantIds) {
        this.logger.debug(`Checking tenant ${tenantId}, has worker: ${this.tenantWorkers.has(tenantId)}`);
        if (!this.tenantWorkers.has(tenantId)) {
          this.logger.debug(`Creating worker for tenant ${tenantId}`);
          await this.createTenantWorker(tenantId);
        }
      }

      // Remove workers for tenants that no longer have queues
      for (const [tenantId, worker] of this.tenantWorkers) {
        if (!tenantIds.includes(tenantId)) {
          await worker.close();
          this.tenantWorkers.delete(tenantId);
          this.logger.log(`Removed worker for inactive tenant ${tenantId}`);
        }
      }
    } catch (error) {
      this.logger.error('Failed to check tenant workers:', error.message, error.stack);
    }
  }

  /**
   * Create a worker for a specific tenant queue
   */
  private async createTenantWorker(tenantId: string) {
    try {
      this.logger.debug(`Starting worker creation for tenant ${tenantId}`);
      const queueName = `notifications-${tenantId}`;
      const redisClient = this.redisService.getClient();

      this.logger.debug(`Redis status for tenant ${tenantId}: ${redisClient.status}`);

      // Check if Redis connection is ready
      if (redisClient.status !== 'ready') {
        this.logger.warn(`Redis not ready for tenant ${tenantId}, skipping worker creation`);
        return;
      }

      this.logger.debug(`Creating BullMQ Worker for queue ${queueName}`);
      const worker = new Worker(
        queueName,
        async (job) => {
          this.logger.log(`Processing job ${job.name} for tenant ${tenantId}`);
          
          switch (job.name) {
            case 'deliver-campaign-batch':
              return await this.handleCampaignDelivery(job);
            case 'send-notification':
              return await this.handleNotification(job);
            case 'evaluate-campaign-segment':
              return await this.handleCampaignSegmentEvaluation(job);
            default:
              this.logger.warn(`Unknown job type: ${job.name} for tenant ${tenantId}`);
              return { success: false, error: 'Unknown job type' };
          }
        },
        {
          connection: {
            host: redisClient.options.host,
            port: redisClient.options.port,
            password: redisClient.options.password,
            db: redisClient.options.db,
            ...(redisClient.options.tls && { tls: redisClient.options.tls }),
          },
          concurrency: 5, // Increased for better tenant throughput
        }
      );

      // Add error handling for the worker
      worker.on('error', (error) => {
        this.logger.error(`Worker error for tenant ${tenantId}:`, error);
      });

      worker.on('failed', (job, error) => {
        this.logger.error(`Job failed for tenant ${tenantId}, job ${job?.id || 'unknown'}:`, error);
      });

      this.tenantWorkers.set(tenantId, worker);
      this.logger.log(`Successfully created worker for tenant ${tenantId}`);
    } catch (error) {
      this.logger.error(`Failed to create worker for tenant ${tenantId}:`, error.message, error.stack);
    }
  }

  /**
   * Handle campaign delivery job (called by dynamic workers)
   */
  private async handleCampaignDelivery(job: Job<CampaignJobData>) {
    const tenantId = job.data.tenantId;
    const campaignId = job.data.campaignId;
    
    this.logger.log(
      `Processing campaign delivery for tenant ${tenantId}, campaign ${campaignId}, ${job.data.subscriberIds.length} subscribers from tenant-specific queue`,
    );

    let successCount = 0;
    let failureCount = 0;

    try {
      // Get campaign details
      const campaign = await this.campaignService.findOne(campaignId, tenantId);
      if (!campaign) {
        throw new Error(`Campaign ${campaignId} not found`);
      }

      // Get project configuration
      const project = await this.projectService.findOne(campaign.projectId, { tenant_id: tenantId } as any);
      if (!project) {
        throw new Error(`Project ${campaign.projectId} not found`);
      }

      // Process each subscriber in the batch
      for (const subscriberId of job.data.subscriberIds) {
        try {
          // Get subscriber details
          const subscriber = await this.subscriberService.findOne(tenantId, campaign.projectId, subscriberId);
          if (!subscriber) {
            this.logger.warn(`Subscriber ${subscriberId} not found, skipping`);
            continue;
          }

          // Get subscriber tokens
          const tokens = await this.subscriberService.getTokens(subscriberId);
          if (!tokens || tokens.length === 0) {
            this.logger.warn(`No tokens found for subscriber ${subscriberId}, recording as failed`);
            await this.campaignService.recordEvent(
              campaignId,
              CampaignEventType.FAILED,
              subscriberId,
              undefined,
              { 
                processedBy: 'DynamicTenantProcessor',
                error: 'No tokens available' 
              }
            );
            failureCount++;
            continue;
          }

          // Record SENT event first
          await this.campaignService.recordEvent(
            campaignId,
            CampaignEventType.SENT,
            subscriberId,
            undefined,
            { processedBy: 'DynamicTenantProcessor' }
          );

          // Send the actual notification
          const notificationResult = await this.sendCampaignNotification(
            job.data.payload,
            tokens,
            project,
            subscriber,
            campaignId,
            tenantId,
            campaign.projectId,
            tokens[0]?.id || 'unknown'
          );

          if (notificationResult.success) {
            // Record DELIVERED event
            await this.campaignService.recordEvent(
              campaignId,
              CampaignEventType.DELIVERED,
              subscriberId,
              undefined,
              { processedBy: 'DynamicTenantProcessor' }
            );
            successCount++;
          } else {
            // Record FAILED event
            await this.campaignService.recordEvent(
              campaignId,
              CampaignEventType.FAILED,
              subscriberId,
              undefined,
              { 
                processedBy: 'DynamicTenantProcessor',
                error: notificationResult.error || 'Notification delivery failed' 
              }
            );
            failureCount++;
          }
        } catch (subscriberError) {
          // Record FAILED event for this specific subscriber
          try {
            await this.campaignService.recordEvent(
              campaignId,
              CampaignEventType.FAILED,
              subscriberId,
              undefined,
              { 
                processedBy: 'DynamicTenantProcessor',
                error: subscriberError.message 
              }
            );
          } catch (recordError) {
            this.logger.error(
              `Failed to record FAILED event for subscriber ${subscriberId}: ${recordError.message}`,
            );
          }
          
          failureCount++;
          this.logger.error(
            `Failed to process subscriber ${subscriberId}: ${subscriberError.message}`,
          );
        }
      }

      this.logger.log(
        `Successfully processed campaign delivery for tenant ${tenantId}, campaign ${campaignId}: ${successCount} success, ${failureCount} failures`,
      );

      // Track job completion for campaign completion detection
      try {
        await this.campaignService.incrementJobCompletionCounter(campaignId, true);
        this.logger.log(`Tracked job completion for campaign ${campaignId}`);
      } catch (trackingError) {
        this.logger.warn(`Failed to track job completion for campaign ${campaignId}: ${trackingError.message}`);
      }

      return {
        success: true,
        tenantId,
        campaignId,
        successCount,
        failureCount,
        message: 'Campaign delivery processed successfully',
        timestamp: new Date().toISOString(),
      };
    } catch (error) {
      // Record FAILED events for all subscribers when the entire job fails
      for (const subscriberId of job.data.subscriberIds) {
        try {
          await this.campaignService.recordEvent(
            campaignId,
            CampaignEventType.FAILED,
            subscriberId,
            undefined,
            { 
              processedBy: 'DynamicTenantProcessor',
              error: error.message 
            }
          );
        } catch (recordError) {
          this.logger.error(
            `Failed to record FAILED event for subscriber ${subscriberId}: ${recordError.message}`,
          );
        }
      }

      this.logger.error(
        `Failed to process campaign delivery for tenant ${tenantId}, campaign ${campaignId}:`,
        error.message,
        error.stack,
      );

      // Track job completion for campaign completion detection (even for failed jobs)
      try {
        await this.campaignService.incrementJobCompletionCounter(campaignId, false);
        this.logger.log(`Tracked failed job completion for campaign ${campaignId}`);
      } catch (trackingError) {
        this.logger.warn(`Failed to track failed job completion for campaign ${campaignId}: ${trackingError.message}`);
      }

      return {
        success: false,
        tenantId,
        campaignId,
        successCount: 0,
        failureCount: job.data.subscriberIds.length,
        error: error.message,
        timestamp: new Date().toISOString(),
      };
    }
  }

  /**
   * Handle notification job (called by dynamic workers)
   */
  private async handleNotification(job: Job<any>) {
    const tenantId = job.data.tenantId;
    
    this.logger.log(
      `Processing notification for tenant ${tenantId} from tenant-specific queue`,
    );

    try {
      // Call the real notification service method to process the notification
      // This would typically involve sending the notification to the subscriber
      if (job.data.subscriberId && job.data.payload) {
        // Get subscriber tokens to send notification
        const tokens = await this.subscriberService.getTokensOptimized(job.data.subscriberId);
        
        if (tokens.length > 0) {
          console.log('tokens here', tokens);
          const deliveryResult = await this.sendCampaignNotification(
            job.data.payload,
            tokens,
            job.data.projectConfig,
            job.data.subscriber,
            job.data.campaignId,
            job.data.tenantId,
            job.data.projectId,
            tokens[0]?.id,
          );
  
          if (deliveryResult.success) {
            // Track notification usage
            try {
              await this.usageService.incrementNotificationCount(
                tenantId,
                1,
                job.data.environment,
              );
              this.logger.log(
                `Tracked notification usage for tenant ${tenantId} in ${job.data.environment} environment`,
              );
            } catch (usageError) {
              this.logger.warn(
                `Failed to track notification usage for tenant ${tenantId}: ${usageError.message}`,
              );
            }
            // OPTIMIZATION: Use Redis counters instead of database COUNT queries
            try {
              await this.campaignService.incrementCampaignCounter(job.data.campaignId, 'sent');
            } catch (counterError) {
              this.logger.warn(`Failed to increment sent counter for campaign ${job.data.campaignId}:`, counterError);
            }
  
            await this.campaignService.recordEvent(
              job.data.campaignId,
              CampaignEventType.SENT,
              job.data.subscriberId,
              tokens[0]?.id,
            );
  
            if (deliveryResult.delivered) {
              // OPTIMIZATION: Use Redis counters instead of database COUNT queries
              try {
                await this.campaignService.incrementCampaignCounter(job.data.campaignId, 'delivered');
              } catch (counterError) {
                this.logger.warn(`Failed to increment delivered counter for campaign ${job.data.campaignId}:`, counterError);
              }
  
              await this.campaignService.recordEvent(
                job.data.campaignId,
                CampaignEventType.DELIVERED,
                job.data.subscriberId,
                tokens[0]?.id,
              );
            }
  
            this.logger.log(
              `Successfully sent notification to subscriber ${job.data.subscriberId} in tenant ${tenantId}`,
            );
          } else {
            this.logger.error(
              `Failed to send notification to subscriber ${job.data.subscriberId} in tenant ${tenantId}: ${deliveryResult.error}`,
            );
            
            // OPTIMIZATION: Use Redis counters instead of database COUNT queries
            try {
              await this.campaignService.incrementCampaignCounter(job.data.campaignId, 'failed');
            } catch (counterError) {
              this.logger.warn(`Failed to increment failed counter for campaign ${job.data.campaignId}:`, counterError);
            }
  
            await this.campaignService.recordEvent(
              job.data.campaignId,
              CampaignEventType.FAILED,
              job.data.subscriberId,
              tokens[0]?.id,
              { error: deliveryResult.error || 'Unknown error' },
            );
          }
        } else {
          // No tokens available, record FAILED event
          await this.campaignService.recordEvent(
            job.data.campaignId,
            CampaignEventType.FAILED,
            job.data.subscriberId,
            undefined,
            { error: 'No tokens available', processedBy: 'DynamicTenantProcessor' }
          );
        }
      }

      this.logger.log(
        `Successfully processed notification for tenant ${tenantId}`,
      );

      return {
        success: true,
        tenantId,
        message: 'Notification processed successfully',
        timestamp: new Date().toISOString(),
      };
    } catch (error) {
      this.logger.error(
        `Failed to process notification for tenant ${tenantId}:`,
        error.message,
        error.stack,
      );

      // Record failed event
      if (job.data.campaignId && job.data.subscriberId) {
        await this.campaignService.recordEvent(
          job.data.campaignId,
          CampaignEventType.FAILED,
          job.data.subscriberId,
          undefined,
          { error: error.message, processedBy: 'DynamicTenantProcessor' }
        );
      }

      return {
        success: false,
        tenantId,
        error: error.message,
        timestamp: new Date().toISOString(),
      };
    }
  }

  private async sendCampaignNotification(
    payload: any,
    tokens: any[],
    projectConfig: any,
    subscriber: any,
    campaignId: string,
    tenantId: string,
    projectId: string,
    tokenId: string,
  ): Promise<{ success: boolean; delivered: boolean; error?: string }> {
    try {
      console.log('payload here', payload);
      const firebaseConfig = {
        ...projectConfig.firebaseConfig,
        vapidKey: projectConfig.vapidKey,
        clientEmail: projectConfig.clientEmail,
        privateKey: projectConfig.privateKey,
        databaseURL: projectConfig.databaseURL,
      };

      // Extract tokens based on type
      const fcmTokens: string[] = [];
      const webPushSubscriptions: any[] = [];

      for (const token of tokens) {
        if (token.type === SubscriberTokenType.FCM) {
          fcmTokens.push(token.token);
        } else if (
          token.type === SubscriberTokenType.WEB_PUSH &&
          token.webPushData?.endpoint
        ) {
          webPushSubscriptions.push({
            endpoint: token.webPushData.endpoint,
            keys: {
              p256dh: token.webPushData.keys?.p256dh || '',
              auth: token.webPushData.keys?.auth || '',
            },
            vapidPublicKey: token.webPushData.vapidPublicKey,
            vapidPrivateKey: token.webPushData.vapidPrivateKey,
            mailto: token.webPushData.mailto,
          });
        }
      }

      let deliveryResult: {
        success: boolean;
        delivered: boolean;
        error?: string;
      } = { success: false, delivered: false, error: 'No valid tokens' };

      // Try FCM first if available
      if (
        fcmTokens.length > 0 &&
        firebaseConfig.clientEmail &&
        firebaseConfig.privateKey
      ) {
        try {
          const fcmResult =
            await this.firebaseService.sendMulticastWithProjectConfig(
              projectConfig.id,
              firebaseConfig,
              fcmTokens,
              {
                notification: {
                  title: payload.title,
                  body: payload.message,
                  imageUrl: payload.data?.imageUrl,
                },
                data: {
                  campaign_id: campaignId,
                  tenant_id: tenantId,
                  project_id: projectId,
                  subscriber_id: subscriber.id,
                  token_id: tokenId,
                  ...(payload.data || {}),
                },
              },
            );

          if (fcmResult.successCount > 0) {
            deliveryResult = {
              success: true,
              delivered: fcmResult.successCount > 0,
            };
          }
        } catch (fcmError) {
          this.logger.warn(
            `FCM delivery failed, falling back to web-push: ${fcmError.message}`,
          );
        }
      }

      // Fallback to web-push if FCM failed or not available
      if (!deliveryResult.success && webPushSubscriptions.length > 0) {
        try {
          const webPushResults = await Promise.allSettled(
            webPushSubscriptions.map(async (subscription) => {
              const webPushNotification = {
                title: payload.title,
                body: payload.message,
                icon: payload.data?.imageUrl,
                data: {
                  campaign_id: campaignId,
                  tenant_id: tenantId,
                  project_id: projectId,
                  subscriber_id: subscriber.id,
                  token_id: tokenId,
                  ...(payload.data || {}),
                },
              };
              console.log('webPushNotification', webPushNotification);

              const vapidOptions = {
                vapidDetails: {
                  subject: 'mailto:notifications@notifysuite.com',
                  publicKey: subscription.vapidPublicKey,
                  privateKey: subscription.vapidPrivateKey,
                },
                TTL: 86400, // 24 hours TTL for campaign notifications
              };

              return this.webPushService.sendNotification(
                subscription,
                webPushNotification,
                vapidOptions,
              );
            }),
          );
          console.log('webPushResults', webPushResults);
          // Check actual HTTP status codes for proper delivery status
          const successfulDeliveries = webPushResults.filter((result) => {
            if (result.status === 'fulfilled') {
              const response = result.value;
              // Only consider 200, 201, 202 as successful delivery
              return response.statusCode >= 200 && response.statusCode < 300;
            }
            return false;
          }).length;

          if (successfulDeliveries > 0) {
            deliveryResult = {
              success: true,
              delivered: successfulDeliveries > 0,
            };
          }
        } catch (webPushError) {
          this.logger.error(
            `Web-push delivery failed: ${webPushError.message}`,
          );
          deliveryResult = {
            success: false,
            delivered: false,
            error: webPushError.message,
          };
        }
      }

      return deliveryResult;
    } catch (error) {
      this.logger.error(
        `Campaign notification delivery failed: ${error.message}`,
      );
      return { success: false, delivered: false, error: error.message };
    }
  }
  /**
   * Handle campaign segment evaluation job (called by dynamic workers)
   */
  private async handleCampaignSegmentEvaluation(job: Job<any>) {
    const tenantId = job.data.tenantId;
    const campaignId = job.data.campaignId;
    
    this.logger.log(
      `Processing campaign segment evaluation for tenant ${tenantId}, campaign ${campaignId} from tenant-specific queue`,
    );

    try {
      // Call the real campaign service method to evaluate segment and enqueue jobs
      await this.campaignService.evaluateSegmentAndEnqueueJobs(
        campaignId,
        job.data.filter,
        job.data.totalSubscribers || 0
      );
      
      this.logger.log(
        `Successfully processed campaign segment evaluation for tenant ${tenantId}, campaign ${campaignId}`,
      );

      return {
        success: true,
        tenantId,
        campaignId,
        message: 'Campaign segment evaluation completed successfully',
        timestamp: new Date().toISOString(),
      };
    } catch (error) {
      this.logger.error(
        `Failed to process campaign segment evaluation for tenant ${tenantId}, campaign ${campaignId}:`,
        error.message,
        error.stack,
      );

      return {
        success: false,
        tenantId,
        campaignId,
        error: error.message,
        timestamp: new Date().toISOString(),
      };
    }
  }
}