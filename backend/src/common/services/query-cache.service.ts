import { Injectable, Logger } from '@nestjs/common';
import { RedisService } from '../../modules/redis/redis.service';

export interface CacheOptions {
  ttl?: number; // Time to live in seconds
  keyPrefix?: string;
  serialize?: boolean; // Whether to serialize/deserialize data
}

export interface CacheStats {
  hits: number;
  misses: number;
  sets: number;
  deletes: number;
  hitRate: number;
}

@Injectable()
export class QueryCacheService {
  private readonly logger = new Logger(QueryCacheService.name);
  private readonly stats: CacheStats = {
    hits: 0,
    misses: 0,
    sets: 0,
    deletes: 0,
    hitRate: 0,
  };
  
  private readonly defaultTTL = 300; // 5 minutes default
  private readonly keyPrefix = 'query_cache:';

  constructor(private readonly redisService: RedisService) {}

  /**
   * Generate cache key with prefix
   */
  private generateKey(key: string, keyPrefix?: string): string {
    const prefix = keyPrefix || this.keyPrefix;
    return `${prefix}${key}`;
  }

  /**
   * Get cached query result
   */
  async get<T>(key: string, options: CacheOptions = {}): Promise<T | null> {
    try {
      const cacheKey = this.generateKey(key, options.keyPrefix);
      const cached = await this.redisService.get(cacheKey);
      
      if (cached) {
        this.stats.hits++;
        this.updateHitRate();
        
        if (options.serialize !== false) {
          return JSON.parse(cached);
        }
        return cached as T;
      }
      
      this.stats.misses++;
      this.updateHitRate();
      return null;
    } catch (error) {
      this.logger.warn(`Cache get error for key ${key}: ${error instanceof Error ? error.message : String(error)}`);
      return null;
    }
  }

  /**
   * Set cached query result
   */
  async set<T>(
    key: string, 
    value: T, 
    options: CacheOptions = {}
  ): Promise<boolean> {
    try {
      const cacheKey = this.generateKey(key, options.keyPrefix);
      const ttl = options.ttl || this.defaultTTL;
      
      let serializedValue: string;
      if (options.serialize !== false) {
        serializedValue = JSON.stringify(value);
      } else {
        serializedValue = value as string;
      }
      
      await this.redisService.setex(cacheKey, ttl, serializedValue);
      this.stats.sets++;
      
      this.logger.debug(`Cached query result for key: ${key} (TTL: ${ttl}s)`);
      return true;
    } catch (error) {
      this.logger.warn(`Cache set error for key ${key}: ${error instanceof Error ? error.message : String(error)}`);
      return false;
    }
  }

  /**
   * Delete cached query result
   */
  async delete(key: string, keyPrefix?: string): Promise<boolean> {
    try {
      const cacheKey = this.generateKey(key, keyPrefix);
      await this.redisService.del(cacheKey);
      this.stats.deletes++;
      
      this.logger.debug(`Deleted cache for key: ${key}`);
      return true;
    } catch (error) {
      this.logger.warn(`Cache delete error for key ${key}: ${error instanceof Error ? error.message : String(error)}`);
      return false;
    }
  }

  /**
   * Delete multiple cached query results by pattern
   */
  async deletePattern(pattern: string, keyPrefix?: string): Promise<number> {
    try {
      const searchPattern = this.generateKey(pattern, keyPrefix);
      const keys = await this.redisService.keys(searchPattern);
      
      if (keys.length === 0) {
        return 0;
      }
      
      for (const key of keys) {
        await this.redisService.del(key);
      }
      this.stats.deletes += keys.length;
      
      this.logger.debug(`Deleted ${keys.length} cache entries matching pattern: ${pattern}`);
      return keys.length;
    } catch (error) {
      this.logger.warn(`Cache delete pattern error for pattern ${pattern}: ${error instanceof Error ? error.message : String(error)}`);
      return 0;
    }
  }

  /**
   * Cache query result with automatic key generation
   */
  async cacheQuery<T>(
    queryKey: string,
    queryFn: () => Promise<T>,
    options: CacheOptions = {}
  ): Promise<T> {
    // Try to get from cache first
    const cached = await this.get<T>(queryKey, options);
    if (cached !== null) {
      this.logger.debug(`Cache hit for query: ${queryKey}`);
      return cached;
    }

    // Execute query and cache result
    this.logger.debug(`Cache miss for query: ${queryKey}, executing...`);
    const result = await queryFn();
    
    // Cache the result asynchronously (don't wait)
    this.set(queryKey, result, options).catch(error => {
      this.logger.warn(`Failed to cache query result for ${queryKey}: ${error.message}`);
    });
    
    return result;
  }

