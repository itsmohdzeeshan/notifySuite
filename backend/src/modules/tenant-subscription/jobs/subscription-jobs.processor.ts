import { Process, Processor } from '@nestjs/bull';
import { Logger } from '@nestjs/common';
import { Job } from 'bull';
import { SubscriptionJobsService } from './subscription-jobs.service';

@Processor('subscription-jobs')
export class SubscriptionJobsProcessor {
  private readonly logger = new Logger(SubscriptionJobsProcessor.name);

  constructor(private subscriptionJobsService: SubscriptionJobsService) {}

  @Process('recover-subscriptions')
  async handleSubscriptionRecovery(job: Job) {
    this.logger.debug(`Processing subscription recovery job ${job.id}`);
    await this.subscriptionJobsService.handleSubscriptionRecovery();
  }

  @Process('health-check')
  async handleHealthCheck(job: Job) {
    this.logger.debug(`Processing health check job ${job.id}`);
    await this.subscriptionJobsService.handleHealthCheck();
  }
}
