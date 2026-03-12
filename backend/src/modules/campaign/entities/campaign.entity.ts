import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { Project } from '../../project/entities/project.entity';

export enum CampaignStatus {
  DRAFT = 'draft',
  SCHEDULED = 'scheduled',
  ACTIVE = 'active',
  PAUSED = 'paused',
  COMPLETED = 'completed',
  CANCELLED = 'cancelled',
  FAILED = 'failed',
}

export enum CampaignPriority {
  LOW = 'low',
  NORMAL = 'normal',
  HIGH = 'high',
  URGENT = 'urgent',
}

export enum CampaignChannel {
  WEB_PUSH = 'web_push',
  FCM = 'fcm',
  EMAIL = 'email',
  SMS = 'sms',
  MULTI_CHANNEL = 'multi_channel',
}

@Entity('campaigns')
@Index(['tenantId', 'projectId', 'environment', 'status'])
@Index(['tenantId', 'projectId', 'environment', 'scheduledAt'])
@Index(['status', 'scheduledAt'])
@Index(['tenantId', 'projectId', 'environment', 'status', 'scheduledAt'])
@Index(['status', 'activatedAt'])
@Index(['status', 'completedAt'])
@Index(['priority', 'status'])
@Index(['channel', 'status'])
@Index(['createdAt'])
@Index(['updatedAt'])
export class Campaign {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  title: string;

  @Column('text')
  message: string;

  @Column({ nullable: true })
  description: string;

  @Column({
    type: 'enum',
    enum: CampaignStatus,
    default: CampaignStatus.DRAFT,
  })
  status: CampaignStatus;

  @Column({
    type: 'enum',
    enum: CampaignPriority,
    default: CampaignPriority.NORMAL,
  })
  priority: CampaignPriority;

  @Column({
    type: 'enum',
    enum: CampaignChannel,
    default: CampaignChannel.WEB_PUSH,
  })
  channel: CampaignChannel;

  @Column('jsonb', { nullable: true })
  data: Record<string, any>;

  @Column('jsonb', { nullable: true })
  filterDefinition: {
    tags?: string[];
    status?: string;
    platform?: string;
    customFilters?: Record<string, any>;
  };

  @Column({ nullable: true })
  scheduledAt: Date;

  @Column({ nullable: true })
  cronExpression: string;

  @Column({ nullable: true })
  activatedAt: Date;

  @Column({ nullable: true })
  completedAt: Date;

  @Column({ nullable: true })
  error: string;

  @Column({ default: 0 })
  estimatedSubscribers: number;

  @Column({ default: 0 })
  totalSubscribers: number;

  @Column({ default: 0 })
  processedSubscribers: number;

  @Column({ default: 0 })
  sentCount: number;

  @Column({ default: 0 })
  deliveredCount: number;

  @Column({ default: 0 })
  failedCount: number;

  @Column({ default: 0 })
  openedCount: number;

  @Column({ default: 0 })
  clickedCount: number;

  @Column({ nullable: true })
  templateId: string;

  @Column({ nullable: true })
  imageUrl: string;

  @Column({ nullable: true })
  logoUrl: string;

  @Column({ nullable: true })
  deepLink: string;

  @ManyToOne(() => Project, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'project_id' })
  project: Project;

  @Column('uuid')
  projectId: string;

  @Column('uuid')
  tenantId: string;

  @Column({ default: 'sandbox' })
  environment: 'production' | 'sandbox';

  @Column({ default: 0 })
  retryCount: number;

  @Column({ nullable: true })
  lastRetryAt: Date;

  @Column('jsonb', { nullable: true })
  metadata: {
    jobId?: string;
    batchCount?: number;
    processingDuration?: number;
    deliveryResults?: any;
    [key: string]: any;
  };

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;

  // Computed properties
  get isActive(): boolean {
    return this.status === CampaignStatus.ACTIVE;
  }

  get isScheduled(): boolean {
    return (
      this.status === CampaignStatus.SCHEDULED &&
      this.scheduledAt &&
      this.scheduledAt > new Date()
    );
  }

  get isCompleted(): boolean {
    return this.status === CampaignStatus.COMPLETED;
  }

  get deliveryRate(): number {
    return this.totalSubscribers > 0
      ? (this.deliveredCount / this.totalSubscribers) * 100
      : 0;
  }

  get openRate(): number {
    return this.deliveredCount > 0
      ? (this.openedCount / this.deliveredCount) * 100
      : 0;
  }

  get clickRate(): number {
    return this.deliveredCount > 0
      ? (this.clickedCount / this.deliveredCount) * 100
      : 0;
  }

  get failureRate(): number {
    return this.totalSubscribers > 0
      ? (this.failedCount / this.totalSubscribers) * 100
      : 0;
  }
}
