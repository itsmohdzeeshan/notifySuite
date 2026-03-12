import {
  Injectable,
  NotFoundException,
  BadRequestException,
  Logger,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import {
  Repository,
  Between,
  LessThanOrEqual,
  MoreThanOrEqual,
  IsNull,
  Brackets,
  In,
} from 'typeorm';
import {
  TenantNotification,
  TenantNotificationType,
  TenantNotificationPriority,
  TenantNotificationCategory,
} from './entities/tenant-notification.entity';
import { addDays, isAfter } from 'date-fns';
import { NotificationResponseDto } from './dto/notification-response.dto';

@Injectable()
export class TenantNotificationService {
  private readonly logger = new Logger(TenantNotificationService.name);

  constructor(
    @InjectRepository(TenantNotification)
    private readonly tenantNotificationRepository: Repository<TenantNotification>,
  ) {}

  async createWelcomeNotification(
    tenantId: string,
  ): Promise<TenantNotification> {
    this.logger.log('Creating welcome notification for tenant', tenantId);
    
    // Check if welcome notification already exists for this tenant
    const existingWelcome = await this.tenantNotificationRepository.findOne({
      where: {
        tenantId,
        type: TenantNotificationType.WELCOME,
      },
    });

    if (existingWelcome) {
      this.logger.log('Welcome notification already exists for tenant', tenantId);
      return existingWelcome;
    }

    return this.createNotification({
      tenantId,
      type: TenantNotificationType.WELCOME,
      category: TenantNotificationCategory.SYSTEM,
      priority: TenantNotificationPriority.MEDIUM,
      title: 'Welcome to NotifySuite!',
      message:
        "Thank you for choosing NotifySuite. We're excited to have you on board!",
      actionData: {
        type: 'welcome',
        url: '/',
        buttonText: 'Get Started',
      },
    });
  }

  async createSubscriptionExpiringNotification(
    tenantId: string,
    daysUntilExpiry: number,
    planName: string,
  ): Promise<TenantNotification> {
    const priority =
      daysUntilExpiry <= 3
        ? TenantNotificationPriority.URGENT
        : TenantNotificationPriority.HIGH;
    return this.createNotification({
      tenantId,
      type: TenantNotificationType.SUBSCRIPTION_EXPIRING,
      category: TenantNotificationCategory.BILLING,
      priority,
      title: `Subscription Expiring Soon`,
      message: `Your ${planName} subscription will expire in ${daysUntilExpiry} days. Renew now to avoid service interruption.`,
      actionData: {
        type: 'subscription',
        url: '/billing/renew',
        buttonText: 'Renew Subscription',
      },
      actionRequiredBy: addDays(new Date(), daysUntilExpiry),
    });
  }

  async createPaymentFailedNotification(
    tenantId: string,
    amount: number,
    reason: string,
  ): Promise<TenantNotification> {
    return this.createNotification({
      tenantId,
      type: TenantNotificationType.PAYMENT_FAILED,
      category: TenantNotificationCategory.BILLING,
      priority: TenantNotificationPriority.HIGH,
      title: 'Payment Failed',
      message: `Your payment of $${amount} has failed. Reason: ${reason}`,
      actionData: {
        type: 'payment',
        url: '/billing/payment',
        buttonText: 'Update Payment Method',
      },
    });
  }

  async createSecurityAlertNotification(
    tenantId: string,
    title: string,
    message: string,
    metadata: Record<string, any>,
  ): Promise<TenantNotification> {
    return this.createNotification({
      tenantId,
      type: TenantNotificationType.SECURITY_ALERT,
      category: TenantNotificationCategory.SECURITY,
      priority: TenantNotificationPriority.URGENT,
      title,
      message,
      metadata,
      actionData: {
        type: 'security',
        url: '/security',
        buttonText: 'Review Security Settings',
      },
    });
  }

  async createMaintenanceNotification(
    tenantId: string,
    title: string,
    message: string,
    startTime: Date,
    endTime: Date,
  ): Promise<TenantNotification> {
    return this.createNotification({
      tenantId,
      type: TenantNotificationType.MAINTENANCE,
      category: TenantNotificationCategory.MAINTENANCE,
      priority: TenantNotificationPriority.HIGH,
      title,
      message,
      metadata: { startTime, endTime },
      expiresAt: endTime,
    });
  }

  async createApiUsageAlertNotification(
    tenantId: string,
    endpoint: string,
    currentUsage: number,
    limit: number,
    timeFrame: string,
  ): Promise<TenantNotification> {
    const percentage = (currentUsage / limit) * 100;
    const priority =
      percentage >= 90
        ? TenantNotificationPriority.URGENT
        : TenantNotificationPriority.HIGH;

    return this.createNotification({
      tenantId,
      type: TenantNotificationType.API_USAGE_ALERT,
      category: TenantNotificationCategory.USAGE,
      priority,
      title: 'API Usage Alert',
      message: `You have used ${currentUsage} out of ${limit} API calls for ${endpoint} in the last ${timeFrame}.`,
      metadata: { endpoint, currentUsage, limit, timeFrame, percentage },
      actionData: {
        type: 'usage',
        url: '/api/usage',
        buttonText: 'View Usage Details',
      },
    });
  }

  async createFileUploadStartedNotification(
    tenantId: string,
    projectId: string,
    fileName: string,
    fileSizeMB: number,
    totalChunks: number,
  ): Promise<TenantNotification> {
    return this.createNotification({
      tenantId,
      type: TenantNotificationType.FILE_UPLOAD_STARTED,
      category: TenantNotificationCategory.FILE_OPERATIONS,
      priority: TenantNotificationPriority.MEDIUM,
      title: 'File Upload Started',
      message: `Started uploading ${fileName} (${fileSizeMB.toFixed(2)} MB) in ${totalChunks} chunks.`,
      metadata: {
        projectId,
        fileName,
        fileSizeMB,
        totalChunks,
        uploadStartedAt: new Date().toISOString(),
      },
      actionData: {
        type: 'file_upload',
        url: `/dashboard/projects/${projectId}/file-ops`,
        buttonText: 'View Progress',
      },
    });
  }

  async createFileUploadCompletedNotification(
    tenantId: string,
    projectId: string,
    fileName: string,
    fileSizeMB: number,
    totalChunks: number,
    uploadDuration: number, // in seconds
  ): Promise<TenantNotification> {
    return this.createNotification({
      tenantId,
      type: TenantNotificationType.FILE_UPLOAD_COMPLETED,
      category: TenantNotificationCategory.FILE_OPERATIONS,
      priority: TenantNotificationPriority.MEDIUM,
      title: 'File Upload Completed',
      message: `Successfully uploaded ${fileName} (${fileSizeMB.toFixed(2)} MB) in ${uploadDuration} seconds. Processing will begin shortly.`,
      metadata: {
        projectId,
        fileName,
        fileSizeMB,
        totalChunks,
        uploadDuration,
        uploadCompletedAt: new Date().toISOString(),
      },
      actionData: {
        type: 'file_upload',
        url: `/dashboard/projects/${projectId}/file-ops`,
        buttonText: 'View Status',
      },
    });
  }

  async createFileImportStartedNotification(
    tenantId: string,
    projectId: string,
    fileName: string,
    fileSizeMB: number,
    estimatedRows: number,
  ): Promise<TenantNotification> {
    return this.createNotification({
      tenantId,
      type: TenantNotificationType.FILE_IMPORT_STARTED,
      category: TenantNotificationCategory.FILE_OPERATIONS,
      priority: TenantNotificationPriority.MEDIUM,
      title: 'File Import Started',
      message: `Started importing ${fileName} (${fileSizeMB.toFixed(2)} MB) with approximately ${estimatedRows.toLocaleString()} rows.`,
      metadata: {
        projectId,
        fileName,
        fileSizeMB,
        estimatedRows,
        importStartedAt: new Date().toISOString(),
      },
      actionData: {
        type: 'file_import',
        url: `/dashboard/projects/${projectId}/file-ops`,
        buttonText: 'View Progress',
      },
    });
  }

  async createFileImportCompletedNotification(
    tenantId: string,
    projectId: string,
    fileName: string,
    result: {
      total: number;
      imported: number;
      updated: number;
      failed: number;
      subscribersCreated: number;
      duplicates: number;
    },
    processingDuration: number, // in seconds
  ): Promise<TenantNotification> {
    const successRate = (
      ((result.imported + result.updated) / result.total) *
      100
    ).toFixed(1);

    return this.createNotification({
      tenantId,
      type: TenantNotificationType.FILE_IMPORT_COMPLETED,
      category: TenantNotificationCategory.FILE_OPERATIONS,
      priority: TenantNotificationPriority.MEDIUM,
      title: 'File Import Completed',
      message: `Successfully imported ${fileName}: ${result.imported.toLocaleString()} imported, ${result.updated.toLocaleString()} updated, ${result.failed.toLocaleString()} failed, ${result.duplicates.toLocaleString()} duplicates (${successRate}% success rate).`,
      metadata: {
        projectId,
        fileName,
        result,
        processingDuration,
        successRate: parseFloat(successRate),
        importCompletedAt: new Date().toISOString(),
      },
      actionData: {
        type: 'file_import',
        url: `/dashboard/projects/${projectId}/file-ops`,
        buttonText: 'View Results',
      },
    });
  }

  async createFileImportFailedNotification(
    tenantId: string,
    projectId: string,
    fileName: string,
    error: string,
    partialResult?: {
      total: number;
      imported: number;
      updated: number;
      failed: number;
      subscribersCreated: number;
      duplicates: number;
    },
  ): Promise<TenantNotification> {
    return this.createNotification({
      tenantId,
      type: TenantNotificationType.FILE_IMPORT_FAILED,
      category: TenantNotificationCategory.FILE_OPERATIONS,
      priority: TenantNotificationPriority.HIGH,
      title: 'File Import Failed',
      message: `Failed to import ${fileName}: ${error}${partialResult ? ` (${partialResult.imported.toLocaleString()} tokens were imported before failure)` : ''}.`,
      metadata: {
        projectId,
        fileName,
        error,
        partialResult,
        importFailedAt: new Date().toISOString(),
      },
      actionData: {
        type: 'file_import',
        url: `/dashboard/projects/${projectId}/file-ops`,
        buttonText: 'Retry Import',
      },
    });
  }

  async createBatchNotificationQueuedNotification(
    tenantId: string,
    projectId: string,
    totalSubscribers: number,
    jobId: string,
    notificationTitle: string,
  ): Promise<TenantNotification> {
    return this.createNotification({
      tenantId,
      type: TenantNotificationType.BATCH_NOTIFICATION_QUEUED,
      category: TenantNotificationCategory.NOTIFICATIONS,
      priority: TenantNotificationPriority.MEDIUM,
      title: 'Batch Notification Queued',
      message: `Your notification "${notificationTitle}" has been queued for ${totalSubscribers.toLocaleString()} subscribers. Processing will begin shortly.`,
      metadata: {
        projectId,
        totalSubscribers,
        jobId,
        notificationTitle,
        queuedAt: new Date().toISOString(),
      },
      actionData: {
        type: 'batch_notification',
        url: `/dashboard/projects/${projectId}/notifications`,
        buttonText: 'View Status',
      },
    });
  }

  async createBatchNotificationCompletedNotification(
    tenantId: string,
    projectId: string,
    jobId: string,
    result: {
      totalProcessed: number;
      successCount: number;
      errorCount: number;
      processingDuration: number;
    },
    notificationTitle: string,
  ): Promise<TenantNotification> {
    const successRate =
      result.totalProcessed > 0
        ? ((result.successCount / result.totalProcessed) * 100).toFixed(1)
        : '0';

    return this.createNotification({
      tenantId,
      type: TenantNotificationType.BATCH_NOTIFICATION_COMPLETED,
      category: TenantNotificationCategory.NOTIFICATIONS,
      priority: TenantNotificationPriority.MEDIUM,
      title: 'Batch Notification Completed',
      message: `Successfully processed notification "${notificationTitle}": ${result.successCount.toLocaleString()} successful, ${result.errorCount.toLocaleString()} failed (${successRate}% success rate) in ${result.processingDuration}s.`,
      metadata: {
        projectId,
        jobId,
        result,
        notificationTitle,
        successRate: parseFloat(successRate),
        completedAt: new Date().toISOString(),
      },
      actionData: {
        type: 'batch_notification',
        url: `/dashboard/projects/${projectId}/notifications`,
        buttonText: 'View Results',
      },
    });
  }

  async createBatchNotificationFailedNotification(
    tenantId: string,
    projectId: string,
    jobId: string,
    error: string,
    partialResult?: {
      totalProcessed: number;
      successCount: number;
      errorCount: number;
    },
    notificationTitle?: string,
  ): Promise<TenantNotification> {
    return this.createNotification({
      tenantId,
      type: TenantNotificationType.BATCH_NOTIFICATION_FAILED,
      category: TenantNotificationCategory.NOTIFICATIONS,
      priority: TenantNotificationPriority.HIGH,
      title: 'Batch Notification Failed',
      message: `Failed to process notification${notificationTitle ? ` "${notificationTitle}"` : ''}: ${error}${partialResult ? ` (${partialResult.successCount.toLocaleString()} notifications were processed before failure)` : ''}.`,
      metadata: {
        projectId,
        jobId,
        error,
        partialResult,
        notificationTitle,
        failedAt: new Date().toISOString(),
      },
      actionData: {
        type: 'batch_notification',
        url: `/dashboard/projects/${projectId}/notifications`,
        buttonText: 'Retry',
      },
    });
  }

  async createCampaignActivatedNotification(
    tenantId: string,
    projectId: string,
    totalSubscribers: number,
    jobId: string,
    campaignTitle: string,
  ): Promise<TenantNotification> {
    return this.createNotification({
      tenantId,
      type: TenantNotificationType.CAMPAIGN_ACTIVATED,
      category: TenantNotificationCategory.CAMPAIGNS,
      priority: TenantNotificationPriority.MEDIUM,
      title: 'Campaign Activated',
      message: `Your campaign "${campaignTitle}" has been activated for ${totalSubscribers.toLocaleString()} subscribers. Processing will begin shortly.`,
      metadata: {
        projectId,
        totalSubscribers,
        jobId,
        campaignTitle,
        activatedAt: new Date().toISOString(),
      },
      actionData: {
        type: 'campaign',
        url: `/dashboard/projects/${projectId}/campaigns`,
        buttonText: 'View Status',
      },
    });
  }

  async createCampaignCompletedNotification(
    tenantId: string,
    projectId: string,
    campaignId: string,
    result: {
      totalSubscribers: number;
      processedSubscribers: number;
      batchCount: number;
      processingDuration: number;
    },
    campaignTitle: string,
  ): Promise<TenantNotification> {
    return this.createNotification({
      tenantId,
      type: TenantNotificationType.CAMPAIGN_COMPLETED,
      category: TenantNotificationCategory.CAMPAIGNS,
      priority: TenantNotificationPriority.MEDIUM,
      title: 'Campaign Completed',
      message: `Successfully completed campaign "${campaignTitle}": ${result.processedSubscribers.toLocaleString()} subscribers processed in ${result.batchCount} batches (${result.processingDuration}ms).`,
      metadata: {
        projectId,
        campaignId,
        result,
        campaignTitle,
        completedAt: new Date().toISOString(),
      },
      actionData: {
        type: 'campaign',
        url: `/dashboard/projects/${projectId}/campaigns/${campaignId}`,
        buttonText: 'View Results',
      },
    });
  }

  async createCampaignFailedNotification(
    tenantId: string,
    projectId: string,
    campaignId: string,
    error: string,
    partialResult?: {
      totalSubscribers: number;
      processedSubscribers: number;
      batchCount: number;
    },
    campaignTitle?: string,
  ): Promise<TenantNotification> {
    return this.createNotification({
      tenantId,
      type: TenantNotificationType.CAMPAIGN_FAILED,
      category: TenantNotificationCategory.CAMPAIGNS,
      priority: TenantNotificationPriority.HIGH,
      title: 'Campaign Failed',
      message: `Failed to complete campaign${campaignTitle ? ` "${campaignTitle}"` : ''}: ${error}${partialResult ? ` (${partialResult.processedSubscribers.toLocaleString()} subscribers were processed before failure)` : ''}.`,
      metadata: {
        projectId,
        campaignId,
        error,
        partialResult,
        campaignTitle,
        failedAt: new Date().toISOString(),
      },
      actionData: {
        type: 'campaign',
        url: `/dashboard/projects/${projectId}/campaigns/${campaignId}`,
        buttonText: 'Retry',
      },
    });
  }

  private async createNotification(data: {
    tenantId: string;
    type: TenantNotificationType;
    category: TenantNotificationCategory;
    priority: TenantNotificationPriority;
    title: string;
    message: string;
    metadata?: Record<string, any>;
    actionData?: {
      type: string;
      url?: string;
      buttonText?: string;
      confirmText?: string;
    };
    expiresAt?: Date;
    actionRequiredBy?: Date;
  }): Promise<TenantNotification> {
    try {
      const notification = this.tenantNotificationRepository.create(data);
      return await this.tenantNotificationRepository.save(notification);
    } catch (error) {
      throw new BadRequestException(
        `Failed to create notification: ${error.message}`,
      );
    }
  }

  async getTenantNotifications(
    tenantId: string,
    options: {
      skip?: number;
      take?: number;
      isRead?: boolean;
      isArchived?: boolean;
      type?: TenantNotificationType;
      category?: TenantNotificationCategory;
      priority?: TenantNotificationPriority;
      startDate?: Date;
      endDate?: Date;
    } = {},
  ): Promise<{ data: TenantNotification[]; total: number }> {
    const {
      skip = 0,
      take = 10,
      isRead,
      isArchived = false,
      type,
      category,
      priority,
      startDate,
      endDate,
    } = options;

    this.logger.debug('getTenantNotifications called with:', { tenantId, options });

    // Use query builder for more complex where conditions
    const queryBuilder = this.tenantNotificationRepository
      .createQueryBuilder('notification')
      .where('notification.tenantId = :tenantId', { tenantId });

    if (typeof isRead === 'boolean') {
      queryBuilder.andWhere('notification.isRead = :isRead', { isRead });
    }

    if (type) {
      queryBuilder.andWhere('notification.type = :type', { type });
    }

    if (category) {
      queryBuilder.andWhere('notification.category = :category', { category });
    }

    if (priority) {
      queryBuilder.andWhere('notification.priority = :priority', { priority });
    }

    if (startDate && endDate) {
      queryBuilder.andWhere(
        'notification.createdAt BETWEEN :startDate AND :endDate',
        { startDate, endDate },
      );
    }

    // Handle isArchived parameter - convert string to boolean if needed
    let isArchivedValue = isArchived;
    if (typeof isArchived === 'string') {
      isArchivedValue = isArchived === 'true';
    }

    // Fix the isArchived logic - when isArchived is false, we want non-archived notifications
    // when isArchived is true, we want archived notifications
    // if (isArchivedValue === true) {
    //   queryBuilder.andWhere('notification.isArchived = :isArchived', { isArchived: true });
    // } else {
    //   // For non-archived (default), we want notifications that are either false or NULL
    //   queryBuilder.andWhere('(notification.isArchived = :isArchived OR notification.isArchived IS NULL)', { isArchived: false });
    // }

    queryBuilder
      .orderBy('notification.createdAt', 'DESC')
      .skip(skip)
      .take(take);

    this.logger.debug('Generated SQL:', queryBuilder.getSql());
    this.logger.debug('Query parameters:', queryBuilder.getParameters());

    try {
      const [data, total] = await queryBuilder.getManyAndCount();

      this.logger.log(
        `Found ${data.length} notifications out of ${total} total for tenant ${tenantId}`,
      );

      if (data.length > 0) {
        this.logger.debug('First notification sample:', {
          id: data[0].id,
          type: data[0].type,
          category: data[0].category,
          isArchived: data[0].isArchived,
          isRead: data[0].isRead,
          createdAt: data[0].createdAt,
        });
      }

      return { data, total };
    } catch (error) {
      this.logger.error('Error in getTenantNotifications:', error.message, error.stack);
      throw error;
    }
  }

  async markAsRead(
    notificationId: string,
    tenantId: string,
  ): Promise<TenantNotification> {
    const notification = await this.tenantNotificationRepository.findOne({
      where: { id: notificationId, tenantId },
    });

    if (!notification) {
      throw new NotFoundException('Notification not found');
    }

    notification.isRead = true;
    return this.tenantNotificationRepository.save(notification);
  }

  async markAllAsRead(tenantId: string): Promise<void> {
    await this.tenantNotificationRepository.update(
      { tenantId, isRead: false },
      { isRead: true },
    );
  }

  async archiveNotification(
    notificationId: string,
    tenantId: string,
  ): Promise<TenantNotification> {
    const notification = await this.tenantNotificationRepository.findOne({
      where: { id: notificationId, tenantId },
    });

    if (!notification) {
      throw new NotFoundException('Notification not found');
    }

    notification.isArchived = true;
    return this.tenantNotificationRepository.save(notification);
  }

  async archiveAllNotifications(tenantId: string): Promise<void> {
    await this.tenantNotificationRepository.update(
      { tenantId, isArchived: false },
      { isArchived: true },
    );
  }

  async getUnreadCount(tenantId: string): Promise<number> {
    return this.tenantNotificationRepository.count({
      where: [
        {
          tenantId,
          isRead: false,
          isArchived: false,
          expiresAt: MoreThanOrEqual(new Date()),
        },
        {
          tenantId,
          isRead: false,
          isArchived: false,
          expiresAt: IsNull(),
        },
      ],
    });
  }

  async getActionRequiredCount(tenantId: string): Promise<number> {
    return this.tenantNotificationRepository.count({
      where: {
        tenantId,
        isRead: false,
        isArchived: false,
        actionRequiredBy: MoreThanOrEqual(new Date()),
      },
    });
  }

  async cleanupExpiredNotifications(): Promise<void> {
    await this.tenantNotificationRepository.update(
      {
        expiresAt: LessThanOrEqual(new Date()),
        isArchived: false,
      },
      { isArchived: true },
    );
  }

  // Debug method to check all notifications for a tenant
  async debugTenantNotifications(
    tenantId: string,
  ): Promise<{ all: TenantNotification[]; count: number }> {
    this.logger.debug(`Debug: Checking all notifications for tenant ${tenantId}`);

    const queryBuilder = this.tenantNotificationRepository
      .createQueryBuilder('notification')
      .where('notification.tenantId = :tenantId', { tenantId })
      .orderBy('notification.createdAt', 'DESC');

    const allNotifications = await queryBuilder.getMany();

    this.logger.debug(
      `Debug: Found ${allNotifications.length} total notifications for tenant ${tenantId}`,
    );

    if (allNotifications.length > 0) {
      this.logger.debug('Debug: Sample notification:', {
        id: allNotifications[0].id,
        type: allNotifications[0].type,
        category: allNotifications[0].category,
        isArchived: allNotifications[0].isArchived,
        isRead: allNotifications[0].isRead,
        createdAt: allNotifications[0].createdAt,
      });
    }

    return { all: allNotifications, count: allNotifications.length };
  }

  // Debug method to check database schema
  async debugDatabaseSchema(): Promise<any> {
    this.logger.debug(
      'Debug: Checking database schema for tenant_notifications table',
    );

    try {
      // Check if the table exists and get column information
      const result = await this.tenantNotificationRepository.query(`
        SELECT column_name, data_type, is_nullable, column_default 
        FROM information_schema.columns 
        WHERE table_name = 'tenant_notifications' 
        ORDER BY ordinal_position;
      `);

      this.logger.debug('Debug: Database schema:', result);

      // Check sample data to see what values exist
      const sampleData = await this.tenantNotificationRepository.query(`
        SELECT id, "tenantId", type, "isArchived", "isRead", "createdAt" 
        FROM tenant_notifications 
        LIMIT 5;
      `);

      this.logger.debug('Debug: Sample data from database:', sampleData);

      return { schema: result, sampleData };
    } catch (error) {
      this.logger.error('Debug: Error checking database schema:', error);
      return { error: error.message };
    }
  }
}
