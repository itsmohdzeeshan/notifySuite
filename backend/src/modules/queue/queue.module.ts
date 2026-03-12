import { Module, forwardRef } from '@nestjs/common';
import { BullModule } from '@nestjs/bull';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { QueueService } from './queue.service';
import { CampaignProcessor } from './campaign.processor';
import { MultiTenantQueueService } from './multi-tenant-queue.service';
import { DynamicTenantProcessor } from './dynamic-tenant.processor';
import { TenantQueueManagerService } from './tenant-queue-manager.service';
import { TenantQueueController } from './tenant-queue.controller';
import { QueueManagementController } from './queue-management.controller';
import { RedisModule } from '../redis/redis.module';
import { CampaignModule } from '../campaign/campaign.module';
import { SubscriberModule } from '../subscriber/subscriber.module';
import { FirebaseModule } from '../firebase/firebase.module';
import { WebPushModule } from '../web-push/web-push.module';
import { ProjectModule } from '../project/project.module';
import { TenantNotificationModule } from '../tenant-notification/tenant-notification.module';
import { UsageModule } from '../usage/usage.module';
import { TenantModule } from '../tenant/tenant.module';
import { TenantSubscriptionModule } from '../tenant-subscription/tenant-subscription.module';
import { Campaign } from '../campaign/entities/campaign.entity';
import { CampaignEvent } from '../campaign/entities/campaign-event.entity';

@Module({
  imports: [
    BullModule.registerQueue({
      name: 'notifications',
      defaultJobOptions: {
        removeOnComplete: true, // Remove completed jobs immediately
        removeOnFail: true,     // Remove failed jobs immediately
        attempts: 3,
        backoff: {
          type: 'exponential',
          delay: 1000,
        },
      },
      // TENANT-SPECIFIC rate limiting - each tenant gets their own rate limit
      limiter: {
        max: 100, // 100 jobs per duration PER TENANT
        duration: 1000, // Per second
        groupKey: 'tenant', // Rate limit per tenant (this ensures isolation)
      },
      // Optimize Redis settings for better performance
      settings: {
        stalledInterval: 60000, // Check for stalled jobs every 60 seconds
        maxStalledCount: 1,     // Mark as failed after 1 stall
        lockDuration: 60000,    // 60 seconds lock duration
        retryProcessDelay: 10000, // Wait 10 seconds before retrying
      },
    }),
    BullModule.registerQueue({
      name: 'file-ops',
      defaultJobOptions: {
        removeOnComplete: true, // Disable automatic cleanup to allow completion checks
        removeOnFail: true,     // Disable automatic cleanup to allow completion checks
        attempts: 3,
        backoff: {
          type: 'exponential',
          delay: 5000,
        },
        timeout: 360 * 60 * 1000, // 6 hours timeout for large imports
      },
    }),
    ConfigModule,
    RedisModule,
    TenantModule,
    TypeOrmModule.forFeature([Campaign, CampaignEvent]),
    forwardRef(() => CampaignModule),
    forwardRef(() => SubscriberModule),
    FirebaseModule,
    WebPushModule,
    forwardRef(() => ProjectModule),
    forwardRef(() => TenantNotificationModule),
    UsageModule,
    TenantSubscriptionModule,
  ],
  controllers: [QueueManagementController, TenantQueueController],
  providers: [
    QueueService, 
    CampaignProcessor, 
    MultiTenantQueueService,
    DynamicTenantProcessor,
    TenantQueueManagerService,
  ],
  exports: [QueueService, MultiTenantQueueService, TenantQueueManagerService],
})
export class QueueModule {}