  /**
   * Cache query result with tenant/project context
   */
  async cacheTenantQuery<T>(
    tenantId: string,
    projectId: string,
    queryName: string,
    queryFn: () => Promise<T>,
    options: CacheOptions = {}
  ): Promise<T> {
    const queryKey = `tenant:${tenantId}:project:${projectId}:${queryName}`;
    return this.cacheQuery(queryKey, queryFn, options);
  }

  /**
   * Cache query result with environment context
   */
  async cacheEnvironmentQuery<T>(
    tenantId: string,
    projectId: string,
    environment: string,
    queryName: string,
    queryFn: () => Promise<T>,
    options: CacheOptions = {}
  ): Promise<T> {
    const queryKey = `tenant:${tenantId}:project:${projectId}:env:${environment}:${queryName}`;
    return this.cacheQuery(queryKey, queryFn, options);
  }

  /**
   * Invalidate cache for specific tenant
   */
  async invalidateTenantCache(tenantId: string): Promise<number> {
    return this.deletePattern(`tenant:${tenantId}:*`);
  }

  /**
   * Invalidate cache for specific project
   */
  async invalidateProjectCache(tenantId: string, projectId: string): Promise<number> {
    return this.deletePattern(`tenant:${tenantId}:project:${projectId}:*`);
  }

  /**
   * Invalidate cache for specific environment
   */
  async invalidateEnvironmentCache(
    tenantId: string, 
    projectId: string, 
    environment: string
  ): Promise<number> {
    return this.deletePattern(`tenant:${tenantId}:project:${projectId}:env:${environment}:*`);
  }

  /**
   * Clear all query cache
   */
  async clearAll(): Promise<boolean> {
    try {
      const keys = await this.redisService.keys(`${this.keyPrefix}*`);
      if (keys.length > 0) {
        for (const key of keys) {
          await this.redisService.del(key);
        }
        this.stats.deletes += keys.length;
      }
      
      this.logger.log(`Cleared all query cache (${keys.length} entries)`);
      return true;
    } catch (error) {
      this.logger.error(`Failed to clear query cache: ${error instanceof Error ? error.message : String(error)}`);
      return false;
    }
  }

  /**
   * Get cache statistics
   */
  getStats(): CacheStats {
    return { ...this.stats };
  }

  /**
   * Reset cache statistics
   */
  resetStats(): void {
    this.stats.hits = 0;
    this.stats.misses = 0;
    this.stats.sets = 0;
    this.stats.deletes = 0;
    this.stats.hitRate = 0;
  }

  /**
   * Update hit rate calculation
   */
  private updateHitRate(): void {
    const total = this.stats.hits + this.stats.misses;
    this.stats.hitRate = total > 0 ? (this.stats.hits / total) * 100 : 0;
  }

  /**
   * Get cache health status
   */
  getHealthStatus(): {
    status: 'healthy' | 'degraded' | 'unhealthy';
    stats: CacheStats;
    hitRate: number;
    totalOperations: number;
  } {
    const totalOps = this.stats.hits + this.stats.misses + this.stats.sets + this.stats.deletes;
    const hitRate = this.stats.hitRate;
    
    let status: 'healthy' | 'degraded' | 'unhealthy';
    if (hitRate >= 70) {
      status = 'healthy';
    } else if (hitRate >= 40) {
      status = 'degraded';
    } else {
      status = 'unhealthy';
    }
    
    return {
      status,
      stats: this.getStats(),
      hitRate,
      totalOperations: totalOps,
    };
  }

  /**
   * Warm up cache with common queries
   */
  async warmUpCache(queries: Array<{
    key: string;
    queryFn: () => Promise<any>;
    options?: CacheOptions;
  }>): Promise<void> {
    this.logger.log(`Warming up cache with ${queries.length} queries...`);
    
    const warmUpPromises = queries.map(async ({ key, queryFn, options }) => {
      try {
        await this.cacheQuery(key, queryFn, options);
      } catch (error) {
        this.logger.warn(`Failed to warm up cache for key ${key}: ${error instanceof Error ? error.message : String(error)}`);
      }
    });
    
    await Promise.allSettled(warmUpPromises);
    this.logger.log('Cache warm-up completed');
  }
}
