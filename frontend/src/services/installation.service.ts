import { apiService } from './api.service';
import { extractApiError } from '../utils/error';

export interface InstallationProgress {
  script: {
    verified: boolean;
    lastVerifiedAt: string | null;
  };
  serviceWorker: {
    verified: boolean;
    lastVerifiedAt: string | null;
  };
  currentStep: number;
  completedSteps: string[];
}

export interface InstallationApiResponse {
  domain: string;
  installationProgress: InstallationProgress;
  cdnUrl: string;
  siteUrl: string
}

class InstallationService {
  private static instance: InstallationService;

  public static getInstance(): InstallationService {
    if (!InstallationService.instance) {
      InstallationService.instance = new InstallationService();
    }
    return InstallationService.instance;
  }

  async verifyInstallation(projectId: string, type: 'script' | 'serviceWorker'): Promise<InstallationProgress> {
    try {
      const response = await apiService.post<{ data: {
        domain: string;
        installationProgress: InstallationProgress;
      } }>(
        `/projects/${projectId}/installation/verify/${type}`
      );
      return response.data.data.installationProgress;
    } catch (error) {
      throw new Error(extractApiError(error));
    }
  }

  async updateStepProgress(projectId: string, step: number): Promise<InstallationProgress> {
    try {
      const response = await apiService.patch<{ data: {
        domain: string;
        installationProgress: InstallationProgress;
      } }>(
        `/projects/${projectId}/installation/steps/${step}`
      );
      return response.data.data.installationProgress;
    } catch (error) {
      throw new Error(extractApiError(error));
    }
  }

  async getInstallationProgress(projectId: string): Promise<{data: InstallationApiResponse }> {
    try {
      const response = await apiService.get<{ data: {
        data: InstallationApiResponse
      } }>(
        `/projects/${projectId}/installation`
      );
      return response.data.data;
    } catch (error) {
      throw new Error(extractApiError(error));
    }
  }

  async getServiceWorkerFile(projectId: string): Promise<string> {
    try {
      // The service worker endpoint returns the content directly as a string
      const response = await apiService.get<string>(
        `/projects/${projectId}/installation/service-worker`,
        {
          responseType: 'text' // Ensure we get the response as text
        }
      );
      
      // The response data should be a string
      if (typeof response.data === 'string') {
        return response.data;
      } else {
        throw new Error('Invalid service worker response format');
      }
    } catch (error) {
      console.error('Service worker fetch error:', error);
      throw new Error(extractApiError(error));
    }
  }
}

export const installationService = InstallationService.getInstance();