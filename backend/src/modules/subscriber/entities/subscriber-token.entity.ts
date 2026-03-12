import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
} from 'typeorm';
import { Subscriber } from './subscriber.entity';

export enum SubscriberTokenType {
  FCM = 'fcm',
  APNS = 'apns',
  WEB_PUSH = 'web_push',
}

// Comprehensive indexes for performance optimization
@Index('idx_subscriber_tokens_subscriber_id', ['subscriberId', 'lastUsedAt'])
@Index('idx_subscriber_tokens_validation_status', [
  'lastValidationStatus',
  'lastUsedAt',
])
@Index('idx_subscriber_tokens_type', ['type', 'lastUsedAt'])
@Index('idx_subscriber_tokens_subscriber_type', ['subscriberId', 'type'])
@Index('idx_subscriber_tokens_type_validation', ['type', 'lastValidationStatus'])
@Index('idx_subscriber_tokens_created_at', ['createdAt'])
@Index('idx_subscriber_tokens_last_used', ['lastUsedAt'])
@Index('idx_subscriber_tokens_validation_attempts', ['validationAttempts', 'lastValidationStatus'])
// Partial index for cleanup and GIN index for webPushData should be created via migration
// CREATE INDEX CONCURRENTLY idx_subscriber_tokens_cleanup ON subscriber_tokens("lastUsedAt" DESC, "lastValidationStatus") WHERE "lastUsedAt" IS NOT NULL;
// CREATE INDEX CONCURRENTLY idx_subscriber_tokens_webpush_endpoint ON subscriber_tokens USING GIN ("webPushData");
@Entity('subscriber_tokens')
@Index(['token'], { unique: true })
export class SubscriberToken {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ManyToOne(() => Subscriber, (subscriber) => subscriber.tokens, {
    onDelete: 'CASCADE',
  })
  subscriber: Subscriber;

  @Column('uuid')
  subscriberId: string;

  @Column({ type: 'enum', enum: SubscriberTokenType })
  type: SubscriberTokenType;

  @Column()
  token: string;

  @Column('jsonb', { nullable: true })
  deviceInfo?: {
    browser?: {
      name?: string;
      version?: string;
      platform?: string;
      userAgent?: string;
    };
    os?: {
      name?: string;
      version?: string;
      platform?: string;
    };
    deviceType?: string;
    screen?: {
      width?: number;
      height?: number;
      colorDepth?: number;
    };
    viewport?: {
      width?: number;
      height?: number;
    };
    performance?: {
      memory?: any;
      connection?: any;
    };
    connection?: {
      effectiveType?: string;
      downlink?: number;
      rtt?: number;
    };
    time?: {
      timezone?: string;
      offset?: number;
    };
    battery?: {
      level?: number;
      charging?: boolean;
    };
    geo?: {
      ip?: string;
      country?: string;
      state?: string;
      city?: string;
      latitude?: number;
      longitude?: number;
    };
    additional?: Record<string, any>;
  };

  // Web-push specific data for WEB_PUSH token type
  @Column('jsonb', { nullable: true })
  webPushData?: {
    endpoint: string;
    keys: {
      p256dh: string;
      auth: string;
    };
    expirationTime?: number;
    vapidPublicKey?: string;
    vapidPrivateKey?: string;
    mailto?: string;
    domain?: string;
    subscriptionId?: string;
    pushSubscription?: {
      endpoint: string;
      keys: {
        p256dh: string;
        auth: string;
      };
    };
  } | null;

  @Column({ nullable: true })
  appVersion: string;

  @Column({ nullable: true })
  lastUsedAt: Date;

  @Column('jsonb', { nullable: true })
  usageHistory: Array<{
    timestamp: Date;
    event: string;
    metadata?: Record<string, any>;
  }>;

  @Column({ type: 'int', default: 0 })
  validationAttempts: number;

  @Column({ nullable: true })
  lastValidationStatus: string;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
