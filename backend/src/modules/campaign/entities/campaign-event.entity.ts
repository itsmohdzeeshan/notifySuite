import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  Index,
} from 'typeorm';

// Keep the enum for backward compatibility during migration
export enum CampaignEventType {
  SENT = 'sent',
  DELIVERED = 'delivered',
  FAILED = 'failed',
  OPENED = 'opened',
  CLICKED = 'clicked',
  BOUNCED = 'bounced',
  UNSUBSCRIBED = 'unsubscribed',
}

@Entity('campaign_events')
@Index(['campaignId', 'subscriberId']) // Primary index for fast lookups
@Index(['tenantId', 'projectId', 'environment'])
@Index(['createdAt'])
@Index(['isDelivered', 'isOpened', 'isClicked']) // Index for boolean flags
@Index(['campaignId', 'isDelivered', 'isOpened', 'isClicked'])
@Index(['subscriberId', 'isDelivered', 'isOpened', 'isClicked'])
@Index(['tenantId', 'projectId', 'environment', 'createdAt'])
@Index(['campaignId', 'createdAt'])
@Index(['subscriberId', 'createdAt'])
@Index(['isSent', 'isDelivered', 'isFailed'])
@Index(['isOpened', 'isClicked'])
@Index(['sentAt'])
@Index(['deliveredAt'])
@Index(['openedAt'])
@Index(['clickedAt'])
export class CampaignEvent {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column('uuid')
  campaignId: string;

  @Column('uuid')
  tenantId: string;

  @Column('uuid')
  projectId: string;

  @Column({ default: 'sandbox' })
  environment: 'production' | 'sandbox';

  @Column('uuid', { nullable: true })
  subscriberId: string;

  @Column({ nullable: true })
  tokenId: string;

  // Boolean flags for each event type - much more efficient than separate rows
  @Column({ default: false })
  isSent: boolean;

  @Column({ default: false })
  isDelivered: boolean;

  @Column({ default: false })
  isFailed: boolean;

  @Column({ default: false })
  isOpened: boolean;

  @Column({ default: false })
  isClicked: boolean;

  @Column({ default: false })
  isBounced: boolean;

  @Column({ default: false })
  isUnsubscribed: boolean;

  // Timestamps for each event type
  @Column({ nullable: true })
  sentAt: Date;

  @Column({ nullable: true })
  deliveredAt: Date;

  @Column({ nullable: true })
  failedAt: Date;

  @Column({ nullable: true })
  openedAt: Date;

  @Column({ nullable: true })
  clickedAt: Date;

  @Column({ nullable: true })
  bouncedAt: Date;

  @Column({ nullable: true })
  unsubscribedAt: Date;

  // Keep the old eventType for backward compatibility during migration
  @Column({
    type: 'enum',
    enum: CampaignEventType,
    nullable: true, // Make nullable since we're moving to boolean flags
  })
  eventType: CampaignEventType;

  @Column('jsonb', { nullable: true })
  metadata: {
    error?: string;
    statusCode?: number;
    deliveryChannel?: string;
    deviceInfo?: any;
    geoLocation?: any;
    userAgent?: string;
    ipAddress?: string;
    [key: string]: any;
  };

  @CreateDateColumn()
  createdAt: Date;

  // Computed properties for easy querying
  get isPositive(): boolean {
    return this.isDelivered || this.isOpened || this.isClicked;
  }

  get isNegative(): boolean {
    return this.isFailed || this.isBounced || this.isUnsubscribed;
  }

  // Helper method to get the latest event type
  get latestEventType(): string {
    if (this.isClicked) return 'clicked';
    if (this.isOpened) return 'opened';
    if (this.isDelivered) return 'delivered';
    if (this.isFailed) return 'failed';
    if (this.isBounced) return 'bounced';
    if (this.isUnsubscribed) return 'unsubscribed';
    if (this.isSent) return 'sent';
    return 'none';
  }

  // Helper method to get the latest timestamp
  get latestTimestamp(): Date | null {
    return this.clickedAt || this.openedAt || this.deliveredAt || 
           this.failedAt || this.bouncedAt || this.unsubscribedAt || 
           this.sentAt || null;
  }
}
