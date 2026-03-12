import { Module, MiddlewareConsumer, RequestMethod } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Template } from './entities/template.entity';
import { TemplateService } from './template.service';
import { TemplateController } from './template.controller';
import { TenantModule } from '../tenant/tenant.module';
import { EnvironmentMiddleware } from '../../common/middleware/environment.middleware';

@Module({
  imports: [TypeOrmModule.forFeature([Template]), TenantModule],
  providers: [TemplateService],
  controllers: [TemplateController],
  exports: [TemplateService],
})
export class TemplateModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(EnvironmentMiddleware).forRoutes('templates');
  }
}
