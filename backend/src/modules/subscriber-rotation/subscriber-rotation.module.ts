import { Module } from '@nestjs/common';
import { SubscriberRotationService } from './subscriber-rotation.service';
import { SubscriberModule } from '../subscriber/subscriber.module';

@Module({
  imports: [SubscriberModule],
  providers: [SubscriberRotationService],
})
export class SubscriberRotationModule {}
