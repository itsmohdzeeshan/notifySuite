// Service-related interfaces for better type safety

// Base types
export interface PaginatedResult<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface AnalyticsOptions {
  tenantId: string;
  projectId?: string;
  environment?: 'sandbox' | 'production';
  timeRange: {
    startDate: Date;
    endDate: Date;
  };
  granularity?: 'hour' | 'day' | 'week' | 'month';
}

export interface NotificationAnalytics {
  total: number;
  sent: number;
  delivered: number;
  failed: number;
  opened: number;
  clicked: number;
  rates: {
    delivery: number;
    open: number;
    click: number;
  };
  byType: Record<string, number>;
  byTime: Array<{
    date: string;
    count: number;
  }>;
}

export interface SubscriberAnalytics {
  total: number;
  active: number;
  inactive: number;
  blocked: number;
  byType: Record<string, number>;
  byTime: Array<{
    date: string;
    count: number;
  }>;
  growth: {
    daily: number;
    weekly: number;
    monthly: number;
  };
}

export interface CampaignAnalytics {
  total: number;
  active: number;
  completed: number;
  failed: number;
  byChannel: Record<string, number>;
  byPriority: Record<string, number>;
  byTime: Array<{
    date: string;
    count: number;
  }>;
  performance: {
    deliveryRate: number;
    openRate: number;
    clickRate: number;
  };
}

// Base service interfaces
export interface BaseService<T, CreateDto, UpdateDto> {
  create(data: CreateDto): Promise<T>;
  findById(id: string): Promise<T | null>;
  findAll(options?: FindAllOptions): Promise<PaginatedResult<T>>;
  update(id: string, data: UpdateDto): Promise<T>;
  delete(id: string): Promise<boolean>;
  count(filter?: any): Promise<number>;
}

export interface FindAllOptions {
  page?: number;
  limit?: number;
  sort?: {
    field: string;
    direction: 'ASC' | 'DESC';
  };
  filter?: any;
  include?: string[];
  select?: string[];
}

// Cache service interfaces
export interface CacheService {
  get<T>(key: string): Promise<T | null>;
  set<T>(key: string, value: T, ttl?: number): Promise<boolean>;
  delete(key: string): Promise<boolean>;
  deletePattern(pattern: string): Promise<number>;
  clear(): Promise<boolean>;
  getStats(): CacheStats;
}

export interface CacheStats {
  hits: number;
  misses: number;
  sets: number;
  deletes: number;
  hitRate: number;
  memoryUsage: number;
  keyCount: number;
}

// Queue service interfaces
export interface QueueService {
  addJob<T>(queueName: string, jobData: T, options?: JobOptions): Promise<Job<T>>;
  addJobs<T>(queueName: string, jobsData: T[], options?: JobOptions): Promise<Job<T>[]>;
  getJob<T>(queueName: string, jobId: string): Promise<Job<T> | null>;
  getJobs<T>(queueName: string, status: JobStatus, limit?: number): Promise<Job<T>[]>;
  removeJob(queueName: string, jobId: string): Promise<boolean>;
  pauseQueue(queueName: string): Promise<void>;
  resumeQueue(queueName: string): Promise<void>;
  getQueueStats(queueName: string): Promise<QueueStats>;
}

export interface JobOptions {
  delay?: number;
  attempts?: number;
  backoff?: {
    type: 'fixed' | 'exponential';
    delay: number;
  };
  removeOnComplete?: boolean | number;
  removeOnFail?: boolean | number;
  priority?: number;
  timeout?: number;
}

export interface Job<T = any> {
  id: string;
  data: T;
  name: string;
  progress: number;
  status: JobStatus;
  createdAt: Date;
  processedAt?: Date;
  failedReason?: string;
  attemptsMade: number;
  delay: number;
  priority: number;
  removeOnComplete: boolean | number;
  removeOnFail: boolean | number;
  timeout: number;
}

export type JobStatus = 'waiting' | 'active' | 'completed' | 'failed' | 'delayed' | 'paused' | 'stuck';

export interface QueueStats {
  waiting: number;
  active: number;
  completed: number;
  failed: number;
  delayed: number;
  paused: number;
  stuck: number;
  total: number;
}

