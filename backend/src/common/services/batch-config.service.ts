import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

export interface BatchConfig {
  // Database batch sizes
  subscriberBatchSize: number;
  campaignBatchSize: number;
  tokenBatchSize: number;
  eventBatchSize: number;
  
  // File processing batch sizes
  fileImportBatchSize: number;
  fileStreamingBatchSize: number;
  fileMemoryThresholdMB: number;
  
  // Queue processing batch sizes
  queueBatchSize: number;
  queueConcurrency: number;
  
  // Memory management
  maxMemoryUsageMB: number;
  gcThresholdMB: number;
}

@Injectable()
export class BatchConfigService {
  private readonly logger = new Logger(BatchConfigService.name);
  private config!: BatchConfig;

  constructor(private configService: ConfigService) {
    this.initializeConfig();
  }

  private initializeConfig(): void {
    const environment = this.configService.get<string>('NODE_ENV', 'development');
    const isProduction = environment === 'production';
    const isDevelopment = environment === 'development';

    // Base configuration
    const baseConfig: BatchConfig = {
      // Database batch sizes - optimized for different operations
      subscriberBatchSize: 500,        // Optimal for subscriber queries
      campaignBatchSize: 250,          // Reduced for campaign processing
      tokenBatchSize: 1000,            // Higher for token operations
      eventBatchSize: 2000,            // Highest for event processing
      
      // File processing batch sizes
      fileImportBatchSize: 1000,       // File import operations
      fileStreamingBatchSize: 100,     // Streaming operations
      fileMemoryThresholdMB: 50,       // Memory threshold for streaming
      
      // Queue processing batch sizes
      queueBatchSize: 100,             // Queue job processing
      queueConcurrency: 8,             // Parallel queue processing
      
      // Memory management
      maxMemoryUsageMB: 1024,          // Maximum memory usage
      gcThresholdMB: 500,              // Garbage collection threshold
    };

    // Environment-specific optimizations
    if (isProduction) {
      // Production optimizations - larger batches for better throughput
      this.config = {
        ...baseConfig,
        subscriberBatchSize: 1000,
        campaignBatchSize: 500,
        tokenBatchSize: 2000,
        eventBatchSize: 5000,
        fileImportBatchSize: 2000,
        fileStreamingBatchSize: 200,
        queueBatchSize: 200,
        queueConcurrency: 16,
        maxMemoryUsageMB: 2048,
        gcThresholdMB: 1000,
      };
    } else if (isDevelopment) {
      // Development optimizations - smaller batches for faster iteration
      this.config = {
        ...baseConfig,
        subscriberBatchSize: 100,
        campaignBatchSize: 50,
        tokenBatchSize: 200,
        eventBatchSize: 500,
        fileImportBatchSize: 200,
        fileStreamingBatchSize: 50,
        queueBatchSize: 50,
        queueConcurrency: 4,
        maxMemoryUsageMB: 512,
        gcThresholdMB: 250,
      };
    } else {
      // Default configuration
      this.config = baseConfig;
    }

    this.logger.log(`Batch configuration initialized for ${environment} environment`);
    this.logger.debug('Batch configuration:', this.config);
  }

  /**
   * Get current batch configuration
   */
  getConfig(): BatchConfig {
    return { ...this.config };
  }

  /**
   * Get batch size for specific operation type
   */
  getBatchSize(operation: keyof Pick<BatchConfig, 
    'subscriberBatchSize' | 'campaignBatchSize' | 'tokenBatchSize' | 
    'eventBatchSize' | 'fileImportBatchSize' | 'fileStreamingBatchSize' | 
    'queueBatchSize'
  >): number {
    return this.config[operation];
  }

  /**
   * Get memory configuration
   */
  getMemoryConfig(): Pick<BatchConfig, 'maxMemoryUsageMB' | 'gcThresholdMB' | 'fileMemoryThresholdMB'> {
    return {
      maxMemoryUsageMB: this.config.maxMemoryUsageMB,
      gcThresholdMB: this.config.gcThresholdMB,
      fileMemoryThresholdMB: this.config.fileMemoryThresholdMB,
    };
  }

