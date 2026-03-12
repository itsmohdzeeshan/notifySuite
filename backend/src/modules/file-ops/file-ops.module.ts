import { Module, forwardRef } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BullModule } from '@nestjs/bull';
import { FileOpsController } from './file-ops.controller';
import { Subscriber } from '../subscriber/entities/subscriber.entity';
import { SubscriberToken } from '../subscriber/entities/subscriber-token.entity';
import { Project } from '../project/entities/project.entity';
import { TenantModule } from '../tenant/tenant.module';
import { SubscriberModule } from '../subscriber/subscriber.module';
import { ProjectModule } from '../project/project.module';
import { TenantNotificationModule } from '../tenant-notification/tenant-notification.module';
import { EnvironmentMiddleware } from '../../common/middleware/environment.middleware';
import { MiddlewareConsumer } from '@nestjs/common';
import { FileOpsService } from './file-ops.service';
import { FileOpsProcessor } from './file-ops.processor';

@Module({
  imports: [
    TypeOrmModule.forFeature([Subscriber, SubscriberToken, Project]),
    BullModule.registerQueue({
      name: 'file-ops',
      defaultJobOptions: {
        removeOnComplete: 20, // Reduced from 100 to prevent disk space issues
        removeOnFail: 10, // Keep some failed jobs for debugging
        attempts: 3,
        backoff: {
          type: 'exponential',
          delay: 5000, // Increased delay for file operations
        },
        timeout: 360 * 60 * 1000, // 6 hours timeout for large imports (increased from 5 hours)
      },
    }),
    TenantModule,
    SubscriberModule,
    ProjectModule,
    TenantNotificationModule,
  ],
  controllers: [FileOpsController],
  providers: [FileOpsService, FileOpsProcessor],
  exports: [FileOpsService],
})
export class FileOpsModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(EnvironmentMiddleware).forRoutes(FileOpsController);
  }
}
