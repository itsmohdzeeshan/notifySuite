import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Tenant } from './entities/tenant.entity';
import { TenantService } from './tenant.service';
import { TenantController } from './tenant.controller';
import { UsageModule } from '../usage/usage.module';
import { PlanValidationService } from './services/plan-validation.service';
import { Project } from '../project/entities/project.entity';
import { Template } from '../template/entities/template.entity';

@Module({
  imports: [TypeOrmModule.forFeature([Tenant, Project, Template]), UsageModule],
  providers: [TenantService, PlanValidationService],
  controllers: [TenantController],
  exports: [TenantService, PlanValidationService],
})
export class TenantModule {}
