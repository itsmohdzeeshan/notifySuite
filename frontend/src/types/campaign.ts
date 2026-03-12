export enum CampaignStatus {
  DRAFT = 'draft',
  SCHEDULED = 'scheduled',
  ACTIVE = 'active',
  COMPLETED = 'completed',
  FAILED = 'failed',
  CANCELLED = 'cancelled'
}

export enum CampaignPriority {
  LOW = 'low',
  NORMAL = 'normal',
  HIGH = 'high',
  URGENT = 'urgent'
}

export enum CampaignChannel {
  WEB_PUSH = 'web_push',
  FCM = 'fcm',
  EMAIL = 'email',
  SMS = 'sms'
}

export type CampaignEventType =
  | 'sent'
  | 'delivered'
  | 'failed'
  | 'opened'
  | 'clicked'
  | 'bounced'
  | 'unsubscribed';

export interface CampaignFilterDefinition {
  tags?: string[];
  status?: string;
  platform?: string;
  customFilters?: Record<string, any>;
}

export interface Campaign {
  id: string;
  title: string;
  message: string;
  description?: string;
  status: CampaignStatus;
  priority: CampaignPriority;
  channel: CampaignChannel;
  data?: Record<string, any>;
  filterDefinition?: CampaignFilterDefinition;
  scheduledAt?: Date;
  cronExpression?: string;
  activatedAt?: Date;
  completedAt?: Date;
  error?: string;
  estimatedSubscribers: number;
  totalSubscribers: number;
  processedSubscribers: number;
  sentCount: number;
  deliveredCount: number;
  failedCount: number;
  openedCount: number;
  clickedCount: number;
  templateId?: string;
  projectId: string;
  tenantId: string;
  environment: 'production' | 'sandbox';
  metadata?: Record<string, any>;
  createdAt: Date;
  updatedAt: Date;
  project?: {
    id: string;
    name: string;
  };
  imageUrl?: string;
  deepLink?: string;
}

export interface CampaignEvent {
  id: string;
  campaignId: string;
  tenantId: string;
  projectId: string;
  environment: string;
  subscriberId?: string;
  tokenId?: string;
  
  // Boolean flags for each event type
  isSent: boolean;
  isDelivered: boolean;
  isFailed: boolean;
  isOpened: boolean;
  isClicked: boolean;
  isBounced: boolean;
  isUnsubscribed: boolean;
  
  // Timestamps for each event type
  sentAt?: string;
  deliveredAt?: string;
  failedAt?: string;
  openedAt?: string;
  clickedAt?: string;
  bouncedAt?: string;
  unsubscribedAt?: string;
  
  // Legacy field for backward compatibility
  eventType?: CampaignEventType;
  metadata?: Record<string, any>;
  createdAt: string;
}

export interface CreateCampaignDto {
  title: string;
  message: string;
  description?: string;
  priority?: CampaignPriority;
  channel?: CampaignChannel;
  data?: Record<string, any>;
  filterDefinition?: CampaignFilterDefinition;
  scheduledAt?: Date;
  cronExpression?: string;
  templateId?: string;
  status?: CampaignStatus;
  imageUrl?: string;
  deepLink?: string;
  logoUrl?: string;
}

export interface UpdateCampaignDto {
  title?: string;
  message?: string;
  description?: string;
  priority?: CampaignPriority;
  channel?: CampaignChannel;
  data?: Record<string, any>;
  filterDefinition?: CampaignFilterDefinition;
  scheduledAt?: Date;
  cronExpression?: string;
  templateId?: string;
  status?: CampaignStatus;
  imageUrl?: string;
  deepLink?: string;
  logoUrl?: string;
}

export interface CampaignQueryDto {
  page?: number;
  limit?: number;
  status?: CampaignStatus;
  channel?: CampaignChannel;
  search?: string;
}

export interface CampaignStats {
  total: number;
  sent: number;
  delivered: number;
  failed: number;
  opened: number;
  clicked: number;
  deliveryRate: number;
  openRate: number;
  clickRate: number;
}

export interface CampaignActivationResponse {
  jobId: string;
  message: string;
  estimatedSubscribers: number;
}

export interface CampaignListResponse {
  data: Campaign[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface CampaignEventsResponse {
  data: CampaignEvent[];
  nextCursor?: string;
  hasMore: boolean;
  limit: number;
} 