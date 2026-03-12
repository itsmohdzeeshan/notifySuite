import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { NotificationUsage } from '../entities/notification-usage.entity';

@Injectable()
export class UsageService {
  private readonly logger = new Logger(UsageService.name);

  constructor(
    @InjectRepository(NotificationUsage)
    private notificationUsageRepository: Repository<NotificationUsage>,
  ) {}

  async incrementNotificationCount(
    tenantId: string,
    count: number = 1,
    environment: 'sandbox' | 'production' = 'production',
  ): Promise<void> {
    try {
      const now = new Date();
      const year = now.getFullYear();
      const month = now.getMonth() + 1; // JavaScript months are 0-based

      let usage = await this.notificationUsageRepository.findOne({
        where: {
          tenantId,
          year,
          month,
          environment,
        },
      });

      if (!usage) {
        usage = this.notificationUsageRepository.create({
          tenantId,
          year,
          month,
          count: 0,
          environment,
        });
      }

      usage.count += count;
      await this.notificationUsageRepository.save(usage);

      this.logger.log(
        `Incremented notification count for tenant ${tenantId}: +${count}`,
      );
    } catch (error) {
      this.logger.error(
        `Failed to increment notification count for tenant ${tenantId}:`,
        error,
      );
      throw error;
    }
  }

  async getCurrentMonthUsage(
    tenantId: string,
    environment: 'sandbox' | 'production' = 'production',
  ): Promise<number> {
    try {
      const now = new Date();
      const year = now.getFullYear();
      const month = now.getMonth() + 1;

      const usage = await this.notificationUsageRepository.findOne({
        where: {
          tenantId,
          year,
          month,
          environment,
        },
      });

      return usage?.count || 0;
    } catch (error) {
      this.logger.error(
        `Failed to get current month usage for tenant ${tenantId}:`,
        error,
      );
      return 0;
    }
  }

  async getMonthlyUsage(
    tenantId: string,
    year: number,
    month: number,
    environment: 'sandbox' | 'production' = 'production',
  ): Promise<number> {
    try {
      const usage = await this.notificationUsageRepository.findOne({
        where: {
          tenantId,
          year,
          month,
          environment,
        },
      });

      return usage?.count || 0;
    } catch (error) {
      this.logger.error(
        `Failed to get monthly usage for tenant ${tenantId}, year ${year}, month ${month}:`,
        error,
      );
      return 0;
    }
  }

  async getUsageHistory(
    tenantId: string,
    months: number = 12,
  ): Promise<
    Array<{
      year: number;
      month: number;
      count: number;
      period: string;
    }>
  > {
    try {
      const history: Array<{
        year: number;
        month: number;
        count: number;
        period: string;
      }> = [];
      const now = new Date();

      for (let i = months - 1; i >= 0; i--) {
        const date = new Date(now.getFullYear(), now.getMonth() - i, 1);
        const year = date.getFullYear();
        const month = date.getMonth() + 1;

        const usage = await this.getMonthlyUsage(tenantId, year, month);

        history.push({
          year,
          month,
          count: usage,
          period: `${year}-${month.toString().padStart(2, '0')}`,
        });
      }

      return history;
    } catch (error) {
      this.logger.error(
        `Failed to get usage history for tenant ${tenantId}:`,
        error,
      );
      return [];
    }
  }

  async getUsageTrends(tenantId: string): Promise<{
    currentMonth: number;
    previousMonth: number;
    growthRate: number;
    averageMonthlyUsage: number;
  }> {
    try {
      const now = new Date();
      const currentYear = now.getFullYear();
      const currentMonth = now.getMonth() + 1;

      // Get current month usage
      const currentMonthUsage = await this.getMonthlyUsage(
        tenantId,
        currentYear,
        currentMonth,
      );

      // Get previous month usage
      const previousDate = new Date(currentYear, currentMonth - 2, 1); // -2 because getMonth() is 0-based
      const previousYear = previousDate.getFullYear();
      const previousMonth = previousDate.getMonth() + 1;
      const previousMonthUsage = await this.getMonthlyUsage(
        tenantId,
        previousYear,
        previousMonth,
      );

      // Calculate growth rate
      const growthRate =
        previousMonthUsage > 0
          ? ((currentMonthUsage - previousMonthUsage) / previousMonthUsage) *
            100
          : 0;

      // Calculate average monthly usage (last 6 months)
      const history = await this.getUsageHistory(tenantId, 6);
      const averageMonthlyUsage =
        history.reduce((sum, item) => sum + item.count, 0) / history.length;

      return {
        currentMonth: currentMonthUsage,
        previousMonth: previousMonthUsage,
        growthRate,
        averageMonthlyUsage,
      };
    } catch (error) {
      this.logger.error(
        `Failed to get usage trends for tenant ${tenantId}:`,
        error,
      );
      return {
        currentMonth: 0,
        previousMonth: 0,
        growthRate: 0,
        averageMonthlyUsage: 0,
      };
    }
  }

  async incrementSubscriberCount(
    tenantId: string,
    environment: 'sandbox' | 'production' = 'production',
  ): Promise<void> {
    try {
      const now = new Date();
      const year = now.getFullYear();
      const month = now.getMonth() + 1;

      let usage = await this.notificationUsageRepository.findOne({
        where: {
          tenantId,
          year,
          month,
          environment,
        },
      });

      if (!usage) {
        usage = this.notificationUsageRepository.create({
          tenantId,
          year,
          month,
          count: 0,
          subscriberCount: 0,
          environment,
        });
      }

      usage.subscriberCount += 1;
      await this.notificationUsageRepository.save(usage);

      this.logger.log(
        `Incremented subscriber count for tenant ${tenantId}: +1`,
      );
    } catch (error) {
      this.logger.error(
        `Failed to increment subscriber count for tenant ${tenantId}:`,
        error,
      );
      throw error;
    }
  }

