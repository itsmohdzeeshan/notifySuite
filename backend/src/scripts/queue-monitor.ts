import { NestFactory } from '@nestjs/core';
import { AppModule } from '../app.module';
import { TenantQueueManagerService } from '../modules/queue/tenant-queue-manager.service';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Tenant } from '../modules/tenant/entities/tenant.entity';
import { TenantSubscription } from '../modules/tenant-subscription/tenant-subscription.entity';

interface QueueStats {
  tenantId: string;
  tenantName: string;
  plan: string;
  concurrency: number;
  rateLimit: number;
  waiting: number;
  active: number;
  completed: number;
  failed: number;
  delayed: number;
  throughput: number;
  errorRate: number;
}

class QueueMonitor {
  private queueManager: TenantQueueManagerService;
  private tenantRepo: Repository<Tenant>;
  private subscriptionRepo: Repository<TenantSubscription>;
  private isMonitoring: boolean = false;
  private statsHistory: QueueStats[][] = [];

  constructor(
    queueManager: TenantQueueManagerService,
    tenantRepo: Repository<Tenant>,
    subscriptionRepo: Repository<TenantSubscription>,
  ) {
    this.queueManager = queueManager;
    this.tenantRepo = tenantRepo;
    this.subscriptionRepo = subscriptionRepo;
  }

  async startMonitoring(intervalMs: number = 5000): Promise<void> {
    console.log('🔍 Starting queue monitoring...');
    this.isMonitoring = true;

    const monitorInterval = setInterval(async () => {
      if (!this.isMonitoring) {
        clearInterval(monitorInterval);
        return;
      }

      await this.collectStats();
    }, intervalMs);

    // Handle graceful shutdown
    process.on('SIGINT', () => {
      console.log('\n🛑 Stopping monitoring...');
      this.isMonitoring = false;
      clearInterval(monitorInterval);
      this.printSummary();
      process.exit(0);
    });
  }

  private async collectStats(): Promise<void> {
    const tenants = await this.tenantRepo.find();
    const currentStats: QueueStats[] = [];

    for (const tenant of tenants) {
      try {
        const queueStats = await this.queueManager.getTenantQueueStats(tenant.id);
        const queueConfig = await this.queueManager.getTenantQueueConfig(tenant.id);
        
        const stats: QueueStats = {
          tenantId: tenant.id,
          tenantName: tenant.name,
          plan: queueConfig?.plan || 'unknown',
          concurrency: queueConfig?.concurrency || 0,
          rateLimit: queueConfig?.rateLimit || 0,
          waiting: queueStats.waiting,
          active: queueStats.active,
          completed: queueStats.completed,
          failed: queueStats.failed,
          delayed: queueStats.delayed,
          throughput: this.calculateThroughput(tenant.id),
          errorRate: this.calculateErrorRate(tenant.id),
        };

        currentStats.push(stats);
      } catch (error) {
        console.error(`Error collecting stats for tenant ${tenant.id}:`, error.message);
      }
    }

    this.statsHistory.push(currentStats);
    
    // Keep only last 100 snapshots to prevent memory issues
    if (this.statsHistory.length > 100) {
      this.statsHistory.shift();
    }

    this.printCurrentStats(currentStats);
  }

  private calculateThroughput(tenantId: string): number {
    if (this.statsHistory.length < 2) return 0;
    
    const current = this.statsHistory[this.statsHistory.length - 1];
    const previous = this.statsHistory[this.statsHistory.length - 2];
    
    const currentStats = current.find(s => s.tenantId === tenantId);
    const previousStats = previous.find(s => s.tenantId === tenantId);
    
    if (!currentStats || !previousStats) return 0;
    
    const completedDiff = currentStats.completed - previousStats.completed;
    const timeDiff = 5; // 5 seconds between snapshots
    
    return completedDiff / timeDiff;
  }

  private calculateErrorRate(tenantId: string): number {
    if (this.statsHistory.length < 2) return 0;
    
    const current = this.statsHistory[this.statsHistory.length - 1];
    const currentStats = current.find(s => s.tenantId === tenantId);
    
    if (!currentStats) return 0;
    
    const total = currentStats.completed + currentStats.failed;
    return total > 0 ? (currentStats.failed / total) * 100 : 0;
  }

