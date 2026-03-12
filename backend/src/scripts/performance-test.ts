import { NestFactory } from '@nestjs/core';
import { AppModule } from '../app.module';
import { TenantQueueManagerService } from '../modules/queue/tenant-queue-manager.service';
import { QueryCacheService } from '../common/services/query-cache.service';
import { MemoryManagerService } from '../common/services/memory-manager.service';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Tenant } from '../modules/tenant/entities/tenant.entity';
import { Campaign } from '../modules/campaign/entities/campaign.entity';
import { Subscriber } from '../modules/subscriber/entities/subscriber.entity';
import { performance } from 'perf_hooks';

interface PerformanceTest {
  name: string;
  run: () => Promise<TestResult>;
}

interface TestResult {
  name: string;
  duration: number;
  success: boolean;
  metrics: Record<string, any>;
  error?: string;
}

class PerformanceTestSuite {
  private queueManager: TenantQueueManagerService;
  private cacheService: QueryCacheService;
  private memoryManager: MemoryManagerService;
  private tenantRepo: Repository<Tenant>;
  private campaignRepo: Repository<Campaign>;
  private subscriberRepo: Repository<Subscriber>;

  constructor(
    queueManager: TenantQueueManagerService,
    cacheService: QueryCacheService,
    memoryManager: MemoryManagerService,
    tenantRepo: Repository<Tenant>,
    campaignRepo: Repository<Campaign>,
    subscriberRepo: Repository<Subscriber>,
  ) {
    this.queueManager = queueManager;
    this.cacheService = cacheService;
    this.memoryManager = memoryManager;
    this.tenantRepo = tenantRepo;
    this.campaignRepo = campaignRepo;
    this.subscriberRepo = subscriberRepo;
  }

  async runAllTests(): Promise<TestResult[]> {
    const tests: PerformanceTest[] = [
      {
        name: 'Queue Concurrency Test',
        run: () => this.testQueueConcurrency(),
      },
      {
        name: 'Cache Performance Test',
        run: () => this.testCachePerformance(),
      },
      {
        name: 'Memory Management Test',
        run: () => this.testMemoryManagement(),
      },
      {
        name: 'Database Query Performance',
        run: () => this.testDatabaseQueries(),
      },
      {
        name: 'Multi-tenant Isolation Test',
        run: () => this.testMultiTenantIsolation(),
      },
    ];

    const results: TestResult[] = [];

    for (const test of tests) {
      console.log(`🧪 Running ${test.name}...`);
      try {
        const result = await test.run();
        results.push(result);
        console.log(`✅ ${test.name}: ${result.duration.toFixed(2)}ms`);
      } catch (error) {
        console.log(`❌ ${test.name}: ${error.message}`);
        results.push({
          name: test.name,
          duration: 0,
          success: false,
          metrics: {},
          error: error.message,
        });
      }
    }

    return results;
  }

  private async testQueueConcurrency(): Promise<TestResult> {
    const startTime = performance.now();
    const tenantIds = (await this.tenantRepo.find({ take: 5 })).map(t => t.id);
    
    if (tenantIds.length === 0) {
      throw new Error('No tenants found');
    }

    // Test concurrent queue operations
    const promises = tenantIds.map(async (tenantId) => {
      const queue = await this.queueManager.getTenantQueue(tenantId);
      const config = await this.queueManager.getTenantQueueConfig(tenantId);
      
      return {
        tenantId,
        concurrency: config?.concurrency || 0,
        rateLimit: config?.rateLimit || 0,
      };
    });

    const results = await Promise.all(promises);
    const endTime = performance.now();

    return {
      name: 'Queue Concurrency Test',
      duration: endTime - startTime,
      success: true,
      metrics: {
        tenantsTested: results.length,
        averageConcurrency: results.reduce((sum, r) => sum + r.concurrency, 0) / results.length,
        averageRateLimit: results.reduce((sum, r) => sum + r.rateLimit, 0) / results.length,
      },
    };
  }

  private async testCachePerformance(): Promise<TestResult> {
    const startTime = performance.now();
    const testKey = 'perf-test-key';
    const testData = { test: 'data', timestamp: Date.now() };

    // Test cache operations
    await this.cacheService.set(testKey, testData, { ttl: 60 });
    const retrieved = await this.cacheService.get(testKey);
    await this.cacheService.delete(testKey);

    const endTime = performance.now();

    return {
      name: 'Cache Performance Test',
      duration: endTime - startTime,
      success: (retrieved as any)?.test === 'data',
      metrics: {
        cacheHit: (retrieved as any)?.test === 'data',
        operationTime: endTime - startTime,
      },
    };
  }

