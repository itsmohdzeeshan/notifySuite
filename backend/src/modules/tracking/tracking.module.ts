import { Module } from '@nestjs/common';
import { ConfigModule } from '../../config/config.module';
import { TrackingService } from './tracking.service';

@Module({
  imports: [ConfigModule],
  controllers: [],
  providers: [TrackingService],
  exports: [TrackingService],
})
export class TrackingModule {}
