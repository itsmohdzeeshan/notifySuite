import { apiService } from './api.service';
import { API_BASE_URL } from '../constants/api-routes';

export interface Tenant {
  id: string;
  name: string;
  slug: string;
  status: 'active' | 'inactive' | 'suspended';
  plan: 'free' | 'pro' | 'enterprise';
  email?: string;
  phoneNumber?: string;
  fullName?: string;
  createdAt: string;
  updatedAt: string;
  settings: any;
  metadata: any;
  subscription?: any;
}

export interface TenantDetails {
  id: string;
  name: string;
  slug: string;
  status: string;
  plan: string;
  totalProjects: number;
  totalSubscribers: number;
  totalCampaigns: number;
  totalNotificationsSent: number;
  creditsUsed: number;
  creditsRemaining: number;
  lastActivity: string;
  monthlyUsage: Array<{
    month: string;
    notificationsSent: number;
    subscribersAdded: number;
    campaignsCreated: number;
  }>;
  subscription?: any;
}

export interface SuperAdminStats {
  totalTenants: number;
  activeTenants: number;
  totalRevenue: number;
  totalNotificationsSent: number;
  totalSubscribers: number;
  totalProjects: number;
}

export interface SupportTicket {
  id: string;
  subject: string;
  description: string;
  status: 'open' | 'in-progress' | 'closed' | 'resolved';
  priority: 'low' | 'medium' | 'high' | 'urgent';
  assignedTo?: string;
  tenantId?: string;
  tenant?: {
    id: string;
    name: string;
    domain: string;
  };
  createdBy?: string;
  updatedBy?: string;
  metadata?: Record<string, any>;
  createdAt: string;
  updatedAt: string;
  closedAt?: string;
  resolvedAt?: string;
}

