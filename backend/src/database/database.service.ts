import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import { DataSource, QueryRunner } from 'typeorm';
import { ConfigService } from '../config/config.service';

export interface ConnectionPoolStats {
  totalConnections: number;
  activeConnections: number;
  idleConnections: number;
  waitingConnections: number;
  maxConnections: number;
  minConnections: number;
  connectionTimeout: number;
  idleTimeout: number;
  acquireTimeout: number;
  poolSize: number;
  poolUsage: number;
  poolHealth: 'healthy' | 'warning' | 'critical';
  lastHealthCheck: Date;
  uptime: number;
  totalQueries: number;
  slowQueries: number;
  failedQueries: number;
  avgQueryTime: number;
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

@Injectable()
export class DatabaseService implements OnModuleDestroy {
  private readonly logger = new Logger(DatabaseService.name);
  private readonly stats = {
    totalQueries: 0,
    slowQueries: 0,
    failedQueries: 0,
    queryTimes: [] as number[],
    startTime: Date.now(),
  };

  private healthCheckInterval?: NodeJS.Timeout;
  private readonly maxQueryTime = 5000; // 5 seconds
  private readonly maxPoolUsage = 0.8; // 80% threshold
  private readonly criticalPoolUsage = 0.95; // 95% threshold

  constructor(
    private readonly dataSource: DataSource,
    private readonly configService: ConfigService,
  ) {
    this.setupQueryMonitoring();
    this.startHealthMonitoring();
    this.logger.log(
      'Database service initialized with enhanced connection pooling',
    );
  }

  /**
   * Get comprehensive connection pool statistics
   */
  async getConnectionPoolStats(): Promise<ConnectionPoolStats> {
    try {
      const pool = (this.dataSource.driver as any).pool;
      if (!pool) {
        return this.getDefaultStats();
      }

      const poolStats = await this.getPoolStats(pool);
      const health = this.calculatePoolHealth(poolStats);

      return {
        totalConnections: poolStats.totalConnections || 0,
        activeConnections: poolStats.activeConnections || 0,
        idleConnections: poolStats.idleConnections || 0,
        waitingConnections: poolStats.waitingConnections || 0,
        maxConnections: poolStats.maxConnections || 20,
        minConnections: poolStats.minConnections || 1,
        connectionTimeout: poolStats.connectionTimeout || 30000,
        idleTimeout: poolStats.idleTimeout || 60000,
        acquireTimeout: poolStats.acquireTimeout || 30000,
        poolSize: poolStats.poolSize || 0,
        poolUsage: poolStats.poolUsage || 0,
        poolHealth: health,
        lastHealthCheck: new Date(),
        uptime: Date.now() - this.stats.startTime,
        totalQueries: this.stats.totalQueries,
        slowQueries: this.stats.slowQueries,
        failedQueries: this.stats.failedQueries,
        avgQueryTime: this.calculateAverageQueryTime(),
      };
    } catch (error) {
      this.logger.error('Failed to get connection pool stats:', error);
      return this.getDefaultStats();
    }
  }

  /**
   * Get optimized connection pool configuration for multi-tenant environment
   */
  getConnectionPoolConfig(): ConnectionPoolConfig {
    const isProduction = this.configService.isProduction;
    const isDevelopment = this.configService.isDevelopment;

    // Base configuration
    const baseConfig: ConnectionPoolConfig = {
      max: 50, // Increased for 50+ tenants
      min: 5, // Minimum connections to maintain
      acquireTimeoutMillis: 30000, // 30 seconds
      idleTimeoutMillis: 60000, // 1 minute
      connectionTimeoutMillis: 30000, // 30 seconds
      reapIntervalMillis: 1000, // 1 second
      createTimeoutMillis: 30000, // 30 seconds
      destroyTimeoutMillis: 5000, // 5 seconds
      maxQueryExecutionTime: 60000, // 1 minute
      statementTimeout: 60000, // 1 minute
      queryTimeout: 60000, // 1 minute
    };

    // Environment-specific adjustments
    if (isProduction) {
      return {
        ...baseConfig,
        max: 100, // Higher for production
        min: 10, // More minimum connections
        acquireTimeoutMillis: 60000, // Longer timeout for production
        idleTimeoutMillis: 300000, // 5 minutes idle timeout
      };
    } else if (isDevelopment) {
      return {
        ...baseConfig,
        max: 20, // Lower for development
        min: 2, // Fewer minimum connections
        acquireTimeoutMillis: 15000, // Shorter timeout for development
        idleTimeoutMillis: 30000, // 30 seconds idle timeout
      };
    }

    return baseConfig;
  }

