import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  CreateDateColumn,
  UpdateDateColumn,
  DeleteDateColumn,
  Index,
  OneToMany,
} from 'typeorm';
import { Project } from '../../project/entities/project.entity';
import { SubscriberToken } from './subscriber-token.entity';

export enum SubscriberStatus {
  ACTIVE = 'active',
  INACTIVE = 'inactive',
  BLOCKED = 'blocked',
}

export enum SubscriberType {
  EMAIL = 'email',
  DEVICE = 'device',
  WEB_PUSH = 'web_push',
}

// Comprehensive indexes for performance optimization
@Index('idx_subscribers_tenant_project_env_status', [
  'tenantId',
  'projectId', 
  'environment',
  'status',
])
@Index('idx_subscribers_project_env_createdat_id', [
  'projectId',
  'environment',
  'createdAt',
  'id',
])
@Index('idx_subscribers_status_project_env', [
  'status',
  'projectId',
  'environment',
])
@Index('idx_subscribers_identifier_project_env', [
  'identifier',
  'projectId',
  'environment',
])
@Index('idx_subscribers_tenant_project_env', [
  'tenantId',
  'projectId',
  'environment',
])
@Index('idx_subscribers_created_at', ['createdAt'])
@Index('idx_subscribers_last_active', ['lastActive'])
@Index('idx_subscribers_type_status', ['type', 'status'])
@Index('idx_subscribers_tags', ['tags'])
@Entity('subscribers')
@Index(['identifier', 'projectId', 'environment', 'type'], { unique: true })
export class Subscriber {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  // Unique identifier: email or device token based on type
  identifier: string;

  @Column({ nullable: true })
  name: string;

  @Column({
    type: 'enum',
    enum: SubscriberType,
  })
  type: SubscriberType;

  @Column({
    type: 'enum',
    enum: SubscriberStatus,
    default: SubscriberStatus.ACTIVE,
  })
  status: SubscriberStatus;

  @Column('jsonb', { nullable: true })
  preferences: {
    push?: boolean;
    inapp?: boolean;
    email?: boolean;
    sms?: boolean;
    web?: boolean;
    mobile?: boolean;
  };

  @Column('simple-array', { nullable: true })
  tags: string[];

  @Column('jsonb', { nullable: true })
  metadata: Record<string, any>;

  @Column('jsonb', { nullable: true })
  deviceInfo?: {
    browser?: string;
    os?: string;
    platform?: string;
    userAgent?: string;
    ip?: string;
  };

  @Column({ nullable: true })
  subscribedAt?: Date;

  @Column({ nullable: true })
  unsubscribedAt?: Date;

  @Column({ nullable: true })
  lastActive?: Date;

  @ManyToOne(() => Project, (project) => project.subscribers)
  project: Project;

  @Column('uuid')
  projectId: string;

  @Column('uuid')
  tenantId: string;

  @Column()
  environment: 'sandbox' | 'production';

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;

  @DeleteDateColumn()
  deletedAt?: Date;

  @OneToMany(() => SubscriberToken, (token) => token.subscriber)
  tokens: SubscriberToken[];
}
