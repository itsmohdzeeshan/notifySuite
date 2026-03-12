import { Controller, Get, UseGuards, Req, Query, Param } from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiQuery,
} from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { UsageService } from './services/usage.service';
import { TenantSubscriptionService } from '../tenant-subscription/tenant-subscription.service';

@ApiTags('Usage')
@ApiBearerAuth()
@Controller('usage')
@UseGuards(JwtAuthGuard)
export class UsageController {
  constructor(
    private readonly usageService: UsageService,
    private readonly subscriptionService: TenantSubscriptionService,
  ) {}

  @Get('overview')
  @ApiOperation({
    summary: 'Get usage overview',
    description: 'Returns current usage statistics and plan information',
  })
  @ApiResponse({
    status: 200,
    description: 'Usage overview retrieved successfully',
  })
  async getUsageOverview(@Req() req) {
    const tenantId = req.user.tenant_id;
    const subscription =
      await this.subscriptionService.getCurrentSubscription(tenantId);

    // Get all usage data in a single call
    const usageData = await this.usageService.getUsageOverview(tenantId);

    if (!subscription) {
      // Return free plan usage
      return {
        currentPlan: 'Free',
        billingPeriod: 'monthly',
        nextBillingDate: null,
        notifications: {
          used: usageData.notifications.total,
          total: 10000,
          percentUsed: (usageData.notifications.total / 10000) * 100,
          remaining: Math.max(0, 10000 - usageData.notifications.total),
        },
        templates: {
          used: 0,
          total: 5,
          percentUsed: 0,
          remaining: 5,
        },
        projects: {
          used: usageData.projects.total,
          total: 1,
          percentUsed: (usageData.projects.total / 1) * 100,
          remaining: Math.max(0, 1 - usageData.projects.total),
        },
        subscribers: {
          used: usageData.subscribers.total,
          total: 100,
          percentUsed: (usageData.subscribers.total / 100) * 100,
          remaining: Math.max(0, 100 - usageData.subscribers.total),
        },
      };
    }

    const currentUsage = subscription.metadata?.usage || {
      projects: usageData.projects.total,
      users: 0,
      subscribers: usageData.subscribers.total,
      notifications: usageData.notifications.total,
      lastUpdated: new Date(),
    };

    return {
      currentPlan: subscription.plan,
      billingPeriod: subscription.billingCycle || 'monthly',
      nextBillingDate: subscription.currentPeriodEnd,
      notifications: {
        used: currentUsage.notifications,
        total: subscription.features?.maxNotifications || 0,
        percentUsed:
          subscription.features?.maxNotifications === -1
            ? 0
            : (currentUsage.notifications /
                (subscription.features?.maxNotifications || 1)) *
              100,
        remaining:
          subscription.features?.maxNotifications === -1
            ? -1
            : Math.max(
                0,
                (subscription.features?.maxNotifications || 0) -
                  currentUsage.notifications,
              ),
      },
      templates: {
        used: currentUsage.templates || 0,
        total: subscription.features?.maxTemplates || 0,
        percentUsed:
          subscription.features?.maxTemplates === -1
            ? 0
            : ((currentUsage.templates || 0) /
                (subscription.features?.maxTemplates || 1)) *
              100,
        remaining:
          subscription.features?.maxTemplates === -1
            ? -1
            : Math.max(
                0,
                (subscription.features?.maxTemplates || 0) -
                  (currentUsage.templates || 0),
              ),
      },
      projects: {
        used: currentUsage.projects,
        total: subscription.features?.maxProjects || 0,
        percentUsed:
          subscription.features?.maxProjects === -1
            ? 0
            : (currentUsage.projects /
                (subscription.features?.maxProjects || 1)) *
              100,
        remaining:
          subscription.features?.maxProjects === -1
            ? -1
            : Math.max(
                0,
                (subscription.features?.maxProjects || 0) -
                  currentUsage.projects,
              ),
      },
      subscribers: {
        used: currentUsage.subscribers,
        total: subscription.features?.maxSubscribers || 0,
        percentUsed:
          subscription.features?.maxSubscribers === -1
            ? 0
            : (currentUsage.subscribers /
                (subscription.features?.maxSubscribers || 1)) *
              100,
        remaining:
          subscription.features?.maxSubscribers === -1
            ? -1
            : Math.max(
                0,
                (subscription.features?.maxSubscribers || 0) -
                  currentUsage.subscribers,
              ),
      },
    };
  }