  async decrementSubscriberCount(
    tenantId: string,
    environment: 'sandbox' | 'production' = 'production',
  ): Promise<void> {
    try {
      const now = new Date();
      const year = now.getFullYear();
      const month = now.getMonth() + 1;

      let usage = await this.notificationUsageRepository.findOne({
        where: {
          tenantId,
          year,
          month,
          environment,
        },
      });

      if (!usage) {
        usage = this.notificationUsageRepository.create({
          tenantId,
          year,
          month,
          count: 0,
          subscriberCount: 0,
          environment,
        });
      }

      usage.subscriberCount = Math.max(0, usage.subscriberCount - 1);
      await this.notificationUsageRepository.save(usage);

      this.logger.log(
        `Decremented subscriber count for tenant ${tenantId}: -1`,
      );
    } catch (error) {
      this.logger.error(
        `Failed to decrement subscriber count for tenant ${tenantId}:`,
        error,
      );
      throw error;
    }
  }

  async getSubscriberCount(
    tenantId: string,
    environment: 'sandbox' | 'production' = 'production',
  ): Promise<number> {
    try {
      const now = new Date();
      const year = now.getFullYear();
      const month = now.getMonth() + 1;

      const usage = await this.notificationUsageRepository.findOne({
        where: {
          tenantId,
          year,
          month,
          environment,
        },
      });

      return usage?.subscriberCount || 0;
    } catch (error) {
      this.logger.error(
        `Failed to get subscriber count for tenant ${tenantId}:`,
        error,
      );
      return 0;
    }
  }

  async resetMonthlyUsage(tenantId: string): Promise<void> {
    try {
      const now = new Date();
      const year = now.getFullYear();
      const month = now.getMonth() + 1;

      await this.notificationUsageRepository.update(
        { tenantId, year, month },
        { count: 0, subscriberCount: 0 },
      );

      this.logger.log(`Reset monthly usage for tenant ${tenantId}`);
    } catch (error) {
      this.logger.error(
        `Failed to reset monthly usage for tenant ${tenantId}:`,
        error,
      );
      throw error;
    }
  }

  async incrementProjectCount(
    tenantId: string,
    environment: 'sandbox' | 'production' = 'production',
  ): Promise<void> {
    try {
      const now = new Date();
      const year = now.getFullYear();
      const month = now.getMonth() + 1;

      let usage = await this.notificationUsageRepository.findOne({
        where: {
          tenantId,
          year,
          month,
          environment,
        },
      });

      if (!usage) {
        usage = this.notificationUsageRepository.create({
          tenantId,
          year,
          month,
          count: 0,
          subscriberCount: 0,
          projectCount: 0,
          environment,
        });
      }

      // Initialize projectCount if it doesn't exist
      if (usage.projectCount === undefined) {
        usage.projectCount = 0;
      }

      usage.projectCount += 1;
      await this.notificationUsageRepository.save(usage);

      this.logger.log(`Incremented project count for tenant ${tenantId}: +1`);
    } catch (error) {
      this.logger.error(
        `Failed to increment project count for tenant ${tenantId}:`,
        error,
      );
      throw error;
    }
  }

  async getProjectCount(tenantId: string): Promise<number> {
    try {
      const result = await this.notificationUsageRepository
        .createQueryBuilder('usage')
        .select('COALESCE(SUM(usage.projectCount), 0)', 'total')
        .where('usage.tenantId = :tenantId', { tenantId })
        .andWhere('usage.environment = :environment', { environment: 'production' })
        .getRawOne();

      return parseInt(result?.total || '0', 10);
    } catch (error) {
      this.logger.error(
        `Failed to get project count for tenant ${tenantId}:`,
        error,
      );
      return 0;
    }
  }

  async getUsageOverview(tenantId: string): Promise<{
    notifications: { production: number; sandbox: number; total: number };
    subscribers: { production: number; sandbox: number; total: number };
    projects: { production: number; sandbox: number; total: number };
  }> {
    try {
      const now = new Date();
      const year = now.getFullYear();
      const month = now.getMonth() + 1;

      // Get all usage data for current month in a single query
      const usageData = await this.notificationUsageRepository.find({
        where: {
          tenantId,
          year,
          month,
        },
      });

      // Initialize default values
      const result = {
        notifications: { production: 0, sandbox: 0, total: 0 },
        subscribers: { production: 0, sandbox: 0, total: 0 },
        projects: { production: 0, sandbox: 0, total: 0 },
      };

      // Process the data
      usageData.forEach((usage) => {
        const env = usage.environment || 'production';

        result.notifications[env] = usage.count || 0;
        result.subscribers[env] = usage.subscriberCount || 0;
        result.projects[env] = usage.projectCount || 0;
      });

      // Calculate totals
      result.notifications.total =
        result.notifications.production + result.notifications.sandbox;
      result.subscribers.total =
        result.subscribers.production + result.subscribers.sandbox;
      // For projects, only count production (sandbox is part of the same project)
      result.projects.total = result.projects.production;

      this.logger.log(
        `Retrieved usage overview for tenant ${tenantId}:`,
        result,
      );
      return result;
    } catch (error) {
      this.logger.error(
        `Failed to get usage overview for tenant ${tenantId}:`,
        error,
      );
      return {
        notifications: { production: 0, sandbox: 0, total: 0 },
        subscribers: { production: 0, sandbox: 0, total: 0 },
        projects: { production: 0, sandbox: 0, total: 0 },
      };
    }
  }
}
