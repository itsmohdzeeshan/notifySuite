import { Controller, Get } from '@nestjs/common';
import {
  HealthCheck,
  HealthCheckService,
  TypeOrmHealthIndicator,
  MemoryHealthIndicator,
  DiskHealthIndicator,
  HttpHealthIndicator,
} from '@nestjs/terminus';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import { ConfigService } from '../config/config.service';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { Logger } from '@nestjs/common';
import { MemoryMonitorService } from '../common/services/memory-monitor.service';

@ApiTags('Health')
@Controller('health')
export class HealthController {
  private readonly logger = new Logger(HealthController.name);

  constructor(
    private health: HealthCheckService,
    private db: TypeOrmHealthIndicator,
    private http: HttpHealthIndicator,
    private memory: MemoryHealthIndicator,
    private disk: DiskHealthIndicator,
    @InjectDataSource() private dataSource: DataSource,
    private config: ConfigService,
    private memoryMonitor: MemoryMonitorService,
  ) {}

  @Get()
  @HealthCheck()
  @ApiOperation({
    summary: 'Simple health check for Docker (database + basic memory)',
  })
  async check() {
    const startTime = Date.now();

    try {
      // Simplified health check for Docker environments
      const result = await this.health.check([
        () => this.db.pingCheck('database'),
        // More relaxed memory check for Docker
        () => this.memory.checkHeap('memory_heap', 3 * 1024 * 1024 * 1024), // 3GB instead of 1GB
      ]);

      const duration = Date.now() - startTime;
      this.logger.log(`Health check completed in ${duration}ms`);

      return {
        ...result,
        timestamp: new Date().toISOString(),
        duration: `${duration}ms`,
      };
    } catch (error) {
      this.logger.error('Health check failed:', error);
      throw error;
    }
  }

  @Get('detailed')
  @HealthCheck()
  @ApiOperation({ summary: 'Detailed health check with all indicators' })
  async detailedCheck() {
    const startTime = Date.now();
    const result = await this.health.check([
      () => this.db.pingCheck('database'),

      async () => {
        const queryRunner = this.dataSource.createQueryRunner();
        const poolState = await queryRunner.query(
          'SELECT count(*) as count FROM pg_stat_activity',
        );
        await queryRunner.release();
        return {
          poolConnections: {
            status: 'up',
            details: { activeConnections: poolState[0].count },
          },
        };
      },

      () => this.memory.checkHeap('memory_heap', 1024 * 1024 * 1024),
      () => this.memory.checkRSS('memory_rss', 2 * 1024 * 1024 * 1024),

      () =>
        this.disk.checkStorage('storage', {
          thresholdPercent: 0.9,
          path: '/',
        }),

      () => this.http.pingCheck('google', 'https://google.com'),

      async () => ({
        systemMetrics: {
          status: 'up',
          details: {
            uptime: process.uptime(),
            memoryUsage: process.memoryUsage(),
            cpuUsage: process.cpuUsage(),
          },
        },
      }),
    ]);

    const duration = Date.now() - startTime;
    this.logger.log(`Detailed health check completed in ${duration}ms`);

    if (result.status === 'error') {
      this.sendHealthAlert(result);
    }

    return {
      ...result,
      timestamp: new Date().toISOString(),
      duration: `${duration}ms`,
    };
  }

  @Get('liveness')
  @HealthCheck()
  @ApiOperation({ summary: 'Check if the application is live' })
  liveness() {
    return {
      status: 'ok',
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
    };
  }

  @Get('readiness')
  @HealthCheck()
  @ApiOperation({
    summary: 'Check if the application is ready to accept traffic',
  })
  async readiness() {
    const [dbStatus, memoryStatus] = await Promise.all([
      this.db.pingCheck('database'),
      this.memory.checkHeap('memory_heap', 3 * 1024 * 1024 * 1024), // More relaxed for Docker
    ]);

    const isHealthy =
      dbStatus.database.status === 'up' &&
      memoryStatus['memory_heap'].status === 'up';

    return {
      status: isHealthy ? 'ok' : 'error',
      timestamp: new Date().toISOString(),
      checks: {
        database: dbStatus,
        memory: memoryStatus,
      },
    };
  }

  @Get('memory')
  @ApiOperation({
    summary: 'Get detailed memory usage statistics',
  })
  async getMemoryStats() {
    const memoryHealth = this.memoryMonitor.getMemoryHealth();
    const stats = this.memoryMonitor.getMemoryStats();
    const detailedInfo = this.memoryMonitor.getDetailedMemoryInfo();
    
    return {
      status: memoryHealth.status,
      message: memoryHealth.message,
      stats: {
        heapUsed: `${stats.heapUsedMB}MB`,
        heapTotal: `${stats.heapTotalMB}MB`,
        rss: `${stats.rssMB}MB`,
        external: `${stats.externalMB}MB`,
        usagePercentage: `${stats.usagePercentage.toFixed(1)}%`
      },
      thresholds: {
        warning: '500MB',
        critical: '800MB'
      },
      detailed: detailedInfo,
      timestamp: new Date().toISOString()
    };
  }

  private async sendHealthAlert(healthResult: any) {
    this.logger.error('Health check failed', healthResult);
  }
}
