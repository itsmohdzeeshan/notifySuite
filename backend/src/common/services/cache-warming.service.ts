import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { CacheService } from './cache.service';

@Injectable()
export class CacheWarmingService {
  private readonly logger = new Logger(CacheWarmingService.name);

  constructor(private readonly cacheService: CacheService) {}

  /**
   * Warm up frequently accessed data
   * Runs every 5 minutes
   */
  @Cron(CronExpression.EVERY_5_MINUTES)
  async warmUpFrequentData(): Promise<void> {
    this.logger.log('Starting cache warming for frequent data...');
    
    try {
      // Warm up campaign stats for active campaigns
      await this.warmUpActiveCampaignStats();
      
      // Warm up tenant queue information
      await this.warmUpTenantQueues();
      
      // Warm up project configurations
      await this.warmUpProjectConfigs();
      
      this.logger.log('Cache warming completed successfully');
    } catch (error) {
      this.logger.error('Cache warming failed:', error.message);
    }
  }

  /**
   * Warm up active campaign statistics
   */
  private async warmUpActiveCampaignStats(): Promise<void> {
    try {
      // This would typically fetch active campaigns from database
      // and pre-populate their stats in cache
      this.logger.debug('Warming up active campaign stats...');
      
      // Example implementation - in real app, you'd fetch from DB
      const activeCampaigns = await this.getActiveCampaigns();
      
      for (const campaignId of activeCampaigns) {
        const cacheKey = `campaign_stats:${campaignId}`;
        const exists = await this.cacheService.get(cacheKey);
        
        if (!exists) {
          // Pre-populate with default values
          await this.cacheService.set(cacheKey, {
            total: 0,
            sent: 0,
            delivered: 0,
            failed: 0,
            opened: 0,
            clicked: 0,
            deliveryRate: 0,
            openRate: 0,
            clickRate: 0,
          }, {
            ttl: 300, // 5 minutes
            namespace: 'campaigns',
            tags: ['campaign_stats', `campaign:${campaignId}`],
          });
        }
      }
      
      this.logger.debug(`Warmed up stats for ${activeCampaigns.length} active campaigns`);
    } catch (error) {
      this.logger.error('Error warming up campaign stats:', error.message);
    }
  }

  /**
   * Warm up tenant queue information
   */
  private async warmUpTenantQueues(): Promise<void> {
    try {
      this.logger.debug('Warming up tenant queue information...');
      
      // This would typically fetch active tenants from database
      const activeTenants = await this.getActiveTenants();
      
      for (const tenantId of activeTenants) {
        const cacheKey = `tenant_queue:${tenantId}`;
        const exists = await this.cacheService.get(cacheKey);
        
        if (!exists) {
          // Pre-populate with default queue info
          await this.cacheService.set(cacheKey, {
            queueName: `notifications-${tenantId}`,
            createdAt: Date.now(),
            lastAccessed: Date.now(),
            jobCount: 0,
          }, {
            ttl: 3600, // 1 hour
            namespace: 'tenants',
            tags: ['tenant_queues', `tenant:${tenantId}`],
          });
        }
      }
      
      this.logger.debug(`Warmed up queue info for ${activeTenants.length} active tenants`);
    } catch (error) {
      this.logger.error('Error warming up tenant queues:', error.message);
    }
  }

  /**
   * Warm up project configurations
   */
  private async warmUpProjectConfigs(): Promise<void> {
    try {
      this.logger.debug('Warming up project configurations...');
      
      // This would typically fetch active projects from database
      const activeProjects = await this.getActiveProjects();
      
      for (const projectId of activeProjects) {
        const cacheKey = `project_config:${projectId}`;
        const exists = await this.cacheService.get(cacheKey);
        
        if (!exists) {
          // Pre-populate with default project config
          await this.cacheService.set(cacheKey, {
            id: projectId,
            name: 'Unknown Project',
            settings: {},
            platformConfig: {},
            createdAt: new Date(),
          }, {
            ttl: 1800, // 30 minutes
            namespace: 'projects',
            tags: ['project_configs', `project:${projectId}`],
          });
        }
      }
      
      this.logger.debug(`Warmed up configs for ${activeProjects.length} active projects`);
    } catch (error) {
      this.logger.error('Error warming up project configs:', error.message);
    }
  }

  /**
   * Warm up cache for specific campaign
   */
  async warmUpCampaign(campaignId: string): Promise<void> {
    try {
      this.logger.debug(`Warming up cache for campaign ${campaignId}...`);
      
      const cacheKey = `campaign_stats:${campaignId}`;
      await this.cacheService.set(cacheKey, {
        total: 0,
        sent: 0,
        delivered: 0,
        failed: 0,
        opened: 0,
        clicked: 0,
        deliveryRate: 0,
        openRate: 0,
        clickRate: 0,
      }, {
        ttl: 300,
        namespace: 'campaigns',
        tags: ['campaign_stats', `campaign:${campaignId}`],
      });
      
      this.logger.debug(`Cache warmed up for campaign ${campaignId}`);
    } catch (error) {
      this.logger.error(`Error warming up campaign ${campaignId}:`, error.message);
    }
  }

  /**
   * Warm up cache for specific tenant
   */
  async warmUpTenant(tenantId: string): Promise<void> {
    try {
      this.logger.debug(`Warming up cache for tenant ${tenantId}...`);
      
      const cacheKey = `tenant_queue:${tenantId}`;
      await this.cacheService.set(cacheKey, {
        queueName: `notifications-${tenantId}`,
        createdAt: Date.now(),
        lastAccessed: Date.now(),
        jobCount: 0,
      }, {
        ttl: 3600,
        namespace: 'tenants',
        tags: ['tenant_queues', `tenant:${tenantId}`],
      });
      
      this.logger.debug(`Cache warmed up for tenant ${tenantId}`);
    } catch (error) {
      this.logger.error(`Error warming up tenant ${tenantId}:`, error.message);
    }
  }

  /**
   * Get active campaigns (placeholder - would fetch from DB)
   */
  private async getActiveCampaigns(): Promise<string[]> {
    // In a real implementation, this would query the database
    // for campaigns with status 'active' or 'running'
    return ['campaign-1', 'campaign-2', 'campaign-3'];
  }

  /**
   * Get active tenants (placeholder - would fetch from DB)
   */
  private async getActiveTenants(): Promise<string[]> {
    // In a real implementation, this would query the database
    // for tenants that have been active recently
    return ['tenant-1', 'tenant-2', 'tenant-3'];
  }

  /**
   * Get active projects (placeholder - would fetch from DB)
   */
  private async getActiveProjects(): Promise<string[]> {
    // In a real implementation, this would query the database
    // for projects that are not archived
    return ['project-1', 'project-2', 'project-3'];
  }
}