  /**
   * Execute a query with connection pool monitoring
   */
  async executeQuery<T>(
    queryFn: (queryRunner: QueryRunner) => Promise<T>,
    options?: {
      timeout?: number;
      retries?: number;
      retryDelay?: number;
    },
  ): Promise<T> {
    const startTime = Date.now();
    const timeout = options?.timeout || 30000;
    const maxRetries = options?.retries || 3;
    const retryDelay = options?.retryDelay || 1000;

    let lastError: Error;

    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      const queryRunner = this.dataSource.createQueryRunner();

      try {
        // Check pool health before executing
        const poolStats = await this.getConnectionPoolStats();
        if (poolStats.poolHealth === 'critical') {
          throw new Error('Connection pool is in critical state');
        }

        // Execute query with timeout
        const result = await Promise.race([
          queryFn(queryRunner),
          new Promise<never>((_, reject) =>
            setTimeout(() => reject(new Error('Query timeout')), timeout),
          ),
        ]);

        // Record successful query
        const queryTime = Date.now() - startTime;
        this.recordQuery(queryTime, false);

        return result;
      } catch (error) {
        lastError = error as Error;
        this.recordQuery(Date.now() - startTime, true);

        this.logger.warn(`Query attempt ${attempt} failed: ${error.message}`);

        if (attempt < maxRetries) {
          await new Promise((resolve) =>
            setTimeout(resolve, retryDelay * attempt),
          );
        }
      } finally {
        await queryRunner.release();
      }
    }

    throw lastError!;
  }

  /**
   * Get a connection from the pool with monitoring
   */
  async getConnection(): Promise<QueryRunner> {
    const startTime = Date.now();

    try {
      const queryRunner = this.dataSource.createQueryRunner();
      const acquireTime = Date.now() - startTime;

      if (acquireTime > 1000) {
        this.logger.warn(`Slow connection acquisition: ${acquireTime}ms`);
      }

      return queryRunner;
    } catch (error) {
      this.logger.error('Failed to acquire connection:', error);
      throw error;
    }
  }

  /**
   * Release a connection back to the pool
   */
  async releaseConnection(queryRunner: QueryRunner): Promise<void> {
    try {
      await queryRunner.release();
    } catch (error) {
      this.logger.error('Failed to release connection:', error);
    }
  }

  /**
   * Check if the database is healthy
   */
  async healthCheck(): Promise<{
    status: 'healthy' | 'unhealthy';
    details: string;
    poolStats?: ConnectionPoolStats;
  }> {
    try {
      const queryRunner = this.dataSource.createQueryRunner();

      // Test basic connectivity
      await queryRunner.query('SELECT 1');
      await queryRunner.release();

      // Get pool statistics
      const poolStats = await this.getConnectionPoolStats();

      if (poolStats.poolHealth === 'critical') {
        return {
          status: 'unhealthy',
          details: 'Connection pool is in critical state',
          poolStats,
        };
      }

      return {
        status: 'healthy',
        details: 'Database connection pool is healthy',
        poolStats,
      };
    } catch (error) {
      this.logger.error('Database health check failed:', error);
      return {
        status: 'unhealthy',
        details: `Database health check failed: ${error.message}`,
      };
    }
  }

  /**
   * Get connection pool recommendations
   */
  getPoolRecommendations(): {
    current: ConnectionPoolStats;
    recommendations: string[];
    warnings: string[];
  } {
    const recommendations: string[] = [];
    const warnings: string[] = [];

    // This would be populated with actual stats
    // For now, return basic recommendations
    recommendations.push('Monitor pool usage during peak hours');
    recommendations.push(
      'Consider increasing max connections if pool usage > 80%',
    );
    recommendations.push('Implement query optimization for slow queries');

    return {
      current: this.getDefaultStats(),
      recommendations,
      warnings,
    };
  }

  /**
   * Setup query monitoring
   */
  private setupQueryMonitoring(): void {
    // Monitor query execution times
    const originalQuery = this.dataSource.query.bind(this.dataSource);

    this.dataSource.query = async (...args: any[]) => {
      const startTime = Date.now();

      try {
        const result = await originalQuery(...args);
        const queryTime = Date.now() - startTime;
        this.recordQuery(queryTime, false);

        if (queryTime > this.maxQueryTime) {
          this.logger.warn(`Slow query detected: ${queryTime}ms`);
        }

        return result;
      } catch (error) {
        const queryTime = Date.now() - startTime;
        this.recordQuery(queryTime, true);
        throw error;
      }
    };
  }

