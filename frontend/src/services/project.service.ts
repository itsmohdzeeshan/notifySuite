import { apiService } from './api.service';

function extractApiError(error: any): string {
  if (Array.isArray(error?.response?.data?.message)) {
    return error.response.data.message.join(', ');
  }
  if (error?.response?.data?.message) return error.response.data.message;
  if (error?.message) return error.message;
  return 'Unknown error';
}

export interface CreateProjectDto {
  name: string;
  description?: string;
}

export interface Project {
  id: string;
  name: string;
  description?: string;
  status: 'active' | 'inactive' | 'archived';
  types: string[];
  settings?: {
    sandbox?: {
      notificationDefaults?: {
        icon?: string;
        clickAction?: string;
        badgeCount?: boolean;
        sound?: boolean;
        priority?: 'default' | 'high' | 'low';
      };
      deliveryRules?: {
        quietHours?: {
          enabled: boolean;
          start: string;
          end: string;
          timezone: string;
        };
        frequencyCapping?: {
          enabled: boolean;
          maxPerDay: number;
          maxPerWeek: number;
        };
      };
    };
    production?: {
      notificationDefaults?: {
        icon?: string;
        clickAction?: string;
        badgeCount?: boolean;
        sound?: boolean;
        priority?: 'default' | 'high' | 'low';
      };
      deliveryRules?: {
        quietHours?: {
          enabled: boolean;
          start: string;
          end: string;
          timezone: string;
        };
        frequencyCapping?: {
          enabled: boolean;
          maxPerDay: number;
          maxPerWeek: number;
        };
      };
    };
  };
  platformConfig?: {
    sandbox?: {
      android?: {
        enabled: boolean;
        fcmKey?: string;
        packageName?: string;
      };
      ios?: {
        enabled: boolean;
        certificate?: string;
        bundleId?: string;
        teamId?: string;
      };
      web?: {
        enabled: boolean;
        vapidKey?: string;
        origin?: string;
      };
    };
    production?: {
      android?: {
        enabled: boolean;
        fcmKey?: string;
        packageName?: string;
      };
      ios?: {
        enabled: boolean;
        certificate?: string;
        bundleId?: string;
        teamId?: string;
      };
      web?: {
        enabled: boolean;
        vapidKey?: string;
        origin?: string;
      };
    };
  };
  createdAt: string;
  updatedAt: string;
}

class ProjectService {
  private static instance: ProjectService;

  private constructor() {}

  public static getInstance(): ProjectService {
    if (!ProjectService.instance) {
      ProjectService.instance = new ProjectService();
    }
    return ProjectService.instance;
  }

  async createProject(data: CreateProjectDto): Promise<Project> {
    try {
      const response = await apiService.post<{ data: Project }>('/projects', {
        ...data,
        types: ['multi_platform'], // Default to multi-platform
      });
      return response.data.data;
    } catch (error) {
      throw new Error(extractApiError(error));
    }
  }

  async getProjects(): Promise<Project[]> {
    try {
      const response = await apiService.get<{ data: Project[] }>('/projects');
      return response.data.data;
    } catch (error) {
      throw new Error(extractApiError(error));
    }
  }

  async getProject(id: string): Promise<Project> {
    try {
      const response = await apiService.get<{ data: Project }>(`/projects/${id}`);
      return response.data.data;
    } catch (error) {
      throw new Error(extractApiError(error));
    }
  }

  async updateProject(id: string, data: Partial<CreateProjectDto>): Promise<Project> {
    try {
      const response = await apiService.patch<{ data: Project }>(`/projects/${id}`, data);
      return response.data.data;
    } catch (error) {
      throw new Error(extractApiError(error));
    }
  }

  async deleteProject(id: string): Promise<void> {
    try {
      await apiService.delete(`/projects/${id}`);
    } catch (error) {
      throw new Error(extractApiError(error));
    }
  }

