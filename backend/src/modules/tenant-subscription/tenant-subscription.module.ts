import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ConfigModule } from '../../config/config.module';
import { BullModule } from '@nestjs/bull';
import { TenantSubscription } from './tenant-subscription.entity';
import { TenantSubscriptionService } from './tenant-subscription.service';
import { TenantSubscriptionController } from './tenant-subscription.controller';
import { TrackingModule } from '../tracking/tracking.module';
import { RazorpayProvider } from './providers/razorpay.provider';
import { PAYMENT_PROVIDER } from './interfaces/payment-provider.interface';
import { SubscriptionJobsService } from './jobs/subscription-jobs.service';
import { SubscriptionJobsProcessor } from './jobs/subscription-jobs.processor';
import { TenantNotificationModule } from '../tenant-notification/tenant-notification.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([TenantSubscription]),
    ConfigModule,
    TrackingModule,
    BullModule.registerQueue({
      name: 'subscription-jobs',
      defaultJobOptions: {
        removeOnComplete: 50,
        removeOnFail: 0, // Remove failed jobs immediately
        attempts: 3,
        backoff: {
          type: 'exponential',
          delay: 1000,
        },
      },
    }),
    TenantNotificationModule,
  ],
  providers: [
    TenantSubscriptionService,
    SubscriptionJobsService,
    SubscriptionJobsProcessor,
    {
      provide: PAYMENT_PROVIDER,
      useClass: RazorpayProvider,
    },
  ],
  controllers: [TenantSubscriptionController],
  exports: [TenantSubscriptionService],
})
export class TenantSubscriptionModule {}
