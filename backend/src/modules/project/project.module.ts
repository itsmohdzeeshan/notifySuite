import {
  Module,
  MiddlewareConsumer,
  RequestMethod,
  forwardRef,
} from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ProjectService } from './project.service';
import { ProjectController } from './project.controller';
import { Project } from './entities/project.entity';
import { TenantModule } from '../tenant/tenant.module';
import { EnvironmentMiddleware } from '../../common/middleware/environment.middleware';
import { SubscriberModule } from '../subscriber/subscriber.module';
import { ConfigService } from '../../config/config.service';
import { ProjectSettings } from './entities/project-settings.entity';
import { ProjectSettingsService } from './project-settings.service';
import { CommonModule } from '../../common/common.module';
import { WebPushModule } from '../web-push/web-push.module';
import { UsageModule } from '../usage/usage.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([Project, ProjectSettings]),
    TenantModule,
    forwardRef(() => SubscriberModule),
    CommonModule,
    forwardRef(() => WebPushModule),
    UsageModule,
  ],
  controllers: [ProjectController],
  providers: [ProjectService, ProjectSettingsService, ConfigService],
  exports: [TypeOrmModule, ProjectService],
})
export class ProjectModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(EnvironmentMiddleware).forRoutes('projects');
  }
}
