import { NestFactory } from '@nestjs/core';
import { AppModule } from '../app.module';
import { TenantQueueManagerService } from '../modules/queue/tenant-queue-manager.service';
import { CampaignService } from '../modules/campaign/campaign.service';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Tenant } from '../modules/tenant/entities/tenant.entity';
import { Campaign, CampaignStatus } from '../modules/campaign/entities/campaign.entity';
import { Subscriber, SubscriberStatus } from '../modules/subscriber/entities/subscriber.entity';
import { performance } from 'perf_hooks';

interface LoadTestConfig {
  duration: number; // seconds
  concurrency: number;
  jobsPerSecond: number;
  tenantIds: string[];
}

interface TestMetrics {
  totalJobs: number;
  successfulJobs: number;
  failedJobs: number;
  averageResponseTime: number;
  minResponseTime: number;
  maxResponseTime: number;
  throughput: number; // jobs per second
  errorRate: number;
}

class LoadTester {
  private queueManager: TenantQueueManagerService;
  private campaignService: CampaignService;
  private tenantRepo: Repository<Tenant>;
  private campaignRepo: Repository<Campaign>;
  private subscriberRepo: Repository<Subscriber>;
  private metrics: TestMetrics;
  private startTime: number;
  private isRunning: boolean = false;
  private createdCampaigns: Map<string, string[]> = new Map(); // tenantId -> campaignIds

  constructor(
    queueManager: TenantQueueManagerService,
    campaignService: CampaignService,
    tenantRepo: Repository<Tenant>,
    campaignRepo: Repository<Campaign>,
    subscriberRepo: Repository<Subscriber>,
  ) {
    this.queueManager = queueManager;
    this.campaignService = campaignService;
    this.tenantRepo = tenantRepo;
    this.campaignRepo = campaignRepo;
    this.subscriberRepo = subscriberRepo;
    this.metrics = {
      totalJobs: 0,
      successfulJobs: 0,
      failedJobs: 0,
      averageResponseTime: 0,
      minResponseTime: Infinity,
      maxResponseTime: 0,
      throughput: 0,
      errorRate: 0,
    };
  }

  async runLoadTest(config: LoadTestConfig): Promise<TestMetrics> {
    console.log('🚀 Starting load test...');
    console.log('Configuration:', config);

    // First, create and activate campaigns for testing
    await this.setupTestCampaigns(config.tenantIds);

    this.startTime = performance.now();
    this.isRunning = true;

    // Start concurrent job generators
    const jobGenerators = Array(config.concurrency).fill(null).map((_, index) => 
      this.generateJobs(config, index)
    );

    // Start metrics collector
    const metricsCollector = this.collectMetrics();

    // Wait for duration
    await this.sleep(config.duration * 1000);

    this.isRunning = false;
    await Promise.all(jobGenerators);
    clearInterval(metricsCollector);

    // Calculate final metrics
    this.calculateFinalMetrics();
    this.printResults();

    return this.metrics;
  }

  private async generateJobs(config: LoadTestConfig, workerId: number): Promise<void> {
    const jobsPerWorker = Math.ceil(config.jobsPerSecond / config.concurrency);
    const intervalMs = 1000 / jobsPerWorker;

    while (this.isRunning) {
      const tenantId = this.getRandomTenant(config.tenantIds);
      const jobType = this.getRandomJobType();
      const jobData = await this.generateJobData(tenantId, jobType);

      const startTime = performance.now();
      
      try {
        const queue = await this.queueManager.getTenantQueue(tenantId);
        await queue.add(jobType, jobData, {
          priority: Math.floor(Math.random() * 10),
          delay: Math.random() * 1000, // Random delay up to 1 second
        });

        const endTime = performance.now();
        const responseTime = endTime - startTime;

        this.updateMetrics(true, responseTime);
      } catch (error) {
        const endTime = performance.now();
        const responseTime = endTime - startTime;

        this.updateMetrics(false, responseTime);
        console.error(`Worker ${workerId} job failed:`, error.message);
      }

      await this.sleep(intervalMs);
    }
  }

