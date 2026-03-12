import { apiService } from './api.service';

interface ApiResponse<T> {
  data: T;
  statusCode: number;
  timestamp: string;
  message: string;
}

export class TenantService {
  async getUniversalSettings() {
    const response = await apiService.get<ApiResponse<any>>('/tenants/settings');
    return response.data.data;
  }

  async updateUniversalSettings(settings: any) {
    const response = await apiService.put<ApiResponse<any>>('/tenants/settings', settings);
    return response.data.data;
  }
}

export const tenantService = new TenantService(); 