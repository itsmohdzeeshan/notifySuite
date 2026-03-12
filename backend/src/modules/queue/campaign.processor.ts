import { Process, Processor } from '@nestjs/bull';
import { Job } from 'bullmq';
import { Injectable, Logger } from '@nestjs/common';
import { CampaignService, CampaignJobData } from '../campaign/campaign.service';
import { CampaignSegmentEvaluationJobData } from './queue.service';
import { SubscriberService } from '../subscriber/subscriber.service';
import { FirebaseService } from '../firebase/firebase.service';
import { WebPushService } from '../web-push/web-push.service';
import { ProjectService } from '../project/project.service';
import { CampaignEventType } from '../campaign/entities/campaign-event.entity';
import { SubscriberTokenType } from '../subscriber/entities/subscriber-token.entity';
import { UsageService } from '../usage/services/usage.service';

@Injectable()
@Processor('notifications')
export class CampaignProcessor {
  private readonly logger = new Logger(CampaignProcessor.name);
  private readonly tenantMetrics = new Map<
    string,
    { processed: number; success: number; failures: number; lastAccessed: number }
  >();
  private readonly MAX_TENANT_METRICS = 50; // Reduced limit for better memory management
  private readonly METRICS_CLEANUP_INTERVAL = 10 * 60 * 1000; // 10 minutes - more frequent cleanup
  private metricsCleanupTimer: NodeJS.Timeout;

  constructor(
    private readonly campaignService: CampaignService,
    private readonly subscriberService: SubscriberService,
    private readonly firebaseService: FirebaseService,
    private readonly webPushService: WebPushService,
    private readonly projectService: ProjectService,
    private readonly usageService: UsageService,
  ) {
    // Start metrics cleanup timer
    this.startMetricsCleanup();
  }

  /**
   * Process campaign segment evaluation from shared queue (fallback)
   */
  // @Process({ name: 'evaluate-campaign-segment', concurrency: 5 }) // Reduced concurrency to prevent Redis overload
  // async handleCampaignSegmentEvaluation(
  //   job: Job<CampaignSegmentEvaluationJobData>,
  // ) {
  //   const tenantId = job.data.tenantId;
  //   this.logger.log(
  //     `Processing campaign segment evaluation for tenant ${tenantId}, campaign ${job.data.campaignId} from shared queue`,
  //   );

  //   // Add timeout wrapper to prevent job from hanging
  //   const timeoutPromise = new Promise((_, reject) => {
  //     setTimeout(
  //       () => {
  //         reject(
  //           new Error(`Campaign segment evaluation timeout after 180 minutes`),
  //         );
  //       },
  //       300 * 60 * 1000,
  //     ); // 300 minutes timeout
  //   });

  //   try {
  //     const result = await Promise.race([
  //       this.campaignService.evaluateSegmentAndEnqueueJobs(
  //         job.data.campaignId,
  //         job.data.filter,
  //         job.data.totalSubscribers,
  //       ),
  //       timeoutPromise,
  //     ]);

  //     this.logger.log(
  //       `Successfully completed segment evaluation for tenant ${tenantId}, campaign ${job.data.campaignId}`,
  //     );

  //     return {
  //       success: true,
  //       tenantId,
  //       campaignId: job.data.campaignId,
  //       totalSubscribers: job.data.totalSubscribers,
  //       processedSubscribers: job.data.totalSubscribers,
  //       progress: 100,
  //     };
  //   } catch (error) {
  //     this.logger.error(
  //       `Failed to evaluate campaign segment for tenant ${tenantId}: ${error.message}`,
  //       error.stack,
  //     );

  //     // Update campaign status to failed if it's still active
  //     try {
  //       await this.campaignService.updateCampaignStatusOnFailure(
  //         job.data.campaignId,
  //         error.message,
  //       );
  //     } catch (updateError) {
  //       this.logger.error(
  //         `Failed to update campaign status on failure: ${updateError.message}`,
  //       );
  //     }

