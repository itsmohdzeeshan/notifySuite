import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
} from 'typeorm';

export enum SubscriptionPlan {
  FREE = 'free',
  BASIC = 'basic',
  PROFESSIONAL = 'professional',
  ENTERPRISE = 'enterprise',
}

export enum SubscriptionStatus {
  ACTIVE = 'active',
  INACTIVE = 'inactive',
  CANCELLED = 'cancelled',
  EXPIRED = 'expired',
  PENDING = 'pending',
  PAST_DUE = 'past_due',
  PAUSED = 'paused',
  TRIALING = 'trialing',
  FAILED = 'failed',
}

export enum BillingCycle {
  MONTHLY = 'monthly',
  YEARLY = 'yearly',
}

export enum PaymentService {
  RAZORPAY = 'razorpay',
  STRIPE = 'stripe',
  // Add more payment services as needed
}

export enum SubscriptionEventType {
  CREATED = 'CREATED',
  ACTIVATED = 'ACTIVATED',
  CANCELLED = 'CANCELLED',
  EXPIRED = 'EXPIRED',
  FAILED = 'FAILED',
  PAST_DUE = 'PAST_DUE',
  PAUSED = 'PAUSED',
  RESUMED = 'RESUMED',
  UPDATED = 'UPDATED',
  PAYMENT_FAILED = 'PAYMENT_FAILED',
  PAYMENT_SUCCEEDED = 'PAYMENT_SUCCEEDED',
}

@Entity('tenant_subscriptions')
@Index(['tenantId', 'status'])
@Index(['plan', 'status'])
@Index(['status', 'currentPeriodEnd'])
@Index(['status', 'currentPeriodStart'])
@Index(['billingCycle', 'status'])
@Index(['paymentService', 'status'])
@Index(['createdAt'])
@Index(['updatedAt'])
@Index(['currentPeriodEnd'])
@Index(['currentPeriodStart'])
export class TenantSubscription {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  tenantId: string;

  @Column({
    type: 'enum',
    enum: SubscriptionPlan,
    default: SubscriptionPlan.FREE,
  })
  plan: SubscriptionPlan;

  @Column({
    type: 'enum',
    enum: SubscriptionStatus,
    default: SubscriptionStatus.INACTIVE,
  })
  status: SubscriptionStatus;

  @Column({
    type: 'enum',
    enum: BillingCycle,
    nullable: true,
  })
  billingCycle?: BillingCycle;

  @Column({
    type: 'enum',
    enum: PaymentService,
    nullable: true,
  })
  paymentService?: PaymentService;

  @Column({ nullable: true })
  subscriptionId?: string;

  @Column({ nullable: true })
  customerId?: string;

  @Column({ nullable: true })
  planId?: string;

  @Column({ type: 'decimal', precision: 10, scale: 2, nullable: true })
  amount?: number;

  @Column({ nullable: true })
  currency?: string;

  @Column({ type: 'timestamp', nullable: true })
  currentPeriodStart?: Date;

  @Column({ type: 'timestamp', nullable: true })
  currentPeriodEnd?: Date;

  @Column({ type: 'timestamp', nullable: true })
  cancelAt?: Date;

  @Column({ default: false })
  cancelAtPeriodEnd: boolean;

  @Column({ type: 'jsonb', nullable: true })
  features: {
    maxProjects?: number;
    maxUsers?: number;
    maxSubscribers?: number;
    maxNotifications?: number;
    apiAccess?: boolean;
    customDomain?: boolean;
    prioritySupport?: boolean;
    [key: string]: any;
  };

  @Column({ type: 'jsonb', nullable: true })
  metadata: {
    // Provider-specific data
    providerData?: Record<string, any>;
    // Additional metadata
    [key: string]: any;
  };

  @Column({ default: 0 })
  retryCount: number;

  @Column({ type: 'timestamp', nullable: true })
  lastPaymentAttempt: Date;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;

  canTransitionTo(newStatus: SubscriptionStatus): boolean {
    const validTransitions = {
      [SubscriptionStatus.PENDING]: [
        SubscriptionStatus.ACTIVE,
        SubscriptionStatus.FAILED,
        SubscriptionStatus.CANCELLED,
      ],
      [SubscriptionStatus.ACTIVE]: [
        SubscriptionStatus.PAST_DUE,
        SubscriptionStatus.CANCELLED,
        SubscriptionStatus.PAUSED,
      ],
      [SubscriptionStatus.PAST_DUE]: [
        SubscriptionStatus.ACTIVE,
        SubscriptionStatus.CANCELLED,
        SubscriptionStatus.FAILED,
      ],
      [SubscriptionStatus.CANCELLED]: [SubscriptionStatus.EXPIRED],
      [SubscriptionStatus.PAUSED]: [
        SubscriptionStatus.ACTIVE,
        SubscriptionStatus.CANCELLED,
      ],
      [SubscriptionStatus.TRIALING]: [
        SubscriptionStatus.ACTIVE,
        SubscriptionStatus.CANCELLED,
        SubscriptionStatus.EXPIRED,
      ],
    };

    return validTransitions[this.status]?.includes(newStatus) || false;
  }

  isActive(): boolean {
    return [SubscriptionStatus.ACTIVE, SubscriptionStatus.TRIALING].includes(
      this.status,
    );
  }

  isPastDue(): boolean {
    return this.status === SubscriptionStatus.PAST_DUE;
  }

  isCancelled(): boolean {
    return [SubscriptionStatus.CANCELLED, SubscriptionStatus.EXPIRED].includes(
      this.status,
    );
  }

  canRetryPayment(): boolean {
    return (
      this.retryCount < 3 &&
      (!this.lastPaymentAttempt ||
        Date.now() - this.lastPaymentAttempt.getTime() > 24 * 60 * 60 * 1000)
    );
  }
}
