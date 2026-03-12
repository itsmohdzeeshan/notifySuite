import { Injectable, Logger } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bull';
import { Queue } from 'bull';
import { TenantSubscriptionService } from '../tenant-subscription.service';

@Injectable()
export class SubscriptionJobsService {
  private readonly logger = new Logger(SubscriptionJobsService.name);

  constructor(
    @InjectQueue('subscription-jobs') private subscriptionQueue: Queue,
    private subscriptionService: TenantSubscriptionService,
  ) {}

  async scheduleSubscriptionRecovery() {
    await this.subscriptionQueue.add(
      'recover-subscriptions',
      {},
      {
        repeat: {
          cron: '0 * * * *', // Every hour
        },
        attempts: 3,
        backoff: {
          type: 'exponential',
          delay: 1000,
        },
      },
    );
  }

  async scheduleHealthCheck() {
    await this.subscriptionQueue.add(
      'health-check',
      {},
      {
        repeat: {
          cron: '0 0 * * *', // Every day at midnight
        },
        attempts: 3,
        backoff: {
          type: 'exponential',
          delay: 1000,
        },
      },
    );
  }

  async handleSubscriptionRecovery() {
    this.logger.log('Starting subscription recovery check');
    try {
      await this.subscriptionService.validateAndRecoverSubscriptions();
      this.logger.log('Completed subscription recovery check');
    } catch (error) {
      this.logger.error(
        'Failed to complete subscription recovery check',
        error,
      );
      throw error; // Let BullMQ handle retries
    }
  }

  async handleHealthCheck() {
    this.logger.log('Starting health check');
    try {
      await this.subscriptionService.checkHealth();
      this.logger.log('Completed health check');
    } catch (error) {
      this.logger.error('Failed to complete health check', error);
      throw error; // Let BullMQ handle retries
    }
  }
}
