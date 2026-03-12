import { Controller, Get, Post, Delete, Param, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { MultiTenantQueueService } from './multi-tenant-queue.service';
import { RedisService } from '../redis/redis.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { TenantGuard } from '../tenant/guards/tenant.guard';

@ApiTags('Queue Management')
@Controller('queue-management')
@UseGuards(JwtAuthGuard)
export class QueueManagementController {
  constructor(
    private readonly multiTenantQueueService: MultiTenantQueueService,
    private readonly redisService: RedisService,
  ) {}

  @Get('health')
  @ApiOperation({ summary: 'Get queue health status' })
  @ApiResponse({ status: 200, description: 'Health status retrieved successfully' })
  async getHealthStatus() {
    const redisHealth = await this.redisService.healthCheck();
    const activeQueues = await this.multiTenantQueueService.getActiveTenantQueueNames();
    const totalTenantQueues = await this.redisService.getTotalTenantQueues();
    
    return {
      status: redisHealth.status === 'ok' ? 'healthy' : 'unhealthy',
      redis: redisHealth,
      queues: {
        active: activeQueues.length,
        total: totalTenantQueues,
        activeQueueNames: activeQueues,
      },
      timestamp: new Date().toISOString(),
    };
  }

  @Get('stats/:tenantId')
  @UseGuards(TenantGuard)
  @ApiOperation({ summary: 'Get queue statistics for a specific tenant' })
  @ApiResponse({ status: 200, description: 'Tenant queue statistics retrieved successfully' })
  async getTenantQueueStats(@Param('tenantId') tenantId: string) {
    const stats = await this.multiTenantQueueService.getTenantQueueStats(tenantId);
    const queueInfo = await this.redisService.getTenantQueueInfo(tenantId);
    
    return {
      tenantId,
      stats,
      queueInfo,
      timestamp: new Date().toISOString(),
    };
  }

  @Post('tenants/:tenantId/refresh')
  @UseGuards(TenantGuard)
  @ApiOperation({ summary: 'Refresh tenant queue last accessed time' })
  @ApiResponse({ status: 200, description: 'Tenant queue refreshed successfully' })
  async refreshTenantQueue(@Param('tenantId') tenantId: string) {
    await this.redisService.updateTenantQueueLastAccessed(tenantId);
    
    return {
      message: `Tenant queue ${tenantId} refreshed successfully`,
      tenantId,
      timestamp: new Date().toISOString(),
    };
  }
}