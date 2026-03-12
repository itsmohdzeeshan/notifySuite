import { apiService } from './api.service';

export class ProjectSettingsService {
  async getProjectSettings(projectId: string) {
    const response = await apiService.get<{data: {data: any}}>(`/projects/${projectId}/settings`);
    return response.data.data;
  }

  async updateProjectSettings(projectId: string, settings: any) {
    const response = await apiService.put(`/projects/${projectId}/settings`, settings);
    return response.data;
  }
}

export const projectSettingsService = new ProjectSettingsService(); 