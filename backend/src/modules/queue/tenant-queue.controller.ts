import { Controller, Get, Param, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { TenantQueueManagerService } from './tenant-queue-manager.service';

@ApiTags('Tenant Queue Management')
@Controller('tenant-queues')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
export class TenantQueueController {
  constructor(
    private readonly tenantQueueManager: TenantQueueManagerService,
  ) {}

  @Get('stats/:tenantId')
  @ApiOperation({ summary: 'Get tenant-specific queue statistics' })
  @ApiResponse({
    status: 200,
    description: 'Tenant queue statistics retrieved successfully',
  })
  async getTenantQueueStats(@Param('tenantId') tenantId: string) {
    const stats = await this.tenantQueueManager.getTenantQueueStats(tenantId);
    return {
      tenantId,
      ...stats,
      timestamp: new Date().toISOString(),
    };
  }

  @Get('active-tenants')
  @ApiOperation({ summary: 'Get list of active tenants with queues' })
  @ApiResponse({
    status: 200,
    description: 'Active tenants retrieved successfully',
  })
  async getActiveTenants() {
    const tenants = this.tenantQueueManager.getActiveTenants();
    return {
      activeTenants: tenants,
      count: tenants.length,
      timestamp: new Date().toISOString(),
    };
  }

  @Get('health')
  @ApiOperation({ summary: 'Get overall tenant queue health' })
  @ApiResponse({
    status: 200,
    description: 'Queue health status retrieved successfully',
  })
  async getQueueHealth() {
    const activeTenants = this.tenantQueueManager.getActiveTenants();
    const healthChecks = await Promise.all(
      activeTenants.map(async (tenantId) => {
        const stats = await this.tenantQueueManager.getTenantQueueStats(tenantId);
        return {
          tenantId,
          ...stats,
          health: this.calculateHealthStatus(stats),
        };
      })
    );

    const overallHealth = this.calculateOverallHealth(healthChecks);

    return {
      overallHealth,
      tenantHealth: healthChecks,
      totalTenants: activeTenants.length,
      timestamp: new Date().toISOString(),
    };
  }

  private calculateHealthStatus(stats: any): 'healthy' | 'warning' | 'critical' {
    const totalJobs = stats.waiting + stats.active + stats.failed;
    
    if (stats.failed > 50) return 'critical';
    if (stats.waiting > 1000) return 'critical';
    if (stats.failed > 20 || stats.waiting > 500) return 'warning';
    
    return 'healthy';
  }

  private calculateOverallHealth(tenantHealth: any[]): 'healthy' | 'warning' | 'critical' {
    const criticalCount = tenantHealth.filter(t => t.health === 'critical').length;
    const warningCount = tenantHealth.filter(t => t.health === 'warning').length;
    
    if (criticalCount > 0) return 'critical';
    if (warningCount > tenantHealth.length * 0.3) return 'warning';
    
    return 'healthy';
  }
}