  /**
   * Get queue configuration
   */
  getQueueConfig(): Pick<BatchConfig, 'queueBatchSize' | 'queueConcurrency'> {
    return {
      queueBatchSize: this.config.queueBatchSize,
      queueConcurrency: this.config.queueConcurrency,
    };
  }

  /**
   * Update batch size for specific operation (runtime configuration)
   */
  updateBatchSize(operation: keyof Pick<BatchConfig, 
    'subscriberBatchSize' | 'campaignBatchSize' | 'tokenBatchSize' | 
    'eventBatchSize' | 'fileImportBatchSize' | 'fileStreamingBatchSize' | 
    'queueBatchSize'
  >, size: number): void {
    if (size <= 0) {
      throw new Error(`Batch size must be positive, got: ${size}`);
    }
    
    const oldSize = this.config[operation];
    this.config[operation] = size;
    
    this.logger.log(`Updated ${operation} from ${oldSize} to ${size}`);
  }

  /**
   * Get optimized batch size based on data size and operation type
   */
  getOptimizedBatchSize(
    operation: keyof Pick<BatchConfig, 
      'subscriberBatchSize' | 'campaignBatchSize' | 'tokenBatchSize' | 
      'eventBatchSize' | 'fileImportBatchSize' | 'fileStreamingBatchSize' | 
      'queueBatchSize'
    >,
    dataSize: number,
    memoryUsageMB?: number
  ): number {
    const baseSize = this.config[operation];
    
    // Adjust based on data size
    let optimizedSize = baseSize;
    
    if (dataSize > 10000) {
      // Large datasets - reduce batch size to prevent memory issues
      optimizedSize = Math.max(50, Math.floor(baseSize * 0.5));
    } else if (dataSize > 5000) {
      // Medium datasets - slightly reduce batch size
      optimizedSize = Math.max(100, Math.floor(baseSize * 0.75));
    } else if (dataSize < 100) {
      // Small datasets - can use larger batch size
      optimizedSize = Math.min(baseSize * 2, 2000);
    }
    
    // Adjust based on current memory usage
    if (memoryUsageMB && memoryUsageMB > this.config.gcThresholdMB) {
      // High memory usage - reduce batch size
      optimizedSize = Math.max(50, Math.floor(optimizedSize * 0.5));
    }
    
    return optimizedSize;
  }

  /**
   * Check if memory usage is within acceptable limits
   */
  isMemoryUsageAcceptable(currentUsageMB: number): boolean {
    return currentUsageMB < this.config.maxMemoryUsageMB;
  }

  /**
   * Check if garbage collection should be triggered
   */
  shouldTriggerGC(currentUsageMB: number): boolean {
    return currentUsageMB > this.config.gcThresholdMB;
  }

  /**
   * Get configuration summary for monitoring
   */
  getConfigSummary(): {
    environment: string;
    config: BatchConfig;
    memoryStatus: {
      maxUsageMB: number;
      gcThresholdMB: number;
      currentUsageMB: number;
      isAcceptable: boolean;
      shouldGC: boolean;
    };
  } {
    const currentUsage = process.memoryUsage();
    const currentUsageMB = Math.round(currentUsage.heapUsed / 1024 / 1024);
    
    return {
      environment: this.configService.get<string>('NODE_ENV', 'development'),
      config: this.getConfig(),
      memoryStatus: {
        maxUsageMB: this.config.maxMemoryUsageMB,
        gcThresholdMB: this.config.gcThresholdMB,
        currentUsageMB,
        isAcceptable: this.isMemoryUsageAcceptable(currentUsageMB),
        shouldGC: this.shouldTriggerGC(currentUsageMB),
      },
    };
  }
}
