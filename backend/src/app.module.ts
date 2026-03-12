import { Module } from '@nestjs/common';
import { AuthModule } from './modules/auth/auth.module';
import { HealthModule } from './health/health.module';
import { CommonModule } from './common/common.module';
import { LoggerModule } from './common/logger/logger.module';
import { UsersModule } from './modules/users/users.module';
import { TenantModule } from './modules/tenant/tenant.module';
import { ProjectModule } from './modules/project/project.module';
import { ApiKeysModule } from './modules/api-keys/api-keys.module';
import { TemplateModule } from './modules/template/template.module';
import { SubscriberModule } from './modules/subscriber/subscriber.module';
import { TagModule } from './modules/tag/tag.module';
import { ScheduleModule } from '@nestjs/schedule';
import { SubscriberRotationModule } from './modules/subscriber-rotation/subscriber-rotation.module';
import { FirebaseModule } from './modules/firebase/firebase.module';
import { QueueModule } from './modules/queue/queue.module';
import { RedisModule } from './modules/redis/redis.module';
import { TrackingModule } from './modules/tracking/tracking.module';
import { TenantSubscriptionModule } from './modules/tenant-subscription/tenant-subscription.module';
import { TenantNotificationModule } from './modules/tenant-notification/tenant-notification.module';
import { FileOpsModule } from './modules/file-ops/file-ops.module';
import { DatabaseModule } from './database/database.module';
import { ConfigModule } from './config/config.module';
import { BullModule } from '@nestjs/bull';
import { ConfigService } from './config/config.service';
import { WebPushModule } from './modules/web-push/web-push.module';
import { CampaignModule } from './modules/campaign/campaign.module';
import { CacheService } from './common/services/cache.service';
import { CacheWarmingService } from './common/services/cache-warming.service';

import { FetchMetaController } from './modules/third-party/fetch-meta.controller';
import { UsageModule } from './modules/usage/usage.module';
import { SuperAdminModule } from './modules/super-admin/super-admin.module';
import { SupportTicketModule } from './modules/support-ticket/support-ticket.module';
import { BlogModule } from './modules/blog/blog.module';

@Module({
  imports: [
    ConfigModule,
    DatabaseModule,
    BullModule.forRootAsync({
      imports: [ConfigModule],
      useFactory: async (configService: ConfigService) => {
        return configService.bull;
      },
      inject: [ConfigService],
    }),
    AuthModule,
    HealthModule,
    CommonModule,
    LoggerModule,
    UsersModule,
    TenantModule,
    ProjectModule,
    ApiKeysModule,
    TemplateModule,
    SubscriberModule,
    TagModule,
    FirebaseModule,
    WebPushModule,
    ScheduleModule.forRoot(),
    SubscriberRotationModule,
    QueueModule,
    RedisModule,
    TrackingModule,
    TenantSubscriptionModule,
    TenantNotificationModule,
    FileOpsModule,
    CampaignModule,
    UsageModule,
    SuperAdminModule,
    SupportTicketModule,
    BlogModule,
  ],
  controllers: [FetchMetaController],
  providers: [CacheService, CacheWarmingService],
  exports: [CacheService, CacheWarmingService],
})
export class AppModule {}