  @Get('notifications')
  @ApiOperation({
    summary: 'Get notification usage statistics',
    description:
      'Returns detailed notification usage data including monthly trends',
  })
  @ApiQuery({
    name: 'year',
    required: false,
    description: 'Year for usage data',
  })
  @ApiQuery({
    name: 'month',
    required: false,
    description: 'Month for usage data',
  })
  @ApiResponse({
    status: 200,
    description: 'Notification usage retrieved successfully',
  })
  async getNotificationUsage(
    @Req() req,
    @Query('year') year?: string,
    @Query('month') month?: string,
  ) {
    const tenantId = req.user.tenant_id;
    const currentYear = new Date().getFullYear();
    const currentMonth = new Date().getMonth() + 1;

    const targetYear = year ? parseInt(year) : currentYear;
    const targetMonth = month ? parseInt(month) : currentMonth;

    const currentUsage = await this.usageService.getMonthlyUsage(
      tenantId,
      targetYear,
      targetMonth,
    );
    const currentMonthUsage =
      await this.usageService.getCurrentMonthUsage(tenantId);

    // Get last 6 months of usage for trends
    const monthlyTrends: Array<{
      year: number;
      month: number;
      usage: number;
      period: string;
    }> = [];

    for (let i = 5; i >= 0; i--) {
      const date = new Date();
      date.setMonth(date.getMonth() - i);
      const year = date.getFullYear();
      const month = date.getMonth() + 1;
      const usage = await this.usageService.getMonthlyUsage(
        tenantId,
        year,
        month,
      );

      monthlyTrends.push({
        year,
        month,
        usage,
        period: `${year}-${month.toString().padStart(2, '0')}`,
      });
    }

    return {
      currentMonth: {
        usage: currentMonthUsage,
        year: currentYear,
        month: currentMonth,
      },
      requestedPeriod: {
        usage: currentUsage,
        year: targetYear,
        month: targetMonth,
      },
      trends: monthlyTrends,
      totalUsage: monthlyTrends.reduce((sum, item) => sum + item.usage, 0),
    };
  }

  @Get('analytics')
  @ApiOperation({
    summary: 'Get detailed usage analytics',
    description:
      'Returns comprehensive usage analytics with historical data and insights',
  })
  @ApiResponse({
    status: 200,
    description: 'Usage analytics retrieved successfully',
  })
  async getUsageAnalytics(@Req() req) {
    const tenantId = req.user.tenant_id;
    const subscription =
      await this.subscriptionService.getCurrentSubscription(tenantId);

    if (!subscription) {
      throw new Error('No active subscription found');
    }

    return this.subscriptionService.getDetailedUsageAnalytics(tenantId);
  }

  @Get('limits')
  @ApiOperation({
    summary: 'Get current usage limits',
    description: 'Returns current plan limits and usage status',
  })
  @ApiResponse({
    status: 200,
    description: 'Usage limits retrieved successfully',
  })
  async getUsageLimits(@Req() req) {
    const tenantId = req.user.tenant_id;
    const subscription =
      await this.subscriptionService.getCurrentSubscription(tenantId);

    if (!subscription) {
      // Return free plan limits
      return {
        plan: 'Free',
        limits: {
          notifications: 10000,
          templates: 5,
          projects: 1,
          subscribers: 100,
        },
        features: {
          apiAccess: false,
          customDomain: false,
          prioritySupport: false,
        },
      };
    }

    return {
      plan: subscription.plan,
      limits: {
        notifications: subscription.features?.maxNotifications || 0,
        templates: subscription.features?.maxTemplates || 0,
        projects: subscription.features?.maxProjects || 0,
        subscribers: subscription.features?.maxSubscribers || 0,
      },
      features: {
        apiAccess: subscription.features?.apiAccess || false,
        customDomain: subscription.features?.customDomain || false,
        prioritySupport: subscription.features?.prioritySupport || false,
      },
    };
  }