export interface SupportTicketQuery {
  search?: string;
  status?: string;
  priority?: string;
  tenantId?: string;
  assignedTo?: string;
  page?: number;
  limit?: number;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

export interface SupportTicketResponse {
  data: SupportTicket[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface SupportTicketStats {
  total: number;
  open: number;
  inProgress: number;
  closed: number;
  resolved: number;
  byPriority: {
    low: number;
    medium: number;
    high: number;
    urgent: number;
  };
}

export interface TenantListResponse {
  tenants: Tenant[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface PaginationOptions {
  page?: number;
  limit?: number;
}

export interface TenantFilters {
  search?: string;
  status?: string;
  plan?: string;
}

/* Blog interfaces moved outside the class (was mistakenly declared inside class previously) */
export interface Blog {
  id: string;
  title: string;
  slug: string;
  excerpt: string;
  content: string;
  metaTitle: string;
  metaDescription: string;
  metaKeywords: string;
  category: 'Tutorials' | 'Best Practices' | 'Developer' | 'News' | 'Updates';
  tags: string[];
  status: 'draft' | 'published' | 'archived';
  featuredImage: string;
  author: string;
  publishedAt: string | null;
  views: number;
  likes: number;
  comments: number;
  isActive: boolean;
  isFeatured: boolean;
  readingTime: number;
  createdAt: string;
  updatedAt: string;
  createdBy: {
    id: string;
    name: string;
    email: string;
  };
  tenant: {
    id: string;
    name: string;
  };
}

export interface BlogQuery {
  page?: number;
  limit?: number;
  search?: string;
  status?: 'draft' | 'published' | 'archived';
  category?: 'Tutorials' | 'Best Practices' | 'Developer' | 'News' | 'Updates';
  tag?: string;
  author?: string;
  isFeatured?: boolean;
  isActive?: boolean;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
  tenantId?: string;
}

export interface BlogResponse {
  data: Blog[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface BlogStats {
  total: number;
  published: number;
  draft: number;
  archived: number;
  totalViews: number;
  totalLikes: number;
  totalComments: number;
}

/**
 * Helper to unwrap either `response.data` or `response.data.data`
 * This keeps the service resilient to both shapes.
 */
function unwrapResponse<T>(response: any): T {
  if (!response) return response;
  if (response.data && response.data.data !== undefined) return response.data.data as T;
  if (response.data !== undefined) return response.data as T;
  return response as T;
}

class SuperAdminService {
  // If you want to use API_BASE_URL, uncomment the next line and remove the one below:
  // private baseUrl = `${API_BASE_URL}/super-admin`;
  private baseUrl = `/super-admin`;

  async getAllTenants(
    pagination: PaginationOptions = {},
    filters: TenantFilters = {}
  ): Promise<TenantListResponse> {
    const params = new URLSearchParams();

    if (pagination.page !== undefined) params.append('page', String(pagination.page));
    if (pagination.limit !== undefined) params.append('limit', String(pagination.limit));
    if (filters.search) params.append('search', filters.search);
    if (filters.status) params.append('status', filters.status);
    if (filters.plan) params.append('plan', filters.plan);

    const queryString = params.toString();
    const url = queryString ? `${this.baseUrl}/tenants?${queryString}` : `${this.baseUrl}/tenants`;

    const response = await apiService.get(url);
    return unwrapResponse<TenantListResponse>(response);
  }

  async getTenantById(tenantId: string): Promise<Tenant> {
    const response = await apiService.get(`${this.baseUrl}/tenants/${tenantId}`);
    return unwrapResponse<Tenant>(response);
  }

  async getTenantDetails(tenantId: string): Promise<TenantDetails> {
    const response = await apiService.get(`${this.baseUrl}/tenants/${tenantId}/details`);
    return unwrapResponse<TenantDetails>(response);
  }

  async getTenantSubscription(tenantId: string): Promise<any> {
    const response = await apiService.get(`${this.baseUrl}/tenants/${tenantId}/subscription`);
    return unwrapResponse<any>(response);
  }

  async getTenantStats(tenantId: string): Promise<any> {
    const response = await apiService.get(`${this.baseUrl}/tenants/${tenantId}/stats`);
    return unwrapResponse<any>(response);
  }

  async getSuperAdminStats(): Promise<SuperAdminStats> {
    const response = await apiService.get(`${this.baseUrl}/stats`);
    return unwrapResponse<SuperAdminStats>(response);
  }

  async getTenantUsers(
    tenantId: string,
    pagination: PaginationOptions = {}
  ): Promise<any> {
    const params = new URLSearchParams();

    if (pagination.page !== undefined) params.append('page', String(pagination.page));
    if (pagination.limit !== undefined) params.append('limit', String(pagination.limit));

    const queryString = params.toString();
    const url = queryString
      ? `${this.baseUrl}/tenants/${tenantId}/users?${queryString}`
      : `${this.baseUrl}/tenants/${tenantId}/users`;

    const response = await apiService.get(url);
    return unwrapResponse<any>(response);
  }

  async getTenantProjects(
    tenantId: string,
    pagination: PaginationOptions = {}
  ): Promise<any> {
    const params = new URLSearchParams();

    if (pagination.page !== undefined) params.append('page', String(pagination.page));
    if (pagination.limit !== undefined) params.append('limit', String(pagination.limit));

    const queryString = params.toString();
    const url = queryString
      ? `${this.baseUrl}/tenants/${tenantId}/projects?${queryString}`
      : `${this.baseUrl}/tenants/${tenantId}/projects`;

    const response = await apiService.get(url);
    return unwrapResponse<any>(response);
  }

  async getTenantUsage(
    tenantId: string,
    dateRange?: { startDate?: string; endDate?: string }
  ): Promise<any> {
    const params = new URLSearchParams();

    if (dateRange?.startDate) params.append('startDate', dateRange.startDate);
    if (dateRange?.endDate) params.append('endDate', dateRange.endDate);

    const queryString = params.toString();
    const url = queryString
      ? `${this.baseUrl}/tenants/${tenantId}/usage?${queryString}`
      : `${this.baseUrl}/tenants/${tenantId}/usage`;

    const response = await apiService.get(url);
    return unwrapResponse<any>(response);
  }

  // Admin actions
  async suspendTenant(tenantId: string, reason?: string): Promise<void> {
    await apiService.post(`${this.baseUrl}/tenants/${tenantId}/suspend`, { reason });
  }

  async activateTenant(tenantId: string): Promise<void> {
    await apiService.post(`${this.baseUrl}/tenants/${tenantId}/activate`);
  }

  async resetTenantCredits(tenantId: string): Promise<void> {
    await apiService.post(`${this.baseUrl}/tenants/${tenantId}/reset-credits`);
  }

  async updateTenantPlan(tenantId: string, plan: string, reason?: string): Promise<Tenant> {
    const response = await apiService.put(`${this.baseUrl}/tenants/${tenantId}/plan`, {
      plan,
      reason
    });
    return unwrapResponse<Tenant>(response);
  }

  // Support Ticket Methods
  async getSupportTickets(query: SupportTicketQuery = {}): Promise<SupportTicketResponse> {
    const params = new URLSearchParams();

    if (query.search) params.append('search', query.search);
    if (query.status) params.append('status', query.status);
    if (query.priority) params.append('priority', query.priority);
    if (query.tenantId) params.append('tenantId', query.tenantId);
    if (query.assignedTo) params.append('assignedTo', query.assignedTo);
    if (query.page !== undefined) params.append('page', String(query.page));
    if (query.limit !== undefined) params.append('limit', String(query.limit));
    if (query.sortBy) params.append('sortBy', query.sortBy);
    if (query.sortOrder) params.append('sortOrder', query.sortOrder);

    const queryString = params.toString();
    const url = queryString ? `/api/support-tickets?${queryString}` : '/api/support-tickets';

    const response = await apiService.get(url);
    return unwrapResponse<SupportTicketResponse>(response);
  }

  async getSupportTicket(id: string): Promise<SupportTicket> {
    const response = await apiService.get(`/api/support-tickets/${id}`);
    return unwrapResponse<SupportTicket>(response);
  }

  async createSupportTicket(ticket: {
    subject: string;
    description: string;
    priority?: 'low' | 'medium' | 'high' | 'urgent';
    status?: 'open' | 'in-progress' | 'closed' | 'resolved';
    tenantId?: string;
    assignedTo?: string;
    metadata?: Record<string, any>;
  }): Promise<SupportTicket> {
    const response = await apiService.post('/api/support-tickets', ticket);
    return unwrapResponse<SupportTicket>(response);
  }

  async updateSupportTicket(id: string, updates: {
    subject?: string;
    description?: string;
    priority?: 'low' | 'medium' | 'high' | 'urgent';
    status?: 'open' | 'in-progress' | 'closed' | 'resolved';
    assignedTo?: string;
    metadata?: Record<string, any>;
  }): Promise<SupportTicket> {
    const response = await apiService.patch(`/api/support-tickets/${id}`, updates);
    return unwrapResponse<SupportTicket>(response);
  }

  async assignSupportTicket(id: string, assignedTo: string): Promise<SupportTicket> {
    const response = await apiService.patch(`/api/support-tickets/${id}/assign`, { assignedTo });
    return unwrapResponse<SupportTicket>(response);
  }

  async changeSupportTicketStatus(id: string, status: 'open' | 'in-progress' | 'closed' | 'resolved'): Promise<SupportTicket> {
    const response = await apiService.patch(`/api/support-tickets/${id}/status`, { status });
    return unwrapResponse<SupportTicket>(response);
  }

  async deleteSupportTicket(id: string): Promise<void> {
    await apiService.delete(`/api/support-tickets/${id}`);
  }

  async getSupportTicketStats(): Promise<SupportTicketStats> {
    const response = await apiService.get('/api/support-tickets/stats');
    return unwrapResponse<SupportTicketStats>(response);
  }

  // Tenant-specific support ticket methods
  async getTenantTickets(query: SupportTicketQuery = {}): Promise<SupportTicketResponse> {
    const params = new URLSearchParams();
    Object.entries(query).forEach(([key, value]) => {
      if (value !== undefined && value !== null) {
        params.append(key, value.toString());
      }
    });

    const url = `/api/support-tickets/tenant${params.toString() ? `?${params.toString()}` : ''}`;
    const response = await apiService.get(url);
    return unwrapResponse<SupportTicketResponse>(response);
  }

  async getTenantTicket(id: string): Promise<SupportTicket> {
    const response = await apiService.get(`/api/support-tickets/tenant/${id}`);
    return unwrapResponse<SupportTicket>(response);
  }

  async createTenantSupportTicket(ticket: {
    subject: string;
    description: string;
    priority?: 'low' | 'medium' | 'high' | 'urgent';
  }): Promise<SupportTicket> {
    const response = await apiService.post('/api/support-tickets/tenant', ticket);
    return unwrapResponse<SupportTicket>(response);
  }

  // Blog Methods
  async getBlogs(query: BlogQuery = {}): Promise<BlogResponse> {
    const params = new URLSearchParams();
    Object.entries(query).forEach(([key, value]) => {
      if (value !== undefined && value !== null) {
        params.append(key, value.toString());
      }
    });

    const url = `/blogs${params.toString() ? `?${params.toString()}` : ''}`;
    const response = await apiService.get(url);
    return unwrapResponse<BlogResponse>(response);
  }

  async getBlog(id: string): Promise<Blog> {
    const response = await apiService.get(`/blogs/${id}`);
    return unwrapResponse<Blog>(response);
  }

  async createBlog(blog: {
    title: string;
    slug?: string;
    excerpt?: string;
    content: string;
    metaTitle?: string;
    metaDescription?: string;
    metaKeywords?: string;
    category?: 'Tutorials' | 'Best Practices' | 'Developer' | 'News' | 'Updates';
    tags?: string[];
    status?: 'draft' | 'published' | 'archived';
    featuredImage?: string;
    author?: string;
    isFeatured?: boolean;
    readingTime?: number;
  }): Promise<Blog> {
    const response = await apiService.post('/blogs', blog);
    return unwrapResponse<Blog>(response);
  }

  async updateBlog(id: string, updates: Partial<{
    title: string;
    slug: string;
    excerpt: string;
    content: string;
    metaTitle: string;
    metaDescription: string;
    metaKeywords: string;
    category: 'Tutorials' | 'Best Practices' | 'Developer' | 'News' | 'Updates';
    tags: string[];
    status: 'draft' | 'published' | 'archived';
    featuredImage: string;
    author: string;
    isFeatured: boolean;
    readingTime: number;
  }>): Promise<Blog> {
    const response = await apiService.patch(`/blogs/${id}`, updates);
    return unwrapResponse<Blog>(response);
  }

  async updateBlogStatus(id: string, status: 'draft' | 'published' | 'archived'): Promise<Blog> {
    const response = await apiService.patch(`/blogs/${id}/status`, { status });
    return unwrapResponse<Blog>(response);
  }

  async deleteBlog(id: string): Promise<void> {
    await apiService.delete(`/blogs/${id}`);
  }

  async incrementBlogViews(id: string): Promise<void> {
    await apiService.post(`/blogs/${id}/view`);
  }

  async incrementBlogLikes(id: string): Promise<void> {
    await apiService.post(`/blogs/${id}/like`);
  }

  async decrementBlogLikes(id: string): Promise<void> {
    await apiService.delete(`/blogs/${id}/like`);
  }

  async getBlogStats(tenantId?: string): Promise<BlogStats> {
    const url = `/blogs/stats${tenantId ? `?tenantId=${tenantId}` : ''}`;
    const response = await apiService.get(url);
    return unwrapResponse<BlogStats>(response);
  }
}

export const superAdminService = new SuperAdminService();
export default superAdminService;
