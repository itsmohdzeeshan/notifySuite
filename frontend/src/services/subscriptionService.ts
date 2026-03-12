import { apiService } from './api.service';
import { config } from '../config/index';

export interface SubscriptionPlan {
  name: string;
  price: number;
  billingPeriod: 'monthly' | 'yearly';
  description: string;
  features: {
    name: string;
    included: boolean;
  }[];
  highlighted?: boolean;
  maxNotifications?: number;
  maxTemplates?: number;
  maxProjects?: number;
}

export interface UsageStats {
  currentPlan: string;
  billingPeriod: 'monthly' | 'yearly';
  nextBillingDate: string;
  notifications: {
    used: number;
    total: number;
    percentUsed: number;
    remaining: number;
  };
  templates: {
    used: number;
    total: number;
    percentUsed: number;
    remaining: number;
  };
  projects: {
    used: number;
    total: number;
    percentUsed: number;
    remaining: number;
  };
  subscribers: {
    used: number;
    total: number;
    percentUsed: number;
    remaining: number;
  };
}

export interface UsageOverview {
  currentPlan: string;
  billingPeriod: 'monthly' | 'yearly';
  nextBillingDate: string | null;
  notifications: {
    used: number;
    total: number;
    percentUsed: number;
    remaining: number;
  };
  templates: {
    used: number;
    total: number;
    percentUsed: number;
    remaining: number;
  };
  projects: {
    used: number;
    total: number;
    percentUsed: number;
    remaining: number;
  };
  subscribers: {
    used: number;
    total: number;
    percentUsed: number;
    remaining: number;
  };
}

export interface NotificationUsage {
  currentMonth: {
    usage: number;
    year: number;
    month: number;
  };
  requestedPeriod: {
    usage: number;
    year: number;
    month: number;
  };
  trends: Array<{
    year: number;
    month: number;
    usage: number;
    period: string;
  }>;
  totalUsage: number;
}

export interface UsageAlerts {
  alerts: Array<{
    type: string;
    resource: string;
    message: string;
    current: number;
    limit: number;
    percentage: number;
  }>;
}

export interface SubscriptionResponse {
  subscription: {
    plan: string;
    status: string;
    billingCycle?: 'monthly' | 'yearly';
    currentPeriodEnd?: string;
  } | null;
  isActive: boolean;
  defaultPlan: {
    name: string;
    features: {
      maxNotifications: number;
      maxTemplates: number;
      maxProjects: number;
    };
  };
}

const subscriptionService = {
  async getCurrentSubscription(): Promise<SubscriptionResponse> {
    try {
      const response = await apiService.get('/tenant-subscription/current');
      const subscriptionData = response.data as {
        plan: string;
        status: string;
        billingCycle?: 'monthly' | 'yearly';
        currentPeriodEnd?: string;
      };
      
      return {
        subscription: subscriptionData,
        isActive: true,
        defaultPlan: {
          name: 'Free',
          features: {
            maxNotifications: 10000,
            maxTemplates: 5,
            maxProjects: 1
          }
        }
      };
    } catch (error) {
      // If subscription not found, return default free plan
      return {
        subscription: null,
        isActive: false,
        defaultPlan: {
          name: 'Free',
          features: {
            maxNotifications: 10000,
            maxTemplates: 5,
            maxProjects: 1
          }
        }
      };
    }
  },

  async getUsageStats(): Promise<UsageStats> {
    const response = await apiService.get('/tenant-subscription/stats');
    return response.data as UsageStats;
  },

  async getUsageOverview(): Promise<UsageOverview> {
    const response = await apiService.get<{ data: UsageOverview }>('/usage/overview');
    return response.data.data as UsageOverview;
  },

  async getNotificationUsage(year?: number, month?: number): Promise<NotificationUsage> {
    const params = new URLSearchParams();
    if (year) params.append('year', year.toString());
    if (month) params.append('month', month.toString());
    
    const response = await apiService.get(`/usage/notifications?${params.toString()}`);
    return response.data as NotificationUsage;
  },

  async getUsageAnalytics() {
    const response = await apiService.get('/usage/analytics');
    return response.data;
  },

  async getUsageLimits() {
    const response = await apiService.get('/usage/limits');
    return response.data;
  },

  async getUsageAlerts(): Promise<UsageAlerts> {
    const response = await apiService.get('/usage/alerts');
    return response.data as UsageAlerts;
  },

  async createSubscription(plan: string, billingCycle: 'monthly' | 'yearly', customerDetails: any) {
    const response = await apiService.post('/tenant-subscription/create', {
      plan,
      billingCycle,
      customerDetails,
    });
    return response.data;
  },

  async upgradeSubscription(plan: string, billingCycle: 'monthly' | 'yearly') {
    const response = await apiService.post('/tenant-subscription/upgrade', {
      plan,
      billingCycle,
    });
    return response.data;
  },

  async cancelSubscription(cancelAtPeriodEnd: boolean = false) {
    const response = await apiService.post('/tenant-subscription/cancel', {
      cancelAtPeriodEnd,
    });
    return response.data;
  },

  async startTrial(plan: string, trialDays: number = config.subscription.defaultTrialDays) {
    const response = await apiService.post('/tenant-subscription/trial/start', {
      plan,
      trialDays,
    });
    return response.data;
  },

  async getBillingHistory() {
    const response = await apiService.get('/tenant-subscription/billing/history');
    return response.data;
  },

  async validateFeatureAccess(feature: string) {
    const response = await apiService.get(`/tenant-subscription/features/${feature}/access`);
    return response.data;
  },

  async getFeatureUsage(feature: string) {
    const response = await apiService.get(`/tenant-subscription/features/${feature}/usage`);
    return response.data;
  },

  async getPlans() {
    const response = await apiService.get<{ data: SubscriptionPlan[] }>('/tenant-subscription/plans');
    return response.data.data;
  },
};

export default subscriptionService; 