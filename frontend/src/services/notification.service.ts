import { Subscriber } from '../types/subscriber';
import { apiService } from './api.service';

export enum NotificationStatus {
  PENDING = 'pending',
  SENT = 'sent',
  FAILED = 'failed',
  DELIVERED = 'delivered',
  OPENED = 'opened',
  CLICKED = 'clicked',
  PAUSED = 'paused',
  DELETED = 'deleted'
}

export enum NotificationPriority {
  LOW = 'low',
  NORMAL = 'normal',
  HIGH = 'high',
}

export enum NotificationChannel {
  PUSH = 'push',
  IN_APP = 'in_app',
  EMAIL = 'email',
  SMS = 'sms',
  WEB_PUSH = 'web_push'
}

export interface Notification {
  id: string;
  projectId: string;
  title: string;
  message: string;
  data?: Record<string, any>;
  status: NotificationStatus;
  priority: NotificationPriority;
  channel: NotificationChannel;
  scheduledFor?: string;
  sentAt?: string;
  deliveredAt?: string;
  openedAt?: string;
  clickedAt?: string;
  error?: string;
  templateId?: string;
  recipientId?: string;
  deviceId?: string;
  platform?: string;
  campaignId?: string;
  retryCount: number;
  lastRetryAt?: string;
  createdAt: string;
  updatedAt: string;
  subscriber?: Subscriber;
}

export interface CreateNotificationDto {
  title: string;
  message: string;
  data?: Record<string, any>;
  priority?: NotificationPriority;
  channel?: NotificationChannel;
  scheduledFor?: string;
  templateId?: string;
  recipientId?: string;
  deviceId?: string;
  platform?: string;
  campaignId?: string;
  environment?: 'production' | 'sandbox';
}

export interface PaginationParams {
  page: number;
  limit: number;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

export interface PaginatedResponse<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface ExportParams extends PaginationParams {
  format: 'csv' | 'json';
  status?: NotificationStatus;
  channel?: NotificationChannel;
  startDate?: string;
  endDate?: string;
}

export interface KeysetPaginationParams {
  limit: number;
  cursorCreatedAt?: string;
  cursorId?: string;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
  status?: NotificationStatus;
  channel?: NotificationChannel;
  search?: string;
  environment: 'production' | 'sandbox';
}

export interface KeysetPaginatedResponse<T> {
  data: T[];
  nextCursor: { createdAt: string; id: string } | null;
  limit: number;
}

class NotificationService {
  async list(projectId: string, params: KeysetPaginationParams): Promise<KeysetPaginatedResponse<Notification>> {
    const queryParams = new URLSearchParams({
      limit: params.limit.toString(),
      environment: params.environment,
      ...(params.cursorCreatedAt && { cursorCreatedAt: params.cursorCreatedAt }),
      ...(params.cursorId && { cursorId: params.cursorId }),
      ...(params.sortBy && { sortBy: params.sortBy }),
      ...(params.sortOrder && { sortOrder: params.sortOrder }),
      ...(params.status && { status: params.status }),
      ...(params.channel && { channel: params.channel }),
      ...(params.search && { search: params.search }),
    });
    const response = await apiService.get<{ data: KeysetPaginatedResponse<Notification> }>(
      `/projects/${projectId}/notifications?${queryParams}`
    );
    return response.data.data;
  }

  async get(projectId: string, id: string): Promise<Notification> {
    const response = await apiService.get<{ data: Notification }>(`/projects/${projectId}/notifications/${id}`);
    return response.data.data;
  }

  async create(projectId: string, data: CreateNotificationDto): Promise<Notification> {
    const response = await apiService.post<{ data: Notification }>(`/projects/${projectId}/notifications`, data);
    return response.data.data;
  }

  async createBulk(projectId: string, notifications: CreateNotificationDto[]): Promise<Notification[]> {
    const response = await apiService.post<{ data: Notification[] }>(`/projects/${projectId}/notifications/bulk`, notifications);
    return response.data.data;
  }

  async export(projectId: string, params: ExportParams): Promise<Blob> {
    const queryParams = new URLSearchParams({
      page: params.page.toString(),
      limit: params.limit.toString(),
      format: params.format,
      ...(params.sortBy && { sortBy: params.sortBy }),
      ...(params.sortOrder && { sortOrder: params.sortOrder }),
      ...(params.status && { status: params.status }),
      ...(params.channel && { channel: params.channel }),
      ...(params.startDate && { startDate: params.startDate }),
      ...(params.endDate && { endDate: params.endDate }),
    });

    const response = await apiService.get(
      `/projects/${projectId}/notifications/export?${queryParams}`,
      { responseType: 'blob' }
    );
    return response.data as Blob;
  }

  async getCounts(projectId: string): Promise<{ scheduled: number; archived: number }> {
    const response = await apiService.get<{ data: { scheduled: number; archived: number } }>(
      `/projects/${projectId}/notifications/counts`
    );
    return response.data.data;
  }

  async getStats(projectId: string, environment: 'production' | 'sandbox', filters: any = {}): Promise<{ total: number; month: number; today: number }> {
    const params = new URLSearchParams({
      ...(filters.status && { status: filters.status }),
      ...(filters.channel && { channel: filters.channel }),
      // Add more filters as needed
    });
    const response = await apiService.get<{ data: { total: number; month: number; today: number } }>(
      `/projects/${projectId}/notifications/stats?${params.toString()}`,
      { headers: { 'x-environment': environment } }
    );
    return response.data.data;
  }

  async getScheduled(
    projectId: string,
    environment: 'production' | 'sandbox',
    params: KeysetPaginationParams
  ): Promise<KeysetPaginatedResponse<Notification>> {
    const queryParams = new URLSearchParams({
      limit: params.limit.toString(),
      environment,
      ...(params.cursorCreatedAt && { cursorCreatedAt: params.cursorCreatedAt }),
      ...(params.cursorId && { cursorId: params.cursorId }),
      ...(params.sortBy && { sortBy: params.sortBy }),
      ...(params.sortOrder && { sortOrder: params.sortOrder }),
      ...(params.status && { status: params.status }),
      ...(params.channel && { channel: params.channel }),
      ...(params.search && { search: params.search }),
    });
    const response = await apiService.get<{ data: KeysetPaginatedResponse<Notification> }>(
      `/projects/${projectId}/notifications/scheduled?${queryParams}`
    );
    return response.data.data;
  }

  async fetchUrlMetadata(url: string): Promise<{ title: string; description: string; logoUrl?: string; postImageUrl?: string; url: string }> {
    const response = await apiService.get<{ data: { title: string; description: string; logoUrl?: string; postImageUrl?: string; url: string } }>(
      `/notifications/fetch-url-metadata?url=${encodeURIComponent(url)}`
    );
    return response.data.data;
  }
}

export const notificationService = new NotificationService(); 