// Notification service interfaces
export interface NotificationService {
  send<T>(notification: NotificationRequest<T>): Promise<NotificationResult>;
  sendBatch<T>(notifications: NotificationRequest<T>[]): Promise<NotificationResult[]>;
  getDeliveryStatus(notificationId: string): Promise<DeliveryStatus>;
  getAnalytics(options: AnalyticsOptions): Promise<NotificationAnalytics>;
}

export interface NotificationRequest<T = any> {
  tenantId: string;
  projectId: string;
  environment: 'sandbox' | 'production';
  subscriberId: string;
  type: 'web_push' | 'fcm' | 'email' | 'sms';
  title: string;
  message: string;
  data?: T;
  options?: NotificationOptions;
}

export interface NotificationOptions {
  priority?: 'low' | 'normal' | 'high';
  ttl?: number;
  badge?: number;
  sound?: string;
  icon?: string;
  image?: string;
  actionUrl?: string;
  scheduledAt?: Date;
  tags?: string[];
  metadata?: Record<string, any>;
}

export interface NotificationResult {
  success: boolean;
  notificationId: string;
  deliveryId?: string;
  error?: string;
  deliveredAt?: Date;
  openedAt?: Date;
  clickedAt?: Date;
}

export interface DeliveryStatus {
  notificationId: string;
  status: 'pending' | 'sent' | 'delivered' | 'failed' | 'opened' | 'clicked';
  attempts: number;
  lastAttempt?: Date;
  error?: string;
  metadata?: Record<string, any>;
}

export interface NotificationAnalytics {
  total: number;
  sent: number;
  delivered: number;
  failed: number;
  opened: number;
  clicked: number;
  rates: {
    delivery: number;
    open: number;
    click: number;
  };
  byType: Record<string, number>;
  byTime: Array<{
    date: string;
    count: number;
  }>;
}

// File operations interfaces
export interface FileOperationsService {
  uploadFile(file: FileUploadRequest): Promise<FileUploadResult>;
  processFile(processRequest: FileProcessRequest): Promise<FileProcessResult>;
  getFileStatus(fileId: string): Promise<FileStatus>;
  downloadFile(fileId: string): Promise<FileDownloadResult>;
  deleteFile(fileId: string): Promise<boolean>;
}

export interface FileUploadRequest {
  tenantId: string;
  projectId: string;
  environment: 'sandbox' | 'production';
  file: Buffer | string;
  fileName: string;
  mimeType: string;
  size: number;
  metadata?: Record<string, any>;
}

export interface FileUploadResult {
  success: boolean;
  fileId: string;
  url?: string;
  error?: string;
  size: number;
  uploadedAt: Date;
}

export interface FileProcessRequest {
  fileId: string;
  operation: 'import_subscribers' | 'import_tokens' | 'export_data';
  options?: FileProcessOptions;
}

export interface FileProcessOptions {
  batchSize?: number;
  validateData?: boolean;
  skipDuplicates?: boolean;
  updateExisting?: boolean;
  tags?: string[];
  metadata?: Record<string, any>;
}

export interface FileProcessResult {
  success: boolean;
  jobId: string;
  totalRecords: number;
  processedRecords: number;
  failedRecords: number;
  skippedRecords: number;
  errors?: string[];
  startedAt: Date;
  completedAt?: Date;
}

export interface FileStatus {
  fileId: string;
  status: 'uploading' | 'processing' | 'completed' | 'failed' | 'cancelled';
  progress: number;
  totalRecords?: number;
  processedRecords?: number;
  failedRecords?: number;
  errors?: string[];
  createdAt: Date;
  updatedAt: Date;
  completedAt?: Date;
}

export interface FileDownloadResult {
  success: boolean;
  file: Buffer;
  fileName: string;
  mimeType: string;
  size: number;
  error?: string;
}

// Analytics service interfaces
export interface AnalyticsService {
  getSubscriberAnalytics(options: SubscriberAnalyticsOptions): Promise<SubscriberAnalytics>;
  getCampaignAnalytics(options: CampaignAnalyticsOptions): Promise<CampaignAnalytics>;
  getUsageAnalytics(options: UsageAnalyticsOptions): Promise<UsageAnalytics>;
  getPerformanceMetrics(options: PerformanceMetricsOptions): Promise<PerformanceMetrics>;
}