  async updateProjectStatus(id: string, status: 'active' | 'inactive' | 'archived'): Promise<Project> {
    try {
      const response = await apiService.patch<{ data: Project }>(`/projects/${id}/status`, { status });
      return response.data.data;
    } catch (error) {
      throw new Error(extractApiError(error));
    }
  }

  async updatePlatformConfig(id: string, environment: 'sandbox' | 'production', config: any): Promise<Project> {
    try {
      const response = await apiService.patch<{ data: Project }>(`/projects/${id}/platform-config`, {
        environment,
        config
      });
      return response.data.data;
    } catch (error) {
      throw new Error(extractApiError(error));
    }
  }

  async updateSettings(id: string, environment: 'sandbox' | 'production', settings: any): Promise<Project> {
    try {
      const response = await apiService.patch<{ data: Project }>(`/projects/${id}/settings`, {
        environment,
        settings
      });
      return response.data.data;
    } catch (error) {
      throw new Error(extractApiError(error));
    }
  }

  async updateDomainConfig(projectId: string, config: {
    sandbox?: {
      domain: string;
      installationProgress: {
        script: { verified: boolean; lastVerifiedAt: string | null };
        serviceWorker: { verified: boolean; lastVerifiedAt: string | null };
        currentStep: number;
        completedSteps: string[];
      };
    };
    production?: {
      domain: string;
      installationProgress: {
        script: { verified: boolean; lastVerifiedAt: string | null };
        serviceWorker: { verified: boolean; lastVerifiedAt: string | null };
        currentStep: number;
        completedSteps: string[];
      };
    };
  }): Promise<void> {
    await apiService.patch(`/projects/${projectId}/domain-config`, config);
  }

  async getFirebaseConfig(projectId: string): Promise<any> {
    try {
      const response = await apiService.get<{ data: {firebaseConfig: any} }>(`/projects/${projectId}/firebase-config`);
      return response.data.data.firebaseConfig;
    } catch (error) {
      throw new Error(extractApiError(error));
    }
  }

  async updateFirebaseConfig(projectId: string, firebaseConfig: any): Promise<any> {
    try {
      const response = await apiService.patch<{ firebaseConfig: any }>(`/projects/${projectId}/firebase-config`, firebaseConfig);
      return response.data.firebaseConfig;
    } catch (error) {
      throw new Error(extractApiError(error));
    }
  }

  async getWebPushConfig(projectId: string): Promise<any> {
    try {
      const response = await apiService.get<{data: {webPushConfig: any}}>(`/projects/${projectId}/webpush-config`);
      return response.data.data.webPushConfig;
    } catch (error) {
      throw new Error(extractApiError(error));
    }
  }

  async updateWebPushConfig(projectId: string, webPushConfig: any): Promise<any> {
    try {
      const response = await apiService.patch<{ webPushConfig: any }>(`/projects/${projectId}/webpush-config`, webPushConfig);
      return response.data.webPushConfig;
    } catch (error) {
      throw new Error(extractApiError(error));
    }
  }

  async generateWebPushKeys(projectId: string): Promise<{ vapidPublicKey: string; vapidPrivateKey: string }> {
    try {
      const response = await apiService.post<{ data: { vapidPublicKey: string; vapidPrivateKey: string } }>(`/projects/${projectId}/webpush-config/generate-keys`);
      return response.data.data;
    } catch (error) {
      throw new Error(extractApiError(error));
    }
  }

  async getPrivateKey(projectId: string): Promise<{ vapidPrivateKey: string }> {
    try {
      const response = await apiService.post<{ data: { vapidPrivateKey: string } }>(`/projects/${projectId}/webpush-config/get-private-key`);
      return response.data.data;
    } catch (error) {
      throw new Error(extractApiError(error));
    }
  }

  async getProjectSettings(projectId: string): Promise<any> {
    try {
      const response = await apiService.get<{ data: { settings: any } }>(`/projects/${projectId}/settings`);
      return response.data.data.settings;
    } catch (error) {
      throw new Error(extractApiError(error));
    }
  }
}

export const projectService = ProjectService.getInstance(); 