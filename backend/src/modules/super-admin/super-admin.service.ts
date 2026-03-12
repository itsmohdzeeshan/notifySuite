import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, Between, Like, In } from 'typeorm';
import { Tenant, TenantStatus, TenantPlan } from '../tenant/entities/tenant.entity';
import { User } from '../users/entities/user.entity';
import { Project } from '../project/entities/project.entity';
import { Subscriber } from '../subscriber/entities/subscriber.entity';
import { Campaign } from '../campaign/entities/campaign.entity';
import { TenantSubscription } from '../tenant-subscription/tenant-subscription.entity';
import { NotificationUsage } from '../usage/entities/notification-usage.entity';
import { CampaignEvent } from '../campaign/entities/campaign-event.entity';

interface PaginationOptions {
  page: number;
  limit: number;
}

interface TenantFilters {
  search?: string;
  status?: string;
  plan?: string;
}

export interface TenantListResponse {
  tenants: any[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

@Injectable()
export class SuperAdminService {
  constructor(
    @InjectRepository(Tenant)
    private tenantRepository: Repository<Tenant>,
    @InjectRepository(User)
    private userRepository: Repository<User>,
    @InjectRepository(Project)
    private projectRepository: Repository<Project>,
    @InjectRepository(Subscriber)
    private subscriberRepository: Repository<Subscriber>,
    @InjectRepository(Campaign)
    private campaignRepository: Repository<Campaign>,
    @InjectRepository(TenantSubscription)
    private subscriptionRepository: Repository<TenantSubscription>,
    @InjectRepository(NotificationUsage)
    private usageRepository: Repository<NotificationUsage>,
    @InjectRepository(CampaignEvent)
    private campaignEventRepository: Repository<CampaignEvent>,
  ) {}

  async getAllTenants(
    pagination: PaginationOptions,
    filters: TenantFilters = {},
  ): Promise<TenantListResponse> {
    const { page, limit } = pagination;
    const { search, status, plan } = filters;

    const queryBuilder = this.tenantRepository.createQueryBuilder('tenant')
      .orderBy('tenant.createdAt', 'DESC');

    // Apply filters
    if (search) {
      queryBuilder.andWhere(
        '(tenant.name ILIKE :search OR tenant.slug ILIKE :search)',
        { search: `%${search}%` }
      );
    }

    if (status) {
      queryBuilder.andWhere('tenant.status = :status', { status: status as TenantStatus });
    }

    if (plan) {
      queryBuilder.andWhere('tenant.plan = :plan', { plan: plan as TenantPlan });
    }

    // Get total count
    const total = await queryBuilder.getCount();

    // Apply pagination
    const tenants = await queryBuilder
      .skip((page - 1) * limit)
      .take(limit)
      .getMany();

    return {
      tenants: tenants.map(tenant => ({
        id: tenant.id,
        name: tenant.name,
        slug: tenant.slug,
        status: tenant.status,
        plan: tenant.plan,
        createdAt: tenant.createdAt,
        updatedAt: tenant.updatedAt,
        settings: tenant.settings,
        metadata: tenant.metadata,
        subscription: null, // Will be fetched separately
      })),
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  async getTenantById(tenantId: string) {
    return this.tenantRepository.findOne({
      where: { id: tenantId },
    });
  }

  async getTenantDetails(tenantId: string) {
    const tenant = await this.tenantRepository.findOne({
      where: { id: tenantId },
    });

    if (!tenant) {
      throw new Error('Tenant not found');
    }

    // Get tenant statistics
    const [
      totalProjects,
      totalSubscribers,
      totalCampaigns,
      totalNotificationsSent,
      subscription,
    ] = await Promise.all([
      this.projectRepository.count({ where: { tenant_id: tenantId } }),
      this.subscriberRepository.count({ where: { tenantId } }),
      this.campaignRepository.count({ where: { tenantId } }),
      this.getTotalNotificationsSent(tenantId),
      this.subscriptionRepository.findOne({
        where: { tenantId },
        order: { createdAt: 'DESC' },
      }),
    ]);

    // Get monthly usage for the last 12 months
    const monthlyUsage = await this.getMonthlyUsage(tenantId);

    return {
      ...tenant,
      totalProjects,
      totalSubscribers,
      totalCampaigns,
      totalNotificationsSent,
      subscription,
      monthlyUsage,
      creditsUsed: await this.getCreditsUsed(tenantId),
      creditsRemaining: await this.getCreditsRemaining(tenantId),
      lastActivity: await this.getLastActivity(tenantId),
    };
  }

  async getTenantSubscription(tenantId: string) {
    return this.subscriptionRepository.findOne({
      where: { tenantId },
      order: { createdAt: 'DESC' },
    });
  }

  async getTenantStats(tenantId: string) {
    const [
      totalProjects,
      totalSubscribers,
      totalCampaigns,
      totalNotificationsSent,
      monthlyUsage,
    ] = await Promise.all([
      this.projectRepository.count({ where: { tenant_id: tenantId } }),
      this.subscriberRepository.count({ where: { tenantId } }),
      this.campaignRepository.count({ where: { tenantId } }),
      this.getTotalNotificationsSent(tenantId),
      this.getMonthlyUsage(tenantId),
    ]);

    return {
      tenantId,
      totalProjects,
      totalSubscribers,
      totalCampaigns,
      totalNotificationsSent,
      creditsUsed: await this.getCreditsUsed(tenantId),
      creditsRemaining: await this.getCreditsRemaining(tenantId),
      lastActivity: await this.getLastActivity(tenantId),
      monthlyUsage,
    };
  }

  async getSuperAdminStats() {
    const [
      totalTenants,
      activeTenants,
      totalRevenue,
      totalNotificationsSent,
      totalSubscribers,
      totalProjects,
    ] = await Promise.all([
      this.tenantRepository.count(),
      this.tenantRepository.count({ where: { status: TenantStatus.ACTIVE } }),
      this.getTotalRevenue(),
      this.getTotalNotificationsSent(),
      this.subscriberRepository.count(),
      this.projectRepository.count(),
    ]);

    return {
      totalTenants,
      activeTenants,
      totalRevenue,
      totalNotificationsSent,
      totalSubscribers,
      totalProjects,
    };
  }

  async getTenantUsers(tenantId: string, pagination: PaginationOptions) {
    const { page, limit } = pagination;

    const queryBuilder = this.userRepository.createQueryBuilder('user')
      .where('user.tenant_id = :tenantId', { tenantId })
      .orderBy('user.createdAt', 'DESC');

    const total = await queryBuilder.getCount();

    const users = await queryBuilder
      .skip((page - 1) * limit)
      .take(limit)
      .getMany();

    return {
      users: users.map(user => ({
        id: user.id,
        firstName: user.firstName,
        lastName: user.lastName,
        email: user.email,
        role: user.role,
        status: user.status,
        createdAt: user.createdAt,
        lastLoginAt: user.lastLoginAt,
      })),
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  async getTenantProjects(tenantId: string, pagination: PaginationOptions) {
    const { page, limit } = pagination;

    const queryBuilder = this.projectRepository.createQueryBuilder('project')
      .where('project.tenant_id = :tenantId', { tenantId })
      .orderBy('project.createdAt', 'DESC');

    const total = await queryBuilder.getCount();

    const projects = await queryBuilder
      .skip((page - 1) * limit)
      .take(limit)
      .getMany();

    return {
      projects: projects.map(project => ({
        id: project.id,
        name: project.name,
        description: project.description,
        status: project.status,
        types: project.types,
        createdAt: project.createdAt,
        updatedAt: project.updatedAt,
      })),
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  async getTenantUsage(tenantId: string, dateRange?: { startDate?: Date; endDate?: Date }) {
    const whereCondition: any = { tenantId };
    
    if (dateRange?.startDate && dateRange?.endDate) {
      whereCondition.createdAt = Between(dateRange.startDate, dateRange.endDate);
    }

    const usage = await this.usageRepository.find({
      where: whereCondition,
      order: { createdAt: 'DESC' },
    });

    return {
      usage: usage.map(record => ({
        year: record.year,
        month: record.month,
        subscriberCount: record.subscriberCount,
        count: record.count,
        projectCount: record.projectCount,
        environment: record.environment,
        createdAt: record.createdAt,
      })),
      totalRecords: usage.length,
    };
  }

  private async getTotalNotificationsSent(tenantId?: string): Promise<number> {
    const queryBuilder = this.campaignEventRepository.createQueryBuilder('event')
      .where('event.isSent = :isSent', { isSent: true });

    if (tenantId) {
      queryBuilder.andWhere('event.tenantId = :tenantId', { tenantId });
    }

    return queryBuilder.getCount();
  }

  private async getTotalRevenue(): Promise<number> {
    const result = await this.subscriptionRepository
      .createQueryBuilder('subscription')
      .select('SUM(subscription.amount)', 'total')
      .where('subscription.status = :status', { status: 'active' })
      .getRawOne();

    return parseFloat(result.total) || 0;
  }

  private async getMonthlyUsage(tenantId: string) {
    const twelveMonthsAgo = new Date();
    twelveMonthsAgo.setMonth(twelveMonthsAgo.getMonth() - 12);

    const usage = await this.usageRepository.find({
      where: {
        tenantId,
        createdAt: Between(twelveMonthsAgo, new Date()),
      },
      order: { createdAt: 'ASC' },
    });

    return usage.map(record => ({
      month: `${record.year}-${record.month.toString().padStart(2, '0')}`,
      notificationsSent: record.count,
      subscribersAdded: record.subscriberCount,
      campaignsCreated: 0, // This would need to be calculated separately
    }));
  }

  private async getCreditsUsed(tenantId: string): Promise<number> {
    // This would depend on your credit system implementation
    // For now, returning a placeholder
    const usage = await this.usageRepository
      .createQueryBuilder('usage')
      .select('SUM(usage.count)', 'total')
      .where('usage.tenantId = :tenantId', { tenantId })
      .getRawOne();

    return parseInt(usage.total) || 0;
  }

  private async getCreditsRemaining(tenantId: string): Promise<number> {
    // This would depend on your credit system implementation
    // For now, returning a placeholder
    const subscription = await this.subscriptionRepository.findOne({
      where: { tenantId },
      order: { createdAt: 'DESC' },
    });

    if (!subscription) return 0;

    // Assuming credits are based on plan
    const planCredits = {
      free: 1000,
      basic: 10000,
      professional: 100000,
      enterprise: 1000000,
    };

    const totalCredits = planCredits[subscription.plan] || 0;
    const usedCredits = await this.getCreditsUsed(tenantId);
    
    return Math.max(0, totalCredits - usedCredits);
  }

  private async getLastActivity(tenantId: string): Promise<string> {
    const lastActivity = await this.campaignEventRepository
      .createQueryBuilder('event')
      .where('event.tenantId = :tenantId', { tenantId })
      .orderBy('event.createdAt', 'DESC')
      .limit(1)
      .getOne();

    return lastActivity?.createdAt?.toISOString() || new Date().toISOString();
  }

  async updateTenantPlan(tenantId: string, plan: string, reason?: string): Promise<Tenant> {
    const tenant = await this.tenantRepository.findOne({
      where: { id: tenantId }
    });

    if (!tenant) {
      throw new NotFoundException('Tenant not found');
    }

    // Validate plan and convert to enum
    let planEnum: TenantPlan;
    switch (plan) {
      case 'free':
        planEnum = TenantPlan.FREE;
        break;
      case 'pro':
        planEnum = TenantPlan.PRO;
        break;
      case 'enterprise':
        planEnum = TenantPlan.ENTERPRISE;
        break;
      default:
        throw new BadRequestException('Invalid plan. Must be one of: free, pro, enterprise');
    }

    // Update tenant plan
    await this.tenantRepository.update(tenantId, { 
      plan: planEnum,
      updatedAt: new Date()
    });

    // Log the plan change
    console.log(`Tenant ${tenantId} plan updated from ${tenant.plan} to ${plan}. Reason: ${reason || 'No reason provided'}`);

    // Return updated tenant
    const updatedTenant = await this.tenantRepository.findOne({ where: { id: tenantId } });
    if (!updatedTenant) {
      throw new NotFoundException('Tenant not found after update');
    }
    return updatedTenant;
  }
}
