import { Controller, Get, HttpStatus, HttpException } from '@nestjs/common';
import { DatabaseService, ConnectionPoolStats } from './database.service';

@Controller('database')
export class DatabaseController {
  constructor(private readonly databaseService: DatabaseService) {}

  /**
   * Get connection pool health status
   */
  @Get('health')
  async getHealth() {
    try {
      const health = await this.databaseService.healthCheck();

      return {
        status: health.status,
        details: health.details,
        timestamp: new Date().toISOString(),
        poolStats: health.poolStats,
      };
    } catch (error) {
      throw new HttpException(
        {
          status: 'error',
          message: 'Failed to check database health',
          error: error.message,
        },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  /**
   * Get detailed connection pool statistics
   */
  @Get('stats')
  async getPoolStats(): Promise<{
    status: string;
    data: ConnectionPoolStats;
    timestamp: string;
  }> {
    try {
      const stats = await this.databaseService.getConnectionPoolStats();

      return {
        status: 'success',
        data: stats,
        timestamp: new Date().toISOString(),
      };
    } catch (error) {
      throw new HttpException(
        {
          status: 'error',
          message: 'Failed to get connection pool statistics',
          error: error.message,
        },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  /**
   * Get connection pool configuration
   */
  @Get('config')
  async getPoolConfig() {
    try {
      const config = this.databaseService.getConnectionPoolConfig();

      return {
        status: 'success',
        data: config,
        timestamp: new Date().toISOString(),
      };
    } catch (error) {
      throw new HttpException(
        {
          status: 'error',
          message: 'Failed to get connection pool configuration',
          error: error.message,
        },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  /**
   * Get connection pool recommendations
   */
  @Get('recommendations')
  async getRecommendations() {
    try {
      const recommendations = this.databaseService.getPoolRecommendations();

      return {
        status: 'success',
        data: recommendations,
        timestamp: new Date().toISOString(),
      };
    } catch (error) {
      throw new HttpException(
        {
          status: 'error',
          message: 'Failed to get connection pool recommendations',
          error: error.message,
        },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  /**
   * Get comprehensive database status
   */
  @Get('status')
  async getStatus() {
    try {
      const [health, stats, config, recommendations] = await Promise.all([
        this.databaseService.healthCheck(),
        this.databaseService.getConnectionPoolStats(),
        this.databaseService.getConnectionPoolConfig(),
        this.databaseService.getPoolRecommendations(),
      ]);

      return {
        status: 'success',
        data: {
          health,
          stats,
          config,
          recommendations,
        },
        timestamp: new Date().toISOString(),
      };
    } catch (error) {
      throw new HttpException(
        {
          status: 'error',
          message: 'Failed to get database status',
          error: error.message,
        },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }
}
