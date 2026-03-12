import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { NotificationUsage } from './entities/notification-usage.entity';
import { UsageService } from './services/usage.service';
import { UsageController } from './usage.controller';
import { TenantSubscriptionModule } from '../tenant-subscription/tenant-subscription.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([NotificationUsage]),
    TenantSubscriptionModule,
  ],
  providers: [UsageService],
  controllers: [UsageController],
  exports: [UsageService],
})
export class UsageModule {}
