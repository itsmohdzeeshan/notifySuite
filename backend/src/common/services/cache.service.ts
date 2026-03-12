import { Injectable, Logger } from '@nestjs/common';
import { RedisService } from '../../modules/redis/redis.service';

export interface CacheOptions {
  ttl?: number; // Time to live in seconds
  compress?: boolean; // Whether to compress large values
  tags?: string[]; // Tags for cache invalidation
  namespace?: string; // Namespace for key organization
}

export interface CacheStats {
  hits: number;
  misses: number;
  hitRate: number;
  totalKeys: number;
  memoryUsage: string;
  averageKeySize: number;
}

@Injectable()
export class CacheService {
  private readonly logger = new Logger(CacheService.name);
  private readonly stats = {
    hits: 0,
    misses: 0,
  };
  private readonly defaultTTL = 300; // 5 minutes
  private readonly maxKeySize = 1024 * 1024; // 1MB
  private readonly compressionThreshold = 1024; // 1KB

  constructor(private readonly redisService: RedisService) {}

  /**
   * Get value from cache with statistics tracking
   */
  async get<T>(key: string, options: CacheOptions = {}): Promise<T | null> {
    try {
      const fullKey = this.buildKey(key, options.namespace);
      const value = await this.redisService.get(fullKey);
      
      if (value !== null) {
        this.stats.hits++;
        this.logger.debug(`Cache hit for key: ${fullKey}`);
        return this.deserializeValue<T>(value, options.compress);
      } else {
        this.stats.misses++;
        this.logger.debug(`Cache miss for key: ${fullKey}`);
        return null;
      }
    } catch (error) {
      this.logger.error(`Cache get error for key ${key}:`, error.message);
      return null;
    }
  }

  /**
   * Set value in cache with options
   */
  async set<T>(
    key: string, 
    value: T, 
    options: CacheOptions = {}
  ): Promise<boolean> {
    try {
      const fullKey = this.buildKey(key, options.namespace);
      const serializedValue = this.serializeValue(value, options.compress);
      
      // Check value size
      if (serializedValue.length > this.maxKeySize) {
        this.logger.warn(`Value too large for cache: ${fullKey} (${serializedValue.length} bytes)`);
        return false;
      }

      const ttl = options.ttl || this.defaultTTL;
      await this.redisService.setex(fullKey, ttl, serializedValue);
      
      // Store tags for invalidation
      if (options.tags && options.tags.length > 0) {
        await this.storeTags(fullKey, options.tags);
      }

      this.logger.debug(`Cache set for key: ${fullKey} (TTL: ${ttl}s)`);
      return true;
    } catch (error) {
      this.logger.error(`Cache set error for key ${key}:`, error.message);
      return false;
    }
  }

  /**
   * Get or set pattern with automatic cache population
   */
  async getOrSet<T>(
    key: string,
    factory: () => Promise<T>,
    options: CacheOptions = {}
  ): Promise<T> {
    const cached = await this.get<T>(key, options);
    if (cached !== null) {
      return cached;
    }

    const value = await factory();
    await this.set(key, value, options);
    return value;
  }

  /**
   * Delete single key
   */
  async delete(key: string, namespace?: string): Promise<boolean> {
    try {
      const fullKey = this.buildKey(key, namespace);
      await this.redisService.del(fullKey);
      this.logger.debug(`Cache delete for key: ${fullKey}`);
      return true;
    } catch (error) {
      this.logger.error(`Cache delete error for key ${key}:`, error.message);
      return false;
    }
  }

  /**
   * Delete multiple keys by pattern
   */
  async deletePattern(pattern: string, namespace?: string): Promise<number> {
    try {
      const fullPattern = this.buildKey(pattern, namespace);
      const keys = await this.redisService.keys(fullPattern);
      
      if (keys.length === 0) {
        return 0;
      }

      // Delete in batches to avoid blocking Redis
      const batchSize = 100;
      let deleted = 0;
      
      for (let i = 0; i < keys.length; i += batchSize) {
        const batch = keys.slice(i, i + batchSize);
        await Promise.all(batch.map(key => this.redisService.del(key)));
        deleted += batch.length;
      }

      this.logger.log(`Cache delete pattern: ${fullPattern} (${deleted} keys deleted)`);
      return deleted;
    } catch (error) {
      this.logger.error(`Cache delete pattern error for ${pattern}:`, error.message);
      return 0;
    }
  }

  /**
   * Invalidate cache by tags
   */
  async invalidateByTags(tags: string[]): Promise<number> {
    try {
      let totalDeleted = 0;
      
      for (const tag of tags) {
        const tagKey = `tag:${tag}`;
        const keys = await this.redisService.smembers(tagKey);
        
        if (keys.length > 0) {
          await Promise.all(keys.map(key => this.redisService.del(key)));
          await this.redisService.del(tagKey);
          totalDeleted += keys.length;
        }
      }

      this.logger.log(`Cache invalidated by tags: ${tags.join(', ')} (${totalDeleted} keys deleted)`);
      return totalDeleted;
    } catch (error) {
      this.logger.error(`Cache invalidate by tags error:`, error.message);
      return 0;
    }
  }

  /**
   * Clear all cache
   */
  async clear(): Promise<boolean> {
    try {
      await this.redisService.flushdb();
      this.logger.log('Cache cleared');
      return true;
    } catch (error) {
      this.logger.error('Cache clear error:', error.message);
      return false;
    }
  }

  /**
   * Get cache statistics
   */
  async getStats(): Promise<CacheStats> {
    try {
      const total = this.stats.hits + this.stats.misses;
      const hitRate = total > 0 ? (this.stats.hits / total) * 100 : 0;
      
      const memoryInfo = await this.redisService.getMemoryUsage();
      const totalKeys = await this.redisService.getTotalKeys();
      
      return {
        hits: this.stats.hits,
        misses: this.stats.misses,
        hitRate: Math.round(hitRate * 100) / 100,
        totalKeys,
        memoryUsage: memoryInfo.usedMemoryHuman,
        averageKeySize: 0, // Would need to calculate this
      };
    } catch (error) {
      this.logger.error('Cache stats error:', error.message);
      return {
        hits: this.stats.hits,
        misses: this.stats.misses,
        hitRate: 0,
        totalKeys: 0,
        memoryUsage: 'Unknown',
        averageKeySize: 0,
      };
    }
  }

  /**
   * Build full cache key with namespace
   */
  private buildKey(key: string, namespace?: string): string {
    if (namespace) {
      return `${namespace}:${key}`;
    }
    return key;
  }

  /**
   * Serialize value with optional compression
   */
  private serializeValue<T>(value: T, compress?: boolean): string {
    const serialized = JSON.stringify(value);
    
    if (compress && serialized.length > this.compressionThreshold) {
      // In a real implementation, you'd use zlib or similar
      // For now, just return the serialized value
      return `compressed:${serialized}`;
    }
    
    return serialized;
  }

  /**
   * Deserialize value with optional decompression
   */
  private deserializeValue<T>(value: string, compress?: boolean): T {
    if (compress && value.startsWith('compressed:')) {
      // In a real implementation, you'd decompress here
      const decompressed = value.substring(11);
      return JSON.parse(decompressed);
    }
    
    return JSON.parse(value);
  }

  /**
   * Store tags for cache invalidation
   */
  private async storeTags(key: string, tags: string[]): Promise<void> {
    for (const tag of tags) {
      const tagKey = `tag:${tag}`;
      await this.redisService.sadd(tagKey, key);
      await this.redisService.expire(tagKey, 86400); // 24 hours
    }
  }
}
