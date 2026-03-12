import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Param,
  Query,
  Request,
  UseGuards,
  Res,
  Logger,
  BadRequestException,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiParam,
  ApiQuery,
} from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CampaignService } from './campaign.service';
import {
  CreateCampaignDto,
  UpdateCampaignDto,
  CampaignQueryDto,
} from './dto/create-campaign.dto';
import { Campaign, CampaignStatus } from './entities/campaign.entity';
import { CampaignEventType } from './entities/campaign-event.entity';
import { Public } from '../auth/decorators/public.decorator';
import { Response } from 'express';
import { ProjectService } from '../project/project.service';
import { QueueService } from '../queue/queue.service'; // Added import for QueueService

@ApiTags('Campaigns')
@Controller('projects/:projectId/campaigns')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
export class CampaignController {
  private readonly logger = new Logger(CampaignController.name);

  constructor(
    private readonly campaignService: CampaignService,
    private readonly projectService: ProjectService,
    private readonly queueService: QueueService, // Add queue service injection
  ) {}

  @Get('analytics')
  @ApiOperation({ summary: 'Get analytics for all campaigns in a project' })
  @ApiResponse({
    status: 200,
    description: 'Project campaign analytics retrieved successfully',
  })
  async getProjectCampaignAnalytics(
    @Request() req,
    @Param('projectId') projectId: string,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
  ) {
    const environment = req.environment;
    return this.campaignService.getProjectCampaignAnalytics(
      req.user.tenant_id,
      projectId,
      environment,
      startDate,
      endDate,
    );
  }

  @Post()
  @ApiOperation({ summary: 'Create a new campaign' })
  @ApiResponse({
    status: 201,
    description: 'Campaign created successfully',
    type: Campaign,
  })
  async create(
    @Request() req,
    @Param('projectId') projectId: string,
    @Body() createCampaignDto: CreateCampaignDto,
  ): Promise<Campaign> {
    const environment = req.environment;
    return this.campaignService.create(
      req.user.tenant_id,
      projectId,
      environment,
      createCampaignDto,
    );
  }

  @Post(':campaignId/activate')
  @ApiOperation({ summary: 'Activate a campaign' })
  @ApiResponse({
    status: 200,
    description: 'Campaign activated successfully',
    schema: {
      type: 'object',
      properties: {
        jobId: { type: 'string', nullable: true },
        message: { type: 'string' },
        estimatedSubscribers: { type: 'number' },
      },
    },
  })
  async activate(
    @Request() req,
    @Param('projectId') projectId: string,
    @Param('campaignId') campaignId: string,
  ): Promise<{ jobId: string | null; message: string; estimatedSubscribers: number }> {
    return this.campaignService.activate(campaignId);
  }

  @Post(':campaignId/cancel')
  @ApiOperation({ summary: 'Cancel a scheduled campaign' })
  @ApiResponse({
    status: 200,
    description: 'Campaign cancelled successfully',
    schema: {
      type: 'object',
      properties: {
        message: { type: 'string' },
      },
    },
  })
  async cancel(
    @Request() req,
    @Param('projectId') projectId: string,
    @Param('campaignId') campaignId: string,
  ): Promise<{ message: string }> {
    return this.campaignService.cancel(campaignId, req.user.tenant_id);
  }