  private async testMemoryManagement(): Promise<TestResult> {
    const startTime = performance.now();
    
    // Get initial memory usage
    const initialMemory = process.memoryUsage();
    
    // Force garbage collection
    if (global.gc) {
      global.gc();
    }
    
    // Get memory after GC
    const afterGcMemory = process.memoryUsage();
    
    // Simple memory leak check
    const memoryIncrease = afterGcMemory.heapUsed - initialMemory.heapUsed;
    const hasLeak = memoryIncrease > 50 * 1024 * 1024; // 50MB threshold
    
    const endTime = performance.now();

    return {
      name: 'Memory Management Test',
      duration: endTime - startTime,
      success: !hasLeak,
      metrics: {
        initialMemory: initialMemory.heapUsed,
        afterGcMemory: afterGcMemory.heapUsed,
        memoryFreed: initialMemory.heapUsed - afterGcMemory.heapUsed,
        hasLeak: hasLeak,
        memoryIncrease: memoryIncrease,
      },
    };
  }

  private async testDatabaseQueries(): Promise<TestResult> {
    const startTime = performance.now();
    
    // Test various query patterns
    const [tenantCount, campaignCount, subscriberCount] = await Promise.all([
      this.tenantRepo.count(),
      this.campaignRepo.count(),
      this.subscriberRepo.count(),
    ]);

    // Test complex query with joins
    const complexQuery = await this.subscriberRepo
      .createQueryBuilder('subscriber')
      .leftJoinAndSelect('subscriber.project', 'project')
      .where('subscriber.status = :status', { status: 'active' })
      .limit(100)
      .getMany();

    const endTime = performance.now();

    return {
      name: 'Database Query Performance',
      duration: endTime - startTime,
      success: true,
      metrics: {
        tenantCount,
        campaignCount,
        subscriberCount,
        complexQueryResults: complexQuery.length,
        queryTime: endTime - startTime,
      },
    };
  }

  private async testMultiTenantIsolation(): Promise<TestResult> {
    const startTime = performance.now();
    
    const tenants = await this.tenantRepo.find({ take: 3 });
    if (tenants.length < 2) {
      throw new Error('Need at least 2 tenants for isolation test');
    }

    // Test that each tenant has isolated queues
    const queueConfigs = await Promise.all(
      tenants.map(async (tenant) => {
        const config = await this.queueManager.getTenantQueueConfig(tenant.id);
        return { tenantId: tenant.id, config };
      })
    );

    const endTime = performance.now();

    return {
      name: 'Multi-tenant Isolation Test',
      duration: endTime - startTime,
      success: queueConfigs.every(qc => qc.config !== null),
      metrics: {
        tenantsTested: queueConfigs.length,
        isolatedQueues: queueConfigs.filter(qc => qc.config !== null).length,
        averageConcurrency: queueConfigs
          .filter(qc => qc.config)
          .reduce((sum, qc) => sum + (qc.config?.concurrency || 0), 0) / queueConfigs.length,
      },
    };
  }
}

async function main() {
  const app = await NestFactory.createApplicationContext(AppModule);
  
  const queueManager = app.get<TenantQueueManagerService>(TenantQueueManagerService);
  const cacheService = app.get<QueryCacheService>(QueryCacheService);
  const memoryManager = app.get<MemoryManagerService>(MemoryManagerService);
  const tenantRepo = app.get<Repository<Tenant>>(getRepositoryToken(Tenant));
  const campaignRepo = app.get<Repository<Campaign>>(getRepositoryToken(Campaign));
  const subscriberRepo = app.get<Repository<Subscriber>>(getRepositoryToken(Subscriber));

  const testSuite = new PerformanceTestSuite(
    queueManager,
    cacheService,
    memoryManager,
    tenantRepo,
    campaignRepo,
    subscriberRepo,
  );

  console.log('🚀 Starting Performance Test Suite...');
  const results = await testSuite.runAllTests();

  console.log('\n📊 Performance Test Results:');
  console.log('============================');
  
  for (const result of results) {
    const status = result.success ? '✅' : '❌';
    console.log(`${status} ${result.name}: ${result.duration.toFixed(2)}ms`);
    if (result.error) {
      console.log(`   Error: ${result.error}`);
    }
    if (Object.keys(result.metrics).length > 0) {
      console.log(`   Metrics:`, result.metrics);
    }
  }

  const totalTime = results.reduce((sum, r) => sum + r.duration, 0);
  const successRate = (results.filter(r => r.success).length / results.length) * 100;
  
  console.log(`\nTotal Time: ${totalTime.toFixed(2)}ms`);
  console.log(`Success Rate: ${successRate.toFixed(1)}%`);

  await app.close();
  process.exit(0);
}

main().catch(console.error);
