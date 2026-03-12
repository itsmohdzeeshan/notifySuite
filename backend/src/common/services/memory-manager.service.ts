import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { BatchConfigService } from './batch-config.service';

export interface MemoryStats {
  heapUsed: number;
  heapTotal: number;
  external: number;
  rss: number;
  heapUsedMB: number;
  heapTotalMB: number;
  externalMB: number;
  rssMB: number;
  usagePercentage: number;
  isHighUsage: boolean;
  shouldGC: boolean;
}

export interface GCOptions {
  force?: boolean;
  reason?: string;
  threshold?: number;
}

@Injectable()
export class MemoryManagerService implements OnModuleInit {
  private readonly logger = new Logger(MemoryManagerService.name);
  private gcInterval: NodeJS.Timeout | null = null;
  private monitoringInterval: NodeJS.Timeout | null = null;
  private isGCRunning = false;
  private gcCount = 0;
  private lastGCAt: Date | null = null;
  private memoryLeakThreshold = 50; // MB increase threshold
  private lastMemoryCheck: MemoryStats | null = null;

  constructor(
    private readonly configService: ConfigService,
    private readonly batchConfigService: BatchConfigService,
  ) {}

  onModuleInit() {
    this.startMemoryMonitoring();
    this.logger.log('Memory management service initialized');
  }

  /**
   * Start memory monitoring
   */
  private startMemoryMonitoring(): void {
    // Monitor memory every 30 seconds
    this.monitoringInterval = setInterval(() => {
      this.checkMemoryUsage();
    }, 30000);

    // Force GC every 5 minutes if needed
    this.gcInterval = setInterval(() => {
      this.performScheduledGC();
    }, 5 * 60 * 1000);
  }

  /**
   * Get current memory statistics
   */
  getMemoryStats(): MemoryStats {
    const memUsage = process.memoryUsage();
    const heapUsedMB = Math.round(memUsage.heapUsed / 1024 / 1024);
    const heapTotalMB = Math.round(memUsage.heapTotal / 1024 / 1024);
    const externalMB = Math.round(memUsage.external / 1024 / 1024);
    const rssMB = Math.round(memUsage.rss / 1024 / 1024);
    
    const { maxMemoryUsageMB, gcThresholdMB } = this.batchConfigService.getMemoryConfig();
    const usagePercentage = (heapUsedMB / maxMemoryUsageMB) * 100;
    
    return {
      heapUsed: memUsage.heapUsed,
      heapTotal: memUsage.heapTotal,
      external: memUsage.external,
      rss: memUsage.rss,
      heapUsedMB,
      heapTotalMB,
      externalMB,
      rssMB,
      usagePercentage: Math.round(usagePercentage * 100) / 100,
      isHighUsage: heapUsedMB > gcThresholdMB,
      shouldGC: heapUsedMB > gcThresholdMB,
    };
  }

  /**
   * Check memory usage and trigger GC if needed
   */
  private checkMemoryUsage(): void {
    const stats = this.getMemoryStats();
    
    // Check for memory leaks
    if (this.lastMemoryCheck) {
      const memoryIncrease = stats.heapUsedMB - this.lastMemoryCheck.heapUsedMB;
      
      if (memoryIncrease > this.memoryLeakThreshold) {
        this.logger.warn(
          `Potential memory leak detected: ${memoryIncrease}MB increase in 30 seconds`
        );
        this.performGC({ 
          force: true, 
          reason: `Memory leak detected: +${memoryIncrease}MB` 
        });
      }
    }
    
    this.lastMemoryCheck = stats;
    
    // Log memory status if high usage
    if (stats.isHighUsage) {
      this.logger.warn(
        `High memory usage: ${stats.heapUsedMB}MB (${stats.usagePercentage}% of limit)`
      );
    }
  }

  /**
   * Perform scheduled garbage collection
   */
  private performScheduledGC(): void {
    const stats = this.getMemoryStats();
    
    if (stats.shouldGC && !this.isGCRunning) {
      this.performGC({ 
        reason: 'Scheduled GC due to high memory usage' 
      });
    }
  }

  /**
   * Perform garbage collection
   */
  async performGC(options: GCOptions = {}): Promise<{
    success: boolean;
    beforeMB: number;
    afterMB: number;
    freedMB: number;
    duration: number;
  }> {
    if (this.isGCRunning && !options.force) {
      this.logger.debug('GC already running, skipping');
      return {
        success: false,
        beforeMB: 0,
        afterMB: 0,
        freedMB: 0,
        duration: 0,
      };
    }

    this.isGCRunning = true;
    const startTime = Date.now();
    const beforeStats = this.getMemoryStats();
    
    try {
      // Force garbage collection if available
      if (global.gc) {
        global.gc();
        this.gcCount++;
        this.lastGCAt = new Date();
        
        // Wait a bit for GC to complete
        await new Promise(resolve => setTimeout(resolve, 100));
      } else {
        this.logger.warn('Garbage collection not available (run with --expose-gc)');
      }
      
      const afterStats = this.getMemoryStats();
      const freedMB = beforeStats.heapUsedMB - afterStats.heapUsedMB;
      const duration = Date.now() - startTime;
      
      this.logger.log(
        `GC completed: ${freedMB}MB freed in ${duration}ms (${beforeStats.heapUsedMB}MB → ${afterStats.heapUsedMB}MB)`
      );
      
      if (options.reason) {
        this.logger.debug(`GC reason: ${options.reason}`);
      }
      
      return {
        success: true,
        beforeMB: beforeStats.heapUsedMB,
        afterMB: afterStats.heapUsedMB,
        freedMB,
        duration,
      };
    } catch (error) {
      this.logger.error(`GC failed: ${error.message}`);
      return {
        success: false,
        beforeMB: beforeStats.heapUsedMB,
        afterMB: beforeStats.heapUsedMB,
        freedMB: 0,
        duration: Date.now() - startTime,
      };
    } finally {
      this.isGCRunning = false;
    }
  }