  @Post('check-overdue')
  @ApiOperation({ summary: 'Check and activate overdue scheduled campaigns' })
  @ApiResponse({
    status: 200,
    description: 'Overdue campaigns checked and activated',
    schema: {
      type: 'object',
      properties: {
        total: { type: 'number' },
        activated: { type: 'number' },
        failed: { type: 'number' },
        results: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              campaignId: { type: 'string' },
              title: { type: 'string' },
              status: { type: 'string', enum: ['activated', 'failed'] },
              error: { type: 'string' },
            },
          },
        },
      },
    },
  })
  async checkOverdueCampaigns(
    @Request() req,
    @Param('projectId') projectId: string,
  ) {
    return this.campaignService.manuallyCheckOverdueCampaigns();
  }

  @Post('check-stuck')
  @ApiOperation({ summary: 'Check and recover stuck campaigns' })
  @ApiResponse({
    status: 200,
    description: 'Stuck campaigns checked and recovered',
    schema: {
      type: 'object',
      properties: {
        total: { type: 'number' },
        recovered: { type: 'number' },
        failed: { type: 'number' },
        results: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              campaignId: { type: 'string' },
              title: { type: 'string' },
              status: {
                type: 'string',
                enum: ['recovered', 'failed', 'no_action'],
              },
              error: { type: 'string' },
            },
          },
        },
      },
    },
  })
  async checkStuckCampaigns(
    @Request() req,
    @Param('projectId') projectId: string,
  ) {
    return this.campaignService.manuallyCheckStuckCampaigns();
  }

  @Post(':campaignId/retry')
  @ApiOperation({ summary: 'Force retry a specific campaign' })
  @ApiResponse({
    status: 200,
    description: 'Campaign retry initiated',
    schema: {
      type: 'object',
      properties: {
        success: { type: 'boolean' },
        message: { type: 'string' },
      },
    },
  })
  async forceRetryCampaign(
    @Request() req,
    @Param('projectId') projectId: string,
    @Param('campaignId') campaignId: string,
  ) {
    return this.campaignService.forceRetryCampaign(campaignId);
  }

  @Post('cleanup-queue')
  @ApiOperation({
    summary: 'Manually clean up old queue jobs to free disk space',
  })
  @ApiResponse({
    status: 200,
    description: 'Queue cleanup completed',
    schema: {
      type: 'object',
      properties: {
        completedRemoved: { type: 'number' },
        failedRemoved: { type: 'number' },
        waitingRemoved: { type: 'number' },
        totalRemoved: { type: 'number' },
        queueStats: {
          type: 'object',
          properties: {
            waiting: { type: 'number' },
            active: { type: 'number' },
            completed: { type: 'number' },
            failed: { type: 'number' },
            delayed: { type: 'number' },
          },
        },
      },
    },
  })
  async cleanupQueue(@Request() req, @Param('projectId') projectId: string) {
    return this.campaignService.triggerQueueCleanup();
  }

  @Get()
  @ApiOperation({ summary: 'Get campaigns with pagination' })
  @ApiResponse({ status: 200, description: 'Campaigns retrieved successfully' })
  async findAll(
    @Request() req,
    @Param('projectId') projectId: string,
    @Query() query: CampaignQueryDto,
  ) {
    const environment = req.environment;
    return this.campaignService.findAll(
      req.user.tenant_id,
      projectId,
      environment,
      query,
    );
  }

  @Get(':campaignId')
  @ApiOperation({ summary: 'Get campaign by ID' })
  @ApiResponse({
    status: 200,
    description: 'Campaign retrieved successfully',
    type: Campaign,
  })
  async findOne(
    @Request() req,
    @Param('projectId') projectId: string,
    @Param('campaignId') campaignId: string,
  ): Promise<Campaign> {
    return this.campaignService.findOne(campaignId, req.user.tenant_id);
  }

  @Put(':campaignId')
  @ApiOperation({ summary: 'Update campaign' })
  @ApiResponse({
    status: 200,
    description: 'Campaign updated successfully',
    type: Campaign,
  })
  async update(
    @Request() req,
    @Param('projectId') projectId: string,
    @Param('campaignId') campaignId: string,
    @Body() updateCampaignDto: UpdateCampaignDto,
  ): Promise<Campaign> {
    return this.campaignService.update(
      campaignId,
      req.user.tenant_id,
      updateCampaignDto,
    );
  }

  @Delete(':campaignId')
  @ApiOperation({ summary: 'Delete campaign' })
  @ApiResponse({ status: 200, description: 'Campaign deleted successfully' })
  async delete(
    @Request() req,
    @Param('projectId') projectId: string,
    @Param('campaignId') campaignId: string,
  ): Promise<void> {
    return this.campaignService.delete(campaignId, req.user.tenant_id);
  }

  @Get(':campaignId/stats')
  @ApiOperation({ summary: 'Get campaign statistics' })
  @ApiResponse({
    status: 200,
    description: 'Campaign statistics retrieved successfully',
  })
  async getStats(
    @Request() req,
    @Param('projectId') projectId: string,
    @Param('campaignId') campaignId: string,
  ) {
    return this.campaignService.getCampaignStats(campaignId);
  }

  @Post(':campaignId/stats/reconcile')
  @ApiOperation({ summary: 'Reconcile campaign counters with event counts (for debugging)' })
  @ApiResponse({
    status: 200,
    description: 'Campaign counters reconciled successfully',
  })
  async reconcileStats(
    @Request() req,
    @Param('projectId') projectId: string,
    @Param('campaignId') campaignId: string,
  ) {
    return this.campaignService.reconcileCampaignCountersById(campaignId);
  }

  @Get(':campaignId/events')
  @ApiOperation({ summary: 'Get campaign events with cursor-based pagination' })
  @ApiResponse({
    status: 200,
    description: 'Campaign events retrieved successfully',
  })
  @ApiQuery({ name: 'cursor', required: false, type: String, description: 'Base64 encoded cursor for pagination' })
  @ApiQuery({ name: 'limit', required: false, type: Number, description: 'Number of events to return (max 100)' })
  @ApiQuery({ name: 'eventType', enum: CampaignEventType, required: false })
  async getEvents(
    @Request() req,
    @Param('projectId') projectId: string,
    @Param('campaignId') campaignId: string,
    @Query()
    query: { 
      cursor?: string; 
      limit?: number; 
      eventType?: CampaignEventType 
    },
  ) {
    return this.campaignService.getCampaignEvents(
      campaignId,
      req.user.tenant_id,
      query,
    );
  }

  @Post(':campaignId/record-event')
  @ApiOperation({ summary: 'Record campaign event (for tracking)' })
  @ApiResponse({ status: 201, description: 'Event recorded successfully' })
  async recordEvent(
    @Request() req,
    @Param('projectId') projectId: string,
    @Param('campaignId') campaignId: string,
    @Body()
    eventData: {
      eventType: CampaignEventType;
      subscriberId?: string;
      tokenId?: string;
      metadata?: Record<string, any>;
    },
  ) {
    return this.campaignService.recordEvent(
      campaignId,
      eventData.eventType,
      eventData.subscriberId,
      eventData.tokenId,
      eventData.metadata,
    );
  }

  @Public()
  @Post(':id/track')
  @ApiOperation({ summary: 'Track a campaign event (opened/clicked)' })
  @ApiResponse({
    status: 200,
    description: 'Campaign event tracked successfully',
  })
  async track(
    @Param('id') id: string,
    @Body()
    body: {
      event: 'opened' | 'clicked';
      subscriberId?: string;
      tokenId?: string;
      metadata?: Record<string, any>;
    },
  ): Promise<void> {
    return this.campaignService.trackEvent(
      id,
      body.event,
      body.subscriberId,
      body.tokenId,
      body.metadata,
    );
  }

  @Public()
  @Get(':id/track/:event')
  @ApiOperation({
    summary: 'Track a campaign event via GET (for tracking pixels)',
  })
  @ApiResponse({
    status: 200,
    description: 'Campaign event tracked successfully',
  })
  async trackGet(
    @Param('id') id: string,
    @Param('event') event: 'opened' | 'clicked',
    @Query()
    query: { subscriberId?: string; tokenId?: string; [key: string]: any },
  ): Promise<void> {
    const { subscriberId, tokenId, ...metadata } = query;
    return this.campaignService.trackEvent(
      id,
      event,
      subscriberId,
      tokenId,
      metadata,
    );
  }

  @Public()
  @Get(':id/redirect')
  @ApiOperation({
    summary: 'Track a campaign click and redirect to the real link',
  })
  @ApiResponse({
    status: 302,
    description: 'Redirects to the real deep link after tracking click',
  })
  async trackAndRedirect(
    @Param('id') id: string,
    @Query()
    query: {
      subscriberId?: string;
      tokenId?: string;
      redirect: string;
      [key: string]: any;
    },
    @Res() res: Response,
  ) {
    const { subscriberId, tokenId, redirect, ...metadata } = query;
    await this.campaignService.trackEvent(
      id,
      'opened',
      subscriberId,
      tokenId,
      metadata,
    );
    return res.redirect(302, redirect);
  }

  @Get(':campaignId/tracking-urls')
  @ApiOperation({ summary: 'Generate tracking URLs for campaign events' })
  @ApiResponse({
    status: 200,
    description: 'Tracking URLs generated successfully',
  })
  async generateTrackingUrls(
    @Request() req,
    @Param('projectId') projectId: string,
    @Param('campaignId') campaignId: string,
    @Query()
    query: { subscriberId?: string; tokenId?: string; baseUrl?: string },
  ) {
    const baseUrl = query.baseUrl || `${req.protocol}://${req.get('host')}`;
    return this.campaignService.generateTrackingUrls(
      campaignId,
      baseUrl,
      query.subscriberId,
      query.tokenId,
    );
  }

  @Post(':campaignId/check-status')
  @ApiOperation({ summary: 'Check and update campaign status' })
  @ApiResponse({
    status: 200,
    description: 'Campaign status checked and updated successfully',
  })
  async checkCampaignStatus(
    @Request() req,
    @Param('projectId') projectId: string,
    @Param('campaignId') campaignId: string,
  ): Promise<{
    success: boolean;
    message: string;
    previousStatus: string;
    currentStatus: string;
    isUpdated: boolean;
    jobStats?: {
      totalJobs: number;
      completedJobs: number;
      failedJobs: number;
      waitingJobs: number;
    };
  }> {
    const campaign = await this.campaignService.findOne(campaignId, req.user.tenant_id);
    const previousStatus = campaign.status;
    
    // Check if campaign is active and might be stuck
    if (campaign.status === CampaignStatus.ACTIVE) {
      const completionResult = await this.campaignService.checkAndUpdateCampaignCompletion(campaignId);
      
      // Get updated campaign to see if status changed
      const updatedCampaign = await this.campaignService.findOne(campaignId, req.user.tenant_id);
      const isUpdated = updatedCampaign.status !== previousStatus;
      
      return {
        success: true,
        message: isUpdated 
          ? `Campaign status updated from ${previousStatus} to ${updatedCampaign.status}`
          : `Campaign status checked: ${updatedCampaign.status}`,
        previousStatus,
        currentStatus: updatedCampaign.status,
        isUpdated,
        jobStats: completionResult,
      };
    } else if (campaign.status === CampaignStatus.SCHEDULED) {
      // Check if scheduled campaign should be activated
      const now = new Date();
      if (campaign.scheduledAt && campaign.scheduledAt <= now) {
        // This should trigger the overdue campaign check
        const overdueResult = await this.campaignService.manuallyCheckOverdueCampaigns();
        const updatedCampaign = await this.campaignService.findOne(campaignId, req.user.tenant_id);
        const isUpdated = updatedCampaign.status !== previousStatus;
        
        return {
          success: true,
          message: isUpdated 
            ? `Scheduled campaign activated: ${previousStatus} → ${updatedCampaign.status}`
            : `Scheduled campaign checked: ${updatedCampaign.status}`,
          previousStatus,
          currentStatus: updatedCampaign.status,
          isUpdated,
        };
      } else {
        return {
          success: true,
          message: `Scheduled campaign is still waiting for scheduled time`,
          previousStatus,
          currentStatus: campaign.status,
          isUpdated: false,
        };
      }
    } else {
      return {
        success: true,
        message: `Campaign status is ${campaign.status}`,
        previousStatus,
        currentStatus: campaign.status,
        isUpdated: false,
      };
    }
  }

  @Post('cleanup-stuck-campaigns')
  @ApiOperation({ summary: 'Clean up stuck campaigns' })
  @ApiResponse({ status: 200, description: 'Stuck campaigns cleaned up successfully' })
  async cleanupStuckCampaigns(@Request() req): Promise<{
    success: boolean;
    message: string;
    cleanedCount: number;
  }> {
    try {
      const cleanedCount = await this.campaignService.cleanupStuckCampaigns();
      
      return {
        success: true,
        message: `Cleaned up ${cleanedCount} stuck campaigns`,
        cleanedCount,
      };
    } catch (error) {
      this.logger.error('Error cleaning up stuck campaigns:', error);
      throw new BadRequestException('Failed to clean up stuck campaigns');
    }
  }

  @Post('trigger-auto-completion')
  @ApiOperation({ summary: 'Manually trigger automatic campaign completion check' })
  @ApiResponse({
    status: 200,
    description: 'Automatic completion check triggered successfully',
  })
  async triggerAutoCompletion(
    @Request() req,
    @Param('projectId') projectId: string,
  ): Promise<{
    success: boolean;
    message: string;
    campaignsChecked: number;
    campaignsCompleted: number;
  }> {
    this.logger.log(`🔄 Manual trigger of automatic completion check for project ${projectId}`);
    
    // Call the automatic completion check
    await this.campaignService.checkCampaignCompletions();
    
    return {
      success: true,
      message: 'Automatic completion check triggered successfully',
      campaignsChecked: 0, // This will be logged in the service
      campaignsCompleted: 0, // This will be logged in the service
    };
  }

  @Post('trigger-reconciliation')
  @ApiOperation({ summary: 'Manually trigger campaign counter reconciliation' })
  @ApiResponse({
    status: 200,
    description: 'Campaign counter reconciliation triggered successfully',
  })
  async triggerReconciliation(
    @Request() req,
    @Param('projectId') projectId: string,
  ): Promise<{
    success: boolean;
    message: string;
  }> {
    this.logger.log(`🔄 Manual trigger of campaign counter reconciliation for project ${projectId}`);
    
    // Call the reconciliation
    await this.campaignService.reconcileCampaignCountersById(projectId);
    
    return {
      success: true,
      message: 'Campaign counter reconciliation triggered successfully',
    };
  }

  @Post('monitor-queue-health')
  @ApiOperation({ summary: 'Manually trigger queue health monitoring and recovery' })
  @ApiResponse({
    status: 200,
    description: 'Queue health monitoring completed',
    schema: {
      type: 'object',
      properties: {
        success: { type: 'boolean' },
        message: { type: 'string' },
        health: {
          type: 'object',
          properties: {
            status: { type: 'string', enum: ['healthy', 'warning', 'critical'] },
            actions: { type: 'array', items: { type: 'string' } },
            issues: { type: 'array', items: { type: 'string' } },
          },
        },
      },
    },
  })
  async monitorQueueHealth(
    @Request() req,
    @Param('projectId') projectId: string,
  ): Promise<{
    success: boolean;
    message: string;
    health: {
      status: 'healthy' | 'warning' | 'critical';
      actions: string[];
      issues: string[];
    };
  }> {
    this.logger.log(`🔍 Manual trigger of queue health monitoring for project ${projectId}`);
    
    // Call the queue health monitoring
    const healthResult = await this.queueService.monitorQueueHealth();
    
    return {
      success: true,
      message: 'Queue health monitoring completed',
      health: healthResult,
    };
  }

  @Get('queue-status/:tenantId')
  @ApiOperation({ summary: 'Get tenant-specific queue status' })
  @ApiResponse({
    status: 200,
    description: 'Tenant queue status retrieved successfully',
    schema: {
      type: 'object',
      properties: {
        tenantId: { type: 'string' },
        queueStats: {
          type: 'object',
          properties: {
            waiting: { type: 'number' },
            active: { type: 'number' },
            completed: { type: 'number' },
            failed: { type: 'number' },
            delayed: { type: 'number' },
            exists: { type: 'boolean' },
          },
        },
        activeTenantQueues: { type: 'array', items: { type: 'string' } },
        totalActiveQueues: { type: 'number' },
      },
    },
  })
  async getTenantQueueStatus(
    @Request() req,
    @Param('projectId') projectId: string,
    @Param('tenantId') tenantId: string,
  ): Promise<{
    tenantId: string;
    queueStats: {
      waiting: number;
      active: number;
      completed: number;
      failed: number;
      delayed: number;
      exists: boolean;
    };
    activeTenantQueues: string[];
    totalActiveQueues: number;
  }> {
    this.logger.log(`🔍 Getting queue status for tenant ${tenantId} in project ${projectId}`);
    
    const queueStats = await this.queueService.getTenantQueueStats(tenantId);
    const activeTenantQueues = await this.queueService.getActiveTenantQueueIds();
    
    return {
      tenantId,
      queueStats,
      activeTenantQueues,
      totalActiveQueues: activeTenantQueues.length,
    };
  }

  @Post(':id/check-completion')
  async checkCampaignCompletion(
    @Param('id') campaignId: string,
    @Query('tenantId') tenantId: string,
  ): Promise<{
    isCompleted: boolean;
    totalJobs: number;
    completedJobs: number;
    failedJobs: number;
    waitingJobs: number;
    message: string;
  }> {
    const result = await this.campaignService.checkAndUpdateCampaignCompletion(campaignId);
    
    return {
      ...result,
      message: result.isCompleted 
        ? 'Campaign marked as completed' 
        : `Campaign still processing: ${result.completedJobs + result.failedJobs}/${result.totalJobs} jobs done`,
    };
  }
}
