import { apiService } from './api.service';

export interface Tag {
  id: string;
  name: string;
  description?: string;
  colorCode?: string;
  isSystem?: boolean;
  metadata?: Record<string, any>;
  projectId: string;
  tenantId: string;
  createdAt: string;
  updatedAt: string;
  subscriberCount?: number;
  notificationCount?: number;
}

export interface CreateTagInput {
  name: string;
  description?: string;
  colorCode?: string;
  isSystem?: boolean;
  metadata?: Record<string, any>;
}

export class TagService {
  static async listTags(
    projectId: string,
    page = 1,
    limit = 10,
  ): Promise<{ data: Tag[]; total: number }> {
    const response = await apiService.get<{data: { data: Tag[]; total: number }}>(
      `/projects/${projectId}/tags?page=${page}&limit=${limit}`,
    );
    return response.data.data;
  }

  static async getSubscriberCounts(
    projectId: string,
    tagNames: string[],
  ): Promise<Record<string, number>> {
    if (tagNames.length === 0) {
      return {};
    }
    
    const tagsParam = tagNames.join(',');
    const response = await apiService.get<{ data: Record<string, number> }>(
      `/projects/${projectId}/tags/subscriber-counts?tags=${encodeURIComponent(tagsParam)}`,
    );
    return response.data.data;
  }



  static async createTag(projectId: string, tagData: Partial<Tag>): Promise<Tag> {
    const response = await apiService.post<{ data: Tag }>(`/projects/${projectId}/tags`, tagData);
    return response.data.data;
  }

  static async updateTag(
    projectId: string,
    tagId: string,
    tagData: Partial<Tag>,
  ): Promise<Tag> {
    const response = await apiService.put<Tag>(
      `/projects/${projectId}/tags/${tagId}`,
      tagData,
    );
    return response.data;
  }

  static async deleteTag(projectId: string, tagId: string): Promise<void> {
    await apiService.delete(`/projects/${projectId}/tags/${tagId}`);
  }
} 