  @Get('alerts')
  @ApiOperation({
    summary: 'Get usage alerts and warnings',
    description: 'Returns usage alerts when approaching or exceeding limits',
  })
  @ApiResponse({
    status: 200,
    description: 'Usage alerts retrieved successfully',
  })
  async getUsageAlerts(@Req() req) {
    const tenantId = req.user.tenant_id;
    const subscription =
      await this.subscriptionService.getCurrentSubscription(tenantId);

    // Get all usage data in a single call
    const usageData = await this.usageService.getUsageOverview(tenantId);
    const currentMonthUsage = usageData.notifications.total;

    const alerts: Array<{
      type: string;
      resource: string;
      message: string;
      current: number;
      limit: number;
      percentage: number;
    }> = [];

    if (!subscription) {
      // Check free plan limits
      const limits = {
        notifications: 10000,
        templates: 5,
        projects: 1,
        subscribers: 100,
      };

      // Check notification usage
      if (currentMonthUsage >= limits.notifications * 0.8) {
        alerts.push({
          type: currentMonthUsage >= limits.notifications ? 'error' : 'warning',
          resource: 'notifications',
          message:
            currentMonthUsage >= limits.notifications
              ? 'Monthly notification limit exceeded'
              : 'Approaching monthly notification limit',
          current: currentMonthUsage,
          limit: limits.notifications,
          percentage: (currentMonthUsage / limits.notifications) * 100,
        });
      }

      // Check project usage
      if (usageData.projects.total >= limits.projects) {
        alerts.push({
          type: 'error',
          resource: 'projects',
          message: 'Project limit exceeded',
          current: usageData.projects.total,
          limit: limits.projects,
          percentage: 100,
        });
      }

      // Check subscriber usage
      if (usageData.subscribers.total >= limits.subscribers * 0.8) {
        alerts.push({
          type:
            usageData.subscribers.total >= limits.subscribers
              ? 'error'
              : 'warning',
          resource: 'subscribers',
          message:
            usageData.subscribers.total >= limits.subscribers
              ? 'Subscriber limit exceeded'
              : 'Approaching subscriber limit',
          current: usageData.subscribers.total,
          limit: limits.subscribers,
          percentage: (usageData.subscribers.total / limits.subscribers) * 100,
        });
      }

      return { alerts };
    }

    // Check paid plan limits
    const limits = {
      notifications: subscription.features?.maxNotifications || 0,
      templates: subscription.features?.maxTemplates || 0,
      projects: subscription.features?.maxProjects || 0,
      subscribers: subscription.features?.maxSubscribers || 0,
    };

    // Check notification usage
    if (
      limits.notifications !== -1 &&
      currentMonthUsage >= limits.notifications * 0.8
    ) {
      alerts.push({
        type: currentMonthUsage >= limits.notifications ? 'error' : 'warning',
        resource: 'notifications',
        message:
          currentMonthUsage >= limits.notifications
            ? 'Monthly notification limit exceeded'
            : 'Approaching monthly notification limit',
        current: currentMonthUsage,
        limit: limits.notifications,
        percentage: (currentMonthUsage / limits.notifications) * 100,
      });
    }

    // Check project usage
    if (
      limits.projects !== -1 &&
      usageData.projects.total >= limits.projects * 0.8
    ) {
      alerts.push({
        type: usageData.projects.total >= limits.projects ? 'error' : 'warning',
        resource: 'projects',
        message:
          usageData.projects.total >= limits.projects
            ? 'Project limit exceeded'
            : 'Approaching project limit',
        current: usageData.projects.total,
        limit: limits.projects,
        percentage: (usageData.projects.total / limits.projects) * 100,
      });
    }

    // Check subscriber usage
    if (
      limits.subscribers !== -1 &&
      usageData.subscribers.total >= limits.subscribers * 0.8
    ) {
      alerts.push({
        type:
          usageData.subscribers.total >= limits.subscribers
            ? 'error'
            : 'warning',
        resource: 'subscribers',
        message:
          usageData.subscribers.total >= limits.subscribers
            ? 'Subscriber limit exceeded'
            : 'Approaching subscriber limit',
        current: usageData.subscribers.total,
        limit: limits.subscribers,
        percentage: (usageData.subscribers.total / limits.subscribers) * 100,
      });
    }

    return { alerts };
  }
}
