import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
} from 'typeorm';

export enum TenantNotificationType {
  WELCOME = 'WELCOME',
  CRON_FAILED = 'CRON_FAILED',
  LIMIT_REACHED = 'LIMIT_REACHED',
  SYSTEM_ALERT = 'SYSTEM_ALERT',
  SUBSCRIPTION_EXPIRING = 'SUBSCRIPTION_EXPIRING',
  SUBSCRIPTION_EXPIRED = 'SUBSCRIPTION_EXPIRED',
  PAYMENT_FAILED = 'PAYMENT_FAILED',
  PAYMENT_SUCCESSFUL = 'PAYMENT_SUCCESSFUL',
  SECURITY_ALERT = 'SECURITY_ALERT',
  FEATURE_UPDATE = 'FEATURE_UPDATE',
  MAINTENANCE = 'MAINTENANCE',
  INTEGRATION_ERROR = 'INTEGRATION_ERROR',
  API_USAGE_ALERT = 'API_USAGE_ALERT',
  FILE_UPLOAD_STARTED = 'FILE_UPLOAD_STARTED',
  FILE_UPLOAD_COMPLETED = 'FILE_UPLOAD_COMPLETED',
  FILE_IMPORT_STARTED = 'FILE_IMPORT_STARTED',
  FILE_IMPORT_COMPLETED = 'FILE_IMPORT_COMPLETED',
  FILE_IMPORT_FAILED = 'FILE_IMPORT_FAILED',
  BATCH_NOTIFICATION_QUEUED = 'BATCH_NOTIFICATION_QUEUED',
  BATCH_NOTIFICATION_COMPLETED = 'BATCH_NOTIFICATION_COMPLETED',
  BATCH_NOTIFICATION_FAILED = 'BATCH_NOTIFICATION_FAILED',
  CAMPAIGN_ACTIVATED = 'CAMPAIGN_ACTIVATED',
  CAMPAIGN_COMPLETED = 'CAMPAIGN_COMPLETED',
  CAMPAIGN_FAILED = 'CAMPAIGN_FAILED',
}

export enum TenantNotificationCategory {
  SYSTEM = 'SYSTEM',
  BILLING = 'BILLING',
  SECURITY = 'SECURITY',
  MAINTENANCE = 'MAINTENANCE',
  USAGE = 'USAGE',
  FILE_OPERATIONS = 'FILE_OPERATIONS',
  NOTIFICATIONS = 'NOTIFICATIONS',
  CAMPAIGNS = 'CAMPAIGNS',
}

export enum TenantNotificationPriority {
  LOW = 'LOW',
  MEDIUM = 'MEDIUM',
  HIGH = 'HIGH',
  URGENT = 'URGENT',
}

@Entity('tenant_notifications')
@Index(['tenantId', 'isRead', 'createdAt'])
@Index(['tenantId', 'type', 'createdAt'])
@Index(['tenantId', 'category', 'createdAt'])
@Index(['tenantId', 'priority', 'createdAt'])
@Index(['tenantId', 'isArchived', 'createdAt'])
@Index(['isRead', 'createdAt'])
@Index(['type', 'createdAt'])
@Index(['category', 'createdAt'])
@Index(['priority', 'createdAt'])
@Index(['expiresAt'])
@Index(['actionRequiredBy'])
export class TenantNotification {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  @Index()
  tenantId: string;

  @Column({
    type: 'enum',
    enum: TenantNotificationType,
  })
  @Index()
  type: TenantNotificationType;

  @Column({
    type: 'enum',
    enum: TenantNotificationCategory,
    default: TenantNotificationCategory.SYSTEM,
  })
  @Index()
  category: TenantNotificationCategory;

  @Column({
    type: 'enum',
    enum: TenantNotificationPriority,
    default: TenantNotificationPriority.MEDIUM,
  })
  priority: TenantNotificationPriority;

  @Column()
  title: string;

  @Column('text')
  message: string;

  @Column({ type: 'jsonb', nullable: true })
  metadata: Record<string, any>;

  @Column({ default: false })
  @Index()
  isRead: boolean;

  @Column({ default: false })
  isArchived: boolean;

  @Column({ type: 'timestamp', nullable: true })
  expiresAt: Date;

  @Column({ type: 'timestamp', nullable: true })
  actionRequiredBy: Date;

  @Column({ type: 'jsonb', nullable: true })
  actionData: {
    type: string;
    url?: string;
    buttonText?: string;
    confirmText?: string;
  };

  @CreateDateColumn()
  @Index()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
