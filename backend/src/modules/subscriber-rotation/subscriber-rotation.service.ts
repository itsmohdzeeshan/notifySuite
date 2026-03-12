import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { SubscriberService } from '../subscriber/subscriber.service';

@Injectable()
export class SubscriberRotationService {
  private readonly logger = new Logger(SubscriberRotationService.name);

  constructor(private readonly subscriberService: SubscriberService) {}

  @Cron(CronExpression.EVERY_DAY_AT_MIDNIGHT)
  async handleTokenRotation() {
    const rotated = await this.subscriberService.rotateInactiveTokens(90);
    this.logger.log(`Rotated ${rotated} inactive tokens`);
  }
}
