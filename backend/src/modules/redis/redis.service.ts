import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Redis from 'ioredis';

@Injectable()
export class RedisService implements OnModuleDestroy {
  private readonly logger = new Logger(RedisService.name);
  private readonly redis: Redis;
  private readonly tenantQueuePrefix = 'tenant_queue:';

  constructor(private configService: ConfigService) {
    this.redis = new Redis({
      host: this.configService.get('redis.host', 'localhost'),
      port: this.configService.get('redis.port', 6379),
      password: this.configService.get('redis.password'),
      db: this.configService.get('redis.db', 0),
      // Digital Ocean Managed Redis requires TLS
      ...(this.configService.get('redis.ssl', false) || this.configService.get('redis.tls', false) ? {
        tls: { 
          rejectUnauthorized: false,
          servername: this.configService.get('redis.host', 'localhost')
        },
      } : {}),
      // Connection settings for stability
      enableReadyCheck: this.configService.get('redis.enableReadyCheck', true),
      lazyConnect: false, // Connect immediately for better error handling
      keepAlive: 30000, // 30 seconds
      family: 4,
      // Connection timeouts
      connectTimeout: 10000,
      commandTimeout: 5000,
      // Disable auto-pipelining to reduce CPU
      enableAutoPipelining: false,
      // Enable offline queue for better reliability
      enableOfflineQueue: true,
    });

    this.redis.on('connect', () => {
      this.logger.log('Redis connected successfully');
    });

    this.redis.on('error', (error) => {
      this.logger.error('Redis connection error:', error);
    });

    this.redis.on('close', () => {
      this.logger.warn('Redis connection closed');
    });
  }

  /**
   * Get value from Redis
   */
  async get(key: string): Promise<string | null> {
    try {
      return await this.redis.get(key);
    } catch (error) {
      this.logger.error(`Redis get error for key ${key}:`, error);
      return null;
    }
  }

  /**
   * Set value in Redis with expiration
   */
  async setex(key: string, seconds: number, value: string): Promise<void> {
    try {
      await this.redis.setex(key, seconds, value);
    } catch (error) {
      this.logger.error(`Redis setex error for key ${key}:`, error);
    }
  }

  /**
   * Set value in Redis
   */
  async set(key: string, value: string): Promise<void> {
    try {
      await this.redis.set(key, value);
    } catch (error) {
      this.logger.error(`Redis set error for key ${key}:`, error);
    }
  }

  async mget(...keys: string[]): Promise<(string | null)[]> {
    try {
      return await this.redis.mget(...keys);
    } catch (error) {
      this.logger.error(`Redis mget error for keys [${keys.join(', ')}]:`, error);
      // return an array of nulls so callers can fall back cleanly
      return keys.map(() => null);
    }
  }

  /**
   * Delete key from Redis
   */
  async del(key: string): Promise<void> {
    try {
      await this.redis.del(key);
    } catch (error) {
      this.logger.error(`Redis del error for key ${key}:`, error);
    }
  }

  /**
   * Check if key exists in Redis
   */
  async exists(key: string): Promise<boolean> {
    try {
      const result = await this.redis.exists(key);
      return result === 1;
    } catch (error) {
      this.logger.error(`Redis exists error for key ${key}:`, error);
      return false;
    }
  }

  /**
   * Get Redis client instance
   */
  getClient(): Redis {
    return this.redis;
  }

  /**
   * Check if tenant queue exists
   */
  async tenantQueueExists(tenantId: string): Promise<boolean> {
    const redisKey = `${this.tenantQueuePrefix}${tenantId}`;
    const exists = await this.redis.exists(redisKey);
    return exists === 1;
  }

  /**
   * Create tenant queue record
   */
  async createTenantQueue(tenantId: string, queueName: string): Promise<void> {
    const redisKey = `${this.tenantQueuePrefix}${tenantId}`;

    await this.redis.hset(redisKey, {
      queueName,
      createdAt: Date.now().toString(),
      lastAccessed: Date.now().toString(),
      jobCount: '0',
    });

    // Set expiration for cleanup (7 days)
    await this.redis.expire(redisKey, 7 * 24 * 60 * 60);

    this.logger.log(`Created tenant queue record for tenant ${tenantId}`);
  }

