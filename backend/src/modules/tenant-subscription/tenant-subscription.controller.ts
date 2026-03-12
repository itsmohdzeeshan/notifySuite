import {
  Controller,
  Post,
  Body,
  Get,
  UseGuards,
  Req,
  Param,
  Query,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { TenantSubscriptionService } from './tenant-subscription.service';
import { SubscriptionPlan } from './tenant-subscription.entity';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CreateSubscriptionDto } from './dto/create-subscription.dto';
import { UpgradeSubscriptionDto } from './dto/upgrade-subscription.dto';
import { StartTrialDto } from './dto/trial-subscription.dto';
import { UsageCountDto, ResourceType } from './dto/usage.dto';
import { Public } from '../auth/decorators/public.decorator';

@ApiTags('Tenant Subscription')
@ApiBearerAuth()
@Controller('tenant-subscription')
@UseGuards(JwtAuthGuard)
export class TenantSubscriptionController {
  constructor(
    private readonly subscriptionService: TenantSubscriptionService,
  ) {}

  @Post('create')
  @ApiOperation({ summary: 'Create a new subscription' })
  @ApiResponse({
    status: 201,
    description: 'Subscription created successfully',
  })
  @ApiResponse({ status: 400, description: 'Invalid input data' })
  async createSubscription(@Req() req, @Body() data: CreateSubscriptionDto) {
    return this.subscriptionService.createSubscription(
      req.user.tenant_id,
      data.plan,
      data.billingCycle,
      data.customerDetails,
    );
  }

  @Post('cancel')
  @ApiOperation({ summary: 'Cancel current subscription' })
  @ApiResponse({
    status: 200,
    description: 'Subscription cancelled successfully',
  })
  @ApiResponse({ status: 404, description: 'Active subscription not found' })
  async cancelSubscription(
    @Req() req,
    @Body() data: { cancelAtPeriodEnd?: boolean },
  ) {
    return this.subscriptionService.cancelSubscription(
      req.user.tenant_id,
      data.cancelAtPeriodEnd,
    );
  }

  @Get('current')
  @ApiOperation({ summary: 'Get current subscription details' })
  @ApiResponse({ status: 200, description: 'Returns current subscription' })
  @ApiResponse({ status: 404, description: 'Subscription not found' })
  async getCurrentSubscription(@Req() req) {
    return this.subscriptionService.getCurrentSubscription(req.user.tenant_id);
  }

  @Post('webhook')
  @ApiOperation({ summary: 'Handle payment provider webhooks' })
  @ApiResponse({ status: 200, description: 'Webhook processed successfully' })
  async handleWebhook(@Body() payload: any) {
    return this.subscriptionService.handleWebhook(payload);
  }

  @Post('upgrade')
  @ApiOperation({ summary: 'Upgrade subscription plan' })
  @ApiResponse({
    status: 200,
    description: 'Subscription upgraded successfully',
  })
  @ApiResponse({ status: 400, description: 'Invalid upgrade request' })
  async upgradeSubscription(@Req() req, @Body() data: UpgradeSubscriptionDto) {
    return this.subscriptionService.upgradeSubscription(
      req.user.tenant_id,
      data.plan,
      data.billingCycle,
    );
  }

  @Post('trial/start')
  @ApiOperation({ summary: 'Start a trial subscription' })
  @ApiResponse({ status: 201, description: 'Trial started successfully' })
  @ApiResponse({ status: 400, description: 'Invalid trial request' })
  async startTrial(@Req() req, @Body() data: StartTrialDto) {
    return this.subscriptionService.startTrial(
      req.user.tenant_id,
      data.plan,
      data.trialDays,
    );
  }

  @Post('pause')
  @ApiOperation({ summary: 'Pause current subscription' })
  @ApiResponse({ status: 200, description: 'Subscription paused successfully' })
  @ApiResponse({ status: 400, description: 'Cannot pause subscription' })
  async pauseSubscription(@Req() req) {
    return this.subscriptionService.pauseSubscription(req.user.tenant_id);
  }

  @Post('resume')
  @ApiOperation({ summary: 'Resume paused subscription' })
  @ApiResponse({
    status: 200,
    description: 'Subscription resumed successfully',
  })
  @ApiResponse({ status: 400, description: 'Cannot resume subscription' })
  async resumeSubscription(@Req() req) {
    return this.subscriptionService.resumeSubscription(req.user.tenant_id);
  }

  @Get('analytics')
  @ApiOperation({ summary: 'Get detailed usage analytics' })
  @ApiResponse({ status: 200, description: 'Returns detailed analytics' })
  async getDetailedUsageAnalytics(@Req() req) {
    return this.subscriptionService.getDetailedUsageAnalytics(
      req.user.tenant_id,
    );
  }

  @Get('usage/:resourceType')
  @ApiOperation({ summary: 'Validate resource usage' })
  @ApiResponse({ status: 200, description: 'Returns validation result' })
  async validateUsage(
    @Req() req,
    @Param('resourceType') resourceType: ResourceType,
    @Body() data: UsageCountDto,
  ) {
    return this.subscriptionService.validateUsage(
      req.user.tenant_id,
      resourceType,
      data.count,
    );
  }

  @Post('usage/:resourceType/increment')
  @ApiOperation({ summary: 'Increment resource usage' })
  @ApiResponse({ status: 200, description: 'Usage incremented successfully' })
  async incrementUsage(
    @Req() req,
    @Param('resourceType') resourceType: ResourceType,
    @Body() data: UsageCountDto,
  ) {
    return this.subscriptionService.incrementUsage(
      req.user.tenant_id,
      resourceType,
      data.count,
    );
  }

