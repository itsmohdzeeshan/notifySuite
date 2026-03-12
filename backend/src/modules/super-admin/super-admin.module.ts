import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { SuperAdminController } from './super-admin.controller';
import { SuperAdminService } from './super-admin.service';
import { Tenant } from '../tenant/entities/tenant.entity';
import { User } from '../users/entities/user.entity';
import { Project } from '../project/entities/project.entity';
import { Subscriber } from '../subscriber/entities/subscriber.entity';
import { Campaign } from '../campaign/entities/campaign.entity';
import { TenantSubscription } from '../tenant-subscription/tenant-subscription.entity';
import { NotificationUsage } from '../usage/entities/notification-usage.entity';
import { CampaignEvent } from '../campaign/entities/campaign-event.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Tenant,
      User,
      Project,
      Subscriber,
      Campaign,
      TenantSubscription,
      NotificationUsage,
      CampaignEvent,
    ]),
  ],
  controllers: [SuperAdminController],
  providers: [SuperAdminService],
  exports: [SuperAdminService],
})
export class SuperAdminModule {}