  /**
   * Update tenant queue last accessed time
   */
  async updateTenantQueueLastAccessed(tenantId: string): Promise<void> {
    const redisKey = `${this.tenantQueuePrefix}${tenantId}`;
    await this.redis.hset(redisKey, 'lastAccessed', Date.now().toString());
  }

  /**
   * Update tenant queue job count
   */
  async updateTenantQueueJobCount(
    tenantId: string,
    increment: number = 1,
  ): Promise<void> {
    const redisKey = `${this.tenantQueuePrefix}${tenantId}`;
    await this.redis.hincrby(redisKey, 'jobCount', increment);
    await this.redis.hset(redisKey, 'lastAccessed', Date.now().toString());
  }

  /**
   * Get tenant queue information
   */
  async getTenantQueueInfo(tenantId: string): Promise<{
    queueName: string;
    createdAt: number;
    lastAccessed: number;
    jobCount: number;
  } | null> {
    const redisKey = `${this.tenantQueuePrefix}${tenantId}`;
    const info = await this.redis.hgetall(redisKey);

    if (!info.queueName) {
      return null;
    }

    return {
      queueName: info.queueName,
      createdAt: parseInt(info.createdAt || '0'),
      lastAccessed: parseInt(info.lastAccessed || '0'),
      jobCount: parseInt(info.jobCount || '0'),
    };
  }

  /**
   * Get all tenant queue IDs
   */
  async getAllTenantQueueIds(): Promise<string[]> {
    try {
      const keys = await this.redis.keys(`${this.tenantQueuePrefix}*`);
      return keys.map((key) => key.replace(this.tenantQueuePrefix, ''));
    } catch (error) {
      this.logger.error('Failed to get tenant queue IDs:', error.message);
      return [];
    }
  }

  /**
   * Get total number of tenant queues
   */
  async getTotalTenantQueues(): Promise<number> {
    const keys = await this.redis.keys(`${this.tenantQueuePrefix}*`);
    return keys.length;
  }

  /**
   * Delete tenant queue record
   */
  async deleteTenantQueue(tenantId: string): Promise<void> {
    const redisKey = `${this.tenantQueuePrefix}${tenantId}`;
    await this.redis.del(redisKey);
    this.logger.log(`Deleted tenant queue record for tenant ${tenantId}`);
  }

  /**
   * Get inactive tenant queues (not accessed in specified hours)
   */
  async getInactiveTenantQueues(
    hoursThreshold: number = 24,
  ): Promise<string[]> {
    const tenantIds = await this.getAllTenantQueueIds();
    const inactiveTenants: string[] = [];

    for (const tenantId of tenantIds) {
      const info = await this.getTenantQueueInfo(tenantId);
      if (info) {
        const hoursSinceLastAccess =
          (Date.now() - info.lastAccessed) / (1000 * 60 * 60);
        if (hoursSinceLastAccess > hoursThreshold) {
          inactiveTenants.push(tenantId);
        }
      }
    }

    return inactiveTenants;
  }

  /**
   * Clean up inactive tenant queues
   */
  async cleanupInactiveTenantQueues(
    hoursThreshold: number = 24,
    keepMinimum: number = 5,
  ): Promise<number> {
    const totalQueues = await this.getTotalTenantQueues();
    const inactiveQueues = await this.getInactiveTenantQueues(hoursThreshold);

    if (inactiveQueues.length === 0 || totalQueues <= keepMinimum) {
      return 0;
    }

    const toRemove = inactiveQueues.slice(
      0,
      Math.min(inactiveQueues.length, totalQueues - keepMinimum),
    );

    for (const tenantId of toRemove) {
      await this.deleteTenantQueue(tenantId);
    }

    this.logger.log(`Cleaned up ${toRemove.length} inactive tenant queues`);
    return toRemove.length;
  }

