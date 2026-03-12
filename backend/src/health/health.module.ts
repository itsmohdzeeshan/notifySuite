import { Module } from '@nestjs/common';
import { TerminusModule } from '@nestjs/terminus';
import { HealthController } from './health.controller';
import { ConfigModule } from '../config/config.module';
import { HttpModule } from '@nestjs/axios';
import { MemoryMonitorService } from '../common/services/memory-monitor.service';

@Module({
  imports: [TerminusModule, ConfigModule, HttpModule],
  controllers: [HealthController],
  providers: [MemoryMonitorService],
  exports: [MemoryMonitorService],
})
export class HealthModule {}
