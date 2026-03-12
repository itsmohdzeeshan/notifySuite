export enum SubscriptionPlan {
  BASIC = 'BASIC',
  PROFESSIONAL = 'PROFESSIONAL',
  ENTERPRISE = 'ENTERPRISE',
}

export enum BillingCycle {
  MONTHLY = 'MONTHLY',
  YEARLY = 'YEARLY',
}

export enum SubscriptionStatus {
  PENDING = 'PENDING',
  ACTIVE = 'ACTIVE',
  PAST_DUE = 'PAST_DUE',
  CANCELLED = 'CANCELLED',
  EXPIRED = 'EXPIRED',
  FAILED = 'FAILED',
  PAUSED = 'PAUSED',
  TRIALING = 'TRIALING',
}

export enum SubscriptionEventType {
  CREATED = 'CREATED',
  ACTIVATED = 'ACTIVATED',
  CANCELLED = 'CANCELLED',
  EXPIRED = 'EXPIRED',
  FAILED = 'FAILED',
  PAST_DUE = 'PAST_DUE',
  PAUSED = 'PAUSED',
  RESUMED = 'RESUMED',
  UPDATED = 'UPDATED',
  PAYMENT_SUCCEEDED = 'PAYMENT_SUCCEEDED',
  PAYMENT_FAILED = 'PAYMENT_FAILED',
}

export interface PlanFeatures {
  maxProjects: number;
  maxUsers: number;
  maxSubscribers: number;
  maxNotifications: number;
  apiAccess: boolean;
  customDomain: boolean;
  prioritySupport: boolean;
}

export interface PlanDetails {
  planId: string;
  amount: number;
  currency: string;
  features: PlanFeatures;
}

export interface PlanComparison {
  plan1: {
    name: SubscriptionPlan;
    features: PlanFeatures;
    monthlyPrice: number;
    yearlyPrice: number;
  };
  plan2: {
    name: SubscriptionPlan;
    features: PlanFeatures;
    monthlyPrice: number;
    yearlyPrice: number;
  };
  differences: {
    price: {
      monthly: number;
      yearly: number;
    };
    features: {
      added: string[];
      removed: string[];
      increased: Array<{
        feature: string;
        from: number;
        to: number;
      }>;
      decreased: Array<{
        feature: string;
        from: number;
        to: number;
      }>;
    };
  };
}

export interface SubscriptionDetails {
  id: string;
  plan: SubscriptionPlan;
  status: SubscriptionStatus;
  billingCycle: BillingCycle;
  amount: number;
  currency: string;
  currentPeriodStart: string;
  currentPeriodEnd: string;
  nextBillingDate: string;
  cancelAtPeriodEnd: boolean;
}

export interface UsageStats {
  projects: {
    used: number;
    limit: number;
  };
  users: {
    used: number;
    limit: number;
  };
  subscribers: {
    used: number;
    limit: number;
  };
  notifications: {
    used: number;
    limit: number;
  };
  features: {
    apiAccess: boolean;
    customDomain: boolean;
    prioritySupport: boolean;
  };
} 