  //     throw error;
  //   }
  // }

  /**
   * Process campaign delivery from shared queue (fallback)
   */
  // @Process({ name: 'deliver-campaign-batch', concurrency: 10 }) // Reduced from 15 to 10 for better database performance
  // async handleCampaignDelivery(job: Job<CampaignJobData>) {
  //   const tenantId = job.data.tenantId;
  //   const campaignId = job.data.campaignId;
    
  //   this.logger.log(
  //     `Processing campaign delivery for tenant ${tenantId}, campaign ${campaignId}, ${job.data.subscriberIds.length} subscribers from shared queue`,
  //   );

  //   // Initialize tenant metrics if not exists
  //   if (!this.tenantMetrics.has(tenantId)) {
  //     this.tenantMetrics.set(tenantId, {
  //       processed: 0,
  //       success: 0,
  //       failures: 0,
  //     });
  //   }

  //   const startTime = Date.now();
  //   let successCount = 0;
  //   let failureCount = 0;
  //   const errors: string[] = [];

  //   // FIXED: Track job completion in Redis
  //   const completedJobsKey = `campaign:${campaignId}:completed_jobs`;
  //   const failedJobsKey = `campaign:${campaignId}:failed_jobs`;

  //   // Add timeout wrapper to prevent job from hanging
  //   const timeoutPromise = new Promise((_, reject) => {
  //     setTimeout(
  //       () => {
  //         reject(new Error(`Campaign delivery timeout after 10 minutes`));
  //       },
  //       10 * 60 * 1000, // 10 minutes timeout (reduced from 300 minutes)
  //     );
  //   });

  //   try {
  //     const result = await Promise.race([
  //       this.processCampaignDelivery(
  //         job,
  //         startTime,
  //         successCount,
  //         failureCount,
  //         errors,
  //       ),
  //       timeoutPromise,
  //     ]);

  //     // FIXED: Mark job as completed in Redis
  //     try {
  //       await this.campaignService.incrementJobCompletionCounter(campaignId, true);
  //     } catch (redisError) {
  //       this.logger.warn(`Failed to mark job as completed in Redis for campaign ${campaignId}:`, redisError);
  //     }

  //     return result;
  //   } catch (error) {
  //     this.logger.error(
  //       `Failed to process campaign delivery for tenant ${tenantId}: ${error.message}`,
  //       error.stack,
  //     );

  //     // FIXED: Mark job as failed in Redis
  //     try {
  //       await this.campaignService.incrementJobCompletionCounter(campaignId, false);
  //     } catch (redisError) {
  //       this.logger.warn(`Failed to mark job as failed in Redis for campaign ${campaignId}:`, redisError);
  //     }

  //     // Update campaign status to failed if it's still active
  //     try {
  //       await this.campaignService.updateCampaignStatusOnFailure(
  //         campaignId,
  //         error.message,
  //       );
  //     } catch (updateError) {
  //       this.logger.error(
  //         `Failed to update campaign status on failure: ${updateError.message}`,
  //       );
  //     }

  //     throw error;
  //   }
  // }

