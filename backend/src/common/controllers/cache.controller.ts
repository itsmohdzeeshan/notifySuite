import { Controller, Get, Post, Delete, Param, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../modules/auth/guards/jwt-auth.guard';
import { CacheService } from '../services/cache.service';
import { CacheWarmingService } from '../services/cache-warming.service';

@ApiTags('Cache Management')
@Controller('cache')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
export class CacheController {
  constructor(
    private readonly cacheService: CacheService,
    private readonly cacheWarmingService: CacheWarmingService,
  ) {}

  @Get('stats')
  @ApiOperation({ summary: 'Get cache statistics' })
  @ApiResponse({
    status: 200,
    description: 'Cache statistics retrieved successfully',
  })
  async getCacheStats() {
    return this.cacheService.getStats();
  }

  @Post('warm-up')
  @ApiOperation({ summary: 'Trigger cache warming' })
  @ApiResponse({
    status: 200,
    description: 'Cache warming triggered successfully',
  })
  async warmUpCache() {
    await this.cacheWarmingService.warmUpFrequentData();
    return { message: 'Cache warming completed' };
  }

  @Post('warm-up/campaign/:campaignId')
  @ApiOperation({ summary: 'Warm up cache for specific campaign' })
  @ApiResponse({
    status: 200,
    description: 'Campaign cache warmed up successfully',
  })
  async warmUpCampaign(@Param('campaignId') campaignId: string) {
    await this.cacheWarmingService.warmUpCampaign(campaignId);
    return { message: `Cache warmed up for campaign ${campaignId}` };
  }

  @Post('warm-up/tenant/:tenantId')
  @ApiOperation({ summary: 'Warm up cache for specific tenant' })
  @ApiResponse({
    status: 200,
    description: 'Tenant cache warmed up successfully',
  })
  async warmUpTenant(@Param('tenantId') tenantId: string) {
    await this.cacheWarmingService.warmUpTenant(tenantId);
    return { message: `Cache warmed up for tenant ${tenantId}` };
  }

  @Delete('invalidate/tags')
  @ApiOperation({ summary: 'Invalidate cache by tags' })
  @ApiResponse({
    status: 200,
    description: 'Cache invalidated successfully',
  })
  async invalidateByTags(@Param('tags') tags: string[]) {
    const deleted = await this.cacheService.invalidateByTags(tags);
    return { message: `Invalidated ${deleted} cache entries`, deleted };
  }

  @Delete('clear')
  @ApiOperation({ summary: 'Clear all cache' })
  @ApiResponse({
    status: 200,
    description: 'Cache cleared successfully',
  })
  async clearCache() {
    const success = await this.cacheService.clear();
    return { message: success ? 'Cache cleared successfully' : 'Failed to clear cache', success };
  }
}