  private printCurrentStats(stats: QueueStats[]): void {
    console.clear();
    console.log('📊 Queue Monitoring Dashboard');
    console.log('============================');
    console.log(`Time: ${new Date().toLocaleTimeString()}`);
    console.log('');

    // Sort by total jobs (waiting + active)
    const sortedStats = stats.sort((a, b) => (b.waiting + b.active) - (a.waiting + a.active));

    console.log('Tenant Queue Status:');
    console.log('-------------------');
    console.log(
      'Tenant'.padEnd(20) +
      'Plan'.padEnd(12) +
      'Concurrency'.padEnd(12) +
      'Waiting'.padEnd(8) +
      'Active'.padEnd(8) +
      'Completed'.padEnd(10) +
      'Failed'.padEnd(8) +
      'Throughput'.padEnd(12) +
      'Error%'.padEnd(8)
    );
    console.log('-'.repeat(100));

    for (const stat of sortedStats) {
      const totalJobs = stat.waiting + stat.active;
      if (totalJobs === 0 && stat.completed === 0 && stat.failed === 0) continue;

      console.log(
        stat.tenantName.substring(0, 19).padEnd(20) +
        stat.plan.padEnd(12) +
        stat.concurrency.toString().padEnd(12) +
        stat.waiting.toString().padEnd(8) +
        stat.active.toString().padEnd(8) +
        stat.completed.toString().padEnd(10) +
        stat.failed.toString().padEnd(8) +
        stat.throughput.toFixed(1).padEnd(12) +
        stat.errorRate.toFixed(1).padEnd(8)
      );
    }

    // Summary statistics
    const totalWaiting = stats.reduce((sum, s) => sum + s.waiting, 0);
    const totalActive = stats.reduce((sum, s) => sum + s.active, 0);
    const totalCompleted = stats.reduce((sum, s) => sum + s.completed, 0);
    const totalFailed = stats.reduce((sum, s) => sum + s.failed, 0);
    const totalThroughput = stats.reduce((sum, s) => sum + s.throughput, 0);

    console.log('');
    console.log('Summary:');
    console.log(`Total Waiting: ${totalWaiting}`);
    console.log(`Total Active: ${totalActive}`);
    console.log(`Total Completed: ${totalCompleted}`);
    console.log(`Total Failed: ${totalFailed}`);
    console.log(`Total Throughput: ${totalThroughput.toFixed(1)} jobs/sec`);
    console.log(`Overall Error Rate: ${totalCompleted + totalFailed > 0 ? ((totalFailed / (totalCompleted + totalFailed)) * 100).toFixed(1) : 0}%`);
  }

  private printSummary(): void {
    if (this.statsHistory.length === 0) return;

    console.log('\n📈 Monitoring Summary');
    console.log('====================');

    const allStats = this.statsHistory.flat();
    const tenantGroups = allStats.reduce((groups, stat) => {
      if (!groups[stat.tenantId]) {
        groups[stat.tenantId] = [];
      }
      groups[stat.tenantId].push(stat);
      return groups;
    }, {} as Record<string, QueueStats[]>);

    for (const [tenantId, stats] of Object.entries(tenantGroups)) {
      if (stats.length === 0) continue;

      const avgThroughput = stats.reduce((sum, s) => sum + s.throughput, 0) / stats.length;
      const maxThroughput = Math.max(...stats.map(s => s.throughput));
      const avgErrorRate = stats.reduce((sum, s) => sum + s.errorRate, 0) / stats.length;
      const maxJobs = Math.max(...stats.map(s => s.waiting + s.active));

      console.log(`\nTenant: ${stats[0].tenantName} (${stats[0].plan})`);
      console.log(`  Avg Throughput: ${avgThroughput.toFixed(1)} jobs/sec`);
      console.log(`  Max Throughput: ${maxThroughput.toFixed(1)} jobs/sec`);
      console.log(`  Avg Error Rate: ${avgErrorRate.toFixed(1)}%`);
      console.log(`  Max Queue Size: ${maxJobs}`);
    }
  }
}

async function main() {
  const app = await NestFactory.createApplicationContext(AppModule);
  
  const queueManager = app.get<TenantQueueManagerService>(TenantQueueManagerService);
  const tenantRepo = app.get<Repository<Tenant>>(getRepositoryToken(Tenant));
  const subscriptionRepo = app.get<Repository<TenantSubscription>>(getRepositoryToken(TenantSubscription));

  const monitor = new QueueMonitor(queueManager, tenantRepo, subscriptionRepo);
  
  const intervalMs = parseInt(process.argv[2]) || 5000;
  console.log(`Starting monitoring with ${intervalMs}ms interval...`);
  
  await monitor.startMonitoring(intervalMs);
}

main().catch(console.error);

