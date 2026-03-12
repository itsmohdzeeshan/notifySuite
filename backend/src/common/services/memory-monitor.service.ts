import { Injectable, Logger } from '@nestjs/common';

interface MemoryStats {
  heapUsed: number;
  heapTotal: number;
  external: number;
  rss: number;
  heapUsedMB: number;
  heapTotalMB: number;
  externalMB: number;
  rssMB: number;
  usagePercentage: number;
}

@Injectable()
export class MemoryMonitorService {
  private readonly logger = new Logger(MemoryMonitorService.name);
  private readonly WARNING_THRESHOLD_MB = 500; // 500MB warning
  private readonly CRITICAL_THRESHOLD_MB = 800; // 800MB critical
  private readonly MAX_HEAP_MB = 1000; // 1GB max heap
  private memoryCheckInterval: NodeJS.Timeout;

  constructor() {
    this.startMemoryMonitoring();
  }

  /**
   * Start memory monitoring
   */
  private startMemoryMonitoring(): void {
    // Check memory every 30 seconds
    this.memoryCheckInterval = setInterval(() => {
      this.checkMemoryUsage();
    }, 30 * 1000);
  }

  /**
   * Check current memory usage and log warnings
   */
  private checkMemoryUsage(): void {
    const stats = this.getMemoryStats();
    
    if (stats.heapUsedMB > this.CRITICAL_THRESHOLD_MB) {
      this.logger.error(`🚨 CRITICAL MEMORY USAGE: ${stats.heapUsedMB}MB (${stats.usagePercentage.toFixed(1)}%)`, {
        heapUsed: stats.heapUsedMB,
        heapTotal: stats.heapTotalMB,
        rss: stats.rssMB,
        external: stats.externalMB,
        usagePercentage: stats.usagePercentage
      });
    } else if (stats.heapUsedMB > this.WARNING_THRESHOLD_MB) {
      this.logger.warn(`⚠️ HIGH MEMORY USAGE: ${stats.heapUsedMB}MB (${stats.usagePercentage.toFixed(1)}%)`, {
        heapUsed: stats.heapUsedMB,
        heapTotal: stats.heapTotalMB,
        rss: stats.rssMB,
        external: stats.externalMB,
        usagePercentage: stats.usagePercentage
      });
    } else {
      this.logger.debug(`Memory usage: ${stats.heapUsedMB}MB (${stats.usagePercentage.toFixed(1)}%)`);
    }
  }

  /**
   * Get current memory statistics
   */
  getMemoryStats(): MemoryStats {
    const usage = process.memoryUsage();
    
    // Get V8 heap statistics for more accurate memory reporting
    const v8Stats = (process as any).v8?.getHeapStatistics?.() || {};
    const heapSizeLimit = v8Stats.heap_size_limit || usage.heapTotal;
    
    // Use the larger of current heap total or V8 heap size limit
    const actualHeapLimit = Math.max(usage.heapTotal, heapSizeLimit);
    
    // Calculate percentage based on the actual heap limit
    const heapUsedMB = Math.round(usage.heapUsed / 1024 / 1024);
    const heapTotalMB = Math.round(actualHeapLimit / 1024 / 1024);
    const usagePercentage = (usage.heapUsed / actualHeapLimit) * 100;
    
    return {
      heapUsed: usage.heapUsed,
      heapTotal: actualHeapLimit,
      external: usage.external,
      rss: usage.rss,
      heapUsedMB,
      heapTotalMB,
      externalMB: Math.round(usage.external / 1024 / 1024),
      rssMB: Math.round(usage.rss / 1024 / 1024),
      usagePercentage
    };
  }

  /**
   * Force garbage collection if available
   */
  forceGarbageCollection(): boolean {
    if (global.gc) {
      global.gc();
      this.logger.log('Forced garbage collection');
      return true;
    }
    this.logger.warn('Garbage collection not available (run with --expose-gc)');
    return false;
  }

  /**
   * Get detailed memory information including V8 heap stats
   */
  getDetailedMemoryInfo() {
    const usage = process.memoryUsage();
    const v8Stats = (process as any).v8?.getHeapStatistics?.() || {};
    
    return {
      process: {
        pid: process.pid,
        uptime: process.uptime(),
        version: process.version,
        platform: process.platform,
        arch: process.arch,
      },
      memory: {
        rss: `${Math.round(usage.rss / 1024 / 1024)}MB`,
        heapTotal: `${Math.round(usage.heapTotal / 1024 / 1024)}MB`,
        heapUsed: `${Math.round(usage.heapUsed / 1024 / 1024)}MB`,
        external: `${Math.round(usage.external / 1024 / 1024)}MB`,
        arrayBuffers: `${Math.round(usage.arrayBuffers / 1024 / 1024)}MB`,
      },
      v8: {
        heapSizeLimit: `${Math.round((v8Stats.heap_size_limit || 0) / 1024 / 1024)}MB`,
        totalHeapSize: `${Math.round((v8Stats.total_heap_size || 0) / 1024 / 1024)}MB`,
        usedHeapSize: `${Math.round((v8Stats.used_heap_size || 0) / 1024 / 1024)}MB`,
        totalAvailableSize: `${Math.round((v8Stats.total_available_size || 0) / 1024 / 1024)}MB`,
        totalPhysicalSize: `${Math.round((v8Stats.total_physical_size || 0) / 1024 / 1024)}MB`,
        mallocedMemory: `${Math.round((v8Stats.malloced_memory || 0) / 1024 / 1024)}MB`,
        peakMallocedMemory: `${Math.round((v8Stats.peak_malloced_memory || 0) / 1024 / 1024)}MB`,
      },
      environment: {
        nodeOptions: process.env.NODE_OPTIONS || 'Not set',
        maxOldSpaceSize: process.env.NODE_OPTIONS?.includes('--max-old-space-size') 
          ? process.env.NODE_OPTIONS.match(/--max-old-space-size=(\d+)/)?.[1] + 'MB'
          : 'Not set',
      }
    };
  }

  /**
   * Check if memory usage is critical
   */
  isMemoryCritical(): boolean {
    const stats = this.getMemoryStats();
    return stats.heapUsedMB > this.CRITICAL_THRESHOLD_MB;
  }

  /**
   * Check if memory usage is high
   */
  isMemoryHigh(): boolean {
    const stats = this.getMemoryStats();
    return stats.heapUsedMB > this.WARNING_THRESHOLD_MB;
  }

  /**
   * Get memory health status
   */
  getMemoryHealth(): {
    status: 'healthy' | 'warning' | 'critical';
    message: string;
    stats: MemoryStats;
  } {
    const stats = this.getMemoryStats();
    
    if (stats.heapUsedMB > this.CRITICAL_THRESHOLD_MB) {
      return {
        status: 'critical',
        message: `Critical memory usage: ${stats.heapUsedMB}MB`,
        stats
      };
    } else if (stats.heapUsedMB > this.WARNING_THRESHOLD_MB) {
      return {
        status: 'warning',
        message: `High memory usage: ${stats.heapUsedMB}MB`,
        stats
      };
    } else {
      return {
        status: 'healthy',
        message: `Memory usage normal: ${stats.heapUsedMB}MB`,
        stats
      };
    }
  }

  /**
   * Cleanup on destroy
   */
  onDestroy(): void {
    if (this.memoryCheckInterval) {
      clearInterval(this.memoryCheckInterval);
    }
  }
}