  private async setupTestCampaigns(tenantIds: string[]): Promise<void> {
    console.log('📝 Setting up test campaigns...');
    
    for (const tenantId of tenantIds) {
      const campaignIds: string[] = [];
      
      // Create 3-5 campaigns per tenant
      const campaignCount = Math.floor(Math.random() * 3) + 3;
      
      for (let i = 0; i < campaignCount; i++) {
        try {
          // Get project ID for this tenant
          const project = await this.campaignRepo.manager
            .createQueryBuilder('projects', 'p')
            .select('p.id')
            .where('p.tenant_id = :tenantId', { tenantId })
            .getRawOne();

          if (!project) {
            console.error(`❌ No project found for tenant ${tenantId}`);
            continue;
          }

          // Create campaign using campaign service
          const campaignData = {
            title: `Load Test Campaign ${i + 1}`,
            message: `This is a load test campaign message ${i + 1}`,
            description: `Load test campaign for testing campaign delivery and event tracking ${i + 1}`,
            priority: 'normal' as any,
            channel: 'web_push' as any,
            data: {
              title: `Load Test Notification ${i + 1}`,
              body: `This is a test notification body for campaign delivery testing ${i + 1}`,
              icon: 'https://example.com/icon.png',
              image: 'https://example.com/image.png',
              actionUrl: 'https://example.com/action'
            },
            filterDefinition: {
              tags: ['load-test', 'campaign-test'],
              status: 'active'
            },
            metadata: {
              batchSize: 10,
              delayBetweenBatches: 1000,
              testMode: true
            },
            tenantId,
            projectId: project.id,
            environment: 'sandbox' as any,
            scheduledAt: new Date(),
          };

          const savedCampaign = await this.campaignService.create(campaignData.tenantId, campaignData.projectId, campaignData.environment, campaignData);
          campaignIds.push(savedCampaign.id);

          // Activate the campaign using campaign service
          await this.campaignService.activate(savedCampaign.id);
          
          console.log(`✅ Created and activated campaign ${savedCampaign.id} for tenant ${tenantId}`);
        } catch (error) {
          console.error(`❌ Failed to create campaign for tenant ${tenantId}:`, error.message);
        }
      }
      
      this.createdCampaigns.set(tenantId, campaignIds);
      console.log(`📊 Created ${campaignIds.length} campaigns for tenant ${tenantId}`);
    }
  }

  private async generateJobData(tenantId: string, jobType: string): Promise<any> {
    switch (jobType) {
      case 'deliver-campaign-batch':
        // Use the campaigns we created for this tenant
        const campaignIds = this.createdCampaigns.get(tenantId) || [];
        if (campaignIds.length === 0) {
          return { tenantId, campaignIds: [], batchSize: 10, priority: 'normal' };
        }
        
        return {
          tenantId,
          campaignIds: campaignIds.slice(0, 3), // Use up to 3 campaigns
          batchSize: 10, // Process 10 notifications at a time
          priority: 'normal',
        };

      case 'send-notification':
        const subscribers = await this.subscriberRepo.find({
          where: { tenantId, status: SubscriberStatus.ACTIVE },
          take: 10,
        });

        return {
          tenantId,
          subscriberIds: subscribers.map(s => s.id).slice(0, 10), // Send to 10 subscribers at a time
          title: `Test notification ${Date.now()}`,
          message: 'This is a load test notification',
          type: 'web_push',
          batchSize: 10, // Process 10 notifications at a time
        };

      case 'evaluate-campaign-segment':
        const segmentCampaignIds = this.createdCampaigns.get(tenantId) || [];
        return {
          tenantId,
          campaignId: segmentCampaignIds[0] || `test-campaign-${Date.now()}`,
          segmentCriteria: {
            tags: ['test'],
            status: 'active',
          },
        };

      default:
        return { tenantId, testData: true };
    }
  }

  private getRandomTenant(tenantIds: string[]): string {
    return tenantIds[Math.floor(Math.random() * tenantIds.length)];
  }

  private getRandomJobType(): string {
    const jobTypes = ['deliver-campaign-batch', 'send-notification', 'evaluate-campaign-segment'];
    return jobTypes[Math.floor(Math.random() * jobTypes.length)];
  }

