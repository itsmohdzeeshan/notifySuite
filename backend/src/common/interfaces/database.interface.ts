// Database-related interfaces for better type safety

export interface DatabaseConnectionConfig {
  host: string;
  port: number;
  username: string;
  password: string;
  database: string;
  schema?: string;
  ssl?: boolean;
  sslMode?: string;
}

export interface ConnectionPoolConfig {
  max: number;
  min: number;
  acquireTimeoutMillis: number;
  idleTimeoutMillis: number;
  connectionTimeoutMillis: number;
  reapIntervalMillis: number;
  createTimeoutMillis: number;
  destroyTimeoutMillis: number;
  maxQueryExecutionTime: number;
  statementTimeout: number;
  queryTimeout: number;
}

export interface QueryOptions {
  timeout?: number;
  retries?: number;
  retryDelay?: number;
  useCache?: boolean;
  cacheTTL?: number;
}

export interface QueryResult<T = any> {
  data: T;
  executionTime: number;
  cached: boolean;
  query: string;
  parameters?: any[];
}

export interface DatabaseHealthStatus {
  status: 'healthy' | 'degraded' | 'unhealthy';
  connectionPool: {
    active: number;
    idle: number;
    total: number;
    waiting: number;
  };
  performance: {
    averageQueryTime: number;
    slowQueries: number;
    connectionErrors: number;
  };
  lastChecked: Date;
}

// Pagination interfaces
export interface PaginationOptions {
  page?: number;
  limit?: number;
  offset?: number;
  cursor?: string;
}

export interface PaginatedResult<T> {
  data: T[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasNext: boolean;
    hasPrev: boolean;
    nextCursor?: string;
    prevCursor?: string;
  };
}

// Keyset pagination for better performance
export interface KeysetPaginationOptions {
  limit: number;
  cursor?: {
    createdAt: Date;
    id: string;
  };
  orderBy: {
    field: string;
    direction: 'ASC' | 'DESC';
  };
}

export interface KeysetPaginatedResult<T> {
  data: T[];
  nextCursor?: {
    createdAt: Date;
    id: string;
  };
  hasMore: boolean;
}

// Filter interfaces
export interface BaseFilter {
  tenantId?: string;
  projectId?: string;
  environment?: 'sandbox' | 'production';
  status?: string;
  createdAt?: {
    from?: Date;
    to?: Date;
  };
  updatedAt?: {
    from?: Date;
    to?: Date;
  };
}

export interface SubscriberFilter extends BaseFilter {
  type?: 'email' | 'device' | 'web_push';
  tags?: string[];
  deviceInfo?: {
    platform?: string;
    browser?: string;
    os?: string;
  };
  lastActive?: {
    from?: Date;
    to?: Date;
  };
}

export interface CampaignFilter extends BaseFilter {
  channel?: 'web_push' | 'fcm' | 'email' | 'sms' | 'multi_channel';
  priority?: 'low' | 'normal' | 'high' | 'urgent';
  scheduledAt?: {
    from?: Date;
    to?: Date;
  };
  activatedAt?: {
    from?: Date;
    to?: Date;
  };
}

export interface CampaignEventFilter extends BaseFilter {
  campaignId?: string;
  subscriberId?: string;
  eventType?: 'sent' | 'delivered' | 'failed' | 'opened' | 'clicked' | 'bounced' | 'unsubscribed';
  isDelivered?: boolean;
  isOpened?: boolean;
  isClicked?: boolean;
  sentAt?: {
    from?: Date;
    to?: Date;
  };
  deliveredAt?: {
    from?: Date;
    to?: Date;
  };
}

// Analytics interfaces
export interface AnalyticsTimeRange {
  startDate: Date;
  endDate: Date;
  granularity?: 'hour' | 'day' | 'week' | 'month';
}

export interface SubscriberAnalytics {
  total: number;
  active: number;
  inactive: number;
  new: number;
  growth: {
    daily: number;
    weekly: number;
    monthly: number;
  };
  byType: {
    email: number;
    device: number;
    web_push: number;
  };
  byPlatform: Array<{
    platform: string;
    count: number;
    percentage: number;
  }>;
  byCountry: Array<{
    country: string;
    count: number;
    percentage: number;
  }>;
}

export interface CampaignAnalytics {
  total: number;
  sent: number;
  delivered: number;
  failed: number;
  opened: number;
  clicked: number;
  bounced: number;
  unsubscribed: number;
  rates: {
    delivery: number;
    open: number;
    click: number;
    bounce: number;
    unsubscribe: number;
  };
  byChannel: Array<{
    channel: string;
    sent: number;
    delivered: number;
    opened: number;
    clicked: number;
  }>;
  byTime: Array<{
    date: string;
    sent: number;
    delivered: number;
    opened: number;
    clicked: number;
  }>;
}

// Transaction interfaces
export interface TransactionOptions {
  isolationLevel?: 'READ_UNCOMMITTED' | 'READ_COMMITTED' | 'REPEATABLE_READ' | 'SERIALIZABLE';
  timeout?: number;
  retries?: number;
}

export interface TransactionResult<T = any> {
  success: boolean;
  data?: T;
  error?: string;
  duration: number;
  retries: number;
}

// Migration interfaces
export interface MigrationOptions {
  dryRun?: boolean;
  force?: boolean;
  rollback?: boolean;
  version?: string;
}

export interface MigrationResult {
  success: boolean;
  applied: string[];
  rolledBack: string[];
  errors: string[];
  duration: number;
}

// Index interfaces
export interface IndexDefinition {
  name: string;
  columns: string[];
  unique?: boolean;
  partial?: string;
  using?: 'btree' | 'hash' | 'gin' | 'gist' | 'spgist' | 'brin';
  where?: string;
}

export interface IndexHealth {
  name: string;
  size: number;
  usage: {
    scans: number;
    tuplesRead: number;
    tuplesFetched: number;
  };
  efficiency: number;
  lastUsed?: Date;
}

// Performance monitoring interfaces
export interface QueryPerformanceMetrics {
  query: string;
  averageTime: number;
  minTime: number;
  maxTime: number;
  totalExecutions: number;
  slowExecutions: number;
  cacheHitRate: number;
  lastExecuted: Date;
}

export interface DatabasePerformanceReport {
  overall: {
    averageQueryTime: number;
    slowQueries: number;
    cacheHitRate: number;
    connectionUtilization: number;
  };
  topSlowQueries: QueryPerformanceMetrics[];
  indexUsage: IndexHealth[];
  recommendations: string[];
  generatedAt: Date;
}
