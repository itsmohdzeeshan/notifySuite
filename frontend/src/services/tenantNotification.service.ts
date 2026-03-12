import { apiService } from './api.service';

export enum TenantNotificationType {
  WELCOME = 'WELCOME',
  CRON_FAILED = 'CRON_FAILED',
  LIMIT_REACHED = 'LIMIT_REACHED',
  SYSTEM_ALERT = 'SYSTEM_ALERT',
  SUBSCRIPTION_EXPIRING = 'SUBSCRIPTION_EXPIRING',
  SUBSCRIPTION_EXPIRED = 'SUBSCRIPTION_EXPIRED',
  PAYMENT_FAILED = 'PAYMENT_FAILED',
  PAYMENT_SUCCESSFUL = 'PAYMENT_SUCCESSFUL',
  SECURITY_ALERT = 'SECURITY_ALERT',
  FEATURE_UPDATE = 'FEATURE_UPDATE',
  MAINTENANCE = 'MAINTENANCE',
  INTEGRATION_ERROR = 'INTEGRATION_ERROR',
  API_USAGE_ALERT = 'API_USAGE_ALERT',
  FILE_UPLOAD_STARTED = 'FILE_UPLOAD_STARTED',
  FILE_UPLOAD_COMPLETED = 'FILE_UPLOAD_COMPLETED',
  FILE_IMPORT_STARTED = 'FILE_IMPORT_STARTED',
  FILE_IMPORT_COMPLETED = 'FILE_IMPORT_COMPLETED',
  FILE_IMPORT_FAILED = 'FILE_IMPORT_FAILED',
}

export enum TenantNotificationPriority {
  LOW = 'LOW',
  MEDIUM = 'MEDIUM',
  HIGH = 'HIGH',
  URGENT = 'URGENT',
}

export enum TenantNotificationCategory {
  SYSTEM = 'SYSTEM',
  BILLING = 'BILLING',
  SECURITY = 'SECURITY',
  USAGE = 'USAGE',
  MAINTENANCE = 'MAINTENANCE',
  INTEGRATION = 'INTEGRATION',
  FILE_OPERATIONS = 'FILE_OPERATIONS',
}

export interface TenantNotification {
  id: string;
  tenantId: string;
  type: TenantNotificationType;
  category: TenantNotificationCategory;
  priority: TenantNotificationPriority;
  title: string;
  message: string;
  metadata?: Record<string, any>;
  isRead: boolean;
  isArchived: boolean;
  expiresAt?: string;
  actionRequiredBy?: string;
  actionData?: {
    type: string;
    url?: string;
    buttonText?: string;
    confirmText?: string;
  };
  createdAt: string;
  updatedAt: string;
}

export interface GetTenantNotificationsParams {
  skip?: number;
  take?: number;
  isRead?: boolean;
  isArchived?: boolean;
  type?: TenantNotificationType;
  category?: TenantNotificationCategory;
  priority?: TenantNotificationPriority;
  startDate?: string;
  endDate?: string;
}

class TenantNotificationService {
  async getNotifications(params: GetTenantNotificationsParams = {}): Promise<{ data: {data: TenantNotification[]}; total: number }> {
    const queryParams = new URLSearchParams();
    
    if (params.skip !== undefined) queryParams.append('skip', params.skip.toString());
    if (params.take !== undefined) queryParams.append('take', params.take.toString());
    if (params.isRead !== undefined) queryParams.append('isRead', params.isRead.toString());
    if (params.isArchived !== undefined) queryParams.append('isArchived', params.isArchived.toString());
    if (params.type) queryParams.append('type', params.type);
    if (params.category) queryParams.append('category', params.category);
    if (params.priority) queryParams.append('priority', params.priority);
    if (params.startDate) queryParams.append('startDate', params.startDate);
    if (params.endDate) queryParams.append('endDate', params.endDate);

    const response = await apiService.get<{ data: {data: TenantNotification[]}; total: number }>(
      `/tenant-notifications?${queryParams.toString()}`
    );
    return response.data;
  }

  async getUnreadCount(): Promise<number> {
    const response = await apiService.get<{ data: number }>('/tenant-notifications/unread-count');
    return response.data.data;
  }

  async getActionRequiredCount(): Promise<number> {
    const response = await apiService.get<{ data: number }>('/tenant-notifications/action-required-count');
    return response.data.data;
  }

  async markAsRead(notificationId: string): Promise<TenantNotification> {
    const response = await apiService.post<TenantNotification>(
      `/tenant-notifications/${notificationId}/mark-read`
    );
    return response.data;
  }

  async markAllAsRead(): Promise<void> {
    await apiService.post<void>('/tenant-notifications/mark-all-read');
  }

  async archiveNotification(notificationId: string): Promise<TenantNotification> {
    const response = await apiService.post<TenantNotification>(
      `/tenant-notifications/${notificationId}/archive`
    );
    return response.data;
  }

  async archiveAllNotifications(): Promise<void> {
    await apiService.post<void>('/tenant-notifications/archive-all');
  }

  // Helper method to get recent notifications for header
  async getRecentNotifications(limit = 5): Promise<TenantNotification[]> {
    const response = await this.getNotifications({
      take: limit,
      isArchived: false,
    });
    return response.data.data;
  }

  // Helper method to format time for display
  formatNotificationTime(createdAt: string): string {
    const now = new Date();
    const notificationDate = new Date(createdAt);
    const diffInMs = now.getTime() - notificationDate.getTime();
    const diffInMinutes = Math.floor(diffInMs / (1000 * 60));
    const diffInHours = Math.floor(diffInMinutes / 60);
    const diffInDays = Math.floor(diffInHours / 24);

    if (diffInMinutes < 1) {
      return 'Just now';
    } else if (diffInMinutes < 60) {
      return `${diffInMinutes} minute${diffInMinutes > 1 ? 's' : ''} ago`;
    } else if (diffInHours < 24) {
      return `${diffInHours} hour${diffInHours > 1 ? 's' : ''} ago`;
    } else if (diffInDays < 7) {
      return `${diffInDays} day${diffInDays > 1 ? 's' : ''} ago`;
    } else {
      return notificationDate.toLocaleDateString();
    }
  }

  // Helper method to get notification type for UI display
  getNotificationTypeForUI(notification: TenantNotification): 'success' | 'error' | 'warning' | 'info' {
    switch (notification.priority) {
      case TenantNotificationPriority.URGENT:
      case TenantNotificationPriority.HIGH:
        return notification.category === TenantNotificationCategory.SECURITY ? 'error' : 'warning';
      case TenantNotificationPriority.MEDIUM:
        return 'info';
      case TenantNotificationPriority.LOW:
      default:
        return 'success';
    }
  }
}

export const tenantNotificationService = new TenantNotificationService(); 