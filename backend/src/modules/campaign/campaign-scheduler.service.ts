import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { CampaignService } from './campaign.service';

@Injectable()
export class CampaignSchedulerService {
  private readonly logger = new Logger(CampaignSchedulerService.name);

  constructor(private readonly campaignService: CampaignService) {}

  /**
   * Sync campaign counters every 5 minutes for active campaigns
   */
  @Cron(CronExpression.EVERY_5_MINUTES)
  async syncActiveCampaignCounters() {
    this.logger.log('Starting scheduled sync of active campaign counters');
    try {
      await this.campaignService.syncAllActiveCampaignCounters();
      this.logger.log('Completed scheduled sync of active campaign counters');
    } catch (error) {
      this.logger.error('Error in scheduled campaign counter sync:', error);
    }
  }

  /**
   * Sync campaign counters every hour for all campaigns (backup)
   */
  @Cron(CronExpression.EVERY_HOUR)
  async backupAllCampaignCounters() {
    this.logger.log('Starting backup sync of all campaign counters');
    try {
      await this.campaignService.syncAllActiveCampaignCounters();
      this.logger.log('Completed backup sync of all campaign counters');
    } catch (error) {
      this.logger.error('Error in backup campaign counter sync:', error);
    }
  }
} 