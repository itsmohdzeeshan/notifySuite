import { apiService } from './api.service';

export interface ApiKey {
  id: string;
  key: string;
  name: string;
  project_id: string;
  environment: 'sandbox' | 'production';
  createdAt: string;
  updatedAt: string;
  status: 'active' | 'inactive';
}

export interface CreateApiKeyDto {
  name: string;
  environment: 'sandbox' | 'production';
}

class ApiKeyService {
  async list(projectId: string): Promise<ApiKey[]> {
    const response = await apiService.get<{ data: ApiKey[] }>(`/projects/${projectId}/api-keys`);
    return response.data.data;
  }

  async create(projectId: string, data: CreateApiKeyDto): Promise<ApiKey> {
    const response = await apiService.post<{ data: ApiKey }>(`/projects/${projectId}/api-keys`, data);
    return response.data.data;
  }

  async delete(projectId: string, apiKeyId: string): Promise<void> {
    await apiService.delete(`/projects/${projectId}/api-keys/${apiKeyId}`);
  }
}

export const apiKeyService = new ApiKeyService(); 