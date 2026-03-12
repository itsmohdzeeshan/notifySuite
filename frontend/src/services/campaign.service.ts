import { apiService } from './api.service';
import {
  Campaign,
  CreateCampaignDto,
  UpdateCampaignDto,
  CampaignQueryDto,
  CampaignStats,
  CampaignActivationResponse,
  CampaignListResponse,
  CampaignEvent,
  CampaignEventsResponse,
  CampaignEventType
} from '../types/campaign';

class CampaignService {
  async create(projectId: string, createCampaignDto: CreateCampaignDto): Promise<Campaign> {
    const response = await apiService.post<{data: Campaign}>(`/projects/${projectId}/campaigns`, createCampaignDto);
    return response.data.data;
  }

  async findAll(projectId: string, query: CampaignQueryDto): Promise<CampaignListResponse> {
    const response = await apiService.get<{data: CampaignListResponse}>(`/projects/${projectId}/campaigns`, { params: query });
    return response.data.data;
  }

  async findOne(projectId: string, campaignId: string): Promise<Campaign> {
    const response = await apiService.get<{data: Campaign}>(`/projects/${projectId}/campaigns/${campaignId}`);
    return response.data.data;
  }

  async update(projectId: string, campaignId: string, updateCampaignDto: UpdateCampaignDto): Promise<Campaign> {
    const response = await apiService.put<{data: Campaign}>(`/projects/${projectId}/campaigns/${campaignId}`, updateCampaignDto);
    return response.data.data;
  }

  async delete(projectId: string, campaignId: string): Promise<void> {
    await apiService.delete(`/projects/${projectId}/campaigns/${campaignId}`);
  }

  async activate(projectId: string, campaignId: string): Promise<CampaignActivationResponse> {
    const response = await apiService.post<{data: CampaignActivationResponse}>(`/projects/${projectId}/campaigns/${campaignId}/activate`);
    return response.data.data;
  }

  async cancel(projectId: string, campaignId: string): Promise<{ message: string }> {
    const response = await apiService.post<{data: { message: string }}>(`/projects/${projectId}/campaigns/${campaignId}/cancel`);
    return response.data.data;
  }

  async checkStatus(projectId: string, campaignId: string): Promise<{
    success: boolean;
    message: string;
    previousStatus: string;
    currentStatus: string;
    isUpdated: boolean;
    jobStats?: {
      totalJobs: number;
      completedJobs: number;
      failedJobs: number;
      waitingJobs: number;
    };
  }> {
    const response = await apiService.post<{
      success: boolean;
      message: string;
      previousStatus: string;
      currentStatus: string;
      isUpdated: boolean;
      jobStats?: {
        totalJobs: number;
        completedJobs: number;
        failedJobs: number;
        waitingJobs: number;
      };
    }>(`/projects/${projectId}/campaigns/${campaignId}/check-status`);
    return response.data;
  }

  async triggerAutoCompletion(projectId: string): Promise<{
    success: boolean;
    message: string;
    campaignsChecked: number;
    campaignsCompleted: number;
  }> {
    const response = await apiService.post<{
      success: boolean;
      message: string;
      campaignsChecked: number;
      campaignsCompleted: number;
    }>(`/projects/${projectId}/campaigns/trigger-auto-completion`);
    return response.data;
  }

  async triggerReconciliation(projectId: string): Promise<{
    success: boolean;
    message: string;
  }> {
    const response = await apiService.post<{
      success: boolean;
      message: string;
    }>(`/projects/${projectId}/campaigns/trigger-reconciliation`);
    return response.data;
  }

  async getStats(projectId: string, campaignId: string): Promise<CampaignStats> {
    const response = await apiService.get<{data: CampaignStats}>(`/projects/${projectId}/campaigns/${campaignId}/stats`);
    return response.data.data;
  }

  async getEvents(projectId: string, campaignId: string, params: any) {
    return apiService.get<{data: CampaignEventsResponse}>(`/projects/${projectId}/campaigns/${campaignId}/events`, { params }).then(res => res.data.data);
  }

  async recordEvent(
    projectId: string,
    campaignId: string,
    eventData: {
      eventType: CampaignEventType;
      subscriberId?: string;
      tokenId?: string;
      metadata?: Record<string, any>;
    }
  ): Promise<CampaignEvent> {
    const response = await apiService.post<{data: CampaignEvent}>(
      `/projects/${projectId}/campaigns/${campaignId}/record-event`,
      eventData
    );
    return response.data.data;
  }

  static async checkCampaignCompletion(
    projectId: string,
    campaignId: string,
  ): Promise<{
    isCompleted: boolean;
    totalJobs: number;
    completedJobs: number;
    failedJobs: number;
    waitingJobs: number;
    message: string;
  }> {
    const response = await apiService.post<{
      isCompleted: boolean;
      totalJobs: number;
      completedJobs: number;
      failedJobs: number;
      waitingJobs: number;
      message: string;
    }>(`/projects/${projectId}/campaigns/${campaignId}/check-completion`);
    return response.data;
  }
}

export const campaignService = new CampaignService(); 