import { apiService } from './api.service';
import { Subscriber, SubscriberStatus } from '../types/subscriber';

export class SubscriberService {
  static async createSubscriber(projectId: string, data: {
    identifier: string;
    name?: string;
    type: 'email' | 'device' | 'web_push';
    tags?: string[];
    preferences?: {
      push?: boolean;
      inapp?: boolean;
      web?: boolean;
      mobile?: boolean;
    };
    metadata?: Record<string, any>;
  }): Promise<Subscriber> {
    const response = await apiService.post<Subscriber>(`/projects/${projectId}/subscribers`, data);
    return response.data;
  }

  static async getSubscribers(
    projectId: string, 
    pageSize = 10, 
    cursor?: { createdAt: string, id: string }
  ): Promise<{ data: Subscriber[]; nextCursor?: { createdAt: string, id: string } }> {
    let url = `/projects/${projectId}/subscribers?pageSize=${pageSize}`;
    if (cursor) {
      url += `&cursorCreatedAt=${encodeURIComponent(cursor.createdAt)}&cursorId=${encodeURIComponent(cursor.id)}`;
    }
    const response = await apiService.get<{data: { data: Subscriber[]; nextCursor?: { createdAt: string, id: string }} }>(url);
    return response.data.data;
  }

  static async getSubscriber(projectId: string, id: string): Promise<Subscriber> {
    const response = await apiService.get<Subscriber>(`/projects/${projectId}/subscribers/${id}`);
    return response.data;
  }

  static async updateSubscriber(projectId: string, id: string, data: Partial<Subscriber>): Promise<Subscriber> {
    const response = await apiService.put<Subscriber>(`/projects/${projectId}/subscribers/${id}`, data);
    return response.data;
  }

  static async updateSubscriberStatus(projectId: string, id: string, status: SubscriberStatus): Promise<Subscriber> {
    const response = await apiService.put<Subscriber>(`/projects/${projectId}/subscribers/${id}/status`, { status });
    return response.data;
  }

  static async deleteSubscriber(projectId: string, id: string): Promise<void> {
    await apiService.delete(`/projects/${projectId}/subscribers/${id}`);
  }

  static async addTags(projectId: string, id: string, tags: string[]): Promise<Subscriber> {
    const response = await apiService.post<Subscriber>(`/projects/${projectId}/subscribers/${id}/tags`, { tags });
    return response.data;
  }

  static async removeTags(projectId: string, id: string, tags: string[]): Promise<Subscriber> {
    const response = await apiService.delete<Subscriber>(`/projects/${projectId}/subscribers/${id}/tags`, { data: { tags } });
    return response.data;
  }

  static async updatePreferences(
    projectId: string,
    id: string,
    preferences: Partial<Subscriber['preferences']>
  ): Promise<Subscriber> {
    const response = await apiService.put<Subscriber>(
      `/projects/${projectId}/subscribers/${id}/preferences`,
      { preferences }
    );
    return response.data;
  }

  static async getSubscriberStats(projectId: string): Promise<{ total: number; month: number; today: number }> {
    const response = await apiService.get<{ data: { total: number; month: number; today: number } }>(`/projects/${projectId}/subscribers/stats`);
    return response.data.data;
  }

  static async getGrowthAnalytics(projectId: string, range: string):Promise<any> {
    const response = await apiService.get<{ data: { data: any[] } }>(`/projects/${projectId}/subscribers/analytics/growth`, { params: { range } });
    return response.data.data;
  }

  static async getCountryAnalytics(projectId: string, range: string):Promise<any> {
    const response = await apiService.get<{ data: { data: any[] } }>(`/projects/${projectId}/subscribers/analytics/countries`, { params: { range } });
    return response.data.data;
  }

  static async getPlatformAnalytics(projectId: string, range: string):Promise<any> {
    const response = await apiService.get<{ data: { data: any[] } }>(`/projects/${projectId}/subscribers/analytics/platforms`, { params: { range } });
    return response.data.data;
  }

  static async getSummaryAnalytics(projectId: string):Promise<any> {
    const response = await apiService.get<{   data: { data: any[] } }>(`/projects/${projectId}/subscribers/analytics/summary`);
    return response.data.data;
  }
} 