  /**
   * Start health monitoring
   */
  private startHealthMonitoring(): void {
    this.healthCheckInterval = setInterval(async () => {
      try {
        const health = await this.healthCheck();
        const poolStats = await this.getConnectionPoolStats();

        if (health.status === 'unhealthy') {
          this.logger.error(`Database health check failed: ${health.details}`);
        }

        // Log pool statistics periodically
        if (poolStats.poolUsage > this.maxPoolUsage) {
          this.logger.warn(
            `High pool usage: ${(poolStats.poolUsage * 100).toFixed(1)}%`,
          );
        }

        if (poolStats.poolUsage > this.criticalPoolUsage) {
          this.logger.error(
            `Critical pool usage: ${(poolStats.poolUsage * 100).toFixed(1)}%`,
          );
        }
      } catch (error) {
        this.logger.error('Health monitoring failed:', error);
      }
    }, 30000); // Check every 30 seconds
  }

  /**
   * Get pool statistics from the underlying pool
   */
  private async getPoolStats(pool: any): Promise<Partial<ConnectionPoolStats>> {
    try {
      return {
        totalConnections: pool.totalCount || 0,
        activeConnections: pool.using || 0,
        idleConnections: pool.idle || 0,
        waitingConnections: pool.waiting || 0,
        maxConnections: pool.options.max || 20,
        minConnections: pool.options.min || 1,
        connectionTimeout: pool.options.connectionTimeoutMillis || 30000,
        idleTimeout: pool.options.idleTimeoutMillis || 60000,
        acquireTimeout: pool.options.acquireTimeoutMillis || 30000,
        poolSize: pool.totalCount || 0,
        poolUsage:
          pool.totalCount > 0 ? (pool.using || 0) / pool.totalCount : 0,
      };
    } catch (error) {
      this.logger.error('Failed to get pool stats:', error);
      return {};
    }
  }

  /**
   * Calculate pool health based on usage
   */
  private calculatePoolHealth(
    stats: Partial<ConnectionPoolStats>,
  ): 'healthy' | 'warning' | 'critical' {
    const usage = stats.poolUsage || 0;

    if (usage > this.criticalPoolUsage) {
      return 'critical';
    } else if (usage > this.maxPoolUsage) {
      return 'warning';
    }

    return 'healthy';
  }

  /**
   * Record query statistics
   */
  private recordQuery(queryTime: number, failed: boolean): void {
    this.stats.totalQueries++;

    if (failed) {
      this.stats.failedQueries++;
    }

    if (queryTime > this.maxQueryTime) {
      this.stats.slowQueries++;
    }

    this.stats.queryTimes.push(queryTime);

    // Keep only last 1000 query times for average calculation
    if (this.stats.queryTimes.length > 1000) {
      this.stats.queryTimes.shift();
    }
  }

  /**
   * Calculate average query time
   */
  private calculateAverageQueryTime(): number {
    if (this.stats.queryTimes.length === 0) {
      return 0;
    }

    const sum = this.stats.queryTimes.reduce((acc, time) => acc + time, 0);
    return Math.round(sum / this.stats.queryTimes.length);
  }

  /**
   * Get default statistics
   */
  private getDefaultStats(): ConnectionPoolStats {
    return {
      totalConnections: 0,
      activeConnections: 0,
      idleConnections: 0,
      waitingConnections: 0,
      maxConnections: 20,
      minConnections: 1,
      connectionTimeout: 30000,
      idleTimeout: 60000,
      acquireTimeout: 30000,
      poolSize: 0,
      poolUsage: 0,
      poolHealth: 'healthy',
      lastHealthCheck: new Date(),
      uptime: Date.now() - this.stats.startTime,
      totalQueries: this.stats.totalQueries,
      slowQueries: this.stats.slowQueries,
      failedQueries: this.stats.failedQueries,
      avgQueryTime: this.calculateAverageQueryTime(),
    };
  }

  /**
   * Cleanup on module destroy
   */
  async onModuleDestroy(): Promise<void> {
    if (this.healthCheckInterval) {
      clearInterval(this.healthCheckInterval);
    }

    this.logger.log('Database service destroyed');
  }
}
