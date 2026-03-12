import { apiService } from './api.service';

export interface Notification {
  id: string;
  title: string;
  message: string;
  type: string;
  category: string;
  priority: string;
  isRead: boolean;
  isArchived: boolean;
  createdAt: string;
  expiresAt?: string;
  actionRequiredBy?: string;
  actionData?: {
    type: string;
    url?: string;
    buttonText?: string;
    confirmText?: string;
  };
  metadata?: Record<string, any>;
}

export interface GetNotificationsResponse {
  data: Notification[];
  total: number;
}

export interface GetNotificationsQuery {
  page?: number;
  limit?: number;
  isRead?: boolean;
  isArchived?: boolean;
  type?: string;
  category?: string;
  priority?: string;
  startDate?: string;
  endDate?: string;
}

class NotificationService {
  private readonly baseUrl = '/tenant-notifications';

  async getNotifications(query: GetNotificationsQuery = {}): Promise<GetNotificationsResponse> {
    // Convert page/limit to skip/take for backend compatibility
    const { page, limit, ...otherParams } = query;
    const params: any = { ...otherParams };
    
    if (page !== undefined && limit !== undefined) {
      params.skip = (page - 1) * limit;
      params.take = limit;
    }
    
    const response = await apiService.get<{data: GetNotificationsResponse}>(this.baseUrl, { params });
    return response.data.data;
  }

  async markAsRead(notificationId: string): Promise<Notification> {
    const response = await apiService.post<Notification>(`${this.baseUrl}/${notificationId}/mark-read`);
    return response.data;
  }

  async markAllAsRead(): Promise<void> {
    await apiService.post(`${this.baseUrl}/mark-all-read`);
  }

  async archiveNotification(notificationId: string): Promise<Notification> {
    const response = await apiService.post<Notification>(`${this.baseUrl}/${notificationId}/archive`);
    return response.data;
  }

  async archiveAllNotifications(): Promise<void> {
    await apiService.post(`${this.baseUrl}/archive-all`);
  }

  async getUnreadCount(): Promise<number> {
    const response = await apiService.get<{data: number}>(`${this.baseUrl}/unread-count`);
    return response.data.data;
  }

  async getActionRequiredCount(): Promise<number> {
    const response = await apiService.get<{data: number}>(`${this.baseUrl}/action-required-count`);
    return response.data.data;
  }
}

export const notificationService = new NotificationService(); 