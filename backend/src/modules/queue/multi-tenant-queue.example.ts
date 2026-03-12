/**
 * Multi-Tenant Queue Usage Examples
 * 
 * This file demonstrates how to use the new multi-tenant queue system
 * that works without BullMQ Pro and doesn't rely on wildcards.
 */

import { Injectable } from '@nestjs/common';
import { MultiTenantQueueService, MultiTenantJobData } from './multi-tenant-queue.service';

@Injectable()
export class MultiTenantQueueExample {
  constructor(private readonly multiTenantQueueService: MultiTenantQueueService) {}

  /**
   * Example 1: Send a single notification to a tenant
   */
  async sendSingleNotification(tenantId: string, notificationData: any) {
    const jobData: MultiTenantJobData = {
      tenantId,
      jobType: 'send-notification',
      payload: {
        subscriberId: notificationData.subscriberId,
        projectId: notificationData.projectId,
        environment: notificationData.environment,
        payload: {
          title: notificationData.title,
          message: notificationData.message,
          data: notificationData.data || {},
        },
      },
      priority: 1,
      attempts: 3,
      backoff: {
        type: 'exponential',
        delay: 1000,
      },
    };

    const job = await this.multiTenantQueueService.addJob(jobData);
    return job;
  }

  /**
   * Example 2: Send batch notifications to multiple subscribers
   */
  async sendBatchNotifications(tenantId: string, batchData: any) {
    const jobData: MultiTenantJobData = {
      tenantId,
      jobType: 'send-notification',
      payload: {
        subscriberIds: batchData.subscriberIds,
        projectId: batchData.projectId,
        environment: batchData.environment,
        payload: {
          title: batchData.title,
          message: batchData.message,
          data: batchData.data || {},
        },
      },
      priority: 2, // Higher priority for batch operations
      attempts: 3,
      backoff: {
        type: 'exponential',
        delay: 2000,
      },
    };

    const job = await this.multiTenantQueueService.addJob(jobData);
    return job;
  }

  /**
   * Example 3: Schedule a delayed notification
   */
  async scheduleDelayedNotification(tenantId: string, notificationData: any, delayMs: number) {
    const jobData: MultiTenantJobData = {
      tenantId,
      jobType: 'send-notification',
      payload: {
        subscriberId: notificationData.subscriberId,
        projectId: notificationData.projectId,
        environment: notificationData.environment,
        payload: {
          title: notificationData.title,
          message: notificationData.message,
          data: notificationData.data || {},
        },
      },
      delay: delayMs,
      priority: 1,
      attempts: 3,
      backoff: {
        type: 'exponential',
        delay: 1000,
      },
    };

    const job = await this.multiTenantQueueService.addJob(jobData);
    return job;
  }

  /**
   * Example 4: Process campaign delivery
   */
  async processCampaignDelivery(tenantId: string, campaignData: any) {
    const jobData: MultiTenantJobData = {
      tenantId,
      jobType: 'deliver-campaign-batch',
      payload: {
        campaignId: campaignData.campaignId,
        projectId: campaignData.projectId,
        environment: campaignData.environment,
        subscriberIds: campaignData.subscriberIds,
        payload: {
          title: campaignData.title,
          message: campaignData.message,
          data: campaignData.data || {},
        },
      },
      priority: 3, // Highest priority for campaign delivery
      attempts: 3,
      backoff: {
        type: 'exponential',
        delay: 2000,
      },
    };

    const job = await this.multiTenantQueueService.addJob(jobData);
    return job;
  }

  /**
   * Example 5: Bulk job processing for better performance
   */
  async processBulkJobs(tenantId: string, jobData: any[]) {
    const jobDataArray: MultiTenantJobData[] = jobData.map(job => ({
      tenantId,
      jobType: job.type,
      payload: job.payload,
      priority: job.priority || 1,
      attempts: job.attempts || 3,
      backoff: job.backoff || {
        type: 'exponential',
        delay: 1000,
      },
    }));

    const jobs = await this.multiTenantQueueService.addJobsBulk(jobDataArray);
    return jobs;
  }