  private updateMetrics(success: boolean, responseTime: number): void {
    this.metrics.totalJobs++;
    
    if (success) {
      this.metrics.successfulJobs++;
    } else {
      this.metrics.failedJobs++;
    }

    this.metrics.minResponseTime = Math.min(this.metrics.minResponseTime, responseTime);
    this.metrics.maxResponseTime = Math.max(this.metrics.maxResponseTime, responseTime);
  }

  private collectMetrics(): NodeJS.Timeout {
    return setInterval(() => {
      const currentTime = performance.now();
      const elapsedSeconds = (currentTime - this.startTime) / 1000;
      
      this.metrics.throughput = this.metrics.totalJobs / elapsedSeconds;
      this.metrics.averageResponseTime = this.calculateAverageResponseTime();
      this.metrics.errorRate = (this.metrics.failedJobs / this.metrics.totalJobs) * 100;

      console.log(`📊 Current metrics: ${this.metrics.totalJobs} jobs, ${this.metrics.throughput.toFixed(2)} jobs/sec, ${this.metrics.errorRate.toFixed(2)}% error rate`);
    }, 5000); // Update every 5 seconds
  }

  private calculateAverageResponseTime(): number {
    // In a real implementation, you'd track individual response times
    return (this.metrics.minResponseTime + this.metrics.maxResponseTime) / 2;
  }

  private calculateFinalMetrics(): void {
    const totalTime = (performance.now() - this.startTime) / 1000;
    this.metrics.throughput = this.metrics.totalJobs / totalTime;
    this.metrics.errorRate = (this.metrics.failedJobs / this.metrics.totalJobs) * 100;
  }

  private printResults(): void {
    console.log('\n🎯 Load Test Results:');
    console.log('==================');
    console.log(`Total Jobs: ${this.metrics.totalJobs}`);
    console.log(`Successful: ${this.metrics.successfulJobs}`);
    console.log(`Failed: ${this.metrics.failedJobs}`);
    console.log(`Throughput: ${this.metrics.throughput.toFixed(2)} jobs/sec`);
    console.log(`Error Rate: ${this.metrics.errorRate.toFixed(2)}%`);
    console.log(`Avg Response Time: ${this.metrics.averageResponseTime.toFixed(2)}ms`);
    console.log(`Min Response Time: ${this.metrics.minResponseTime.toFixed(2)}ms`);
    console.log(`Max Response Time: ${this.metrics.maxResponseTime.toFixed(2)}ms`);
  }

  private sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

async function main() {
  const app = await NestFactory.createApplicationContext(AppModule);
  
  const queueManager = app.get<TenantQueueManagerService>(TenantQueueManagerService);
  const campaignService = app.get<CampaignService>(CampaignService);
  const tenantRepo = app.get<Repository<Tenant>>(getRepositoryToken(Tenant));
  const campaignRepo = app.get<Repository<Campaign>>(getRepositoryToken(Campaign));
  const subscriberRepo = app.get<Repository<Subscriber>>(getRepositoryToken(Subscriber));

  // Get available tenants
  const tenants = await tenantRepo.find({ take: 10 });
  if (tenants.length === 0) {
    console.error('❌ No tenants found. Please run generate-mock-data first.');
    process.exit(1);
  }

  const tenantIds = tenants.map(t => t.id);

  const tester = new LoadTester(queueManager, campaignService, tenantRepo, campaignRepo, subscriberRepo);

  // Test configurations
  const testConfigs = {
    light: {
      duration: 30,
      concurrency: 5,
      jobsPerSecond: 10,
      tenantIds,
    },
    medium: {
      duration: 60,
      concurrency: 10,
      jobsPerSecond: 50,
      tenantIds,
    },
    heavy: {
      duration: 120,
      concurrency: 20,
      jobsPerSecond: 100,
      tenantIds,
    },
  };

  const testType = process.argv[2] || 'light';
  const config = testConfigs[testType as keyof typeof testConfigs] || testConfigs.light;

  console.log(`🎯 Running ${testType} load test...`);
  
  const results = await tester.runLoadTest(config);
  
  await app.close();
  process.exit(0);
}

main().catch(console.error);
