import { Module, forwardRef } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CampaignController } from './campaign.controller';
import { CampaignService } from './campaign.service';
import { CampaignSchedulerService } from './campaign-scheduler.service';
import { Campaign } from './entities/campaign.entity';
import { CampaignEvent } from './entities/campaign-event.entity';
import { Subscriber } from '../subscriber/entities/subscriber.entity';
import { SubscriberModule } from '../subscriber/subscriber.module';
import { QueueModule } from '../queue/queue.module';
import { ProjectModule } from '../project/project.module';
import { TenantModule } from '../tenant/tenant.module';
import { TenantNotificationModule } from '../tenant-notification/tenant-notification.module';
import { ConfigModule } from '../../config/config.module';
import { CommonModule } from '../../common/common.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([Campaign, CampaignEvent, Subscriber]),
    forwardRef(() => SubscriberModule),
    forwardRef(() => QueueModule),
    forwardRef(() => ProjectModule),
    TenantModule,
    TenantNotificationModule,
    ConfigModule,
    CommonModule,
  ],
  controllers: [CampaignController],
  providers: [CampaignService, CampaignSchedulerService],
  exports: [CampaignService],
})
export class CampaignModule {}
