import { Injectable, BadRequestException } from '@nestjs/common';
import { TenantPlan } from '../entities/tenant.entity';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Project } from '../../project/entities/project.entity';
import { Template } from '../../template/entities/template.entity';
import { UsageService } from '../../usage/services/usage.service';

type PlanFeature = {
  webPush: boolean;
  mobilePush: boolean;
  apiAccess: boolean;
  scheduleNotifications: boolean;
  abTesting: boolean;
  customTemplates: boolean;
  analyticsLevel: 'basic' | 'advanced' | 'custom';
  supportLevel: 'email' | 'priority' | '24x7';
  sso: boolean;
  slaGuarantee: boolean;
};

@Injectable()
export class PlanValidationService {
  private readonly planLimits = {
    [TenantPlan.FREE]: {
      notificationsPerMonth: 10000,
      templates: 5,
      projects: 1, // Fixed: should be 1, not 10
    },
    [TenantPlan.PRO]: {
      notificationsPerMonth: 100000,
      templates: 20,
      projects: 5,
    },
    [TenantPlan.ENTERPRISE]: {
      notificationsPerMonth: -1, // unlimited
      templates: -1, // unlimited
      projects: -1, // unlimited
    },
  };

  private readonly planFeatures: Record<TenantPlan, PlanFeature> = {
    [TenantPlan.FREE]: {
      webPush: true,
      mobilePush: false,
      apiAccess: false,
      scheduleNotifications: false,
      abTesting: false,
      customTemplates: false,
      analyticsLevel: 'basic',
      supportLevel: 'email',
      sso: false,
      slaGuarantee: false,
    },
    [TenantPlan.PRO]: {
      webPush: true,
      mobilePush: true,
      apiAccess: true,
      scheduleNotifications: true,
      abTesting: true,
      customTemplates: true,
      analyticsLevel: 'advanced',
      supportLevel: 'priority',
      sso: false,
      slaGuarantee: false,
    },
    [TenantPlan.ENTERPRISE]: {
      webPush: true,
      mobilePush: true,
      apiAccess: true,
      scheduleNotifications: true,
      abTesting: true,
      customTemplates: true,
      analyticsLevel: 'custom',
      supportLevel: '24x7',
      sso: true,
      slaGuarantee: true,
    },
  };

  constructor(
    @InjectRepository(Project)
    private projectRepository: Repository<Project>,
    @InjectRepository(Template)
    private templateRepository: Repository<Template>,
    private usageService: UsageService,
  ) {}

  private isUnlimited(value: number): boolean {
    return value === -1;
  }

  async validateTemplateCreation(
    tenantId: string,
    plan: TenantPlan,
  ): Promise<void> {
    const limit = this.planLimits[plan].templates;
    if (this.isUnlimited(limit)) {
      return;
    }

    const templateCount = await this.templateRepository.count({
      where: { project: { tenant: { id: tenantId } } },
    });

    if (templateCount >= limit) {
      throw new BadRequestException(
        `You have reached the maximum number of templates (${limit}) for your ${plan} plan.`,
      );
    }
  }

  async validateProjectCreation(
    tenantId: string,
    plan: TenantPlan,
  ): Promise<void> {
    const limit = this.planLimits[plan].projects;
    if (this.isUnlimited(limit)) {
      return;
    }

    const projectCount = await this.projectRepository.count({
      where: { tenant: { id: tenantId } },
    });

    if (projectCount >= limit) {
      throw new BadRequestException(
        `You have reached the maximum number of projects (${limit}) for your ${plan} plan.`,
      );
    }
  }

  async validateNotificationLimit(
    tenantId: string,
    plan: TenantPlan,
    notificationCount: number,
  ): Promise<void> {
    const limit = this.planLimits[plan].notificationsPerMonth;
    if (this.isUnlimited(limit)) {
      return;
    }

    const currentUsage = await this.usageService.getCurrentMonthUsage(tenantId);
    const newTotal = currentUsage + notificationCount;

    if (newTotal > limit) {
      throw new BadRequestException(
        `Sending ${notificationCount} notifications would exceed your monthly limit of ${limit} for your ${plan} plan.`,
      );
    }
  }

  validateFeatureAccess(plan: TenantPlan, feature: keyof PlanFeature): void {
    if (!this.planFeatures[plan][feature]) {
      throw new BadRequestException(
        `The ${String(feature)} feature is not available in your ${plan} plan.`,
      );
    }
  }

  getPlanLimits(plan: TenantPlan) {
    return this.planLimits[plan];
  }

  getPlanFeatures(plan: TenantPlan) {
    return this.planFeatures[plan];
  }
}
