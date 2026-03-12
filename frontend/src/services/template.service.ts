import { apiService } from './api.service';

function extractApiError(error: any): string {
  if (Array.isArray(error?.response?.data?.message)) {
    return error.response.data.message.join(', ');
  }
  if (error?.response?.data?.message) return error.response.data.message;
  if (error?.message) return error.message;
  return 'Unknown error';
}

export interface Template {
  id: string;
  name: string;
  title: string;
  message: string;
  variables: string[];
  createdAt: string;
  updatedAt: string;
  lastUsed: string | null;
  useCount: number;
}

export interface CreateTemplateDto {
  name: string;
  title: string;
  message: string;
  variables: string[];
}

export interface UpdateTemplateDto {
  name?: string;
  title?: string;
  message?: string;
  variables?: string[];
}

class TemplateService {
  async list(projectId: string): Promise<Template[]> {
    try {
      const response = await apiService.get<{ data: Template[] }>(`/projects/${projectId}/templates`);
      return response.data.data;
    } catch (error) {
      throw new Error(extractApiError(error));
    }
  }

  async get(projectId: string, id: string): Promise<Template> {
    try {
      const response = await apiService.get<{ data: Template }>(`/projects/${projectId}/templates/${id}`);
      return response.data.data;
    } catch (error) {
      throw new Error(extractApiError(error));
    }
  }

  async create(projectId: string, data: CreateTemplateDto): Promise<Template> {
    try {
      const response = await apiService.post<{ data: Template }>(`/projects/${projectId}/templates`, data);
      return response.data.data;
    } catch (error) {
      throw new Error(extractApiError(error));
    }
  }

  async update(projectId: string, id: string, data: UpdateTemplateDto): Promise<Template> {
    try {
      const response = await apiService.put<{ data: Template }>(`/projects/${projectId}/templates/${id}`, data);
      return response.data.data;
    } catch (error) {
      throw new Error(extractApiError(error));
    }
  }

  async remove(projectId: string, id: string): Promise<void> {
    try {
      await apiService.delete(`/projects/${projectId}/templates/${id}`);
    } catch (error) {
      throw new Error(extractApiError(error));
    }
  }

  async clone(projectId: string, id: string): Promise<Template> {
    try {
      const response = await apiService.post<{ data: Template }>(`/projects/${projectId}/templates/${id}/clone`, {});
      return response.data.data;
    } catch (error) {
      throw new Error(extractApiError(error));
    }
  }
}

export const templateService = new TemplateService(); 