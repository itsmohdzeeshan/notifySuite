import { Controller, Get, Param, UseGuards, Query, Put, Body } from '@nestjs/common';
import { SuperAdminService, TenantListResponse } from './super-admin.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { UserRole } from '../users/entities/user.entity';

@Controller('super-admin')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.SUPER_ADMIN)
export class SuperAdminController {
  constructor(private readonly superAdminService: SuperAdminService) {}

  @Get('tenants')
  async getAllTenants(
    @Query('page') page: number = 1,
    @Query('limit') limit: number = 50,
    @Query('search') search?: string,
    @Query('status') status?: string,
    @Query('plan') plan?: string,
  ): Promise<TenantListResponse> {
    return this.superAdminService.getAllTenants(
      { page, limit },
      { search, status, plan }
    );
  }

  @Get('tenants/:tenantId')
  async getTenantById(@Param('tenantId') tenantId: string) {
    return this.superAdminService.getTenantById(tenantId);
  }

  @Get('tenants/:tenantId/details')
  async getTenantDetails(@Param('tenantId') tenantId: string) {
    return this.superAdminService.getTenantDetails(tenantId);
  }

  @Get('tenants/:tenantId/subscription')
  async getTenantSubscription(@Param('tenantId') tenantId: string) {
    return this.superAdminService.getTenantSubscription(tenantId);
  }

  @Get('tenants/:tenantId/stats')
  async getTenantStats(@Param('tenantId') tenantId: string) {
    return this.superAdminService.getTenantStats(tenantId);
  }

  @Get('stats')
  async getSuperAdminStats() {
    return this.superAdminService.getSuperAdminStats();
  }

  @Get('tenants/:tenantId/users')
  async getTenantUsers(
    @Param('tenantId') tenantId: string,
    @Query('page') page: number = 1,
    @Query('limit') limit: number = 50,
  ) {
    return this.superAdminService.getTenantUsers(tenantId, { page, limit });
  }

  @Get('tenants/:tenantId/projects')
  async getTenantProjects(
    @Param('tenantId') tenantId: string,
    @Query('page') page: number = 1,
    @Query('limit') limit: number = 50,
  ) {
    return this.superAdminService.getTenantProjects(tenantId, { page, limit });
  }

  @Get('tenants/:tenantId/usage')
  async getTenantUsage(
    @Param('tenantId') tenantId: string,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
  ) {
    return this.superAdminService.getTenantUsage(tenantId, {
      startDate: startDate ? new Date(startDate) : undefined,
      endDate: endDate ? new Date(endDate) : undefined,
    });
  }

  @Put('tenants/:tenantId/plan')
  async updateTenantPlan(
    @Param('tenantId') tenantId: string,
    @Body() updatePlanDto: { plan: string; reason?: string },
  ) {
    return this.superAdminService.updateTenantPlan(tenantId, updatePlanDto.plan, updatePlanDto.reason);
  }
}
