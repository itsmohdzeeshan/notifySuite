export enum SubscriberStatus {
  ACTIVE = 'active',
  INACTIVE = 'inactive',
  BLOCKED = 'blocked'
}

export enum SubscriberType {
  EMAIL = 'email',
  DEVICE = 'device',
  WEB_PUSH = 'web_push'
}

export interface Subscriber {
  id: string;
  identifier: string;
  name?: string;
  type: SubscriberType;
  status: SubscriberStatus;
  tags: string[];
  preferences: {
    push: boolean;
    inapp: boolean;
    web: boolean;
    mobile: boolean;
  };
  metadata?: Record<string, any>;
  projectId: string;
  tenantId: string;
  environment: 'sandbox' | 'production';
  createdAt: string;
  updatedAt: string;
  lastActive?: string;
  deviceInfo?: {
    browser?: string;
    os?: string;
    platform?: string;
    userAgent?: string;
    ip?: string;
  };
} 