  /**
   * Check if memory usage is acceptable
   */
  isMemoryUsageAcceptable(): boolean {
    const stats = this.getMemoryStats();
    return this.batchConfigService.isMemoryUsageAcceptable(stats.heapUsedMB);
  }

  /**
   * Get memory health status
   */
  getMemoryHealthStatus(): {
    status: 'healthy' | 'warning' | 'critical';
    stats: MemoryStats;
    recommendations: string[];
  } {
    const stats = this.getMemoryStats();
    const recommendations: string[] = [];
    
    let status: 'healthy' | 'warning' | 'critical';
    
    if (stats.usagePercentage < 50) {
      status = 'healthy';
    } else if (stats.usagePercentage < 80) {
      status = 'warning';
      recommendations.push('Consider reducing batch sizes');
      recommendations.push('Monitor memory usage trends');
    } else {
      status = 'critical';
      recommendations.push('Immediately reduce batch sizes');
      recommendations.push('Consider restarting the application');
      recommendations.push('Check for memory leaks');
    }
    
    if (stats.isHighUsage) {
      recommendations.push('Trigger garbage collection');
    }
    
    if (this.gcCount > 0 && this.lastGCAt) {
      const timeSinceLastGC = Date.now() - this.lastGCAt.getTime();
      if (timeSinceLastGC > 10 * 60 * 1000) { // 10 minutes
        recommendations.push('Consider more frequent garbage collection');
      }
    }
    
    return {
      status,
      stats,
      recommendations,
    };
  }

  /**
   * Get GC statistics
   */
  getGCStats(): {
    gcCount: number;
    lastGCAt: Date | null;
    isGCRunning: boolean;
    timeSinceLastGC: number | null;
  } {
    const timeSinceLastGC = this.lastGCAt 
      ? Date.now() - this.lastGCAt.getTime() 
      : null;
    
    return {
      gcCount: this.gcCount,
      lastGCAt: this.lastGCAt,
      isGCRunning: this.isGCRunning,
      timeSinceLastGC,
    };
  }

  /**
   * Optimize memory usage by adjusting batch sizes
   */
  async optimizeMemoryUsage(): Promise<{
    success: boolean;
    adjustments: Array<{ operation: string; oldSize: number; newSize: number }>;
    freedMB: number;
  }> {
    const stats = this.getMemoryStats();
    const adjustments: Array<{ operation: string; oldSize: number; newSize: number }> = [];
    
    if (!stats.isHighUsage) {
      return {
        success: true,
        adjustments: [],
        freedMB: 0,
      };
    }
    
    // Reduce batch sizes for high memory usage
    const config = this.batchConfigService.getConfig();
    const reductionFactor = 0.7; // Reduce by 30%
    
    try {
      // Reduce subscriber batch size
      const newSubscriberBatch = Math.max(50, Math.floor(config.subscriberBatchSize * reductionFactor));
      if (newSubscriberBatch !== config.subscriberBatchSize) {
        this.batchConfigService.updateBatchSize('subscriberBatchSize', newSubscriberBatch);
        adjustments.push({
          operation: 'subscriberBatchSize',
          oldSize: config.subscriberBatchSize,
          newSize: newSubscriberBatch,
        });
      }
      
      // Reduce campaign batch size
      const newCampaignBatch = Math.max(25, Math.floor(config.campaignBatchSize * reductionFactor));
      if (newCampaignBatch !== config.campaignBatchSize) {
        this.batchConfigService.updateBatchSize('campaignBatchSize', newCampaignBatch);
        adjustments.push({
          operation: 'campaignBatchSize',
          oldSize: config.campaignBatchSize,
          newSize: newCampaignBatch,
        });
      }
      
      // Perform GC to free memory
      const gcResult = await this.performGC({ 
        reason: 'Memory optimization triggered' 
      });
      
      this.logger.log(
        `Memory optimization completed: ${adjustments.length} adjustments, ${gcResult.freedMB}MB freed`
      );
      
      return {
        success: true,
        adjustments,
        freedMB: gcResult.freedMB,
      };
    } catch (error) {
      this.logger.error(`Memory optimization failed: ${error.message}`);
      return {
        success: false,
        adjustments,
        freedMB: 0,
      };
    }
  }

  /**
   * Cleanup resources
   */
  onModuleDestroy() {
    if (this.gcInterval) {
      clearInterval(this.gcInterval);
    }
    if (this.monitoringInterval) {
      clearInterval(this.monitoringInterval);
    }
    this.logger.log('Memory management service destroyed');
  }
}
