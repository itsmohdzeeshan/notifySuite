export interface PlanLimit {
  notificationsPerMonth: number; // -1 means unlimited
  templates: number;
  projects: number;
}

export interface PlanConfig {
  id: 'free' | 'pro' | 'enterprise';
  name: string;
  price: number; // monthly price in USD
  currency: 'USD';
  limits: PlanLimit;
  features: string[];
  allow: {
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
}

export const Plans: PlanConfig[] = [
  {
    id: 'free',
    name: 'Free',
    price: 0,
    currency: 'USD',
    limits: {
      notificationsPerMonth: 10000,
      templates: 5,
      projects: 1,
    },
    features: [
      'Basic notification analytics',
      'Email support',
      'Web push notifications',
      'Basic templates',
      'Single project',
    ],
    allow: {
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
  },
  {
    id: 'pro',
    name: 'Pro',
    price: 49,
    currency: 'USD',
    limits: {
      notificationsPerMonth: 100000,
      templates: 20,
      projects: 5,
    },
    features: [
      'Advanced analytics & reporting',
      'Priority support',
      'Web & mobile push notifications',
      'Custom notification templates',
      'Multiple projects',
      'Scheduled notifications',
      'A/B testing',
      'API access',
    ],
    allow: {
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
  },
  {
    id: 'enterprise',
    name: 'Enterprise',
    price: 199,
    currency: 'USD',
    limits: {
      notificationsPerMonth: -1,
      templates: -1,
      projects: -1,
    },
    features: [
      'Unlimited notifications',
      'Custom analytics dashboard',
      '24/7 dedicated support',
      'All notification channels',
      'Unlimited templates',
      'Unlimited projects',
      'Advanced segmentation',
      'SSO & team management',
      'SLA guarantees',
    ],
    allow: {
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
  },
];
