import { apiService } from './api.service';

class AnalyticsService {
  async summary(projectId: string, environment: string, filters: any = {}): Promise<{data: any}> {
    const params = new URLSearchParams(filters).toString();
    const response = await apiService.get<any>(`/projects/${projectId}/analytics/summary?${params}`);
    return { data: response.data.data };
  }

  async deliveryPerformance(projectId: string, environment: string, filters: any = {}): Promise<{data: any}> {
    const params = new URLSearchParams(filters).toString();
    const response = await apiService.get<any>(`/projects/${projectId}/analytics/delivery-performance?${params}`);
    return { data: response.data.data };
  }

  async engagement(projectId: string, environment: string, filters: any = {}) {
    const params = new URLSearchParams(filters).toString();
    const response = await apiService.get<any>(`/projects/${projectId}/analytics/engagement?${params}`);
    return { data: response.data.data };
  }

  async platformDistribution(projectId: string, environment: string, filters: any = {}) {
    const params = new URLSearchParams(filters).toString();
    const response = await apiService.get<any>(`/projects/${projectId}/analytics/platform-distribution?${params}`);
    return { data: response.data.data };
  }

  async recentPerformance(projectId: string, environment: string, filters: any = {}) {
    const params = new URLSearchParams(filters).toString();
    const response = await apiService.get<any>(`/projects/${projectId}/analytics/recent-performance?${params}`);
    return { data: response.data.data };
  }

  async projectCampaignAnalytics(projectId: string, params: any = {}) {
    const query = Object.keys(params).length ? `?${new URLSearchParams(params).toString()}` : '';
    const response = await apiService.get<any>(`/projects/${projectId}/campaigns/analytics${query}`);
    return response.data.data;
  }
}

export const analyticsService = new AnalyticsService(); 