  /**
   * Example 6: Custom job type for tenant-specific processing
   */
  async processCustomJob(tenantId: string, customData: any) {
    const jobData: MultiTenantJobData = {
      tenantId,
      jobType: 'custom-processing',
      payload: {
        ...customData,
        tenantId, // Include tenant ID in payload for processing
      },
      priority: 1,
      attempts: 5, // More attempts for custom jobs
      backoff: {
        type: 'fixed',
        delay: 5000, // Fixed delay for custom jobs
      },
    };

    const job = await this.multiTenantQueueService.addJob(jobData);
    return job;
  }

  /**
   * Example 7: High-priority urgent notification
   */
  async sendUrgentNotification(tenantId: string, urgentData: any) {
    const jobData: MultiTenantJobData = {
      tenantId,
      jobType: 'send-notification',
      payload: {
        subscriberId: urgentData.subscriberId,
        projectId: urgentData.projectId,
        environment: urgentData.environment,
        payload: {
          title: urgentData.title,
          message: urgentData.message,
          data: urgentData.data || {},
        },
      },
      priority: 10, // Highest priority
      attempts: 5, // More attempts for urgent notifications
      backoff: {
        type: 'exponential',
        delay: 500, // Faster retry for urgent notifications
      },
    };

    const job = await this.multiTenantQueueService.addJob(jobData);
    return job;
  }

  /**
   * Example 8: Get queue statistics for monitoring
   */
  async getQueueStats(tenantId: string) {
    const stats = await this.multiTenantQueueService.getTenantQueueStats(tenantId);
    return {
      tenantId,
      stats,
      timestamp: new Date().toISOString(),
    };
  }

  /**
   * Example 9: Process multiple tenants with different priorities
   */
  async processMultiTenantJobs(tenantJobs: Array<{ tenantId: string; data: any; priority: number }>) {
    const jobDataArray: MultiTenantJobData[] = tenantJobs.map(({ tenantId, data, priority }) => ({
      tenantId,
      jobType: data.type,
      payload: data.payload,
      priority,
      attempts: 3,
      backoff: {
        type: 'exponential',
        delay: 1000,
      },
    }));

    const jobs = await this.multiTenantQueueService.addJobsBulk(jobDataArray);
    return jobs;
  }

  /**
   * Example 10: Scheduled recurring job (using cron-like scheduling)
   */
  async scheduleRecurringJob(tenantId: string, recurringData: any, cronExpression: string) {
    // Note: For recurring jobs, you would typically use a scheduler service
    const jobData: MultiTenantJobData = {
      tenantId,
      jobType: 'recurring-task',
      payload: {
        ...recurringData,
        cronExpression,
        tenantId,
      },
      priority: 1,
      attempts: 3,
      backoff: {
        type: 'exponential',
        delay: 1000,
      },
    };

    const job = await this.multiTenantQueueService.addJob(jobData);
    return job;
  }
}

/**
 * Usage Examples:
 * 
 * 1. Basic notification:
 * const example = new MultiTenantQueueExample(multiTenantQueueService);
 * await example.sendSingleNotification('tenant-123', {
 *   subscriberId: 'sub-456',
 *   projectId: 'proj-789',
 *   environment: 'production',
 *   title: 'Hello World',
 *   message: 'This is a test notification',
 *   data: { customField: 'value' }
 * });
 * 
 * 2. Batch notifications:
 * await example.sendBatchNotifications('tenant-123', {
 *   subscriberIds: ['sub-1', 'sub-2', 'sub-3'],
 *   projectId: 'proj-789',
 *   environment: 'production',
 *   title: 'Batch Notification',
 *   message: 'This is a batch notification',
 * });
 * 
 * 3. Campaign delivery:
 * await example.processCampaignDelivery('tenant-123', {
 *   campaignId: 'campaign-456',
 *   projectId: 'proj-789',
 *   environment: 'production',
 *   subscriberIds: ['sub-1', 'sub-2', 'sub-3'],
 *   title: 'Campaign Title',
 *   message: 'Campaign message',
 * });
 * 
 * 4. Get statistics:
 * const stats = await example.getQueueStats('tenant-123');
 * console.log('Queue stats:', stats);
 */