export interface SubscriberAnalyticsOptions {
  tenantId: string;
  projectId: string;
  environment: 'sandbox' | 'production';
  timeRange: {
    startDate: Date;
    endDate: Date;
  };
  granularity?: 'hour' | 'day' | 'week' | 'month';
  groupBy?: ('type' | 'platform' | 'country' | 'status')[];
}

export interface CampaignAnalyticsOptions {
  tenantId: string;
  projectId: string;
  environment: 'sandbox' | 'production';
  campaignId?: string;
  timeRange: {
    startDate: Date;
    endDate: Date;
  };
  granularity?: 'hour' | 'day' | 'week' | 'month';
  groupBy?: ('channel' | 'priority' | 'status')[];
}

export interface UsageAnalyticsOptions {
  tenantId: string;
  projectId?: string;
  environment?: 'sandbox' | 'production';
  timeRange: {
    startDate: Date;
    endDate: Date;
  };
  granularity?: 'hour' | 'day' | 'week' | 'month';
}

export interface PerformanceMetricsOptions {
  tenantId: string;
  projectId?: string;
  environment?: 'sandbox' | 'production';
  timeRange: {
    startDate: Date;
    endDate: Date;
  };
  metrics: ('response_time' | 'throughput' | 'error_rate' | 'cache_hit_rate')[];
}

export interface UsageAnalytics {
  total: {
    notifications: number;
    subscribers: number;
    campaigns: number;
  };
  byTime: Array<{
    date: string;
    notifications: number;
    subscribers: number;
    campaigns: number;
  }>;
  byProject: Array<{
    projectId: string;
    projectName: string;
    notifications: number;
    subscribers: number;
    campaigns: number;
  }>;
  limits: {
    notifications: number;
    subscribers: number;
    campaigns: number;
  };
  utilization: {
    notifications: number;
    subscribers: number;
    campaigns: number;
  };
}

export interface PerformanceMetrics {
  responseTime: {
    average: number;
    p50: number;
    p95: number;
    p99: number;
  };
  throughput: {
    requestsPerSecond: number;
    peakRequestsPerSecond: number;
  };
  errorRate: {
    total: number;
    byType: Record<string, number>;
    percentage: number;
  };
  cacheHitRate: {
    total: number;
    byService: Record<string, number>;
  };
  database: {
    connectionPool: {
      active: number;
      idle: number;
      total: number;
    };
    queryPerformance: {
      averageTime: number;
      slowQueries: number;
    };
  };
}

// Health check interfaces
export interface HealthCheckService {
  checkHealth(): Promise<HealthStatus>;
  checkDatabaseHealth(): Promise<DatabaseHealthStatus>;
  checkRedisHealth(): Promise<RedisHealthStatus>;
  checkQueueHealth(): Promise<QueueHealthStatus>;
}

export interface HealthStatus {
  status: 'healthy' | 'degraded' | 'unhealthy';
  timestamp: Date;
  services: {
    database: ServiceHealth;
    redis: ServiceHealth;
    queue: ServiceHealth;
    storage: ServiceHealth;
  };
  performance: {
    memoryUsage: number;
    cpuUsage: number;
    responseTime: number;
  };
  uptime: number;
}

export interface ServiceHealth {
  status: 'healthy' | 'degraded' | 'unhealthy';
  responseTime: number;
  lastChecked: Date;
  error?: string;
  details?: Record<string, any>;
}

export interface DatabaseHealthStatus extends ServiceHealth {
  connectionPool: {
    active: number;
    idle: number;
    total: number;
    waiting: number;
  };
  performance: {
    averageQueryTime: number;
    slowQueries: number;
  };
}

export interface RedisHealthStatus extends ServiceHealth {
  memory: {
    used: number;
    peak: number;
    fragmentation: number;
  };
  performance: {
    operationsPerSecond: number;
    hitRate: number;
  };
}

export interface QueueHealthStatus extends ServiceHealth {
  queues: Record<string, {
    waiting: number;
    active: number;
    completed: number;
    failed: number;
  }>;
  workers: {
    active: number;
    idle: number;
    total: number;
  };
}