  /**
   * Get Redis memory usage
   */
  async getMemoryUsage(): Promise<{
    usedMemory: string;
    usedMemoryHuman: string;
    usedMemoryPeak: string;
    usedMemoryPeakHuman: string;
  }> {
    const info = await this.redis.info('memory');
    const lines = info.split('\r\n');

    const memoryInfo: any = {};
    for (const line of lines) {
      if (line.includes(':')) {
        const [key, value] = line.split(':');
        memoryInfo[key] = value;
      }
    }

    return {
      usedMemory: memoryInfo.used_memory || '0',
      usedMemoryHuman: memoryInfo.used_memory_human || '0B',
      usedMemoryPeak: memoryInfo.used_memory_peak || '0',
      usedMemoryPeakHuman: memoryInfo.used_memory_peak_human || '0B',
    };
  }

  /**
   * Get total number of keys in Redis
   */
  async getTotalKeys(): Promise<number> {
    try {
      const info = await this.redis.info('keyspace');
      const lines = info.split('\r\n');
      
      let totalKeys = 0;
      for (const line of lines) {
        if (line.includes('keys=')) {
          const match = line.match(/keys=(\d+)/);
          if (match) {
            totalKeys += parseInt(match[1], 10);
          }
        }
      }
      
      return totalKeys;
    } catch (error) {
      this.logger.error('Error getting total keys:', error.message);
      return 0;
    }
  }

  /**
   * Get keys by pattern
   */
  async keys(pattern: string): Promise<string[]> {
    try {
      return await this.redis.keys(pattern);
    } catch (error) {
      this.logger.error(`Error getting keys with pattern ${pattern}:`, error.message);
      return [];
    }
  }

  /**
   * Add member to set
   */
  async sadd(key: string, ...members: string[]): Promise<number> {
    try {
      return await this.redis.sadd(key, ...members);
    } catch (error) {
      this.logger.error(`Error adding to set ${key}:`, error.message);
      return 0;
    }
  }

  /**
   * Get all members of set
   */
  async smembers(key: string): Promise<string[]> {
    try {
      return await this.redis.smembers(key);
    } catch (error) {
      this.logger.error(`Error getting set members ${key}:`, error.message);
      return [];
    }
  }

  /**
   * Set expiration for key
   */
  async expire(key: string, seconds: number): Promise<boolean> {
    try {
      const result = await this.redis.expire(key, seconds);
      return result === 1;
    } catch (error) {
      this.logger.error(`Error setting expiration for ${key}:`, error.message);
      return false;
    }
  }

  /**
   * Flush database
   */
  async flushdb(): Promise<void> {
    try {
      await this.redis.flushdb();
      this.logger.log('Redis database flushed');
    } catch (error) {
      this.logger.error('Error flushing database:', error.message);
      throw error;
    }
  }

  /**
   * Health check for Redis
   */
  async healthCheck(): Promise<{ status: 'ok' | 'error'; message: string }> {
    try {
      const pong = await this.redis.ping();
      if (pong === 'PONG') {
        return { status: 'ok', message: 'Redis is healthy' };
      } else {
        return { status: 'error', message: 'Redis ping failed' };
      }
    } catch (error) {
      return {
        status: 'error',
        message: `Redis health check failed: ${error.message}`,
      };
    }
  }

  /**
   * Get Redis statistics
   */
  async getStats(): Promise<{
    totalTenantQueues: number;
    memoryUsage: any;
    health: any;
  }> {
    const [totalTenantQueues, memoryUsage, health] = await Promise.all([
      this.getTotalTenantQueues(),
      this.getMemoryUsage(),
      this.healthCheck(),
    ]);

    return {
      totalTenantQueues,
      memoryUsage,
      health,
    };
  }

  /**
   * Cleanup on module destroy
   */
  async onModuleDestroy(): Promise<void> {
    if (this.redis) {
      try {
        // Check if the connection is still active before trying to quit
        if (this.redis.status === 'ready') {
          await this.redis.quit();
          this.logger.log('Redis connection closed gracefully');
        } else {
          this.logger.log('Redis connection already closed or in bad state');
        }
      } catch (error) {
        this.logger.warn('Error closing Redis connection during shutdown:', error.message);
        // Don't throw the error during shutdown
      }
    }
  }

}
