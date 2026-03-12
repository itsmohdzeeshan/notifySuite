import { Process, Processor } from '@nestjs/bull';
import { Job } from 'bullmq';
import { Injectable, Logger } from '@nestjs/common';
import { CampaignService, CampaignJobData } from '../campaign/campaign.service';
import { SubscriberService } from '../subscriber/subscriber.service';
import { FirebaseService } from '../firebase/firebase.service';
import { WebPushService } from '../web-push/web-push.service';
import { ProjectService } from '../project/project.service';
import { CampaignEventType } from '../campaign/entities/campaign-event.entity';
import { SubscriberTokenType } from '../subscriber/entities/subscriber-token.entity';
import { UsageService } from '../usage/services/usage.service';

@Injectable()
@Processor('notifications') // Listen to shared queue
export class TenantCampaignProcessor {
  private readonly logger = new Logger(TenantCampaignProcessor.name);

  constructor(
    private readonly campaignService: CampaignService,
    private readonly subscriberService: SubscriberService,
    private readonly firebaseService: FirebaseService,
    private readonly webPushService: WebPushService,
    private readonly projectService: ProjectService,
    private readonly usageService: UsageService,
  ) {}

  /**
   * Process campaign delivery from tenant-specific queues
   */
  @Process({ name: 'deliver-campaign-batch', concurrency: 10 })
  async handleCampaignDelivery(job: Job<CampaignJobData>) {
    const tenantId = job.data.tenantId;
    const campaignId = job.data.campaignId;
    
    this.logger.log(
      `Processing campaign delivery for tenant ${tenantId}, campaign ${campaignId}, ${job.data.subscriberIds.length} subscribers from tenant queue`,
    );

    const startTime = Date.now();
    let successCount = 0;
    let failureCount = 0;
    const errors: string[] = [];

    // Track job completion in Redis
    const completedJobsKey = `campaign:${campaignId}:completed_jobs`;
    const failedJobsKey = `campaign:${campaignId}:failed_jobs`;

    // Add timeout wrapper to prevent job from hanging
    const timeoutPromise = new Promise((_, reject) => {
      setTimeout(
        () => {
          reject(new Error(`Campaign delivery timeout after 10 minutes`));
        },
        10 * 60 * 1000, // 10 minutes timeout
      );
    });

    try {
      const result = await Promise.race([
        this.processCampaignDelivery(job, startTime, successCount, failureCount, errors),
        timeoutPromise,
      ]) as { successCount: number; failureCount: number; errors: string[] };

      // Update Redis counters
      if (result.successCount > 0) {
        await this.campaignService.incrementJobCompletionCounter(campaignId, true);
      }
      if (result.failureCount > 0) {
        await this.campaignService.incrementJobCompletionCounter(campaignId, false);
      }

      this.logger.log(
        `Completed campaign delivery for tenant ${tenantId}, campaign ${campaignId}: ${result.successCount} success, ${result.failureCount} failures`,
      );

      return {
        success: true,
        tenantId,
        campaignId,
        successCount: result.successCount,
        failureCount: result.failureCount,
        errors: result.errors,
        processingTime: Date.now() - startTime,
      };
    } catch (error) {
      this.logger.error(
        `Failed to process campaign delivery for tenant ${tenantId}, campaign ${campaignId}: ${error.message}`,
        error.stack,
      );

      // Mark job as failed in Redis
      await this.campaignService.incrementJobCompletionCounter(campaignId, false);

      throw error;
    }
  }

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
            { error: 'No valid tokens' },
          );
          failureCount++;
          continue;
        }

        // Send notification to all valid tokens
        for (const token of validTokens) {
          try {
            const deliveryResult = await this.sendCampaignNotification(
              job.data.payload,
              [token],
              projectConfig,
              subscriber,
              job.data.campaignId,
              tenantId,
              job.data.projectId,
              token.id,
            );

            if (deliveryResult.success) {
              successCount++;
              await this.campaignService.recordEvent(
                job.data.campaignId,
                CampaignEventType.SENT,
                subscriber.id,
                token.id,
              );
              

              if (deliveryResult.delivered) {
                await this.campaignService.recordEvent(
                  job.data.campaignId,
                  CampaignEventType.DELIVERED,
                  subscriber.id,
                  token.id,
                );
              }
            } else {
              failureCount++;
              await this.campaignService.recordEvent(
                job.data.campaignId,
                CampaignEventType.FAILED,
                subscriber.id,
                token.id,
                { error: deliveryResult.error },
              );
              errors.push(deliveryResult.error || 'Unknown delivery error');
            }
          } catch (tokenError) {
            failureCount++;
            this.logger.error(
              `Token delivery failed for subscriber ${subscriber.id}, token ${token.id}: ${tokenError.message}`,
            );
            await this.campaignService.recordEvent(
              job.data.campaignId,
              CampaignEventType.FAILED,
              subscriber.id,
              token.id,
              { error: tokenError.message },
            );
            errors.push(tokenError.message);
          }
        }
      } catch (subscriberError) {
        failureCount++;
        this.logger.error(
          `Subscriber processing failed for ${subscriber.id}: ${subscriberError.message}`,
        );
        errors.push(subscriberError.message);
      }
    }

    return { successCount, failureCount, errors };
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
}