  /**
   * Process campaign delivery logic (extracted for timeout handling)
   */
  private async processCampaignDelivery(
    job: Job<CampaignJobData>,
    startTime: number,
    successCount: number,
    failureCount: number,
    errors: string[],
  ) {
    const tenantId = job.data.tenantId;

    // Get project configuration
    const projectConfig = await this.projectService.getProjectConfig(
      job.data.projectId,
      job.data.environment,
    );

    // Get subscribers with their tokens
    const subscribers = await this.subscriberService.findByIds(
      job.data.subscriberIds,
    );

    this.logger.log(
      `Found ${subscribers.length} subscribers for tenant ${tenantId}, campaign ${job.data.campaignId}`,
    );

    for (const subscriber of subscribers) {
      try {
        // Get subscriber tokens (optimized to exclude invalid tokens)
        const tokens = await this.subscriberService.getTokensOptimized(
          subscriber.id,
        );
        if (!tokens.length) {
          this.logger.warn(
            `No tokens available for subscriber ${subscriber.id} in tenant ${tenantId}`,
          );
          await this.campaignService.recordEvent(
            job.data.campaignId,
            CampaignEventType.FAILED,
            subscriber.id,
            undefined,
            { error: 'No tokens available' },
          );
          failureCount++;
          continue;
        }

        this.logger.log(
          `Found ${tokens.length} tokens for subscriber ${subscriber.id} in tenant ${tenantId}`,
        );

        // Validate and filter tokens
        const validTokens = await this.validateTokens(tokens);
        if (!validTokens.length) {
          this.logger.warn(
            `No valid tokens for subscriber ${subscriber.id} in tenant ${tenantId}`,
          );
          await this.campaignService.recordEvent(
            job.data.campaignId,
            CampaignEventType.FAILED,
            subscriber.id,
            undefined,
            { error: 'No valid tokens available' },
          );
          failureCount++;
          continue;
        }

        this.logger.log(
          `Found ${validTokens.length} valid tokens for subscriber ${subscriber.id} in tenant ${tenantId}`,
        );

        
        // Send notification based on channel
        const deliveryResult = await this.sendCampaignNotification(
          job.data.payload,
          validTokens,
          projectConfig,
          subscriber,
          job.data.campaignId,
          job.data.tenantId,
          job.data.projectId,
          validTokens[0]?.id,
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
            subscriber.id,
            validTokens[0]?.id,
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
              subscriber.id,
              validTokens[0]?.id,
            );
          }

          successCount++;
          this.logger.log(
            `Successfully sent notification to subscriber ${subscriber.id} in tenant ${tenantId}`,
          );
        } else {
          this.logger.error(
            `Failed to send notification to subscriber ${subscriber.id} in tenant ${tenantId}: ${deliveryResult.error}`,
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
            subscriber.id,
            validTokens[0]?.id,
            { error: deliveryResult.error || 'Unknown error' },
          );
          failureCount++;
          errors.push(deliveryResult.error || 'Unknown error');
        }
      } catch (subscriberError) {
        this.logger.error(
          `Error processing subscriber ${subscriber.id} for tenant ${tenantId}: ${subscriberError.message}`,
        );
        await this.campaignService.recordEvent(
          job.data.campaignId,
          CampaignEventType.FAILED,
          subscriber.id,
          undefined,
          { error: subscriberError.message },
        );
        failureCount++;
        errors.push(subscriberError.message);
      }
    }

    const processingDuration = Date.now() - startTime;

    this.logger.log(
      `Campaign delivery completed for tenant ${tenantId}, campaign ${job.data.campaignId}: ${successCount} success, ${failureCount} failures in ${processingDuration}ms`,
    );

    // OPTIMIZATION: Check if campaign is completed after this job finishes
    try {
      await this.campaignService.checkAndUpdateCampaignCompletion(job.data.campaignId);
      this.logger.log(`Checked campaign completion status for ${job.data.campaignId} after job completion`);
    } catch (completionError) {
      this.logger.warn(`Failed to check campaign completion for ${job.data.campaignId}:`, completionError);
    }

    return {
      success: true,
      tenantId,
      campaignId: job.data.campaignId,
      totalProcessed: subscribers.length,
      successCount,
      failureCount,
      processingDuration,
      errors: errors.slice(0, 10), // Limit error messages
    };
  }

  /**
   * Activate a scheduled campaign
   */
  @Process({ name: 'activate-campaign', concurrency: 8 }) // Optimized for 50+ tenants
  async handleCampaignActivation(
    job: Job<{ campaignId: string; tenantId?: string }>,
  ) {
    const tenantId = job.data.tenantId || 'unknown';
    this.logger.log(
      `Activating scheduled campaign ${job.data.campaignId} for tenant ${tenantId}`,
    );

    try {
      await this.campaignService.activate(job.data.campaignId);
      this.logger.log(
        `Successfully activated campaign ${job.data.campaignId} for tenant ${tenantId}`,
      );
      return { success: true, tenantId, campaignId: job.data.campaignId };
    } catch (error) {
      this.logger.error(
        `Failed to activate campaign for tenant ${tenantId}: ${error.message}`,
        error.stack,
      );
      throw error;
    }
  }

  /**
   * Validate tokens for a subscriber
   */
  private async validateTokens(tokens: any[]): Promise<any[]> {
    const validTokens: any[] = [];

    for (const token of tokens) {
      try {
        const tokenType = await this.subscriberService.getTokenType(
          token.token,
        );
        
        if (
          tokenType &&
          this.subscriberService.isValidTokenFormat(token.token, tokenType)
        ) {
          // Use lastValidationStatus if available, otherwise validate with server
          if (token.lastValidationStatus === 'valid') {
            validTokens.push(token);
            this.logger.debug(`Token ${token.id} is valid (cached status)`);
          } else if (token.lastValidationStatus === 'invalid') {
            this.logger.debug(`Token ${token.id} is invalid (cached status)`);
            continue;
          } else {
            // Only validate with server if we don't have cached status
            const isValid = await this.subscriberService.validateTokenWithServer(
              token.token,
              tokenType,
            );
            if (isValid) {
              validTokens.push(token);
              this.logger.debug(`Token ${token.id} validated with server`);
            } else {
              this.logger.debug(`Token ${token.id} failed server validation`);
            }
          }
        } else {
          this.logger.debug(`Token ${token.id} has invalid format`);
        }
      } catch (error) {
        this.logger.warn(
          `Token validation failed for token ${token.id}: ${error.message}`,
        );
      }
    }

    return validTokens;
  }

  /**
   * Send campaign notification to tokens
   */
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
   * Get tenant-specific metrics for monitoring
   */
  getTenantMetrics(): Map<
    string,
    { processed: number; success: number; failures: number }
  > {
    return new Map(this.tenantMetrics);
  }

  /**
   * Reset tenant metrics (useful for testing)
   */
  resetTenantMetrics(): void {
    this.tenantMetrics.clear();
  }

  /**
   * Start periodic cleanup of tenant metrics to prevent memory issues
   */
  private startMetricsCleanup(): void {
    this.metricsCleanupTimer = setInterval(() => {
      this.cleanupTenantMetrics();
    }, this.METRICS_CLEANUP_INTERVAL);
  }

  /**
   * Clean up old tenant metrics using LRU strategy to prevent memory issues
   */
  private cleanupTenantMetrics(): void {
    const now = Date.now();
    const maxAge = 2 * 60 * 60 * 1000; // 2 hours
    
    // Remove metrics older than 2 hours
    for (const [tenantId, metrics] of this.tenantMetrics.entries()) {
      if (now - metrics.lastAccessed > maxAge) {
        this.tenantMetrics.delete(tenantId);
      }
    }

    // If still over limit, remove least recently accessed
    if (this.tenantMetrics.size > this.MAX_TENANT_METRICS) {
      const entries = Array.from(this.tenantMetrics.entries())
        .sort((a, b) => a[1].lastAccessed - b[1].lastAccessed);
      
      const toRemove = entries.slice(0, entries.length - this.MAX_TENANT_METRICS);
      
      for (const [tenantId] of toRemove) {
        this.tenantMetrics.delete(tenantId);
      }

      this.logger.log(
        `Cleaned up ${toRemove.length} old tenant metrics. Current size: ${this.tenantMetrics.size}`,
      );
    }
  }

  /**
   * Get metrics for a specific tenant
   */
  getTenantMetricsById(
    tenantId: string,
  ): { processed: number; success: number; failures: number } | null {
    const metrics = this.tenantMetrics.get(tenantId);
    if (metrics) {
      // Update last accessed time
      metrics.lastAccessed = Date.now();
      return {
        processed: metrics.processed,
        success: metrics.success,
        failures: metrics.failures
      };
    }
    return null;
  }
}
