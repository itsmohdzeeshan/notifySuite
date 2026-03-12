import { Plans, PlanConfig } from '../config/config.plan';

export class PlanValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'PlanValidationError';
  }
}

export interface UsageStats {
  templates: number;
  projects: number;
  notificationsPerMonth: number;
}

class PlanValidationService {
  private currentPlan: PlanConfig;
  private usageStats: UsageStats;

  constructor(planId: string, usageStats: UsageStats) {
    this.currentPlan = Plans.find((p: PlanConfig) => p.id === planId) || Plans[0]; // Default to free plan
    this.usageStats = usageStats;
  }

  private isUnlimited(value: number): boolean {
    return value === -1;
  }

  validateTemplateCreation(): void {
    if (this.isUnlimited(this.currentPlan.limits.templates)) {
      return;
    }

    if (this.usageStats.templates >= this.currentPlan.limits.templates) {
      throw new PlanValidationError(
        `You have reached the maximum number of templates (${this.currentPlan.limits.templates}) for your ${this.currentPlan.name} plan.`
      );
    }
  }

  validateProjectCreation(): void {
    if (this.isUnlimited(this.currentPlan.limits.projects)) {
      return;
    }

    if (this.usageStats.projects >= this.currentPlan.limits.projects) {
      throw new PlanValidationError(
        `You have reached the maximum number of projects (${this.currentPlan.limits.projects}) for your ${this.currentPlan.name} plan.`
      );
    }
  }

  validateNotificationLimit(notificationCount: number): void {
    if (this.isUnlimited(this.currentPlan.limits.notificationsPerMonth)) {
      return;
    }

    const newTotal = this.usageStats.notificationsPerMonth + notificationCount;
    if (newTotal > this.currentPlan.limits.notificationsPerMonth) {
      throw new PlanValidationError(
        `Sending ${notificationCount} notifications would exceed your monthly limit of ${this.currentPlan.limits.notificationsPerMonth} for your ${this.currentPlan.name} plan.`
      );
    }
  }

  validateFeatureAccess(feature: keyof PlanConfig['allow']): void {
    if (!this.currentPlan.allow[feature]) {
      throw new PlanValidationError(
        `The ${String(feature)} feature is not available in your ${this.currentPlan.name} plan.`
      );
    }
  }

  getPlanLimits(): PlanConfig['limits'] {
    return this.currentPlan.limits;
  }

  getCurrentUsage(): UsageStats {
    return this.usageStats;
  }

  getCurrentPlan(): PlanConfig {
    return this.currentPlan;
  }
}

export const createPlanValidator = (planId: string, usageStats: UsageStats) => {
  return new PlanValidationService(planId, usageStats);
}; 