  @Post('usage/:resourceType/decrement')
  @ApiOperation({ summary: 'Decrement resource usage' })
  @ApiResponse({ status: 200, description: 'Usage decremented successfully' })
  async decrementUsage(
    @Req() req,
    @Param('resourceType') resourceType: ResourceType,
    @Body() data: UsageCountDto,
  ) {
    return this.subscriptionService.decrementUsage(
      req.user.tenant_id,
      resourceType,
      data.count,
    );
  }

  @Get('stats')
  @ApiOperation({ summary: 'Get usage statistics' })
  @ApiResponse({ status: 200, description: 'Returns usage statistics' })
  async getUsageStats(@Req() req) {
    return this.subscriptionService.getUsageStats(req.user.tenant_id);
  }

  @Get('plans/compare')
  @ApiOperation({ summary: 'Compare subscription plans' })
  @ApiResponse({ status: 200, description: 'Returns plan comparison' })
  async comparePlans(
    @Body() data: { plan1: SubscriptionPlan; plan2: SubscriptionPlan },
  ) {
    return this.subscriptionService.comparePlans(data.plan1, data.plan2);
  }

  @Get('features/:feature/access')
  @ApiOperation({ summary: 'Check feature access' })
  @ApiResponse({ status: 200, description: 'Returns feature access status' })
  async validateFeatureAccess(@Req() req, @Param('feature') feature: string) {
    return this.subscriptionService.validateFeatureAccess(
      req.user.tenant_id,
      feature,
    );
  }

  @Get('features/:feature/usage')
  @ApiOperation({ summary: 'Get feature usage details' })
  @ApiResponse({ status: 200, description: 'Returns feature usage details' })
  async getFeatureUsage(@Req() req, @Param('feature') feature: string) {
    return this.subscriptionService.getFeatureUsage(
      req.user.tenant_id,
      feature,
    );
  }

  @Get('billing/history')
  @ApiOperation({ summary: 'Get billing history' })
  @ApiResponse({ status: 200, description: 'Returns billing history' })
  async getBillingHistory(@Req() req) {
    return this.subscriptionService.getBillingHistory(req.user.tenant_id);
  }

  @Get('audit-logs')
  @ApiOperation({ summary: 'Get subscription audit logs' })
  @ApiResponse({ status: 200, description: 'Returns audit logs' })
  async getAuditLogs(
    @Req() req,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
  ) {
    return this.subscriptionService.getAuditLogs(
      req.user.tenant_id,
      startDate ? new Date(startDate) : undefined,
      endDate ? new Date(endDate) : undefined,
    );
  }

  @Post('recover/:subscriptionId')
  @ApiOperation({ summary: 'Force recovery of a stuck subscription' })
  @ApiResponse({
    status: 200,
    description: 'Subscription recovered successfully',
  })
  @ApiResponse({ status: 404, description: 'Subscription not found' })
  async forceSubscriptionRecovery(
    @Req() req,
    @Param('subscriptionId') subscriptionId: string,
  ) {
    return this.subscriptionService.forceSubscriptionRecovery(subscriptionId);
  }

  @Get('health')
  @ApiOperation({ summary: 'Check subscription service health' })
  @ApiResponse({ status: 200, description: 'Service is healthy' })
  @ApiResponse({ status: 503, description: 'Service is unhealthy' })
  async checkHealth() {
    return this.subscriptionService.checkHealth();
  }

  @Get('plans')
  @ApiOperation({ summary: 'Get available subscription plans (mock)' })
  @ApiResponse({ status: 200, description: 'Returns available plans' })
  @Public()
  getPlans() {
    return [
      {
        name: 'Free',
        price: 0,
        billingPeriod: 'monthly',
        description: 'Perfect for small projects and personal use',
        features: [
          { name: 'Up to 10,000 notifications/month', included: true },
          { name: 'Basic notification analytics', included: true },
          { name: 'Email support', included: true },
          { name: 'Web push notifications', included: true },
          { name: 'Basic templates', included: true },
          { name: 'Single project', included: true },
        ],
        maxNotifications: 10000,
        maxTemplates: 5,
        maxProjects: 1,
      },
      {
        name: 'Pro',
        price: 49,
        billingPeriod: 'monthly',
        description: 'For growing businesses and teams',
        features: [
          { name: 'Up to 100,000 notifications/month', included: true },
          { name: 'Advanced analytics & reporting', included: true },
          { name: 'Priority support', included: true },
          { name: 'File upload', included: true },
          // { name: 'Web & mobile push notifications', included: true },
          { name: 'Custom notification templates', included: true },
          { name: 'Multiple projects', included: true },
          { name: 'Scheduled notifications', included: true },
          { name: 'A/B testing', included: true },
          // { name: 'API access', included: true },
        ],
        highlighted: true,
        maxNotifications: 100000,
        maxTemplates: 20,
        maxProjects: 5,
      },
      {
        name: 'Enterprise',
        price: 199,
        billingPeriod: 'monthly',
        description: 'For large-scale applications and organizations',
        features: [
          { name: 'Unlimited notifications', included: true },
          { name: 'Custom analytics dashboard', included: true },
          { name: '24/7 dedicated support', included: true },
          { name: 'All notification channels', included: true },
          { name: 'Unlimited templates', included: true },
          { name: 'Unlimited projects', included: true },
          { name: 'Advanced segmentation', included: true },
          { name: 'SSO & team management', included: true },
          { name: 'SLA guarantees', included: true },
        ],
        maxNotifications: -1,
        maxTemplates: -1,
        maxProjects: -1,
      },
    ];
  }
}
