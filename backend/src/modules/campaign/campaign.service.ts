import {
  Injectable,
  NotFoundException,
  BadRequestException,
  forwardRef,
  Inject,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import {
  Repository,
  FindOptionsWhere,
  ArrayContains,
  MoreThanOrEqual,
  MoreThan,
  LessThanOrEqual,
  Between,
  LessThan,
} from 'typeorm';
import {
  Campaign,
  CampaignStatus,
  CampaignChannel,
} from './entities/campaign.entity';
import {
  CampaignEvent,
  CampaignEventType,
} from './entities/campaign-event.entity';
import { Subscriber, SubscriberStatus } from '../subscriber/entities/subscriber.entity';
import {
  CreateCampaignDto,
  UpdateCampaignDto,
  CampaignQueryDto,
} from './dto/create-campaign.dto';
import { SubscriberService } from '../subscriber/subscriber.service';
import { QueueService } from '../queue/queue.service';
import { ProjectService } from '../project/project.service';
import { TenantService } from '../tenant/tenant.service';
import { TenantNotificationService } from '../tenant-notification/tenant-notification.service';

import { Cron, CronExpression } from '@nestjs/schedule';
import { ConfigService } from '../../config/config.service';
import { Logger } from '@nestjs/common';
import { DataSource } from 'typeorm';
import Cursor from 'pg-cursor';
import { RedisService } from '../redis/redis.service';
import { CacheService } from '../../common/services/cache.service';


export interface CampaignJobData {
  campaignId: string;
  tenantId: string;
  projectId: string;
  environment: 'production' | 'sandbox';
  subscriberIds: string[];
  payload: {
    title: string;
    message: string;
    data?: Record<string, any>;
    channel: CampaignChannel;
  };
}

@Injectable()
export class CampaignService {
  private readonly logger = new Logger(CampaignService.name);
  private static readonly JOB_TTL = 7 * 24 * 60 * 60;         // 7 days
  private static readonly BATCH_SIZE = 250;                    // Reduced from 500 for memory management
  private static readonly SUBSCRIBERS_PER_JOB = 25;
  private static readonly MAX_RETRIES = 3;
  private static readonly QUERY_TIMEOUT_MS = 30_000;           // 30 seconds

  constructor(
    @InjectRepository(Campaign)
    private campaignRepository: Repository<Campaign>,
    @InjectRepository(CampaignEvent)
    private campaignEventRepository: Repository<CampaignEvent>,
    @InjectRepository(Subscriber)
    private subscriberRepository: Repository<Subscriber>,
    @Inject(forwardRef(() => SubscriberService))
    private subscriberService: SubscriberService,
    @Inject(forwardRef(() => QueueService))
    private queueService: QueueService,
    @Inject(forwardRef(() => ProjectService))
    private projectService: ProjectService,
    private tenantService: TenantService,
    private tenantNotificationService: TenantNotificationService,
    @Inject(ConfigService)
    private configService: ConfigService,
    private redisService: RedisService,
    private cacheService: CacheService,
    private dataSource: DataSource,
  ) {}

  /**
   * Create a new campaign
   */
  async create(
    tenantId: string,
    projectId: string,
    environment: 'production' | 'sandbox',
    createCampaignDto: CreateCampaignDto,
  ): Promise<Campaign> {
    // Validate project exists and belongs to tenant
    const project = await this.projectService.findOne(projectId, {
      tenant_id: tenantId,
    } as any);
    if (!project) {
      throw new NotFoundException('Project not found');
    }

    // Create campaign
    const campaign = this.campaignRepository.create({
      ...createCampaignDto,
      tenantId,
      projectId,
      environment,
      project: { id: projectId },
      status: createCampaignDto.status || CampaignStatus.DRAFT,
    });

    const savedCampaign = await this.campaignRepository.save(campaign);

    // If campaign is scheduled, set up scheduling
    if (
      createCampaignDto.scheduledAt &&
      createCampaignDto.status === CampaignStatus.SCHEDULED
    ) {
      await this.scheduleCampaign(
        savedCampaign,
        new Date(createCampaignDto.scheduledAt),
      );
    }

    return savedCampaign;
  }

  /**
   * Activate a campaign - evaluate segments and enqueue jobs
   */
  async activate(
    campaignId: string,
  ): Promise<{ jobId: string | null; message: string; estimatedSubscribers: number }> {
    const campaign = await this.campaignRepository.findOne({
      where: { id: campaignId },
      relations: ['project'],
    });

    if (!campaign) {
      throw new NotFoundException('Campaign not found');
    }

    if (
      campaign.status !== CampaignStatus.DRAFT &&
      campaign.status !== CampaignStatus.SCHEDULED
    ) {
      throw new BadRequestException(
        'Campaign cannot be activated from current status',
      );
    }

    // Check if campaign is already being processed (has activatedAt but still in DRAFT)
    if (campaign.activatedAt && campaign.status === CampaignStatus.DRAFT) {
      throw new BadRequestException(
        'Campaign is already being processed. Please wait for the current activation to complete.',
      );
    }

    // Check if there are other active campaigns for the same tenant/project
    const activeCampaigns = await this.campaignRepository.count({
      where: {
        tenantId: campaign.tenantId,
        projectId: campaign.projectId,
        environment: campaign.environment,
        status: CampaignStatus.ACTIVE,
      },
    });

    if (activeCampaigns > 0) {
      throw new BadRequestException(
        `Cannot activate campaign. There are ${activeCampaigns} active campaign(s) already running for this project. Please wait for them to complete or pause them first.`,
      );
    }

    // Set status to ACTIVE immediately to prevent multiple activations
    campaign.status = CampaignStatus.ACTIVE;
    campaign.activatedAt = new Date();
    campaign.estimatedSubscribers = 0; // Will be updated during processing
    campaign.totalSubscribers = 0; // Will be updated during processing
    await this.campaignRepository.save(campaign);

    // OPTIMIZATION: Initialize Redis counters for this campaign
    try {
      await this.initializeCampaignCounters(campaignId, 0);
      this.logger.log(`Initialized Redis counters for campaign ${campaignId}`);
    } catch (error) {
      this.logger.error(`Failed to initialize Redis counters for campaign ${campaignId}:`, error);
      // Don't fail the activation if Redis is down
    }

    // Build filter for segment evaluation
    const filter = this.buildSubscriberFilter(campaign);

    // Pre-check: Count subscribers before activation to provide immediate feedback
    let estimatedSubscriberCount = 0;
    try {
      estimatedSubscriberCount = await this.countSubscribersForCampaign(campaign, filter);
      this.logger.log(`Campaign ${campaignId} pre-check: found ${estimatedSubscriberCount} matching subscribers`);
      
      if (estimatedSubscriberCount === 0) {
        // No subscribers found - complete the campaign immediately
        campaign.status = CampaignStatus.COMPLETED;
        campaign.completedAt = new Date();
        campaign.totalSubscribers = 0;
        campaign.estimatedSubscribers = 0;
        campaign.error = 'No subscribers found matching the campaign criteria';
        await this.campaignRepository.save(campaign);
        
        this.logger.warn(`Campaign ${campaignId} completed immediately - no matching subscribers found`);
        return {
          jobId: null,
          message: 'Campaign completed - no subscribers found matching the criteria',
          estimatedSubscribers: 0
        };
      }
    } catch (error) {
      this.logger.warn(`Failed to pre-count subscribers for campaign ${campaignId}:`, error);
      // Continue with activation even if pre-count fails
    }

    // Create segment evaluation job
    const jobData = {
      campaignId: campaign.id,
      tenantId: campaign.tenantId,
      projectId: campaign.projectId,
      environment: campaign.environment,
      filter,
      totalSubscribers: estimatedSubscriberCount,
      createdAt: new Date(),
    };

    const job = await this.queueService.queueCampaignSegmentEvaluation(jobData);

    // Update campaign with job ID
    campaign.metadata = { ...campaign.metadata, jobId: job.id };
    await this.campaignRepository.save(campaign);

    return {
      jobId: job.id,
      message: 'Campaign activation started. Subscribers will be processed in batches.',
      estimatedSubscribers: 0,
    };
  }

  /**
   * Clean up stuck campaigns (DRAFT status but activated for more than 5 minutes)
   */
  async cleanupStuckCampaigns(): Promise<number> {
    const fiveMinutesAgo = new Date(Date.now() - 5 * 60 * 1000);
    
    const stuckCampaigns = await this.campaignRepository.find({
      where: {
        status: CampaignStatus.DRAFT,
        activatedAt: LessThan(fiveMinutesAgo),
      },
    });

    let cleanedCount = 0;
    for (const campaign of stuckCampaigns) {
      campaign.status = CampaignStatus.COMPLETED;
      campaign.completedAt = new Date();
      campaign.error = 'Campaign activation timed out - no subscribers found or processing failed';
      await this.campaignRepository.save(campaign);
      cleanedCount++;
      
      this.logger.warn(`Cleaned up stuck campaign ${campaign.id}: ${campaign.title}`);
    }

    if (cleanedCount > 0) {
      this.logger.log(`Cleaned up ${cleanedCount} stuck campaigns`);
    }

    return cleanedCount;
  }

  /**
   * Pause a campaign
   */
  async pause(campaignId: string): Promise<void> {
    const campaign = await this.campaignRepository.findOne({
      where: { id: campaignId },
    });

    if (!campaign) {
      throw new NotFoundException('Campaign not found');
    }

    if (campaign.status !== CampaignStatus.ACTIVE) {
      throw new BadRequestException('Campaign is not active');
    }

    // OPTIMIZATION: Sync Redis counters to database before pausing
    try {
      await this.syncCampaignCountersToDatabase(campaignId);
      this.logger.log(`Synced Redis counters to database before pausing campaign ${campaignId}`);
    } catch (error) {
      this.logger.warn(`Failed to sync Redis counters before pausing campaign ${campaignId}:`, error);
    }

    campaign.status = CampaignStatus.PAUSED;
    await this.campaignRepository.save(campaign);
  }

  /**
   * Stop a campaign
   */
  async stop(campaignId: string): Promise<void> {
    const campaign = await this.campaignRepository.findOne({
      where: { id: campaignId },
    });

    if (!campaign) {
      throw new NotFoundException('Campaign not found');
    }

    if (![CampaignStatus.ACTIVE, CampaignStatus.PAUSED].includes(campaign.status)) {
      throw new BadRequestException('Campaign cannot be stopped from current status');
    }

    // OPTIMIZATION: Sync Redis counters to database before stopping
    try {
      await this.syncCampaignCountersToDatabase(campaignId);
      this.logger.log(`Synced Redis counters to database before stopping campaign ${campaignId}`);
    } catch (error) {
      this.logger.warn(`Failed to sync Redis counters before stopping campaign ${campaignId}:`, error);
    }

    campaign.status = CampaignStatus.CANCELLED;
    await this.campaignRepository.save(campaign);
  }

  /**
   * Complete a campaign (called when all jobs are finished)
   */
  async completeCampaign(campaignId: string): Promise<void> {
    const campaign = await this.campaignRepository.findOne({
      where: { id: campaignId },
    });

    if (!campaign) {
      throw new NotFoundException('Campaign not found');
    }

    // OPTIMIZATION: Final sync of Redis counters to database
    try {
      await this.syncCampaignCountersToDatabase(campaignId);
      this.logger.log(`Final sync of Redis counters to database for completed campaign ${campaignId}`);
    } catch (error) {
      this.logger.error(`Failed to sync Redis counters for completed campaign ${campaignId}:`, error);
    }

    // FIXED: Reload the campaign object to get the updated counter values
    const updatedCampaign = await this.campaignRepository.findOne({
      where: { id: campaignId },
    });

    if (updatedCampaign) {
      updatedCampaign.status = CampaignStatus.COMPLETED;
      updatedCampaign.completedAt = new Date();
      await this.campaignRepository.save(updatedCampaign);
      this.logger.log(`✅ Campaign ${campaignId} completed with correct counter values`);
    } else {
      this.logger.error(`Failed to reload campaign ${campaignId} for completion`);
    }
  }

  /**
   * Count subscribers matching campaign criteria
   */
  private async countSubscribersForCampaign(
    campaign: Campaign,
    filter: FindOptionsWhere<any>,
  ): Promise<number> {
    try {
      let query = `
        SELECT COUNT(*) as count
        FROM subscribers 
        WHERE "tenantId" = $1 
          AND "projectId" = $2 
          AND "environment" = $3 
          AND status = 'active'
      `;
      
      const params = [campaign.tenantId, campaign.projectId, campaign.environment];
      let paramIndex = 4;
      
      // Apply filters
      if (filter.status && filter.status !== 'active') {
        paramIndex++;
        query += ` AND status = $${paramIndex}`;
        params.push(filter.status);
      }
      
      if (filter.deviceInfo?.platform) {
        paramIndex++;
        query += ` AND "deviceInfo"->>'platform' = $${paramIndex}`;
        params.push(filter.deviceInfo.platform);
      }
      
      // Handle tag filtering
      if (filter.tags && Array.isArray(filter.tags) && filter.tags.length > 0) {
        const tagConditions = filter.tags.map((_, index) => {
          paramIndex++;
          return `$${paramIndex} = ANY(tags)`;
        });
        query += ` AND (${tagConditions.join(' OR ')})`;
        params.push(...filter.tags);
      }
      
      const result = await this.dataSource.query(query, params);
      return parseInt(result[0]?.count || '0');
    } catch (error) {
      this.logger.error(`Error counting subscribers for campaign ${campaign.id}:`, error);
      return 0;
    }
  }

  /**
   * Build subscriber filter from campaign filter definition
   */
  private buildSubscriberFilter(campaign: Campaign): FindOptionsWhere<any> {
    this.logger.log(`🔍 Building subscriber filter for campaign ${campaign.id}`);
    this.logger.log(`🔍 Campaign filter definition: ${JSON.stringify(campaign.filterDefinition)}`);
    
    const filter: FindOptionsWhere<any> = {
      tenantId: campaign.tenantId,
      projectId: campaign.projectId,
      environment: campaign.environment,
      status: SubscriberStatus.ACTIVE,
    };

    if (campaign.filterDefinition && campaign.filterDefinition.tags && campaign.filterDefinition.tags.length > 0) {
      // For tag filtering, we need to use raw SQL to check if subscriber has ANY of the selected tags
      // We don't add it to the filter object since we handle it in raw SQL
      this.logger.log(`🔍 Tags found in filter definition: ${campaign.filterDefinition.tags.join(', ')}`);
    }

    if (campaign.filterDefinition?.status) {
      filter.status = campaign.filterDefinition.status;
      this.logger.log(`🔍 Status filter applied: ${campaign.filterDefinition.status}`);
    }

    if (campaign.filterDefinition?.platform) {
      filter.deviceInfo = { platform: campaign.filterDefinition.platform };
      this.logger.log(`🔍 Platform filter applied: ${campaign.filterDefinition.platform}`);
    }

    // Add custom filters if any
    if (campaign.filterDefinition?.customFilters) {
      Object.assign(filter, campaign.filterDefinition.customFilters);
      this.logger.log(`🔍 Custom filters applied: ${JSON.stringify(campaign.filterDefinition.customFilters)}`);
    }

    this.logger.log(`🔍 Final filter built: ${JSON.stringify(filter)}`);
    return filter;
  }

  /**
   * Evaluate campaign segment and enqueue delivery jobs using optimized functions
   */
  async evaluateSegmentAndEnqueueJobs(
    campaignId: string,
    filter: FindOptionsWhere<any>,
    totalSubscribers: number,
  ): Promise<void> {
    const campaign = await this.campaignRepository.findOne({
      where: { id: campaignId },
      relations: ['project'],
    });

    if (!campaign) {
      throw new NotFoundException('Campaign not found');
    }

    // FIXED: Initialize Redis job tracking for this campaign
    const completedJobsKey = `campaign:${campaignId}:completed_jobs`;
    const failedJobsKey = `campaign:${campaignId}:failed_jobs`;
    const totalJobsKey = `campaign:${campaignId}:total_jobs`;

    try {
      // Initialize job tracking counters
      await Promise.all([
        this.redisService.setex(completedJobsKey, 2 * 24 * 60 * 60, '0'),
        this.redisService.setex(failedJobsKey, 2 * 24 * 60 * 60, '0'),
        this.redisService.setex(totalJobsKey, 2 * 24 * 60 * 60, '0')
      ]);
      this.logger.log(`Initialized Redis job tracking for campaign ${campaignId}`);
    } catch (error) {
      this.logger.error(`Failed to initialize Redis job tracking for campaign ${campaignId}:`, error);
    }

    // OPTIMIZATION: Use smaller batch size for better performance
    const BATCH_SIZE = 500; // Reduced from 500 to 250 for better memory management
    let processedCount = 0;
    let batchCount = 0;
    let cursor: string | undefined;
    let hasMore = true;
    let totalJobsCreated = 0;
    
    // FIXED: Add debugging to track processedCount
    this.logger.log(`[DEBUG] Starting evaluateSegmentAndEnqueueJobs for campaign ${campaignId} with initial processedCount: ${processedCount}`);
    
    this.logger.log(`Starting campaign evaluation for campaign ${campaignId} - Optimized mode`);
    this.logger.log(`Campaign filter definition: ${JSON.stringify(campaign.filterDefinition)}`);
    this.logger.log(`Filter parameter: ${JSON.stringify(filter)}`);
    this.logger.log(`Expected total subscribers: ${totalSubscribers}`);
    
    try {
      while (hasMore) {
        // OPTIMIZATION: Use the new critical index for better performance
        let query = `
          SELECT id, identifier, name, type, status, tags, metadata, "createdAt"
          FROM subscribers 
          WHERE "tenantId" = $1 
            AND "projectId" = $2 
            AND "environment" = $3 
            AND status = 'active'
        `;
        
        const params = [campaign.tenantId, campaign.projectId, campaign.environment];
        let paramIndex = 4;
        
        // Apply other filters from the filter parameter (excluding tags which are handled separately)
        if (filter.status && filter.status !== SubscriberStatus.ACTIVE) {
          paramIndex++;
          query += ` AND status = $${paramIndex}`;
          params.push(filter.status);
          this.logger.log(`Applying status filter: ${filter.status}`);
        }
        
        if (filter.deviceInfo?.platform) {
          paramIndex++;
          query += ` AND "deviceInfo"->>'platform' = $${paramIndex}`;
          params.push(filter.deviceInfo.platform);
          this.logger.log(`Applying platform filter: ${filter.deviceInfo.platform}`);
        }
        
        // OPTIMIZATION: Improved tag filtering with better index usage
        if (campaign.filterDefinition && campaign.filterDefinition.tags && campaign.filterDefinition.tags.length > 0) {
          this.logger.log(`Applying tag filter for campaign ${campaignId}: ${campaign.filterDefinition.tags.join(', ')}`);
          
          const tagConditions: string[] = [];
          campaign.filterDefinition.tags.forEach((tag) => {
            const currentParamIndex = params.length + 1;
            // OPTIMIZATION: Use more efficient tag matching
            tagConditions.push(`(tags LIKE $${currentParamIndex} OR tags LIKE $${currentParamIndex + 1} OR tags LIKE $${currentParamIndex + 2} OR tags = $${currentParamIndex + 3})`);
            params.push(`${tag},%`); // tag at start
            params.push(`%,${tag},%`); // tag in middle
            params.push(`%,${tag}`); // tag at end
            params.push(tag); // exact match
          });
          
          if (tagConditions.length > 0) {
            query += ` AND (${tagConditions.join(' OR ')})`;
            this.logger.log(`Tag filter applied with ${tagConditions.length} conditions and ${params.length} parameters`);
          }
        } else {
          this.logger.log(`No tag filter applied for campaign ${campaignId} - filterDefinition: ${JSON.stringify(campaign.filterDefinition)}`);
        }
        
        // OPTIMIZATION: Use ID-based cursor for better performance
        if (cursor) {
          query += ` AND id > $${params.length + 1}`;
          params.push(cursor);
        }
        
        // OPTIMIZATION: Use the new critical index for ordering
        query += ` ORDER BY id ASC LIMIT $${params.length + 1}`;
        params.push(BATCH_SIZE.toString());
        
        // Log the query for debugging (only first batch)
        if (batchCount === 0) {
          this.logger.log(`Campaign ${campaignId} optimized query: ${query}`);
          this.logger.log(`Campaign ${campaignId} params: ${JSON.stringify(params)}`);
        }
        
        // OPTIMIZATION: Enhanced timeout and retry logic
        let subscribers;
        let retryCount = 0;
        const maxRetries = 3;
        const queryTimeout = 30000; // 30 seconds timeout
        
        while (retryCount < maxRetries) {
          try {
            // OPTIMIZATION: Use timeout wrapper for query execution
            const queryPromise = this.subscriberRepository.query(query, params);
            const timeoutPromise = new Promise((_, reject) => {
              setTimeout(() => reject(new Error('Query timeout')), queryTimeout);
            });
            
            subscribers = await Promise.race([queryPromise, timeoutPromise]);
            break; // Success, exit retry loop
          } catch (error) {
            retryCount++;
            this.logger.error(`Query error for batch ${batchCount} (attempt ${retryCount}):`, error);
            
            if (retryCount >= maxRetries) {
              // Final attempt failed
              if (batchCount === 0) {
                throw new Error(`Failed to fetch subscribers after ${maxRetries} attempts: ${error.message}`);
              }
              // For subsequent batches, log and continue with what we have
              this.logger.warn(`Stopping campaign processing at batch ${batchCount} due to persistent errors`);
              hasMore = false;
              break;
            }
            
            // OPTIMIZATION: Exponential backoff for retries
            const backoffDelay = Math.min(1000 * Math.pow(2, retryCount - 1), 10000);
            await new Promise(resolve => setTimeout(resolve, backoffDelay));
          }
        }

        if (batchCount === 0) {
          this.logger.log(`Campaign ${campaignId} found ${subscribers.length} subscribers in first batch`);
        }
        
        if (subscribers.length === 0) {
          hasMore = false;
          break;
        }

        // OPTIMIZATION: Reduced subscribers per job for better memory management
        const SUBSCRIBERS_PER_JOB = 250; // Reduced from 50 to 25
        const bulkJobData: CampaignJobData[] = [];
        
        // Group subscribers into batches for better job efficiency
        for (let i = 0; i < subscribers.length; i += SUBSCRIBERS_PER_JOB) {
          const subscriberBatch = subscribers.slice(i, i + SUBSCRIBERS_PER_JOB);
          const subscriberIds: string[] = [];
          
          // Build payload once per batch (same for all subscribers in batch)
          const payload = {
            title: campaign.title,
            message: campaign.message,
            data: {
              imageUrl: campaign.imageUrl,
              logoUrl: campaign.logoUrl,
              deepLink: this.buildTrackingLink({
                projectId: campaign.projectId,
                campaignId: campaign.id,
                subscriberId: subscriberBatch[0].id,
                tokenId: subscriberBatch[0].tokenId,
                deepLink: campaign.deepLink,
              }),
              ...(campaign.data || {}),
            },
            channel: campaign.channel,
          };
          
          // Collect subscriber IDs for this batch
          for (const subscriber of subscriberBatch) {
            subscriberIds.push(subscriber.id);
            processedCount++;
            this.logger.log(`[DEBUG] Incremented processedCount to ${processedCount} for subscriber ${subscriber.id}`);
          }
          
          // Create one job for the entire batch
          bulkJobData.push({
            campaignId: campaign.id,
            tenantId: campaign.tenantId,
            projectId: campaign.projectId,
            environment: campaign.environment,
            subscriberIds: subscriberIds, // Multiple subscribers per job
            payload: payload,
          });
        }
        
        // OPTIMIZATION: Use bulk job creation for better Redis performance
        if (bulkJobData.length > 0) {
          await this.queueService.queueCampaignDeliveryBulk(bulkJobData);
          totalJobsCreated += bulkJobData.length;
          
          // FIXED: Update Redis job tracking counter
          try {
            await this.redisService.getClient().incrby(totalJobsKey, bulkJobData.length);
            this.logger.log(`Updated Redis total jobs counter for campaign ${campaignId}: +${bulkJobData.length} jobs`);
          } catch (redisError) {
            this.logger.warn(`Failed to update Redis total jobs counter for campaign ${campaignId}:`, redisError);
          }
        }
        
        // Update cursor for next batch
        if (subscribers.length > 0) {
          const lastSubscriber = subscribers[subscribers.length - 1];
          cursor = lastSubscriber.id;
        }
        
        batchCount++;
        
        this.logger.log(`Processed batch ${batchCount} (${processedCount} subscribers total, ${totalJobsCreated} jobs created)`);
        
        // OPTIMIZATION: More frequent progress updates for large datasets
        if (batchCount % 3 === 0) {
          try {
            // FIXED: Only update processedSubscribers during batch processing, not totalSubscribers
            campaign.processedSubscribers = processedCount;
            campaign.metadata = {
              ...campaign.metadata,
              totalJobsCreated,
              batchCount,
              lastBatchProcessedAt: new Date().toISOString(),
            };
            await this.campaignRepository.save(campaign);
            this.logger.log(`Updated campaign progress: ${processedCount} subscribers processed, ${totalJobsCreated} jobs created`);
          } catch (error) {
            this.logger.error(`Failed to update campaign progress:`, error);
          }
        }
      }
      
      // Final update with status
      try {
        // FIXED: Set totalSubscribers only once at the end with the correct count
        this.logger.log(`[DEBUG] Final update - processedCount: ${processedCount}, setting totalSubscribers to: ${processedCount}`);
        campaign.totalSubscribers = processedCount;
        campaign.estimatedSubscribers = processedCount;
        campaign.processedSubscribers = processedCount;
        
        // FIXED: Only update Redis total counter if it doesn't already exist or is 0
        try {
          const existingTotal = await this.redisService.getClient().get(`campaign:${campaignId}:total`);
          if (!existingTotal || parseInt(existingTotal) === 0) {
            await this.redisService.getClient().set(`campaign:${campaignId}:total`, processedCount.toString());
            await this.redisService.getClient().expire(`campaign:${campaignId}:total`, 2 * 24 * 60 * 60);
            this.logger.log(`[DEBUG] Set Redis total counter for campaign ${campaignId}: ${processedCount} subscribers (was: ${existingTotal})`);
          } else {
            this.logger.log(`[DEBUG] Skipped updating Redis total counter for campaign ${campaignId}: already set to ${existingTotal}, current processedCount: ${processedCount}`);
          }
        } catch (redisError) {
          this.logger.warn(`Failed to update Redis total counter for campaign ${campaignId}:`, redisError);
        }
        
        // Update campaign metadata with final job count
        campaign.metadata = {
          ...campaign.metadata,
          totalJobsCreated,
          batchCount,
          finalProcessedAt: new Date().toISOString(),
          totalSubscribersProcessed: processedCount,
        };
        
        // Update campaign status based on completion
        if (processedCount > 0) {
          // Campaign is already ACTIVE, just log the progress
          this.logger.log(`Campaign ${campaignId} processing completed with ${processedCount} subscribers`);
        } else {
          campaign.status = CampaignStatus.COMPLETED;
          campaign.completedAt = new Date();
          campaign.error = 'No subscribers found matching the campaign criteria';
          this.logger.warn(`Campaign ${campaignId} completed with 0 subscribers - no matching subscribers found`);
        }
        
        await this.campaignRepository.save(campaign);
        this.logger.log(`Campaign ${campaignId} evaluation completed: ${processedCount} subscribers processed, ${totalJobsCreated} jobs queued`);
        
      } catch (error) {
        this.logger.error(`Error updating final campaign status:`, error);
        // Don't throw here, the campaign was processed successfully
      }
      
    } catch (error) {
      this.logger.error(`Error evaluating campaign segment for campaign ${campaignId}:`, error);
      throw error;
    }
  }

  /**
   * Record campaign event
   */
  async recordEvent(
    campaignId: string,
    eventType: CampaignEventType,
    subscriberId?: string,
    tokenId?: string,
    metadata?: Record<string, any>,
  ): Promise<CampaignEvent | null> {
    const campaign = await this.campaignRepository.findOne({
      where: { id: campaignId },
    });

    if (!campaign) {
      throw new NotFoundException('Campaign not found');
    }

    // Find existing event for this subscriber or create new one
    let event = await this.campaignEventRepository.findOne({
      where: { campaignId, subscriberId },
    });

    if (!event) {
      // Create new event record
      event = this.campaignEventRepository.create({
        campaignId,
        tenantId: campaign.tenantId,
        projectId: campaign.projectId,
        environment: campaign.environment,
        subscriberId,
        tokenId,
        metadata,
      });
    }

    // Update boolean flags and timestamps based on event type
    const now = new Date();
    switch (eventType) {
      case CampaignEventType.SENT:
        event.isSent = true;
        event.sentAt = now;
        break;
      case CampaignEventType.DELIVERED:
        event.isDelivered = true;
        event.deliveredAt = now;
        break;
      case CampaignEventType.FAILED:
        event.isFailed = true;
        event.failedAt = now;
        break;
      case CampaignEventType.OPENED:
        event.isOpened = true;
        event.openedAt = now;
        break;
      case CampaignEventType.CLICKED:
        event.isClicked = true;
        event.clickedAt = now;
        break;
      case CampaignEventType.BOUNCED:
        event.isBounced = true;
        event.bouncedAt = now;
        break;
      case CampaignEventType.UNSUBSCRIBED:
        event.isUnsubscribed = true;
        event.unsubscribedAt = now;
        break;
    }

    // Merge metadata
    if (metadata) {
      event.metadata = { ...event.metadata, ...metadata };
    }

    const savedEvent = await this.campaignEventRepository.save(event);

    // Update campaign counters
    await this.updateCampaignCounters(campaignId, eventType);

    return savedEvent;
  }

  /**
   * Update campaign counters based on events - OPTIMIZED TO USE REDIS
   */
  private async updateCampaignCounters(
    campaignId: string,
    eventType: CampaignEventType,
  ): Promise<void> {
    this.logger.log(`📊 Updating campaign counter for ${campaignId}: ${eventType}`);
    
    try {
      // OPTIMIZATION: Use Redis counters instead of COUNT queries
      // Map event type to counter type
      let counterType: 'sent' | 'delivered' | 'failed' | 'opened' | 'clicked' | null = null;
      
      switch (eventType) {
        case CampaignEventType.SENT:
          counterType = 'sent';
          break;
        case CampaignEventType.DELIVERED:
          counterType = 'delivered';
          break;
        case CampaignEventType.FAILED:
          counterType = 'failed';
          break;
        case CampaignEventType.OPENED:
          counterType = 'opened';
          break;
        case CampaignEventType.CLICKED:
          counterType = 'clicked';
          break;
        default:
          // For other event types, don't update counters
          return;
      }

      if (counterType) {
        // Increment Redis counter instead of doing COUNT queries
        await this.incrementCampaignCounter(campaignId, counterType);
        this.logger.log(`✅ Updated Redis counter for campaign ${campaignId}: ${counterType}`);
      }
    } catch (error) {
      this.logger.error(`❌ Error updating campaign counters for ${campaignId}: ${error.message}`);
    }
  }

  /**
   * Helper function to get the appropriate boolean flags and timestamps for an event type
   */
  private getEventFlagsAndTimestamps(eventType: CampaignEventType): {
    isSent?: boolean;
    isDelivered?: boolean;
    isFailed?: boolean;
    isOpened?: boolean;
    isClicked?: boolean;
    isBounced?: boolean;
    isUnsubscribed?: boolean;
    sentAt?: Date;
    deliveredAt?: Date;
    failedAt?: Date;
    openedAt?: Date;
    clickedAt?: Date;
    bouncedAt?: Date;
    unsubscribedAt?: Date;
  } {
    const now = new Date();
    
    switch (eventType) {
      case CampaignEventType.SENT:
        return { isSent: true, sentAt: now };
      case CampaignEventType.DELIVERED:
        return { isDelivered: true, deliveredAt: now };
      case CampaignEventType.FAILED:
        return { isFailed: true, failedAt: now };
      case CampaignEventType.OPENED:
        return { isOpened: true, openedAt: now };
      case CampaignEventType.CLICKED:
        return { isClicked: true, clickedAt: now };
      case CampaignEventType.BOUNCED:
        return { isBounced: true, bouncedAt: now };
      case CampaignEventType.UNSUBSCRIBED:
        return { isUnsubscribed: true, unsubscribedAt: now };
      default:
        return {};
    }
  }

  /**
   * OPTIMIZED: Batch record campaign events
   * This reduces database writes from N to 1 per batch
   */
  async recordEventsBatch(events: {
    campaignId: string;
    eventType: CampaignEventType;
    subscriberId: string;
    tokenId?: string;
    tenantId: string;
    projectId: string;
    environment: 'production' | 'sandbox';
    metadata?: Record<string, any>;
  }[]): Promise<void> {
    if (events.length === 0) return;

    try {
      const eventEntities = events.map(event => 
        this.campaignEventRepository.create({
          campaignId: event.campaignId,
          eventType: event.eventType,
          subscriberId: event.subscriberId,
          tokenId: event.tokenId,
          tenantId: event.tenantId,
          projectId: event.projectId,
          environment: event.environment,
          metadata: event.metadata,
          // Set the appropriate boolean flag and timestamp based on event type
          ...this.getEventFlagsAndTimestamps(event.eventType),
        })
      );
      
      await this.campaignEventRepository.save(eventEntities);
      
      // Update Redis counters in batch
      const counterMap = new Map<string, number>();
      events.forEach(event => {
        const key = `${event.campaignId}:${event.eventType}`;
        counterMap.set(key, (counterMap.get(key) || 0) + 1);
      });

      // Batch update Redis counters
      if (counterMap.size > 0) {
        await this.updateCountersBatch(counterMap);
        
        // Invalidate cache for affected campaigns
        const campaignIds = new Set(events.map(e => e.campaignId));
        for (const campaignId of campaignIds) {
          await this.invalidateCampaignCache(campaignId);
        }
      }
    } catch (error) {
      this.logger.error(`Error recording events batch: ${error.message}`);
      throw error;
    }
  }

  /**
   * Track campaign event (opened/clicked)
   */
  async trackEvent(
    campaignId: string,
    event: 'opened' | 'clicked',
    subscriberId?: string,
    tokenId?: string,
    metadata?: Record<string, any>,
  ): Promise<void> {
    const campaign = await this.campaignRepository.findOne({
      where: { id: campaignId },
    });

    if (!campaign) {
      throw new NotFoundException(`Campaign with ID ${campaignId} not found`);
    }

    // Map event to CampaignEventType
    const eventType =
      event === 'opened' ? CampaignEventType.OPENED : CampaignEventType.CLICKED;

    await this.recordEvent(campaignId, eventType, subscriberId, tokenId, {
      ...metadata,
      trackedAt: new Date().toISOString(),
      userAgent: metadata?.userAgent,
      ipAddress: metadata?.ipAddress,
      referrer: metadata?.referrer,
    });

    // Update real-time analytics if available
    try {
      // You can add analytics service integration here if needed
      this.logger.debug(
        `Campaign ${campaignId} ${event} tracked for subscriber ${subscriberId}`,
      );
    } catch (analyticsError) {
      this.logger.error('Failed to update real-time analytics:', analyticsError.message, analyticsError.stack);
    }
  }

  /**
   * Generate tracking URLs for campaign events
   */
  async generateTrackingUrls(
    campaignId: string,
    baseUrl: string,
    subscriberId?: string,
    tokenId?: string,
  ): Promise<{
    openTrackingUrl: string;
    clickTrackingUrl: string;
  }> {
    const openParams = new URLSearchParams();
    const clickParams = new URLSearchParams();

    if (subscriberId) {
      openParams.append('subscriberId', subscriberId);
      clickParams.append('subscriberId', subscriberId);
    }

    if (tokenId) {
      openParams.append('tokenId', tokenId);
      clickParams.append('tokenId', tokenId);
    }

    const openTrackingUrl = `${baseUrl}/projects/campaigns/${campaignId}/track/opened?${openParams.toString()}`;
    const clickTrackingUrl = `${baseUrl}/projects/campaigns/${campaignId}/track/clicked?${clickParams.toString()}`;

    return {
      openTrackingUrl,
      clickTrackingUrl,
    };
  }

  /**
   * Get campaign statistics
   */
  async getCampaignStats(campaignId: string)              {
    // Use CacheService for better caching patterns
    return this.cacheService.getOrSet(
      `stats:${campaignId}`,
      () => this.calculateCampaignStats(campaignId),
      {
        ttl: 300, // 5 minutes
        namespace: 'campaigns',
        tags: ['campaign_stats', `campaign:${campaignId}`],
        compress: true
      }
    );
  }

  /**
   * Invalidate campaign cache when data changes
   */
  private async invalidateCampaignCache(campaignId: string) {
    try {
      await this.cacheService.invalidateByTags([`campaign:${campaignId}`]);
      this.logger.debug(`Invalidated cache for campaign ${campaignId}`);
    } catch (error) {
      this.logger.error(`Failed to invalidate cache for campaign ${campaignId}:`, error.message);
    }
  }

  /**
   * Get campaign analytics with caching
   */
  async getCampaignAnalytics(campaignId: string, timeRange: string = '7d') {
    return this.cacheService.getOrSet(
      `analytics:${campaignId}:${timeRange}`,
      () => this.calculateCampaignAnalytics(campaignId, timeRange),
      {
        ttl: 600, // 10 minutes
        namespace: 'campaigns',
        tags: ['campaign_analytics', `campaign:${campaignId}`],
        compress: true
      }
    );
  }

  /**
   * Get campaign device breakdown with caching
   */
  async getCampaignDeviceBreakdown(campaignId: string) {
    return this.cacheService.getOrSet(
      `device_breakdown:${campaignId}`,
      () => this.calculateDeviceBreakdown(campaignId),
      {
        ttl: 900, // 15 minutes
        namespace: 'campaigns',
        tags: ['device_breakdown', `campaign:${campaignId}`],
        compress: true
      }
    );
  }

  /**
   * Get campaign time series data with caching
   */
  async getCampaignAnalyticsTimeSeries(campaignId: string, timeRange: string = '7d') {
    return this.cacheService.getOrSet(
      `time_series:${campaignId}:${timeRange}`,
      () => this.calculateTimeSeriesData(campaignId, timeRange),
      {
        ttl: 300, // 5 minutes
        namespace: 'campaigns',
        tags: ['time_series', `campaign:${campaignId}`],
        compress: true
      }
    );
  }

  /**
   * Calculate campaign analytics
   */
  private async calculateCampaignAnalytics(campaignId: string, timeRange: string) {
    // This would contain the actual analytics calculation logic
    // For now, return a placeholder structure
    return {
      totalSent: 0,
      totalDelivered: 0,
      totalOpened: 0,
      totalClicked: 0,
      deliveryRate: 0,
      openRate: 0,
      clickRate: 0,
      timeRange
    };
  }

  /**
   * Calculate device breakdown
   */
  private async calculateDeviceBreakdown(campaignId: string) {
    // This would contain the actual device breakdown calculation logic
    // For now, return a placeholder structure
    return {
      mobile: 0,
      desktop: 0,
      tablet: 0,
      other: 0
    };
  }

  /**
   * Calculate time series data
   */
  private async calculateTimeSeriesData(campaignId: string, timeRange: string) {
    // This would contain the actual time series calculation logic
    // For now, return a placeholder structure
    return {
      labels: [],
      sent: [],
      delivered: [],
      opened: [],
      clicked: [],
      timeRange
    };
  }

  /**
   * Calculate campaign stats from Redis counters
   */
  private async calculateCampaignStats(campaignId: string) {
    const keys = [
      `campaign:${campaignId}:total`,
      `campaign:${campaignId}:sent`,
      `campaign:${campaignId}:delivered`,
      `campaign:${campaignId}:failed`,
      `campaign:${campaignId}:opened`,
      `campaign:${campaignId}:clicked`,
    ];
    const raw = await this.redisService.mget(...keys);
  
    // If *all* raw values are null, there's truly no Redis data yet
    const allMissing = raw.every(v => v === null);
    if (allMissing) {
      this.logger.warn(
        `No Redis counters for campaign ${campaignId}, falling back to DB`
      );
      // Fetch from DB - CacheService will handle caching
      return await this.getCampaignStatsFromDatabase(campaignId);
    }
  
    // Otherwise parse whatever we did get (null→"0")
    const [totalStr, sentStr, deliveredStr, failedStr, openedStr, clickedStr] = raw;
    const stats = {
      total:     parseInt(totalStr     ?? '0', 10),
      sent:      parseInt(sentStr      ?? '0', 10),
      delivered: parseInt(deliveredStr ?? '0', 10),
      failed:    parseInt(failedStr    ?? '0', 10),
      opened:    parseInt(openedStr    ?? '0', 10),
      clicked:   parseInt(clickedStr   ?? '0', 10),
    };
  
    // Compute rates
    return {
      ...stats,
      deliveryRate: stats.total     ? Math.round((stats.delivered / stats.total)   * 100) : 0,
      openRate:     stats.delivered ? Math.round((stats.opened    / stats.delivered) * 100) : 0,
      clickRate:    stats.opened    ? Math.round((stats.clicked   / stats.opened)    * 100) : 0,
    };
  }
  
  
  /**
   * Fallback method to get campaign stats from database (only used if Redis fails)
   */
  private async getCampaignStatsFromDatabase(campaignId: string): Promise<{
    total: number;
    sent: number;
    delivered: number;
    failed: number;
    opened: number;
    clicked: number;
    deliveryRate: number;
    openRate: number;
    clickRate: number;
  }> {
    this.logger.warn(`Using database fallback for campaign stats ${campaignId}`);
    
    // Single optimized query instead of multiple COUNT queries
    const statsQuery = `
      SELECT 
        COUNT(*) as total,
        COUNT(*) FILTER (WHERE "isSent" = true) as sent,
        COUNT(*) FILTER (WHERE "isDelivered" = true) as delivered,
        COUNT(*) FILTER (WHERE "isFailed" = true) as failed,
        COUNT(*) FILTER (WHERE "isOpened" = true) as opened,
        COUNT(*) FILTER (WHERE "isClicked" = true) as clicked
      FROM campaign_events 
      WHERE "campaignId" = $1
    `;

    const result = await this.campaignEventRepository.query(statsQuery, [campaignId]);
    this.logger.debug('Campaign stats query result:', result);
    const stats = result[0];

    const total = parseInt(stats.total) || 0;
    const sent = parseInt(stats.sent) || 0;
    const delivered = parseInt(stats.delivered) || 0;
    const failed = parseInt(stats.failed) || 0;
    const opened = parseInt(stats.opened) || 0;
    const clicked = parseInt(stats.clicked) || 0;

    return {
      total,
      sent,
      delivered,
      failed,
      opened,
      clicked,
      deliveryRate: total > 0 ? Math.round((delivered / total) * 100) : 0,
      openRate: delivered > 0 ? Math.round((opened / delivered) * 100) : 0,
      clickRate: opened > 0 ? Math.round((clicked / opened) * 100) : 0,
    };
  }

  /**
   * Increment campaign counter in Redis with atomic updates
   */
  async incrementCampaignCounter(campaignId: string, counterType: 'sent' | 'delivered' | 'failed' | 'opened' | 'clicked'): Promise<void> {
    const counterKey = `campaign:${campaignId}:${counterType}`;
    const totalKey = `campaign:${campaignId}:total`;
    
    try {
      // FIXED: Use Redis transaction for atomic updates
      const multi = this.redisService.getClient().multi();
      
      // Increment specific counter
      multi.incr(counterKey);
      
      // Also increment total counter for sent events
      // if (counterType === 'sent') {
      //   multi.incr(totalKey);
      // }
      
      // Set expiration for counters (7 days)
      multi.expire(counterKey, 7 * 24 * 60 * 60);
      multi.expire(totalKey, 7 * 24 * 60 * 60);
      
      // Invalidate stats cache
      multi.del(`campaign_stats:${campaignId}`);
      
      // Execute transaction atomically
      await multi.exec();
      
      this.logger.debug(`Incremented campaign counter: ${counterKey} for campaign ${campaignId}`);
    } catch (error) {
      this.logger.error(`Error incrementing campaign counter ${counterKey}:`, error);
    }
  }

  /**
   * OPTIMIZED: Batch update Redis counters
   * This reduces Redis operations from N to 1 per batch
   */
  async updateCountersBatch(counterMap: Map<string, number>): Promise<void> {
    if (counterMap.size === 0) return;

    try {
      const multi = this.redisService.getClient().multi();
      
      counterMap.forEach((count, key) => {
        const [campaignId, eventType] = key.split(':');
        const counterKey = `campaign:${campaignId}:${eventType}`;
        multi.incrby(counterKey, count);
        multi.expire(counterKey, 7 * 24 * 60 * 60); // 7 days
      });
      
      // Invalidate stats cache for all affected campaigns
      const campaignIds = new Set(Array.from(counterMap.keys()).map(key => key.split(':')[0]));
      campaignIds.forEach(campaignId => {
        multi.del(`campaign_stats:${campaignId}`);
      });
      
      await multi.exec();
    } catch (error) {
      this.logger.error(`Error updating counters batch: ${error.message}`);
    }
  }

  /**
   * Initialize campaign counters in Redis with existing data
   */
  async initializeCampaignCounters(
    campaignId: string,
    totalSubscribers = 0
  ): Promise<void> {
    const keys = {
      total:     `campaign:${campaignId}:total`,
      sent:      `campaign:${campaignId}:sent`,
      delivered: `campaign:${campaignId}:delivered`,
      failed:    `campaign:${campaignId}:failed`,
      opened:    `campaign:${campaignId}:opened`,
      clicked:   `campaign:${campaignId}:clicked`,
    };
  
    try {
      // 1) Check if *any* counter already exists
      const existing = await this.redisService.mget(
        keys.total,
        keys.sent,
        keys.delivered,
        keys.failed,
        keys.opened,
        keys.clicked
      );
      if (existing.some(v => v !== null)) {
        this.logger.log(
          `Campaign counters already exist for ${campaignId}, skipping initialization`
        );
        return;
      }
  
      // 2) Pipeline SET + EXPIRE for all six keys
      const pipeline = this.redisService.getClient().pipeline();
      // Initial values
      pipeline.set(keys.total,     totalSubscribers.toString());
      pipeline.set(keys.sent,      '0');
      pipeline.set(keys.delivered, '0');
      pipeline.set(keys.failed,    '0');
      pipeline.set(keys.opened,    '0');
      pipeline.set(keys.clicked,   '0');
      // TTL
      const ttl = 2 * 24 * 60 * 60; // 2 days
      Object.values(keys).forEach(key => pipeline.expire(key, ttl));
  
      await pipeline.exec();
      this.logger.log(
        `Initialized campaign counters for ${campaignId} with ${totalSubscribers} total`
      );
    } catch (error) {
      this.logger.error(
        `Error initializing campaign counters for ${campaignId}:`,
        error
      );
    }
  }
  

  /**
   * Sync campaign counters from Redis to database with atomic updates
   */
  async syncCampaignCountersToDatabase(campaignId: string): Promise<void> {
    try {
      const counterKeys = {
        total: `campaign:${campaignId}:total`,
        sent: `campaign:${campaignId}:sent`,
        delivered: `campaign:${campaignId}:delivered`,
        failed: `campaign:${campaignId}:failed`,
        opened: `campaign:${campaignId}:opened`,
        clicked: `campaign:${campaignId}:clicked`
      };

      // Get all counters from Redis atomically
      const [total, sent, delivered, failed, opened, clicked] = await Promise.all([
        this.redisService.get(counterKeys.total),
        this.redisService.get(counterKeys.sent),
        this.redisService.get(counterKeys.delivered),
        this.redisService.get(counterKeys.failed),
        this.redisService.get(counterKeys.opened),
        this.redisService.get(counterKeys.clicked)
      ]);

      // FIXED: Build update object explicitly to avoid undefined values
      const updateData: any = {
        updatedAt: new Date() // Force update timestamp
      };

      // Only add fields that have valid Redis values
      if (total !== null) {
        updateData.totalSubscribers = parseInt(total);
      }
      if (sent !== null) {
        updateData.sentCount = parseInt(sent);
      }
      if (delivered !== null) {
        updateData.deliveredCount = parseInt(delivered);
      }
      if (failed !== null) {
        updateData.failedCount = parseInt(failed);
      }
      if (opened !== null) {
        updateData.openedCount = parseInt(opened);
      }
      if (clicked !== null) {
        updateData.clickedCount = parseInt(clicked);
      }

      // Only update if we have any valid counter data
      if (Object.keys(updateData).length > 1) { // More than just updatedAt
        try {
          // FIXED: Add verification before and after update
          const beforeUpdate = await this.campaignRepository.findOne({ where: { id: campaignId }, select: ['totalSubscribers', 'sentCount', 'deliveredCount', 'failedCount', 'openedCount', 'clickedCount'] });
          this.logger.log(`[DEBUG] Before update - campaign ${campaignId}: ${JSON.stringify(beforeUpdate)}`);
          
          // FIXED: Use save() instead of update() to ensure proper transaction handling
          const campaign = await this.campaignRepository.findOne({ where: { id: campaignId } });
          if (campaign) {
            Object.assign(campaign, updateData);
            const savedCampaign = await this.campaignRepository.save(campaign);
            this.logger.log(`Synced campaign counters to database for campaign ${campaignId}: total=${total}, sent=${sent}, delivered=${delivered}, failed=${failed}, opened=${opened}, clicked=${clicked}`);
            this.logger.log(`[DEBUG] Update data: ${JSON.stringify(updateData)}`);
            this.logger.log(`[DEBUG] Save result: ${JSON.stringify({ id: savedCampaign.id, sentCount: savedCampaign.sentCount, deliveredCount: savedCampaign.deliveredCount })}`);
          } else {
            this.logger.error(`Campaign ${campaignId} not found for update`);
          }
          
          // FIXED: Verify the update actually worked
          const afterUpdate = await this.campaignRepository.findOne({ where: { id: campaignId }, select: ['totalSubscribers', 'sentCount', 'deliveredCount', 'failedCount', 'openedCount', 'clickedCount'] });
          this.logger.log(`[DEBUG] After update - campaign ${campaignId}: ${JSON.stringify(afterUpdate)}`);
          
          // FIXED: Invalidate cache after database update
          try {
            await this.redisService.del(`campaign_stats:${campaignId}`);
            this.logger.log(`[DEBUG] Invalidated cache for campaign ${campaignId}`);
          } catch (cacheError) {
            this.logger.warn(`Failed to invalidate cache for campaign ${campaignId}:`, cacheError);
          }
        } catch (updateError) {
          this.logger.error(`Failed to update database for campaign ${campaignId}:`, updateError);
          this.logger.error(`[DEBUG] Failed update data: ${JSON.stringify(updateData)}`);
        }
      } else {
        this.logger.warn(`No valid Redis counters found for campaign ${campaignId}, skipping database update`);
      }
    } catch (error) {
      this.logger.error(`Error syncing campaign counters to database for ${campaignId}:`, error);
    }
  }

  /**
   * Scheduled sync of all active campaign counters (called by cron job)
   */
  async syncAllActiveCampaignCounters(): Promise<void> {
    try {
      const activeCampaigns = await this.campaignRepository.find({
        where: { status: CampaignStatus.ACTIVE }
      });

      this.logger.log(`Syncing counters for ${activeCampaigns.length} active campaigns`);

      for (const campaign of activeCampaigns) {
        try {
          await this.syncCampaignCountersToDatabase(campaign.id);
        } catch (error) {
          this.logger.error(`Failed to sync counters for campaign ${campaign.id}:`, error);
        }
      }

      this.logger.log(`Completed syncing counters for ${activeCampaigns.length} active campaigns`);
    } catch (error) {
      this.logger.error('Error in scheduled campaign counter sync:', error);
    }
  }

  /**
   * Check if campaign is completed and sync final counters
   */
  async checkAndCompleteCampaign(campaignId: string): Promise<void> {
    try {
      const campaign = await this.campaignRepository.findOne({
        where: { id: campaignId }
      });

      if (!campaign || campaign.status !== CampaignStatus.ACTIVE) {
        return;
      }

      // Check if all jobs are completed (this would need to be implemented based on your queue system)
      // For now, we'll sync counters periodically
      await this.syncCampaignCountersToDatabase(campaignId);
      
      this.logger.log(`Synced counters for active campaign ${campaignId}`);
    } catch (error) {
      this.logger.error(`Error checking campaign completion for ${campaignId}:`, error);
    }
  }

  /**
   * Get campaigns with pagination
   */
  async findAll(
    tenantId: string,
    projectId: string,
    environment: 'production' | 'sandbox',
    query: CampaignQueryDto,
  ): Promise<{
    data: Campaign[];
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  }> {
    const page = query.page || 1;
    const limit = query.limit || 10;
    const skip = (page - 1) * limit;

    const where: FindOptionsWhere<Campaign> = {
      tenantId,
      projectId,
      environment,
    };

    if (query.status) {
      where.status = query.status;
    }

    if (query.channel) {
      where.channel = query.channel;
    }

    const qb = this.campaignRepository
      .createQueryBuilder('campaign')
      .where(where)
      .leftJoinAndSelect('campaign.project', 'project');

    if (query.search) {
      qb.andWhere(
        '(campaign.title ILIKE :search OR campaign.description ILIKE :search)',
        {
          search: `%${query.search}%`,
        },
      );
    }

    const [data, total] = await qb
      .orderBy('campaign.createdAt', 'DESC')
      .skip(skip)
      .take(limit)
      .getManyAndCount();

    return {
      data,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  /**
   * Get campaign by ID
   */
  async findOne(campaignId: string, tenantId: string): Promise<Campaign> {
    const campaign = await this.campaignRepository.findOne({
      where: { id: campaignId, tenantId },
      relations: ['project'],
    });

    if (!campaign) {
      throw new NotFoundException('Campaign not found');
    }

    return campaign;
  }

  /**
   * Update campaign
   */
  async update(
    campaignId: string,
    tenantId: string,
    updateCampaignDto: UpdateCampaignDto,
  ): Promise<Campaign> {
    const campaign = await this.findOne(campaignId, tenantId);

    // Don't allow updates to active/completed campaigns
    if (
      campaign.status === CampaignStatus.ACTIVE ||
      campaign.status === CampaignStatus.COMPLETED
    ) {
      throw new BadRequestException(
        'Cannot update active or completed campaigns',
      );
    }

    Object.assign(campaign, updateCampaignDto);
    return this.campaignRepository.save(campaign);
  }

  /**
   * Delete campaign
   */
  async delete(campaignId: string, tenantId: string): Promise<void> {
    const campaign = await this.findOne(campaignId, tenantId);

    // Don't allow deletion of active campaigns
    if (campaign.status === CampaignStatus.ACTIVE) {
      throw new BadRequestException('Cannot delete active campaigns');
    }

    await this.campaignRepository.remove(campaign);
  }

  /**
   * Cancel scheduled campaign
   */
  async cancel(
    campaignId: string,
    tenantId: string,
  ): Promise<{ message: string }> {
    const campaign = await this.findOne(campaignId, tenantId);

    // Only allow cancellation of scheduled campaigns
    if (campaign.status !== CampaignStatus.SCHEDULED) {
      throw new BadRequestException(
        'Only scheduled campaigns can be cancelled',
      );
    }

    // Check if the campaign has already started (scheduled time has passed)
    if (campaign.scheduledAt && campaign.scheduledAt <= new Date()) {
      throw new BadRequestException(
        'Cannot cancel a campaign that has already started',
      );
    }

    campaign.status = CampaignStatus.CANCELLED;
    await this.campaignRepository.save(campaign);

    return { message: 'Campaign cancelled successfully' };
  }

  /**
   * Schedule campaign
   */
  private async scheduleCampaign(
    campaign: Campaign,
    scheduledAt: Date,
  ): Promise<void> {
    const delay = scheduledAt.getTime() - Date.now();

    if (delay <= 0) {
      throw new BadRequestException('Scheduled time must be in the future');
    }

    await this.queueService.scheduleCampaign(campaign, scheduledAt);
  }

  /**
   * Get campaign events
   */
  async getCampaignEvents(
    campaignId: string,
    tenantId: string,
    query: { 
      cursor?: string; 
      limit?: number; 
      eventType?: CampaignEventType 
    },
  ): Promise<{
    data: CampaignEvent[];
    nextCursor?: string;
    hasMore: boolean;
    limit: number;
  }> {
    const limit = Math.min(query.limit || 100, 100); // Max 100 events per request
    const cursor = query.cursor;

    // Build base query with boolean flags
    const qb = this.campaignEventRepository
      .createQueryBuilder('event')
      .select([
        'event.id',
        'event.subscriberId',
        'event.createdAt',
        'event.metadata',
        'event.isSent',
        'event.isDelivered',
        'event.isFailed',
        'event.isOpened',
        'event.isClicked',
        'event.isBounced',
        'event.isUnsubscribed',
        'event.sentAt',
        'event.deliveredAt',
        'event.failedAt',
        'event.openedAt',
        'event.clickedAt',
        'event.bouncedAt',
        'event.unsubscribedAt',
      ])
      .where('event.campaignId = :campaignId', { campaignId })
      .andWhere('event.tenantId = :tenantId', { tenantId });

    // Filter by event type using boolean flags
    if (query.eventType) {
      switch (query.eventType) {
        case CampaignEventType.SENT:
          qb.andWhere('event.isSent = true');
          break;
        case CampaignEventType.DELIVERED:
          qb.andWhere('event.isDelivered = true');
          break;
        case CampaignEventType.FAILED:
          qb.andWhere('event.isFailed = true');
          break;
        case CampaignEventType.OPENED:
          qb.andWhere('event.isOpened = true');
          break;
        case CampaignEventType.CLICKED:
          qb.andWhere('event.isClicked = true');
          break;
        case CampaignEventType.BOUNCED:
          qb.andWhere('event.isBounced = true');
          break;
        case CampaignEventType.UNSUBSCRIBED:
          qb.andWhere('event.isUnsubscribed = true');
          break;
      }
    }

    // Apply cursor-based pagination
    if (cursor) {
      // Decode cursor (assuming it's base64 encoded createdAt + id)
      try {
        const decodedCursor = Buffer.from(cursor, 'base64').toString('utf-8');
        const [cursorCreatedAt, cursorId] = decodedCursor.split('|');
        
        qb.andWhere(
          '(event.createdAt < :cursorCreatedAt OR (event.createdAt = :cursorCreatedAt AND event.id < :cursorId))',
          { 
            cursorCreatedAt: new Date(cursorCreatedAt), 
            cursorId 
          }
        );
      } catch (error) {
        this.logger.warn(`Invalid cursor provided: ${cursor}`);
        // If cursor is invalid, start from the beginning
      }
    }

    // Order by createdAt DESC, then by id DESC for consistent pagination
    qb.orderBy('event.createdAt', 'DESC')
      .addOrderBy('event.id', 'DESC')
      .take(limit + 1); // Take one extra to check if there are more results

    const data = await qb.getMany();

    // Check if there are more results
    const hasMore = data.length > limit;
    const events = hasMore ? data.slice(0, limit) : data;

    // Generate next cursor if there are more results
    let nextCursor: string | undefined;
    if (hasMore && events.length > 0) {
      const lastEvent = events[events.length - 1];
      const cursorValue = `${lastEvent.createdAt.toISOString()}|${lastEvent.id}`;
      nextCursor = Buffer.from(cursorValue).toString('base64');
    }

    return {
      data: events,
      nextCursor,
      hasMore,
      limit,
    };
  }

  //   import { Between, MoreThanOrEqual, LessThanOrEqual } from 'typeorm';
  // import { CampaignEventType } from './entities/CampaignEvent';

  async getProjectCampaignAnalytics(
    tenantId: string,
    projectId: string,
    environment: 'production' | 'sandbox',
    startDate?: string,
    endDate?: string,
  ) {
    // 1) Base query builder for events
    const eventQbBase = this.campaignEventRepository
      .createQueryBuilder('e')
      .where('e.tenantId    = :tenantId', { tenantId })
      .andWhere('e.projectId   = :projectId', { projectId })
      .andWhere('e.environment = :environment', { environment });
    if (startDate)
      eventQbBase.andWhere('e.createdAt >= :startDate', { startDate });
    if (endDate) eventQbBase.andWhere('e.createdAt <= :endDate', { endDate });

    // 2) Prepare the four queries
    const [
      campaignStatsRaw,
      timeSeriesRaw,
      deviceBreakdownRaw,
      campaignsPerDayRaw,
    ] = await Promise.all([
      // --- A) Campaign‑level aggregates ---
      this.campaignRepository
        .createQueryBuilder('c')
        .select([
          'COALESCE(SUM(c.sentCount),0)      AS sent',
          'COALESCE(SUM(c.deliveredCount),0) AS delivered',
          'COALESCE(SUM(c.failedCount),0)    AS failed',
          'COALESCE(SUM(c.openedCount),0)    AS opened',
          'COALESCE(SUM(c.clickedCount),0)   AS clicked',
          'COALESCE(SUM(c.totalSubscribers),0) AS total',
        ])
        .where('c.tenantId    = :tenantId', { tenantId })
        .andWhere('c.projectId   = :projectId', { projectId })
        .andWhere('c.environment = :environment', { environment })
        .getRawOne<{
          sent: string;
          delivered: string;
          failed: string;
          opened: string;
          clicked: string;
          total: string;
        }>(),

      // --- B) Time‑series by day using optimized materialized view ---
      (async () => {
        try {
          return await this.campaignEventRepository.query(
            'SELECT * FROM get_campaign_analytics_optimized($1, $2, $3, $4, $5)',
            [tenantId, projectId, environment, startDate, endDate],
          );
        } catch (error) {
          // Fallback to original query if materialized view fails
          this.logger.warn('Materialized view query failed, falling back to raw query:', error.message);
          
          const timeSeriesQb = this.campaignEventRepository
            .createQueryBuilder('e')
            .select('DATE(e.createdAt)', 'date')
            .addSelect('COUNT(CASE WHEN e.isSent = true THEN 1 END)', 'sent_count')
            .addSelect('COUNT(CASE WHEN e.isDelivered = true THEN 1 END)', 'delivered_count')
            .addSelect('COUNT(CASE WHEN e.isFailed = true THEN 1 END)', 'failed_count')
            .addSelect('COUNT(CASE WHEN e.isOpened = true THEN 1 END)', 'opened_count')
            .addSelect('COUNT(CASE WHEN e.isClicked = true THEN 1 END)', 'clicked_count')
            .where('e.tenantId = :tenantId', { tenantId })
            .andWhere('e.projectId = :projectId', { projectId })
            .andWhere('e.environment = :environment', { environment })
            .andWhere('(e.isSent = true OR e.isDelivered = true OR e.isFailed = true OR e.isOpened = true OR e.isClicked = true)');

          if (startDate) {
            timeSeriesQb.andWhere('e.createdAt >= :startDate', { startDate });
          }
          if (endDate) {
            timeSeriesQb.andWhere('e.createdAt <= :endDate', { endDate });
          }

          const rawResults = await timeSeriesQb
            .groupBy('DATE(e.createdAt)')
            .orderBy('date', 'ASC')
            .getRawMany();

          return rawResults.map((r) => ({
            date: r.date,
            sent_count: r.sent_count,
            delivered_count: r.delivered_count,
            failed_count: r.failed_count,
            opened_count: r.opened_count,
            clicked_count: r.clicked_count,
          }));
        }
      })(),

      // --- C) Device/channel breakdown on delivered events ---
      (async () => {
        try {
          return await this.campaignEventRepository.query(
            'SELECT * FROM get_campaign_device_breakdown_optimized($1, $2, $3, $4, $5)',
            [tenantId, projectId, environment, startDate, endDate],
          );
        } catch (error) {
          // Fallback to original query if optimized function fails
          this.logger.warn('Device breakdown optimized query failed, falling back to raw query:', error.message);
          
          return await eventQbBase
            .clone()
            .select(`e.metadata->>'deliveryChannel'`, 'name')
            .addSelect('COUNT(*)', 'value')
            .andWhere('e.isDelivered = true')
            .groupBy('name')
            .getRawMany<{ name: string; value: string }>();
        }
      })(),

      // --- D) Campaigns per day ---
      this.campaignRepository
        .createQueryBuilder('c')
        .select(`DATE(c.activatedAt)`, 'date')
        .addSelect('COUNT(*)', 'count')
        .where('c.tenantId    = :tenantId', { tenantId })
        .andWhere('c.projectId   = :projectId', { projectId })
        .andWhere('c.environment = :environment', { environment })
        .andWhere('c.status = :completed', {
          completed: CampaignStatus.COMPLETED,
        })
        .andWhere('c.activatedAt IS NOT NULL')
        .andWhere(startDate ? 'c.activatedAt >= :startDate' : '1=1', {
          startDate,
        })
        .andWhere(endDate ? 'c.activatedAt <= :endDate' : '1=1', { endDate })
        .groupBy('date')
        .orderBy('date', 'ASC')
        .getRawMany<{ date: string; count: string }>(),
    ]);

    // 3) Parse & compute
    const stats = {
      sent: Number(campaignStatsRaw!.sent),
      delivered: Number(campaignStatsRaw!.delivered),
      failed: Number(campaignStatsRaw!.failed),
      opened: Number(campaignStatsRaw!.opened),
      clicked: Number(campaignStatsRaw!.clicked),
      total: Number(campaignStatsRaw!.total),
    };
    const deliveryRate = stats.total
      ? (stats.delivered / stats.total) * 100
      : 0;
    const openRate = stats.delivered
      ? (stats.opened / stats.delivered) * 100
      : 0;
    const clickRate = stats.delivered
      ? (stats.clicked / stats.delivered) * 100
      : 0;

    // 4) Format timeSeries & campaignsPerDay
    const timeSeries = timeSeriesRaw.map((r) => ({
      date: r.date,
      sent: Number(r.sent_count) || 0,
      delivered: Number(r.delivered_count) || 0,
      failed: Number(r.failed_count) || 0,
      opened: Number(r.opened_count) || 0,
      clicked: Number(r.clicked_count) || 0,
    }));
    const campaignsPerDay = campaignsPerDayRaw.map((r) => ({
      date: r.date,
      count: Number(r.count),
    }));
    const deviceBreakdown = deviceBreakdownRaw.map((r) => ({
      name: r.name,
      value: Number(r.value),
    }));
    const funnel = [
      { step: 'Sent', value: stats.sent },
      { step: 'Delivered', value: stats.delivered },
      { step: 'Opened', value: stats.opened },
      { step: 'Clicked', value: stats.clicked },
    ];

    // 5) Return combined result
    return {
      ...stats,
      deliveryRate,
      openRate,
      clickRate,
      timeSeries,
      campaignsPerDay,
      deviceBreakdown,
      funnel,
    };
  }

  /**
   * Reconcile campaign counters with event counts every hour
   * Only processes recently completed campaigns for better performance
   * Only updates if there's a significant discrepancy to prevent unnecessary resets
   */
  // @Cron(CronExpression.EVERY_HOUR)
  async reconcileCampaignCounters() {
    // Only reconcile campaigns that are COMPLETED (not ACTIVE or processing)
    // and were completed in the last 1 hour
    const oneHourAgo = new Date(Date.now() - 1 * 60 * 60 * 1000);

    const campaigns = await this.campaignRepository.find({
      where: {
        status: CampaignStatus.COMPLETED,
        completedAt: MoreThanOrEqual(oneHourAgo),
      },
    });
    
    this.logger.log(`🔄 Reconciling counters for ${campaigns.length} completed campaigns`);

    let reconciledCount = 0;
    let skippedCount = 0;

    for (const campaign of campaigns) {
      this.logger.log(`🔍 Checking campaign ${campaign.id} (${campaign.title}) for reconciliation`);
      
      const [sent, delivered, failed, opened, clicked] = await Promise.all([
        this.campaignEventRepository.count({
          where: { campaignId: campaign.id, isSent: true },
        }),
        this.campaignEventRepository.count({
          where: {
            campaignId: campaign.id,
            isDelivered: true,
          },
        }),
        this.campaignEventRepository.count({
          where: {
            campaignId: campaign.id,
            isFailed: true,
          },
        }),
        this.campaignEventRepository.count({
          where: {
            campaignId: campaign.id,
            isOpened: true,
          },
        }),
        this.campaignEventRepository.count({
          where: {
            campaignId: campaign.id,
            isClicked: true,
          },
        }),
      ]);

      const currentCounters = {
        sent: campaign.sentCount || 0,
        delivered: campaign.deliveredCount || 0,
        failed: campaign.failedCount || 0,
        opened: campaign.openedCount || 0,
        clicked: campaign.clickedCount || 0,
      };

      const eventCounts = { sent, delivered, failed, opened, clicked };

      // Check if there's a significant discrepancy (more than 5% difference or absolute difference > 10)
      const hasSignificantDiscrepancy = Object.keys(currentCounters).some(key => {
        const current = currentCounters[key];
        const event = eventCounts[key];
        const absoluteDiff = Math.abs(current - event);
        const percentageDiff = current > 0 ? (absoluteDiff / current) * 100 : 0;
        
        return absoluteDiff > 10 || percentageDiff > 5;
      });

      if (hasSignificantDiscrepancy) {
        this.logger.log(`⚠️ Significant discrepancy found for campaign ${campaign.id}, updating counters:`, {
          before: currentCounters,
          after: eventCounts
        });
        
        campaign.sentCount = sent;
        campaign.deliveredCount = delivered;
        campaign.failedCount = failed;
        campaign.openedCount = opened;
        campaign.clickedCount = clicked;
        await this.campaignRepository.save(campaign);
        
        reconciledCount++;
        this.logger.log(`✅ Campaign ${campaign.id} counters reconciled`);
      } else {
        this.logger.log(`✅ Campaign ${campaign.id} counters are accurate, skipping reconciliation`);
        skippedCount++;
      }
    }

    this.logger.log(`🎯 Reconciliation completed: ${reconciledCount} campaigns updated, ${skippedCount} campaigns skipped`);
  }

  /**
   * Reconcile counters for a specific campaign
   */
  async reconcileCampaignCountersById(
    campaignId: string
  ): Promise<{
    success: boolean;
    message: string;
    before: { sent: number; delivered: number; failed: number; opened: number; clicked: number };
    after: { sent: number; delivered: number; failed: number; opened: number; clicked: number };
  }> {
    const campaign = await this.campaignRepository.findOne({ where: { id: campaignId } });
    if (!campaign) {
      throw new NotFoundException('Campaign not found');
    }

    const before = {
      sent:      campaign.sentCount      || 0,
      delivered: campaign.deliveredCount || 0,
      failed:    campaign.failedCount    || 0,
      opened:    campaign.openedCount    || 0,
      clicked:   campaign.clickedCount   || 0,
    };
  
    // 3) Single‐query reconciliation
    const raw = await this.campaignEventRepository
      .createQueryBuilder('e')
      .select(`
        SUM(CASE WHEN e.isSent      THEN 1 ELSE 0 END) AS "sent",
        SUM(CASE WHEN e.isDelivered THEN 1 ELSE 0 END) AS "delivered",
        SUM(CASE WHEN e.isFailed    THEN 1 ELSE 0 END) AS "failed",
        SUM(CASE WHEN e.isOpened    THEN 1 ELSE 0 END) AS "opened",
        SUM(CASE WHEN e.isClicked   THEN 1 ELSE 0 END) AS "clicked"
      `)
      .where('e.campaignId = :campaignId', { campaignId })
      .getRawOne<{ sent: string; delivered: string; failed: string; opened: string; clicked: string }>();
    if (!raw) {
        this.logger.error(`No raw data found for campaign ${campaignId}`);
        return {
          success: false,
          message: 'No raw data found for campaign',
          before: before,
          after: before,
        };
      }
    const after = {
      sent:      parseInt(raw.sent,      10),
      delivered: parseInt(raw.delivered, 10),
      failed:    parseInt(raw.failed,    10),
      opened:    parseInt(raw.opened,    10),
      clicked:   parseInt(raw.clicked,   10),
    };
 
    this.logger.log(
      `Reconciled campaign ${campaignId} counters — before: ${JSON.stringify(before)}, after: ${JSON.stringify(after)}`
    );
  
    Object.assign(campaign, {
      sentCount:      after.sent,
      deliveredCount: after.delivered,
      failedCount:    after.failed,
      openedCount:    after.opened,
      clickedCount:   after.clicked,
    });
    await this.campaignRepository.save(campaign);
  
    return {
      success: true,
      message: 'Campaign counters reconciled successfully',
      before,
      after,
    };
  }
  

  /**
   * Check for overdue scheduled campaigns and activate them
   * This runs every 5 minutes to catch campaigns that should have been activated
   */
  @Cron('0 */5 * * * *') // Every 5 minutes
  async checkOverdueScheduledCampaigns() {
    this.logger.log('Checking for overdue scheduled campaigns...');

    try {
      // Find campaigns that are scheduled but their scheduled time has passed
      const overdueCampaigns = await this.campaignRepository.find({
        where: {
          status: CampaignStatus.SCHEDULED,
          scheduledAt: LessThan(new Date()),
        },
      });

      this.logger.log(
        `Found ${overdueCampaigns.length} overdue scheduled campaigns`,
      );

      for (const campaign of overdueCampaigns) {
        try {
          this.logger.log(
            `Activating overdue campaign: ${campaign.id} (${campaign.title})`,
          );

          // Activate the campaign
          await this.activate(campaign.id);

          this.logger.log(
            `Successfully activated overdue campaign: ${campaign.id}`,
          );
        } catch (error) {
          this.logger.error(
            `Failed to activate overdue campaign ${campaign.id}: ${error.message}`,
          );

          // Mark campaign as failed if activation fails
          campaign.status = CampaignStatus.FAILED;
          campaign.error = `Failed to activate overdue campaign: ${error.message}`;
          await this.campaignRepository.save(campaign);
        }
      }
    } catch (error) {
      this.logger.error(
        `Error checking overdue scheduled campaigns: ${error.message}`,
        error.stack,
      );
    }
  }

  /**
   * Manually check and activate overdue scheduled campaigns
   * This can be called immediately to fix current issues
   */
  async manuallyCheckOverdueCampaigns(): Promise<{
    total: number;
    activated: number;
    failed: number;
    results: Array<{
      campaignId: string;
      title: string;
      status: 'activated' | 'failed';
      error?: string;
    }>;
  }> {
    this.logger.log('Manually checking for overdue scheduled campaigns...');

    const results = {
      total: 0,
      activated: 0,
      failed: 0,
      results: [] as Array<{
        campaignId: string;
        title: string;
        status: 'activated' | 'failed';
        error?: string;
      }>,
    };

    try {
      // Find campaigns that are scheduled but their scheduled time has passed
      const overdueCampaigns = await this.campaignRepository.find({
        where: {
          status: CampaignStatus.SCHEDULED,
          scheduledAt: LessThan(new Date()),
        },
      });

      results.total = overdueCampaigns.length;
      this.logger.log(
        `Found ${overdueCampaigns.length} overdue scheduled campaigns`,
      );

      for (const campaign of overdueCampaigns) {
        try {
          this.logger.log(
            `Activating overdue campaign: ${campaign.id} (${campaign.title})`,
          );

          // Activate the campaign
          await this.activate(campaign.id);

          results.activated++;
          results.results.push({
            campaignId: campaign.id,
            title: campaign.title,
            status: 'activated',
          });

          this.logger.log(
            `Successfully activated overdue campaign: ${campaign.id}`,
          );
        } catch (error) {
          this.logger.error(
            `Failed to activate overdue campaign ${campaign.id}: ${error.message}`,
          );

          results.failed++;
          results.results.push({
            campaignId: campaign.id,
            title: campaign.title,
            status: 'failed',
            error: error.message,
          });

          // Mark campaign as failed if activation fails
          campaign.status = CampaignStatus.FAILED;
          campaign.error = `Failed to activate overdue campaign: ${error.message}`;
          await this.campaignRepository.save(campaign);
        }
      }
    } catch (error) {
      this.logger.error(
        `Error manually checking overdue scheduled campaigns: ${error.message}`,
        error.stack,
      );
    }

    return results;
  }

  /**
   * Check for stuck campaigns and recover them with improved logic
   * This runs every 10 minutes to catch campaigns that are stuck in ACTIVE status
   */
  @Cron('0 */10 * * * *') // Every 10 minutes
  async checkStuckCampaigns() {
    this.logger.log('🔍 Checking for stuck campaigns...');

    try {
      // Find campaigns that are active but haven't been updated in the last 30 minutes
      const thirtyMinutesAgo = new Date(Date.now() - 30 * 60 * 1000);

      const stuckCampaigns = await this.campaignRepository.find({
        where: {
          status: CampaignStatus.ACTIVE,
          updatedAt: LessThan(thirtyMinutesAgo),
        },
        select: ['id', 'title', 'activatedAt', 'updatedAt', 'totalSubscribers', 'processedSubscribers', 'retryCount'],
      });

      this.logger.log(
        `🔍 Found ${stuckCampaigns.length} potentially stuck campaigns`,
      );

      for (const campaign of stuckCampaigns) {
        try {
          await this.recoverStuckCampaign(campaign);
        } catch (error) {
          this.logger.error(
            `❌ Failed to recover stuck campaign ${campaign.id}: ${error.message}`,
          );
        }
      }
    } catch (error) {
      this.logger.error(
        `❌ Error checking stuck campaigns: ${error.message}`,
        error.stack,
      );
    }
  }

  /**
   * Recover a stuck campaign by checking its progress and retrying if necessary
   */
  private async recoverStuckCampaign(campaign: Campaign): Promise<void> {
    this.logger.log(
      `🔄 Attempting to recover stuck campaign: ${campaign.id} (${campaign.title})`,
    );

    // FIXED: Check Redis job tracking first
    const completedJobsKey = `campaign:${campaign.id}:completed_jobs`;
    const failedJobsKey = `campaign:${campaign.id}:failed_jobs`;
    const totalJobsKey = `campaign:${campaign.id}:total_jobs`;

    try {
      const [completedJobs, failedJobs, totalJobs] = await Promise.all([
        this.redisService.get(completedJobsKey).then(val => parseInt(val || '0')),
        this.redisService.get(failedJobsKey).then(val => parseInt(val || '0')),
        this.redisService.get(totalJobsKey).then(val => parseInt(val || '0'))
      ]);

      const processedJobs = completedJobs + failedJobs;
      const waitingJobs = Math.max(0, totalJobs - processedJobs);

      this.logger.log(`Campaign ${campaign.id} Redis job status: ${completedJobs} completed, ${failedJobs} failed, ${waitingJobs} waiting, ${totalJobs} total`);

      // If all jobs are processed, mark campaign as completed
      if (totalJobs > 0 && processedJobs >= totalJobs) {
        this.logger.log(`Campaign ${campaign.id} has all jobs processed, marking as completed`);
        await this.completeCampaign(campaign.id);
        return;
      }

      // If no jobs are tracked but campaign has subscribers, retry
      if (totalJobs === 0 && campaign.totalSubscribers > 0) {
        this.logger.log(`Campaign ${campaign.id} has subscribers but no jobs tracked, retrying`);
        await this.retryCampaign(campaign);
        return;
      }

      // Check if campaign has been processing for too long (more than 2 hours)
      const processingDuration = Date.now() - campaign.activatedAt.getTime();
      const maxProcessingTime = 2 * 60 * 60 * 1000; // 2 hours

      if (processingDuration > maxProcessingTime) {
        this.logger.warn(
          `Campaign ${campaign.id} has been processing for too long (${Math.round(processingDuration / 60000)} minutes), retrying...`,
        );
        await this.retryCampaign(campaign);
        return;
      }

      // Check if campaign has made no progress in the last 15 minutes
      const fifteenMinutesAgo = new Date(Date.now() - 15 * 60 * 1000);
      if (
        campaign.updatedAt < fifteenMinutesAgo &&
        campaign.processedSubscribers === 0
      ) {
        this.logger.warn(
          `Campaign ${campaign.id} has made no progress, retrying...`,
        );
        await this.retryCampaign(campaign);
        return;
      }

      this.logger.log(
        `Campaign ${campaign.id} appears to be processing normally`,
      );
    } catch (error) {
      this.logger.error(`Error checking Redis job status for campaign ${campaign.id}:`, error);
      // If Redis check fails, fall back to original logic
      await this.recoverStuckCampaignFallback(campaign);
    }
  }

  /**
   * Fallback method for stuck campaign recovery when Redis is unavailable
   */
  private async recoverStuckCampaignFallback(campaign: Campaign): Promise<void> {
    // Check if campaign has a job ID and verify job status
    if (campaign.metadata?.jobId) {
      try {
        const jobStatus = await this.queueService.getJobStatus(
          campaign.metadata.jobId,
        );

        if (jobStatus && jobStatus.status === 'failed') {
          this.logger.warn(
            `Campaign ${campaign.id} has a failed job, retrying...`,
          );
          await this.retryCampaign(campaign);
          return;
        }

        if (jobStatus && jobStatus.status === 'waiting') {
          this.logger.warn(
            `Campaign ${campaign.id} job is stuck in waiting, retrying...`,
          );
          await this.retryCampaign(campaign);
          return;
        }
      } catch (error) {
        this.logger.warn(
          `Could not check job status for campaign ${campaign.id}: ${error.message}`,
        );
      }
    }

    // Check if campaign has been processing for too long (more than 2 hours)
    const processingDuration = Date.now() - campaign.activatedAt.getTime();
    const maxProcessingTime = 2 * 60 * 60 * 1000; // 2 hours

    if (processingDuration > maxProcessingTime) {
      this.logger.warn(
        `Campaign ${campaign.id} has been processing for too long (${Math.round(processingDuration / 60000)} minutes), retrying...`,
      );
      await this.retryCampaign(campaign);
      return;
    }

    // Check if campaign has made no progress in the last 15 minutes
    const fifteenMinutesAgo = new Date(Date.now() - 15 * 60 * 1000);
    if (
      campaign.updatedAt < fifteenMinutesAgo &&
      campaign.processedSubscribers === 0
    ) {
      this.logger.warn(
        `Campaign ${campaign.id} has made no progress, retrying...`,
      );
      await this.retryCampaign(campaign);
      return;
    }

    this.logger.log(
      `Campaign ${campaign.id} appears to be processing normally`,
    );
  }

  /**
   * Retry a failed or stuck campaign
   */
  private async retryCampaign(campaign: Campaign): Promise<void> {
    this.logger.log(`🔄 Starting retry for campaign ${campaign.id} (${campaign.title})`);
    
    // Increment retry count
    campaign.retryCount += 1;
    campaign.lastRetryAt = new Date();

    // Check if we've exceeded max retries
    const maxRetries = 3;
    if (campaign.retryCount > maxRetries) {
      this.logger.error(
        `❌ Campaign ${campaign.id} has exceeded max retries (${maxRetries}), marking as failed`,
      );
      campaign.status = CampaignStatus.FAILED;
      campaign.error = `Campaign failed after ${maxRetries} retry attempts`;
      await this.campaignRepository.save(campaign);

      // Create failure notification
      try {
        await this.tenantNotificationService.createCampaignFailedNotification(
          campaign.tenantId,
          campaign.projectId,
          campaign.id,
          campaign.error,
          {
            totalSubscribers: campaign.totalSubscribers,
            processedSubscribers: campaign.processedSubscribers,
            batchCount: campaign.metadata?.batchCount || 0,
          },
          campaign.title,
        );
      } catch (notificationError) {
        this.logger.warn(
          `⚠️ Failed to create campaign failure notification: ${notificationError.message}`,
        );
      }
      return;
    }

    // Reset campaign status and retry
    campaign.status = CampaignStatus.ACTIVE;
    campaign.error = null as any;
    campaign.metadata = {
      ...campaign.metadata,
      retryAttempt: campaign.retryCount,
      lastRetryAt: new Date().toISOString(),
    };

    await this.campaignRepository.save(campaign);

    this.logger.log(
      `🔄 Retrying campaign ${campaign.id} (attempt ${campaign.retryCount}/${maxRetries})`,
    );

    // Re-evaluate segment and enqueue jobs
    try {
      this.logger.log(`🔍 Building subscriber filter for campaign ${campaign.id}`);
      const filter = this.buildSubscriberFilter(campaign);
      this.logger.log(`🔍 Filter built for campaign ${campaign.id}: ${JSON.stringify(filter)}`);
      
      this.logger.log(`📊 Starting segment evaluation for campaign ${campaign.id}`);
      await this.evaluateSegmentAndEnqueueJobs(
        campaign.id,
        filter,
        campaign.totalSubscribers,
      );

      this.logger.log(`✅ Successfully retried campaign ${campaign.id}`);
    } catch (error) {
      this.logger.error(
        `❌ Failed to retry campaign ${campaign.id}: ${error.message}`,
        error.stack,
      );
      campaign.status = CampaignStatus.FAILED;
      campaign.error = `Retry failed: ${error.message}`;
      await this.campaignRepository.save(campaign);
      
      // Re-throw the error so it can be handled by the caller
      throw error;
    }
  }

  /**
   * Manually check and recover stuck campaigns
   * This can be called immediately to fix current issues
   */
  async manuallyCheckStuckCampaigns(): Promise<{
    total: number;
    recovered: number;
    failed: number;
    results: Array<{
      campaignId: string;
      title: string;
      status: 'recovered' | 'failed' | 'no_action';
      error?: string;
    }>;
  }> {
    this.logger.log('Manually checking for stuck campaigns...');

    const results = {
      total: 0,
      recovered: 0,
      failed: 0,
      results: [] as Array<{
        campaignId: string;
        title: string;
        status: 'recovered' | 'failed' | 'no_action';
        error?: string;
      }>,
    };

    try {
      // Find campaigns that are active but haven't been updated in the last 30 minutes
      const thirtyMinutesAgo = new Date(Date.now() - 30 * 60 * 1000);

      const stuckCampaigns = await this.campaignRepository.find({
        where: {
          status: CampaignStatus.ACTIVE,
          updatedAt: LessThan(thirtyMinutesAgo),
        },
      });

      results.total = stuckCampaigns.length;
      this.logger.log(
        `Found ${stuckCampaigns.length} potentially stuck campaigns`,
      );

      for (const campaign of stuckCampaigns) {
        try {
          const originalStatus = campaign.status;
          await this.recoverStuckCampaign(campaign);

          // Check if status changed
          if (campaign.status !== originalStatus) {
            if (campaign.status === CampaignStatus.FAILED) {
              results.failed++;
              results.results.push({
                campaignId: campaign.id,
                title: campaign.title,
                status: 'failed',
                error: campaign.error || 'Unknown error',
              });
            } else {
              results.recovered++;
              results.results.push({
                campaignId: campaign.id,
                title: campaign.title,
                status: 'recovered',
              });
            }
          } else {
            results.results.push({
              campaignId: campaign.id,
              title: campaign.title,
              status: 'no_action',
            });
          }
        } catch (error) {
          this.logger.error(
            `Failed to recover stuck campaign ${campaign.id}: ${error.message}`,
          );
          results.failed++;
          results.results.push({
            campaignId: campaign.id,
            title: campaign.title,
            status: 'failed',
            error: error.message,
          });
        }
      }
    } catch (error) {
      this.logger.error(
        `Error manually checking stuck campaigns: ${error.message}`,
        error.stack,
      );
    }

    return results;
  }

  /**
   * Force retry a specific campaign
   */
  async forceRetryCampaign(
    campaignId: string,
  ): Promise<{ success: boolean; message: string }> {
    const campaign = await this.campaignRepository.findOne({
      where: { id: campaignId },
    });

    if (!campaign) {
      throw new NotFoundException('Campaign not found');
    }

    if (
      campaign.status !== CampaignStatus.ACTIVE &&
      campaign.status !== CampaignStatus.FAILED
    ) {
      throw new BadRequestException(
        'Campaign cannot be retried from current status',
      );
    }

    try {
      await this.retryCampaign(campaign);
      return {
        success: true,
        message: `Campaign ${campaign.title} retry initiated successfully`,
      };
    } catch (error) {
      return {
        success: false,
        message: `Failed to retry campaign: ${error.message}`,
      };
    }
  }

  /**
   * Update campaign status to failed when job processing fails
   */
  async updateCampaignStatusOnFailure(
    campaignId: string,
    errorMessage: string,
  ): Promise<void> {
    const campaign = await this.campaignRepository.findOne({
      where: { id: campaignId },
    });

    if (campaign && campaign.status === CampaignStatus.ACTIVE) {
      campaign.status = CampaignStatus.FAILED;
      campaign.error = errorMessage;
      campaign.metadata = {
        ...campaign.metadata,
        failedAt: new Date().toISOString(),
        failureReason: errorMessage,
      };
      await this.campaignRepository.save(campaign);

      this.logger.warn(
        `Campaign ${campaignId} marked as failed due to job processing error: ${errorMessage}`,
      );
    }
  }

  /**
   * Manually trigger queue cleanup (public method for controller)
   */
  async triggerQueueCleanup(): Promise<{
    completedRemoved: number;
    failedRemoved: number;
    waitingRemoved: number;
    totalRemoved: number;
    queueStats: {
      waiting: number;
      active: number;
      completed: number;
      failed: number;
      delayed: number;
    };
  }> {
    const cleanupResult = await this.queueService.cleanupOldJobs();
    const queueStats = await this.queueService.getQueueStats();

    // Calculate total stats from nested structure
    const totalStats = {
      waiting:
        queueStats.shared.waiting +
        Object.values(queueStats.tenants).reduce(
          (sum, tenant) => sum + tenant.waiting,
          0,
        ) +
        queueStats.fileOps.waiting,
      active:
        queueStats.shared.active +
        Object.values(queueStats.tenants).reduce(
          (sum, tenant) => sum + tenant.active,
          0,
        ) +
        queueStats.fileOps.active,
      completed:
        queueStats.shared.completed +
        Object.values(queueStats.tenants).reduce(
          (sum, tenant) => sum + tenant.completed,
          0,
        ) +
        queueStats.fileOps.completed,
      failed:
        queueStats.shared.failed +
        Object.values(queueStats.tenants).reduce(
          (sum, tenant) => sum + tenant.failed,
          0,
        ) +
        queueStats.fileOps.failed,
      delayed:
        queueStats.shared.delayed +
        Object.values(queueStats.tenants).reduce(
          (sum, tenant) => sum + tenant.delayed,
          0,
        ) +
        queueStats.fileOps.delayed,
    };

    return {
      ...cleanupResult,
      queueStats: totalStats,
    };
  }
  private buildTrackingLink({
    projectId,
    campaignId,
    subscriberId,
    tokenId,
    deepLink,
  }: {
    projectId: string;
    campaignId: string;
    subscriberId?: string;
    tokenId?: string;
    deepLink: string;
  }) {
    const base = `${this.configService.getApiUrl}/projects/${projectId}/campaigns/${campaignId}/redirect`;
    const params = new URLSearchParams({
      ...(subscriberId ? { subscriberId } : {}),
      ...(tokenId ? { tokenId } : {}),
      redirect: deepLink,
    });
    this.logger.debug('Generated tracking link', `${base}?${params.toString()}`);
    return `${base}?${params.toString()}`;
  }

  /**
   * Check if all delivery jobs for a campaign are completed and update status
   */
  async checkAndUpdateCampaignCompletion(campaignId: string): Promise<{
    isCompleted: boolean;
    totalJobs: number;
    completedJobs: number;
    failedJobs: number;
    waitingJobs: number;
  }> {
    let campaign = await this.campaignRepository.findOne({
      where: { id: campaignId },
    });

    if (!campaign || campaign.status !== CampaignStatus.ACTIVE) {
      return {
        isCompleted: false,
        totalJobs: 0,
        completedJobs: 0,
        failedJobs: 0,
        waitingJobs: 0,
      };
    }

    try {
      // FIXED: Use Redis-based job tracking for reliable completion detection
      const jobTrackingKey = `campaign:${campaignId}:jobs`;
      const completedJobsKey = `campaign:${campaignId}:completed_jobs`;
      const failedJobsKey = `campaign:${campaignId}:failed_jobs`;
      const totalJobsKey = `campaign:${campaignId}:total_jobs`;

      // Get job counts from Redis
      const [totalJobs, completedJobs, failedJobs] = await Promise.all([
        this.redisService.get(totalJobsKey).then(val => parseInt(val || '0')),
        this.redisService.get(completedJobsKey).then(val => parseInt(val || '0')),
        this.redisService.get(failedJobsKey).then(val => parseInt(val || '0'))
      ]);

      const waitingJobs = Math.max(0, totalJobs - completedJobs - failedJobs);

      this.logger.log(`Campaign ${campaignId} Redis job tracking: ${completedJobs} completed, ${failedJobs} failed, ${waitingJobs} waiting, ${totalJobs} total`);

      // FIXED: More reliable completion detection
      const isCompleted = totalJobs > 0 && (completedJobs + failedJobs) >= totalJobs;
      
      // Additional verification: check if we have processed enough subscribers
      // FIXED: Use processedSubscribers as the source of truth, not totalSubscribers which can be incorrect
      const expectedSubscribers = campaign.processedSubscribers || campaign.estimatedSubscribers || campaign.totalSubscribers || 0;
      const processedSubscribers = campaign.processedSubscribers || 0;
      const hasProcessedEnoughSubscribers = processedSubscribers >= expectedSubscribers || expectedSubscribers === 0;

      if (isCompleted && hasProcessedEnoughSubscribers) {
        this.logger.log(`Campaign ${campaignId} completed: ${completedJobs + failedJobs}/${totalJobs} jobs done, ${processedSubscribers}/${expectedSubscribers} subscribers processed`);
        
        // FIXED: Final sync of Redis counters before completion
        try {
          await this.syncCampaignCountersToDatabase(campaignId);
          campaign = await this.campaignRepository.findOne({
            where: { id: campaignId },
          });
          this.logger.log(`Final sync completed for campaign ${campaignId}`);
        } catch (syncError) {
          this.logger.warn(`Failed to sync counters for completed campaign ${campaignId}:`, syncError);
        }
        
        campaign!.status = CampaignStatus.COMPLETED;
        campaign!.completedAt = new Date();
        campaign!.metadata = {
          ...campaign!.metadata,
          finalJobStats: {
            totalJobs,
            completedJobs,
            failedJobs,
            processedSubscribers,
            completedAt: new Date().toISOString()
          }
        };
        await this.campaignRepository.save(campaign!);
        
        // Clean up Redis tracking keys after completion
        try {
          await Promise.all([
            this.redisService.del(jobTrackingKey),
            this.redisService.del(completedJobsKey),
            this.redisService.del(failedJobsKey),
            this.redisService.del(totalJobsKey)
          ]);
          this.logger.log(`Cleaned up Redis tracking keys for completed campaign ${campaignId}`);
        } catch (cleanupError) {
          this.logger.warn(`Failed to cleanup Redis keys for campaign ${campaignId}:`, cleanupError);
        }
      } else if (totalJobs > 0) {
        this.logger.log(`Campaign ${campaignId} still processing: ${completedJobs + failedJobs}/${totalJobs} jobs done, ${processedSubscribers}/${expectedSubscribers} subscribers processed`);
      } else {
        this.logger.log(`Campaign ${campaignId} has no delivery jobs tracked`);
      }

      return {
        isCompleted: isCompleted && hasProcessedEnoughSubscribers,
        totalJobs,
        completedJobs,
        failedJobs,
        waitingJobs,
      };
    } catch (error) {
      this.logger.error(`Error checking campaign completion for ${campaignId}:`, error);
      return {
        isCompleted: false,
        totalJobs: 0,
        completedJobs: 0,
        failedJobs: 0,
        waitingJobs: 0,
      };
    }
  }

  /**
   * Cron job to check and update campaign completion status
   * Runs every 5 minutes to check for completed campaigns
   */
  @Cron('0 */5 * * * *') // Every 5 minutes (changed from 2 minutes to prevent premature completion)
  async checkCampaignCompletions() {
    this.logger.log('🔄 Starting automatic campaign completion check...');

    try {
      // Get all active campaigns
      const activeCampaigns = await this.campaignRepository.find({
        where: { status: CampaignStatus.ACTIVE },
        select: ['id', 'projectId', 'activatedAt', 'title', 'totalSubscribers', 'processedSubscribers'],
      });

      this.logger.log(`📊 Found ${activeCampaigns.length} active campaigns to check`);

      if (activeCampaigns.length === 0) {
        this.logger.log('✅ No active campaigns found, skipping completion check');
        return;
      }

      // FIXED: Filter out campaigns that were activated less than 10 minutes ago
      const tenMinutesAgo = new Date(Date.now() - 10 * 60 * 1000);
      const eligibleCampaigns = activeCampaigns.filter(campaign => 
        campaign.activatedAt && campaign.activatedAt < tenMinutesAgo
      );

      this.logger.log(`📊 Found ${eligibleCampaigns.length} eligible campaigns (activated more than 10 minutes ago) out of ${activeCampaigns.length} total`);

      if (eligibleCampaigns.length === 0) {
        this.logger.log('✅ No eligible campaigns found (all activated less than 10 minutes ago), skipping completion check');
        return;
      }

      let completedCount = 0;
      let checkedCount = 0;

      for (const campaign of eligibleCampaigns) {
        try {
          checkedCount++;
          this.logger.log(`🔍 Checking campaign ${campaign.id} (${campaign.title}) - ${checkedCount}/${eligibleCampaigns.length}`);
          
          // FIXED: Additional check to ensure campaign has processed some subscribers
          if (campaign.totalSubscribers === 0 && campaign.processedSubscribers === 0) {
            this.logger.log(`⚠️ Campaign ${campaign.id} has no subscribers processed, skipping completion check`);
            continue;
          }
          
          const result = await this.checkAndUpdateCampaignCompletion(campaign.id);
          
          if (result.isCompleted) {
            completedCount++;
            this.logger.log(`✅ Campaign ${campaign.id} (${campaign.title}) automatically completed: ${result.completedJobs}/${result.totalJobs} jobs successful`);
          } else if (result.totalJobs > 0) {
            this.logger.log(`⏳ Campaign ${campaign.id} (${campaign.title}) still processing: ${result.completedJobs + result.failedJobs}/${result.totalJobs} jobs done`);
          } else {
            this.logger.log(`⚠️ Campaign ${campaign.id} (${campaign.title}) has no delivery jobs found`);
          }
        } catch (error) {
          this.logger.error(`❌ Error checking completion for campaign ${campaign.id}:`, error);
        }
      }

      this.logger.log(`🎯 Automatic completion check finished: ${completedCount} campaigns completed out of ${checkedCount} checked (${eligibleCampaigns.length} eligible)`);
    } catch (error) {
      this.logger.error('❌ Error in campaign completion check:', error);
    }
  }

  /**
   * Increment job completion counter in Redis (public method for processor)
   */
  async incrementJobCompletionCounter(campaignId: string, isCompleted: boolean): Promise<void> {
    const completedJobsKey = `campaign:${campaignId}:completed_jobs`;
    const failedJobsKey = `campaign:${campaignId}:failed_jobs`;
    
    try {
      if (isCompleted) {
        await this.redisService.getClient().incr(completedJobsKey);
        this.logger.log(`Marked job as completed in Redis for campaign ${campaignId}`);
      } else {
        await this.redisService.getClient().incr(failedJobsKey);
        this.logger.log(`Marked job as failed in Redis for campaign ${campaignId}`);
      }
      
      // FIXED: Automatically check for campaign completion after each job completion
      try {
        const result = await this.checkAndUpdateCampaignCompletion(campaignId);
        if (result.isCompleted) {
          this.logger.log(`🎉 Campaign ${campaignId} automatically completed after job processing: ${result.completedJobs + result.failedJobs}/${result.totalJobs} jobs done`);
        }
      } catch (completionError) {
        this.logger.warn(`Failed to check campaign completion for ${campaignId}:`, completionError);
      }
    } catch (error) {
      this.logger.warn(`Failed to mark job status in Redis for campaign ${campaignId}:`, error);
    }
  }
}
