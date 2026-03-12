import {
  Injectable,
  NotFoundException,
  BadRequestException,
  Inject,
  Logger,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource, QueryRunner } from 'typeorm';
import { ConfigService } from '@nestjs/config';
import {
  TenantSubscription,
  SubscriptionPlan,
  SubscriptionStatus,
  BillingCycle,
  PaymentService,
  SubscriptionEventType,
} from './tenant-subscription.entity';
import { TrackingService } from '../tracking/tracking.service';
import { TRACKING_EVENTS } from '../tracking/tracking.constants';
import {
  PaymentProvider,
  CustomerDetails,
  PAYMENT_PROVIDER,
} from './interfaces/payment-provider.interface';
import { Between } from 'typeorm';
import { RateLimiterMemory } from 'rate-limiter-flexible';
import { HealthCheckError } from '@nestjs/terminus';
import CircuitBreaker = require('opossum');
import { Cron, CronExpression } from '@nestjs/schedule';
import { TenantNotificationService } from '../tenant-notification/tenant-notification.service';
import { addDays } from 'date-fns';
import {
  TenantNotificationType,
  TenantNotificationCategory,
  TenantNotificationPriority,
} from '../tenant-notification/entities/tenant-notification.entity';

@Injectable()
export class TenantSubscriptionService {
  private readonly logger = new Logger(TenantSubscriptionService.name);
  private readonly MAX_RETRIES = 3;
  private readonly RETRY_DELAY = 1000; // 1 second
  private readonly LOCK_TIMEOUT = 30000; // 30 seconds
  private readonly rateLimiter: RateLimiterMemory;
  private readonly circuitBreaker: CircuitBreaker;
  private readonly auditLog: Array<{
    timestamp: Date;
    action: string;
    tenantId: string;
    details: Record<string, any>;
  }> = [];

  constructor(
    @InjectRepository(TenantSubscription)
    private subscriptionRepository: Repository<TenantSubscription>,
    private configService: ConfigService,
    private trackingService: TrackingService,
    @Inject(PAYMENT_PROVIDER)
    private paymentProvider: PaymentProvider,
    private dataSource: DataSource,
    private tenantNotificationService: TenantNotificationService,
  ) {
    // Rate limiting: 100 requests per minute per tenant
    this.rateLimiter = new RateLimiterMemory({
      points: 100,
      duration: 60,
    });

    // Circuit breaker for payment provider operations
    this.circuitBreaker = new CircuitBreaker(
      async (operation: () => Promise<any>) => {
        return operation();
      },
      {
        timeout: 3000,
        errorThresholdPercentage: 50,
        resetTimeout: 30000,
      },
    );

    this.circuitBreaker.on('open', () => {
      this.logger.warn(
        'Circuit breaker opened - payment provider operations temporarily disabled',
      );
    });

    this.circuitBreaker.on('close', () => {
      this.logger.log(
        'Circuit breaker closed - payment provider operations resumed',
      );
    });
  }

  private async logAudit(
    action: string,
    tenantId: string,
    details: Record<string, any>,
  ) {
    this.auditLog.push({
      timestamp: new Date(),
      action,
      tenantId,
      details,
    });

    // Keep only last 1000 audit logs
    if (this.auditLog.length > 1000) {
      this.auditLog.shift();
    }
  }

  private async recoverStuckSubscription(
    subscription: TenantSubscription,
  ): Promise<void> {
    try {
      const providerSubscription = await this.paymentProvider.getSubscription(
        subscription.subscriptionId!,
      );

      if (providerSubscription.status !== subscription.status) {
        this.logger.warn(
          `Recovering stuck subscription ${subscription.id} from ${subscription.status} to ${providerSubscription.status}`,
        );

        switch (providerSubscription.status) {
          case 'active':
            await this.handleSubscriptionActivated(
              subscription,
              providerSubscription,
            );
            break;
          case 'cancelled':
            await this.handleSubscriptionCancelled(
              subscription,
              providerSubscription,
            );
            break;
          case 'completed':
            await this.handleSubscriptionCompleted(
              subscription,
              providerSubscription,
            );
            break;
          default:
            this.logger.error(
              `Unknown subscription status: ${providerSubscription.status}`,
            );
        }
      }
    } catch (error) {
      this.logger.error(
        `Failed to recover subscription ${subscription.id}: ${error.message}`,
      );
    }
  }

  public async validateAndRecoverSubscriptions(): Promise<void> {
    const stuckSubscriptions = await this.subscriptionRepository.find({
      where: {
        status: SubscriptionStatus.PENDING,
        createdAt: Between(
          new Date(Date.now() - 24 * 60 * 60 * 1000),
          new Date(),
        ),
      },
    });

    for (const subscription of stuckSubscriptions) {
      await this.recoverStuckSubscription(subscription);
    }
  }

  private async acquireLock(
    queryRunner: QueryRunner,
    lockKey: string,
  ): Promise<boolean> {
    try {
      const result = await queryRunner.query(
        'SELECT pg_try_advisory_xact_lock(hashtext($1)) as acquired',
        [lockKey],
      );
      return result[0].acquired;
    } catch (error) {
      this.logger.error(`Failed to acquire lock: ${error.message}`);
      return false;
    }
  }

  private async checkRateLimit(tenantId: string): Promise<void> {
    try {
      await this.rateLimiter.consume(tenantId);
    } catch (error) {
      throw new BadRequestException(
        'Rate limit exceeded. Please try again later.',
      );
    }
  }

  private async validateSubscriptionHealth(
    subscription: TenantSubscription,
  ): Promise<void> {
    const issues: string[] = [];

    // Check for expired subscriptions
    if (
      subscription.currentPeriodEnd &&
      subscription.currentPeriodEnd < new Date()
    ) {
      issues.push('Subscription period has expired');
    }

    // Check for excessive retry attempts
    if (subscription.retryCount > this.MAX_RETRIES) {
      issues.push('Excessive payment retry attempts');
    }

    // Check for invalid state transitions
    if (!subscription.canTransitionTo(subscription.status)) {
      issues.push('Invalid subscription state');
    }

    // Check for missing critical data
    if (!subscription.subscriptionId || !subscription.customerId) {
      issues.push('Missing critical subscription data');
    }

    if (issues.length > 0) {
      throw new HealthCheckError('Subscription health check failed', issues);
    }
  }

  private async retryOperation<T>(
    operation: () => Promise<T>,
    operationName: string,
    retries: number = this.MAX_RETRIES,
    backoff: number = this.RETRY_DELAY,
  ): Promise<T> {
    try {
      return await operation();
    } catch (error) {
      if (retries > 0) {
        const nextBackoff = backoff * 2; // Exponential backoff
        this.logger.warn(
          `Retrying ${operationName} after error: ${error.message}. Retries left: ${retries}`,
        );
        await new Promise((resolve) => setTimeout(resolve, backoff));
        return this.retryOperation(
          operation,
          operationName,
          retries - 1,
          nextBackoff,
        );
      }
      this.logger.error(
        `Operation ${operationName} failed after ${this.MAX_RETRIES} retries: ${error.message}`,
      );
      throw error;
    }
  }

  private async validateSubscriptionConsistency(
    subscription: TenantSubscription,
  ) {
    const providerSubscription = await this.paymentProvider.getSubscription(
      subscription.subscriptionId!,
    );

    if (providerSubscription.status !== subscription.status) {
      this.logger.warn(
        `Subscription status mismatch for ${subscription.tenantId}. Local: ${subscription.status}, Provider: ${providerSubscription.status}`,
      );
      subscription.status = providerSubscription.status as SubscriptionStatus;
      await this.subscriptionRepository.save(subscription);
    }

    if (
      providerSubscription.endDate.getTime() !==
      subscription.currentPeriodEnd?.getTime()
    ) {
      this.logger.warn(
        `Subscription period mismatch for ${subscription.tenantId}`,
      );
      subscription.currentPeriodEnd = providerSubscription.endDate;
      await this.subscriptionRepository.save(subscription);
    }
  }

  async createSubscription(
    tenantId: string,
    plan: SubscriptionPlan,
    billingCycle: BillingCycle,
    customerDetails: CustomerDetails,
  ) {
    await this.checkRateLimit(tenantId);
    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      const lockKey = `subscription:${tenantId}`;
      const lockAcquired = await this.acquireLock(queryRunner, lockKey);

      if (!lockAcquired) {
        throw new BadRequestException(
          'Another subscription operation is in progress',
        );
      }

      // Validate input
      if (!tenantId || !plan || !billingCycle || !customerDetails?.email) {
        throw new BadRequestException('Missing required fields');
      }

      // Check for existing active subscription
      const existingSubscription = await this.subscriptionRepository.findOne({
        where: { tenantId, status: SubscriptionStatus.ACTIVE },
      });

      if (existingSubscription) {
        throw new BadRequestException('Active subscription already exists');
      }

      // Get plan details with retry
      const planDetails = await this.retryOperation(
        () => this.getPlanDetails(plan, billingCycle),
        'getPlanDetails',
      );

      // Create or get customer with retry
      const customerId = await this.retryOperation(
        () => this.paymentProvider.createCustomer(customerDetails),
        'createCustomer',
      );

      // Create subscription with retry
      const subscriptionDetails = await this.retryOperation(
        () =>
          this.paymentProvider.createSubscription({
            customerId,
            planId: planDetails.planId,
            billingCycle,
            metadata: {
              tenantId,
              plan,
              billingCycle,
            },
          }),
        'createSubscription',
      );

      // Create subscription record
      const subscription = this.subscriptionRepository.create({
        tenantId,
        plan,
        status: SubscriptionStatus.PENDING,
        billingCycle,
        paymentService: PaymentService.RAZORPAY,
        subscriptionId: subscriptionDetails.id,
        customerId,
        planId: planDetails.planId,
        amount: subscriptionDetails.amount,
        currency: subscriptionDetails.currency,
        features: planDetails.features,
        currentPeriodStart: subscriptionDetails.startDate,
        currentPeriodEnd: subscriptionDetails.endDate,
        metadata: {
          providerData: subscriptionDetails,
          paymentHistory: [],
          usage: {
            projects: 0,
            users: 0,
            subscribers: 0,
            notifications: 0,
            lastUpdated: new Date(),
          },
        },
      });

      await queryRunner.manager.save(subscription);

      // Create subscription notification
      await this.tenantNotificationService.createSubscriptionExpiringNotification(
        tenantId,
        30, // days until expiry
        plan,
      );

      // Track subscription creation
      await this.trackingService.trackEvent({
        eventName: TRACKING_EVENTS.TENANT.SUBSCRIPTION_CHANGE,
        tenantId,
        source: 'api',
        properties: {
          plan,
          billingCycle,
          amount: subscriptionDetails.amount,
          currency: subscriptionDetails.currency,
          eventType: SubscriptionEventType.CREATED,
        },
      });

      // Validate subscription health after creation
      await this.validateSubscriptionHealth(subscription);

      await queryRunner.commitTransaction();

      return {
        subscription,
        subscriptionDetails,
      };
    } catch (error) {
      await queryRunner.rollbackTransaction();
      this.logger.error(
        `Failed to create subscription: ${error.message}`,
        error.stack,
      );
      throw error;
    } finally {
      await queryRunner.release();
    }
  }

  async handleWebhook(payload: any) {
    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    let subscriptionRecord: TenantSubscription | null = null;

    try {
      // Validate webhook payload
      if (!payload?.subscription?.id) {
        throw new BadRequestException('Invalid webhook payload');
      }

      subscriptionRecord = await this.subscriptionRepository.findOne({
        where: { subscriptionId: payload.subscription.id },
      });

      if (!subscriptionRecord) {
        throw new NotFoundException('Subscription not found');
      }

      const lockKey = `webhook:${payload.subscription.id}`;
      const lockAcquired = await this.acquireLock(queryRunner, lockKey);

      if (!lockAcquired) {
        throw new BadRequestException('Webhook processing already in progress');
      }

      // Verify webhook signature if available
      if (payload.signature) {
        const isValid = await this.verifyWebhookSignature(payload);
        if (!isValid) {
          throw new BadRequestException('Invalid webhook signature');
        }
      }

      // Log webhook receipt
      await this.logAudit('webhook_received', subscriptionRecord.tenantId, {
        event: payload.event,
        subscriptionId: payload.subscription.id,
        payload: payload,
      });

      await this.paymentProvider.handleWebhook(payload);

      // Handle webhook with retry and circuit breaker
      await this.circuitBreaker.fire(async () => {
        await this.retryOperation(async () => {
          if (!subscriptionRecord) return;

          switch (payload.event) {
            case 'subscription.activated':
              await this.handleSubscriptionActivated(
                subscriptionRecord,
                payload.subscription,
              );
              break;
            case 'subscription.cancelled':
              await this.handleSubscriptionCancelled(
                subscriptionRecord,
                payload.subscription,
              );
              break;
            case 'subscription.completed':
              await this.handleSubscriptionCompleted(
                subscriptionRecord,
                payload.subscription,
              );
              break;
            case 'subscription.charged':
              await this.handleSubscriptionCharged(
                subscriptionRecord,
                payload.subscription,
                payload.payment,
              );
              break;
            case 'subscription.past_due':
              await this.handleSubscriptionPastDue(
                subscriptionRecord,
                payload.subscription,
              );
              break;
            case 'subscription.failed':
              await this.handleSubscriptionFailed(
                subscriptionRecord,
                payload.subscription,
              );
              break;
            case 'payment.succeeded':
              await this.handlePaymentSucceeded(
                subscriptionRecord,
                payload.payment,
              );
              break;
            case 'payment.failed':
              await this.handlePaymentFailed(
                subscriptionRecord,
                payload.payment,
              );
              break;
            case 'refund.processed':
              await this.handleRefundProcessed(
                subscriptionRecord,
                payload.refund,
              );
              break;
            default:
              this.logger.warn(`Unhandled webhook event: ${payload.event}`);
          }
        }, 'handleWebhook');
      });

      // Validate subscription consistency after webhook
      if (subscriptionRecord) {
        await this.validateSubscriptionConsistency(subscriptionRecord);
        await this.validateSubscriptionHealth(subscriptionRecord);

        // Log successful webhook processing
        await this.logAudit('webhook_processed', subscriptionRecord.tenantId, {
          event: payload.event,
          subscriptionId: payload.subscription.id,
          newStatus: subscriptionRecord.status,
        });
      }

      await queryRunner.commitTransaction();
    } catch (error) {
      await queryRunner.rollbackTransaction();
      this.logger.error(
        `Failed to handle webhook: ${error.message}`,
        error.stack,
      );

      // Log webhook failure
      if (subscriptionRecord) {
        await this.logAudit('webhook_failed', subscriptionRecord.tenantId, {
          event: payload.event,
          subscriptionId: payload.subscription.id,
          error: error.message,
        });
      }

      throw error;
    } finally {
      await queryRunner.release();
    }
  }

  private async verifyWebhookSignature(payload: any): Promise<boolean> {
    try {
      const webhookSecret = this.configService.get<string>(
        'RAZORPAY_WEBHOOK_SECRET',
      );
      if (!webhookSecret) {
        this.logger.warn('Webhook secret not configured');
        return true; // Skip verification if secret not configured
      }

      // Implement webhook signature verification based on your payment provider
      return true;
    } catch (error) {
      this.logger.error(`Failed to verify webhook signature: ${error.message}`);
      return false;
    }
  }

  private async handleSubscriptionActivated(
    subscription: TenantSubscription,
    providerData: any,
  ) {
    if (!subscription.canTransitionTo(SubscriptionStatus.ACTIVE)) {
      throw new BadRequestException('Invalid state transition');
    }

    subscription.status = SubscriptionStatus.ACTIVE;
    subscription.currentPeriodStart = new Date(providerData.start_at);
    subscription.currentPeriodEnd = new Date(providerData.end_at);
    subscription.retryCount = 0;
    subscription.metadata.lastError = null;
    await this.subscriptionRepository.save(subscription);

    await this.trackingService.trackEvent({
      eventName: TRACKING_EVENTS.TENANT.SUBSCRIPTION_CHANGE,
      tenantId: subscription.tenantId,
      source: 'api',
      properties: {
        status: 'activated',
        plan: subscription.plan,
        billingCycle: subscription.billingCycle,
        eventType: SubscriptionEventType.ACTIVATED,
      },
    });
  }

  private async handleSubscriptionPastDue(
    subscription: TenantSubscription,
    providerData: any,
  ) {
    if (!subscription.canTransitionTo(SubscriptionStatus.PAST_DUE)) {
      throw new BadRequestException('Invalid state transition');
    }

    subscription.status = SubscriptionStatus.PAST_DUE;
    subscription.retryCount += 1;
    subscription.lastPaymentAttempt = new Date();
    subscription.metadata.lastError = {
      code: 'PAYMENT_FAILED',
      message: 'Payment failed for subscription',
      timestamp: new Date(),
    };
    await this.subscriptionRepository.save(subscription);

    // Create payment failure notification
    await this.tenantNotificationService.createPaymentFailedNotification(
      subscription.tenantId,
      subscription.amount || 0,
      'Subscription payment is past due',
    );

    await this.trackingService.trackEvent({
      eventName: TRACKING_EVENTS.TENANT.SUBSCRIPTION_CHANGE,
      tenantId: subscription.tenantId,
      source: 'api',
      properties: {
        status: 'past_due',
        plan: subscription.plan,
        billingCycle: subscription.billingCycle,
        eventType: SubscriptionEventType.PAST_DUE,
        retryCount: subscription.retryCount,
      },
    });
  }

  private async handleSubscriptionFailed(
    subscription: TenantSubscription,
    providerData: any,
  ) {
    if (!subscription.canTransitionTo(SubscriptionStatus.FAILED)) {
      throw new BadRequestException('Invalid state transition');
    }

    subscription.status = SubscriptionStatus.FAILED;
    subscription.metadata.lastError = {
      code: 'SUBSCRIPTION_FAILED',
      message: 'Subscription failed after maximum retries',
      timestamp: new Date(),
    };
    await this.subscriptionRepository.save(subscription);

    await this.trackingService.trackEvent({
      eventName: TRACKING_EVENTS.TENANT.SUBSCRIPTION_CHANGE,
      tenantId: subscription.tenantId,
      source: 'api',
      properties: {
        status: 'failed',
        plan: subscription.plan,
        billingCycle: subscription.billingCycle,
        eventType: SubscriptionEventType.FAILED,
      },
    });
  }

  private async handleSubscriptionCharged(
    subscription: TenantSubscription,
    providerData: any,
    payment: any,
  ) {
    // Update payment history
    subscription.metadata.paymentHistory = [
      ...(subscription.metadata.paymentHistory || []),
      {
        amount: payment.amount,
        currency: payment.currency,
        status: payment.status,
        timestamp: new Date(),
        paymentId: payment.id,
      },
    ];

    await this.subscriptionRepository.save(subscription);

    await this.trackingService.trackEvent({
      eventName: TRACKING_EVENTS.TENANT.PAYMENT_SUCCESS,
      tenantId: subscription.tenantId,
      source: 'api',
      properties: {
        amount: payment.amount,
        currency: payment.currency,
        paymentId: payment.id,
        subscriptionId: subscription.subscriptionId,
        eventType: SubscriptionEventType.PAYMENT_SUCCEEDED,
      },
    });
  }

  private async handleSubscriptionCancelled(
    subscription: TenantSubscription,
    providerData: any,
  ) {
    if (!subscription.canTransitionTo(SubscriptionStatus.CANCELLED)) {
      throw new BadRequestException('Invalid state transition');
    }

    subscription.status = SubscriptionStatus.CANCELLED;
    subscription.cancelAt = new Date(providerData.end_at);
    await this.subscriptionRepository.save(subscription);

    await this.trackingService.trackEvent({
      eventName: TRACKING_EVENTS.TENANT.SUBSCRIPTION_CHANGE,
      tenantId: subscription.tenantId,
      source: 'api',
      properties: {
        status: 'cancelled',
        plan: subscription.plan,
        billingCycle: subscription.billingCycle,
        eventType: SubscriptionEventType.CANCELLED,
      },
    });
  }

  private async handleSubscriptionCompleted(
    subscription: TenantSubscription,
    providerData: any,
  ) {
    if (!subscription.canTransitionTo(SubscriptionStatus.EXPIRED)) {
      throw new BadRequestException('Invalid state transition');
    }

    subscription.status = SubscriptionStatus.EXPIRED;
    await this.subscriptionRepository.save(subscription);

    await this.trackingService.trackEvent({
      eventName: TRACKING_EVENTS.TENANT.SUBSCRIPTION_CHANGE,
      tenantId: subscription.tenantId,
      source: 'api',
      properties: {
        status: 'completed',
        plan: subscription?.plan,
        billingCycle: subscription?.billingCycle,
        eventType: SubscriptionEventType.EXPIRED,
      },
    });
  }

  async cancelSubscription(
    tenantId: string,
    cancelAtPeriodEnd: boolean = true,
  ) {
    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      const subscription = await this.subscriptionRepository.findOne({
        where: { tenantId, status: SubscriptionStatus.ACTIVE },
      });

      if (!subscription) {
        throw new NotFoundException('Active subscription not found');
      }

      if (cancelAtPeriodEnd) {
        subscription.cancelAtPeriodEnd = true;
        await queryRunner.manager.save(subscription);

        await this.trackingService.trackEvent({
          eventName: TRACKING_EVENTS.TENANT.SUBSCRIPTION_CHANGE,
          tenantId,
          source: 'api',
          properties: {
            action: 'cancel_at_period_end',
            plan: subscription?.plan,
            billingCycle: subscription?.billingCycle,
            eventType: SubscriptionEventType.UPDATED,
          },
        });
      } else {
        if (!subscription.subscriptionId) {
          throw new BadRequestException('Subscription ID is required');
        }

        await this.paymentProvider.cancelSubscription(
          subscription.subscriptionId,
          false,
        );

        if (!subscription.canTransitionTo(SubscriptionStatus.CANCELLED)) {
          throw new BadRequestException('Invalid state transition');
        }

        subscription.status = SubscriptionStatus.CANCELLED;
        subscription.cancelAt = new Date();
        await queryRunner.manager.save(subscription);

        await this.trackingService.trackEvent({
          eventName: TRACKING_EVENTS.TENANT.SUBSCRIPTION_CHANGE,
          tenantId,
          source: 'api',
          properties: {
            action: 'cancelled_immediately',
            plan: subscription.plan,
            billingCycle: subscription.billingCycle,
            eventType: SubscriptionEventType.CANCELLED,
          },
        });
      }

      await queryRunner.commitTransaction();
      return subscription;
    } catch (error) {
      await queryRunner.rollbackTransaction();
      throw error;
    } finally {
      await queryRunner.release();
    }
  }

  async updateUsage(
    tenantId: string,
    usage: {
      projects?: number;
      users?: number;
      subscribers?: number;
      notifications?: number;
    },
  ) {
    const subscription = await this.subscriptionRepository.findOne({
      where: { tenantId, status: SubscriptionStatus.ACTIVE },
    });

    if (!subscription) {
      throw new NotFoundException('Active subscription not found');
    }

    const currentUsage = subscription.metadata.usage || {
      projects: 0,
      users: 0,
      subscribers: 0,
      notifications: 0,
      lastUpdated: new Date(),
    };

    subscription.metadata.usage = {
      ...currentUsage,
      ...usage,
      lastUpdated: new Date(),
    };

    await this.subscriptionRepository.save(subscription);

    return subscription.metadata.usage;
  }

  async getCurrentSubscription(
    tenantId: string,
  ): Promise<TenantSubscription | null> {
    return this.subscriptionRepository.findOne({
      where: { tenantId },
      order: { createdAt: 'DESC' },
    });
  }

  private async getPlanDetails(
    plan: SubscriptionPlan,
    billingCycle: BillingCycle,
  ) {
    // This should be configured in your environment or database
    const plans = {
      [SubscriptionPlan.BASIC]: {
        monthly: {
          planId: this.configService.get<string>(
            'RAZORPAY_BASIC_MONTHLY_PLAN_ID',
          ),
          amount: 999,
          currency: 'INR',
          features: {
            maxProjects: 5,
            maxUsers: 3,
            maxSubscribers: 1000,
            maxNotifications: 10000,
            apiAccess: true,
            customDomain: false,
            prioritySupport: false,
          },
        },
        yearly: {
          planId: this.configService.get<string>(
            'RAZORPAY_BASIC_YEARLY_PLAN_ID',
          ),
          amount: 9990,
          currency: 'INR',
          features: {
            maxProjects: 5,
            maxUsers: 3,
            maxSubscribers: 1000,
            maxNotifications: 10000,
            apiAccess: true,
            customDomain: false,
            prioritySupport: false,
          },
        },
      },
      [SubscriptionPlan.PROFESSIONAL]: {
        monthly: {
          planId: this.configService.get<string>(
            'RAZORPAY_PRO_MONTHLY_PLAN_ID',
          ),
          amount: 2499,
          currency: 'INR',
          features: {
            maxProjects: 20,
            maxUsers: 10,
            maxSubscribers: 10000,
            maxNotifications: 100000,
            apiAccess: true,
            customDomain: true,
            prioritySupport: true,
          },
        },
        yearly: {
          planId: this.configService.get<string>('RAZORPAY_PRO_YEARLY_PLAN_ID'),
          amount: 24990,
          currency: 'INR',
          features: {
            maxProjects: 20,
            maxUsers: 10,
            maxSubscribers: 10000,
            maxNotifications: 100000,
            apiAccess: true,
            customDomain: true,
            prioritySupport: true,
          },
        },
      },
      [SubscriptionPlan.ENTERPRISE]: {
        monthly: {
          planId: this.configService.get<string>(
            'RAZORPAY_ENTERPRISE_MONTHLY_PLAN_ID',
          ),
          amount: 4999,
          currency: 'INR',
          features: {
            maxProjects: -1, // Unlimited
            maxUsers: -1, // Unlimited
            maxSubscribers: -1, // Unlimited
            maxNotifications: -1, // Unlimited
            apiAccess: true,
            customDomain: true,
            prioritySupport: true,
          },
        },
        yearly: {
          planId: this.configService.get<string>(
            'RAZORPAY_ENTERPRISE_YEARLY_PLAN_ID',
          ),
          amount: 49990,
          currency: 'INR',
          features: {
            maxProjects: -1, // Unlimited
            maxUsers: -1, // Unlimited
            maxSubscribers: -1, // Unlimited
            maxNotifications: -1, // Unlimited
            apiAccess: true,
            customDomain: true,
            prioritySupport: true,
          },
        },
      },
    };

    const planDetails = plans[plan]?.[billingCycle];
    if (!planDetails) {
      throw new BadRequestException('Invalid plan or billing cycle');
    }

    return planDetails;
  }

  private async handlePaymentSucceeded(
    subscription: TenantSubscription,
    payment: any,
  ) {
    // Update payment history
    subscription.metadata.paymentHistory = [
      ...(subscription.metadata.paymentHistory || []),
      {
        amount: payment.amount,
        currency: payment.currency,
        status: 'succeeded',
        timestamp: new Date(),
        paymentId: payment.id,
      },
    ];

    await this.subscriptionRepository.save(subscription);

    await this.trackingService.trackEvent({
      eventName: TRACKING_EVENTS.TENANT.PAYMENT_SUCCESS,
      tenantId: subscription.tenantId,
      source: 'api',
      properties: {
        amount: payment.amount,
        currency: payment.currency,
        paymentId: payment.id,
        subscriptionId: subscription.subscriptionId,
        eventType: SubscriptionEventType.PAYMENT_SUCCEEDED,
      },
    });
  }

  private async handlePaymentFailed(
    subscription: TenantSubscription,
    payment: any,
  ) {
    subscription.retryCount += 1;
    subscription.lastPaymentAttempt = new Date();
    subscription.metadata.lastError = {
      code: 'PAYMENT_FAILED',
      message: payment.error_description || 'Payment failed',
      timestamp: new Date(),
    };

    await this.subscriptionRepository.save(subscription);

    // Create payment failure notification
    await this.tenantNotificationService.createPaymentFailedNotification(
      subscription.tenantId,
      payment.amount,
      payment.error_description || 'Payment failed',
    );

    await this.trackingService.trackEvent({
      eventName: TRACKING_EVENTS.TENANT.PAYMENT_FAILED,
      tenantId: subscription.tenantId,
      source: 'api',
      properties: {
        amount: payment.amount,
        currency: payment.currency,
        paymentId: payment.id,
        error: payment.error_description,
        retryCount: subscription.retryCount,
        eventType: SubscriptionEventType.PAYMENT_FAILED,
      },
    });
  }

  private async handleRefundProcessed(
    subscription: TenantSubscription,
    refund: any,
  ) {
    // Add refund to payment history
    subscription.metadata.paymentHistory = [
      ...(subscription.metadata.paymentHistory || []),
      {
        amount: -refund.amount, // Negative amount for refund
        currency: refund.currency,
        status: 'refunded',
        timestamp: new Date(),
        paymentId: refund.payment_id,
        refundId: refund.id,
      },
    ];

    await this.subscriptionRepository.save(subscription);

    await this.trackingService.trackEvent({
      eventName: TRACKING_EVENTS.TENANT.REFUND_PROCESSED,
      tenantId: subscription.tenantId,
      source: 'api',
      properties: {
        amount: refund.amount,
        currency: refund.currency,
        refundId: refund.id,
        paymentId: refund.payment_id,
        subscriptionId: subscription.subscriptionId,
        eventType: SubscriptionEventType.PAYMENT_SUCCEEDED, // Using same event type for refund
      },
    });
  }

  async validateUsage(
    tenantId: string,
    resourceType: 'projects' | 'users' | 'subscribers' | 'notifications',
    count: number = 1,
  ): Promise<boolean> {
    const subscription = await this.getCurrentSubscription(tenantId);
    if (!subscription) {
      // No active subscription, allow only within free plan limits
      const freeLimits = {
        projects: 1,
        users: 1,
        subscribers: 100,
        notifications: 10000,
      };
      return count <= (freeLimits[resourceType] || 0);
    }
    const currentUsage = subscription.metadata?.usage || {
      projects: 0,
      users: 0,
      subscribers: 0,
      notifications: 0,
      lastUpdated: new Date(),
    };
    const limit =
      subscription.features[
        `max${resourceType.charAt(0).toUpperCase() + resourceType.slice(1)}`
      ];
    if (limit === -1) return true;

    const willExceedLimit = currentUsage[resourceType] + count > limit;
    if (willExceedLimit) {
      // Create usage limit notification
      await this.tenantNotificationService.createApiUsageAlertNotification(
        tenantId,
        resourceType,
        currentUsage[resourceType],
        limit,
        'current period',
      );
    }

    return !willExceedLimit;
  }

  async incrementUsage(
    tenantId: string,
    resourceType: 'projects' | 'users' | 'subscribers' | 'notifications',
    count: number = 1,
  ): Promise<void> {
    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();
    try {
      const subscription = await this.getCurrentSubscription(tenantId);
      if (!subscription) {
        // No active subscription, do nothing or log
        await queryRunner.commitTransaction();
        return;
      }
      const currentUsage = subscription.metadata?.usage || {
        projects: 0,
        users: 0,
        subscribers: 0,
        notifications: 0,
        lastUpdated: new Date(),
      };
      const limit =
        subscription.features[
          `max${resourceType.charAt(0).toUpperCase() + resourceType.slice(1)}`
        ];
      if (limit !== -1 && currentUsage[resourceType] + count > limit) {
        throw new BadRequestException(
          `Usage limit exceeded for ${resourceType}`,
        );
      }
      currentUsage[resourceType] += count;
      currentUsage.lastUpdated = new Date();
      subscription.metadata.usage = currentUsage;
      await queryRunner.manager.save(subscription);
      await this.trackingService.trackEvent({
        eventName: TRACKING_EVENTS.TENANT.USAGE_UPDATE,
        tenantId,
        source: 'api',
        properties: {
          resourceType,
          count,
          currentUsage: currentUsage[resourceType],
          limit,
          eventType: SubscriptionEventType.UPDATED,
        },
      });
      await queryRunner.commitTransaction();
    } catch (error) {
      await queryRunner.rollbackTransaction();
      throw error;
    } finally {
      await queryRunner.release();
    }
  }

  async decrementUsage(
    tenantId: string,
    resourceType: 'projects' | 'users' | 'subscribers' | 'notifications',
    count: number = 1,
  ): Promise<void> {
    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();
    try {
      const subscription = await this.getCurrentSubscription(tenantId);
      if (!subscription) {
        // No active subscription, do nothing or log
        await queryRunner.commitTransaction();
        return;
      }
      const currentUsage = subscription.metadata?.usage || {
        projects: 0,
        users: 0,
        subscribers: 0,
        notifications: 0,
        lastUpdated: new Date(),
      };
      currentUsage[resourceType] = Math.max(
        0,
        currentUsage[resourceType] - count,
      );
      currentUsage.lastUpdated = new Date();
      subscription.metadata.usage = currentUsage;
      await queryRunner.manager.save(subscription);
      await this.trackingService.trackEvent({
        eventName: TRACKING_EVENTS.TENANT.USAGE_UPDATE,
        tenantId,
        source: 'api',
        properties: {
          resourceType,
          count: -count,
          currentUsage: currentUsage[resourceType],
          eventType: SubscriptionEventType.UPDATED,
        },
      });
      await queryRunner.commitTransaction();
    } catch (error) {
      await queryRunner.rollbackTransaction();
      throw error;
    } finally {
      await queryRunner.release();
    }
  }

  async getUsageStats(tenantId: string) {
    const subscription = await this.getCurrentSubscription(tenantId);

    if (!subscription) {
      // No active subscription, return default usage stats for free plan
      return {
        subscription: null,
        usage: {
          projects: { current: 0, limit: 1, percentage: 0 },
          users: { current: 0, limit: 1, percentage: 0 },
          subscribers: { current: 0, limit: 100, percentage: 0 },
          notifications: { current: 0, limit: 10000, percentage: 0 },
        },
        features: {
          apiAccess: false,
          customDomain: false,
          prioritySupport: false,
        },
      };
    }
    // Extract the actual subscription entity for usage
    const currentUsage = subscription.metadata?.usage || {
      projects: 0,
      users: 0,
      subscribers: 0,
      notifications: 0,
      lastUpdated: new Date(),
    };
    return {
      subscription: {
        plan: subscription.plan,
        status: subscription.status,
        billingCycle: subscription.billingCycle,
        currentPeriodStart: subscription.currentPeriodStart,
        currentPeriodEnd: subscription.currentPeriodEnd,
      },
      usage: {
        projects: {
          current: currentUsage.projects,
          limit: subscription.features?.maxProjects ?? 0,
          percentage:
            (subscription.features?.maxProjects ?? 0) === -1
              ? 0
              : (currentUsage.projects /
                  (subscription.features?.maxProjects ?? 1)) *
                100,
        },
        users: {
          current: currentUsage.users,
          limit: subscription.features?.maxUsers ?? 0,
          percentage:
            (subscription.features?.maxUsers ?? 0) === -1
              ? 0
              : (currentUsage.users / (subscription.features?.maxUsers ?? 1)) *
                100,
        },
        subscribers: {
          current: currentUsage.subscribers,
          limit: subscription.features?.maxSubscribers ?? 0,
          percentage:
            (subscription.features?.maxSubscribers ?? 0) === -1
              ? 0
              : (currentUsage.subscribers /
                  (subscription.features?.maxSubscribers ?? 1)) *
                100,
        },
        notifications: {
          current: currentUsage.notifications,
          limit: subscription.features?.maxNotifications ?? 0,
          percentage:
            (subscription.features?.maxNotifications ?? 0) === -1
              ? 0
              : (currentUsage.notifications /
                  (subscription.features?.maxNotifications ?? 1)) *
                100,
        },
      },
      features: {
        apiAccess: subscription.features?.apiAccess ?? false,
        customDomain: subscription.features?.customDomain ?? false,
        prioritySupport: subscription.features?.prioritySupport ?? false,
      },
    };
  }

  async upgradeSubscription(
    tenantId: string,
    newPlan: SubscriptionPlan,
    billingCycle: BillingCycle,
  ) {
    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      const currentSubscription = await this.getCurrentSubscription(tenantId);

      if (!currentSubscription) {
        throw new BadRequestException('No active subscription found');
      }

      if (!currentSubscription.subscriptionId) {
        throw new BadRequestException('Subscription ID is required');
      }

      const newPlanDetails = await this.getPlanDetails(newPlan, billingCycle);

      // Create new subscription with the payment provider
      const subscriptionDetails =
        await this.paymentProvider.upgradeSubscription({
          subscriptionId: currentSubscription.subscriptionId,
          newPlanId: newPlanDetails.planId,
          billingCycle,
          metadata: {
            tenantId,
            previousPlan: currentSubscription.plan,
            newPlan,
            billingCycle,
          },
        });

      // Update subscription record
      currentSubscription.plan = newPlan;
      currentSubscription.billingCycle = billingCycle;
      currentSubscription.planId = newPlanDetails.planId;
      currentSubscription.amount = subscriptionDetails.amount;
      currentSubscription.currency = subscriptionDetails.currency;
      currentSubscription.features = newPlanDetails.features;
      currentSubscription.currentPeriodStart = subscriptionDetails.startDate;
      currentSubscription.currentPeriodEnd = subscriptionDetails.endDate;
      currentSubscription.metadata.upgradeHistory = [
        ...(currentSubscription.metadata.upgradeHistory || []),
        {
          fromPlan: currentSubscription.plan,
          toPlan: newPlan,
          timestamp: new Date(),
          billingCycle,
        },
      ];

      await queryRunner.manager.save(currentSubscription);

      // Create upgrade notification
      await this.tenantNotificationService.createSecurityAlertNotification(
        tenantId,
        'Subscription Upgraded',
        `Your subscription has been upgraded to ${newPlan} plan. Enjoy your new features!`,
        {
          plan: newPlan,
          billingCycle,
          previousPlan: currentSubscription.plan,
        },
      );

      await this.trackingService.trackEvent({
        eventName: TRACKING_EVENTS.TENANT.PLAN_UPGRADE,
        tenantId,
        source: 'api',
        properties: {
          fromPlan: currentSubscription.plan,
          toPlan: newPlan,
          billingCycle,
          amount: subscriptionDetails.amount,
          currency: subscriptionDetails.currency,
        },
      });

      await queryRunner.commitTransaction();
      return currentSubscription;
    } catch (error) {
      await queryRunner.rollbackTransaction();
      throw error;
    } finally {
      await queryRunner.release();
    }
  }

  async startTrial(
    tenantId: string,
    plan: SubscriptionPlan,
    trialDays: number = 14,
  ) {
    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      const existingSubscription = await this.subscriptionRepository.findOne({
        where: { tenantId, status: SubscriptionStatus.TRIALING },
      });

      if (existingSubscription) {
        throw new BadRequestException('Trial already in progress');
      }

      const planDetails = await this.getPlanDetails(plan, BillingCycle.MONTHLY);

      const trialEndDate = new Date();
      trialEndDate.setDate(trialEndDate.getDate() + trialDays);

      const subscription = this.subscriptionRepository.create({
        tenantId,
        plan,
        status: SubscriptionStatus.TRIALING,
        billingCycle: BillingCycle.MONTHLY,
        paymentService: PaymentService.RAZORPAY,
        features: planDetails.features,
        currentPeriodStart: new Date(),
        currentPeriodEnd: trialEndDate,
        metadata: {
          trial: {
            startDate: new Date(),
            endDate: trialEndDate,
            days: trialDays,
          },
          usage: {
            projects: 0,
            users: 0,
            subscribers: 0,
            notifications: 0,
            lastUpdated: new Date(),
          },
        },
      });

      await queryRunner.manager.save(subscription);

      await this.trackingService.trackEvent({
        eventName: TRACKING_EVENTS.TENANT.SUBSCRIPTION_CHANGE,
        tenantId,
        source: 'api',
        properties: {
          status: 'trial_started',
          plan,
          trialDays,
          eventType: SubscriptionEventType.CREATED,
        },
      });

      await queryRunner.commitTransaction();
      return subscription;
    } catch (error) {
      await queryRunner.rollbackTransaction();
      throw error;
    } finally {
      await queryRunner.release();
    }
  }

  async pauseSubscription(tenantId: string) {
    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      const subscription = await this.getCurrentSubscription(tenantId);
      if (!subscription) {
        throw new BadRequestException('No active subscription found');
      }
      if (!subscription.canTransitionTo(SubscriptionStatus.PAUSED)) {
        throw new BadRequestException(
          'Cannot pause subscription in current state',
        );
      }
      await this.paymentProvider.pauseSubscription(
        subscription.subscriptionId!,
      );
      subscription.status = SubscriptionStatus.PAUSED;
      subscription.metadata.pauseHistory = [
        ...(subscription.metadata.pauseHistory || []),
        {
          startDate: new Date(),
          reason: 'user_requested',
        },
      ];
      await queryRunner.manager.save(subscription);
      await this.trackingService.trackEvent({
        eventName: TRACKING_EVENTS.TENANT.SUBSCRIPTION_CHANGE,
        tenantId,
        source: 'api',
        properties: {
          status: 'paused',
          plan: subscription.plan,
          eventType: SubscriptionEventType.PAUSED,
        },
      });
      await queryRunner.commitTransaction();
      return subscription;
    } catch (error) {
      await queryRunner.rollbackTransaction();
      throw error;
    } finally {
      await queryRunner.release();
    }
  }

  async resumeSubscription(tenantId: string) {
    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      const subscription = await this.getCurrentSubscription(tenantId);
      if (!subscription) {
        throw new BadRequestException('No active subscription found');
      }
      if (subscription.status !== SubscriptionStatus.PAUSED) {
        throw new BadRequestException('Subscription is not paused');
      }
      await this.paymentProvider.resumeSubscription(
        subscription.subscriptionId!,
      );
      subscription.status = SubscriptionStatus.ACTIVE;
      const lastPause =
        subscription.metadata.pauseHistory?.[
          subscription.metadata.pauseHistory.length - 1
        ];
      if (lastPause) {
        lastPause.endDate = new Date();
      }
      await queryRunner.manager.save(subscription);
      await this.trackingService.trackEvent({
        eventName: TRACKING_EVENTS.TENANT.SUBSCRIPTION_CHANGE,
        tenantId,
        source: 'api',
        properties: {
          status: 'resumed',
          plan: subscription.plan,
          eventType: SubscriptionEventType.RESUMED,
        },
      });
      await queryRunner.commitTransaction();
      return subscription;
    } catch (error) {
      await queryRunner.rollbackTransaction();
      throw error;
    } finally {
      await queryRunner.release();
    }
  }

  async getDetailedUsageAnalytics(tenantId: string) {
    const subscription = await this.getCurrentSubscription(tenantId);

    if (!subscription) {
      throw new BadRequestException('No active subscription found');
    }

    const currentUsage = subscription.metadata.usage || {
      projects: 0,
      users: 0,
      subscribers: 0,
      notifications: 0,
      lastUpdated: new Date(),
    };

    const usageHistory = subscription.metadata.usageHistory || [];
    const pauseHistory = subscription.metadata.pauseHistory || [];
    const upgradeHistory = subscription.metadata.upgradeHistory || [];

    return {
      subscription: {
        plan: subscription.plan,
        status: subscription.status,
        billingCycle: subscription.billingCycle,
        currentPeriodStart: subscription.currentPeriodStart,
        currentPeriodEnd: subscription.currentPeriodEnd,
        isTrial: subscription.status === SubscriptionStatus.TRIALING,
        trialEndDate: subscription.metadata.trial?.endDate,
      },
      usage: {
        projects: {
          current: currentUsage.projects,
          limit: subscription.features?.maxProjects ?? 0,
          percentage:
            (subscription.features?.maxProjects ?? 0) === -1
              ? 0
              : (currentUsage.projects /
                  (subscription.features?.maxProjects ?? 1)) *
                100,
          history: usageHistory.map((h) => ({
            date: h.timestamp,
            value: h.projects,
          })),
        },
        users: {
          current: currentUsage.users,
          limit: subscription.features?.maxUsers ?? 0,
          percentage:
            (subscription.features?.maxUsers ?? 0) === -1
              ? 0
              : (currentUsage.users / (subscription.features?.maxUsers ?? 1)) *
                100,
          history: usageHistory.map((h) => ({
            date: h.timestamp,
            value: h.users,
          })),
        },
        subscribers: {
          current: currentUsage.subscribers,
          limit: subscription.features?.maxSubscribers ?? 0,
          percentage:
            (subscription.features?.maxSubscribers ?? 0) === -1
              ? 0
              : (currentUsage.subscribers /
                  (subscription.features?.maxSubscribers ?? 1)) *
                100,
          history: usageHistory.map((h) => ({
            date: h.timestamp,
            value: h.subscribers,
          })),
        },
        notifications: {
          current: currentUsage.notifications,
          limit: subscription.features?.maxNotifications ?? 0,
          percentage:
            (subscription.features?.maxNotifications ?? 0) === -1
              ? 0
              : (currentUsage.notifications /
                  (subscription.features?.maxNotifications ?? 1)) *
                100,
          history: usageHistory.map((h) => ({
            date: h.timestamp,
            value: h.notifications,
          })),
        },
      },
      history: {
        upgrades: upgradeHistory,
        pauses: pauseHistory,
      },
      features: {
        apiAccess: subscription.features?.apiAccess ?? false,
        customDomain: subscription.features?.customDomain ?? false,
        prioritySupport: subscription.features?.prioritySupport ?? false,
      },
    };
  }

  @Cron(CronExpression.EVERY_DAY_AT_MIDNIGHT)
  async checkExpiringSubscriptions() {
    const expiringSubscriptions = await this.subscriptionRepository.find({
      where: {
        status: SubscriptionStatus.ACTIVE,
        currentPeriodEnd: Between(new Date(), addDays(new Date(), 7)),
      },
    });

    for (const subscription of expiringSubscriptions) {
      if (!subscription.currentPeriodEnd) continue;

      const daysUntilExpiry = Math.ceil(
        (subscription.currentPeriodEnd.getTime() - new Date().getTime()) /
          (1000 * 60 * 60 * 24),
      );

      await this.tenantNotificationService.createSubscriptionExpiringNotification(
        subscription.tenantId,
        daysUntilExpiry,
        subscription.plan,
      );
    }
  }

  async handlePaymentFailure(tenantId: string, amount: number, reason: string) {
    await this.tenantNotificationService.createPaymentFailedNotification(
      tenantId,
      amount,
      reason,
    );
  }

  async comparePlans(plan1: SubscriptionPlan, plan2: SubscriptionPlan) {
    const plan1Details = await this.getPlanDetails(plan1, BillingCycle.MONTHLY);
    const plan2Details = await this.getPlanDetails(plan2, BillingCycle.MONTHLY);

    return {
      plan1: {
        name: plan1,
        features: plan1Details.features,
        monthlyPrice: plan1Details.amount,
        yearlyPrice: (await this.getPlanDetails(plan1, BillingCycle.YEARLY))
          .amount,
      },
      plan2: {
        name: plan2,
        features: plan2Details.features,
        monthlyPrice: plan2Details.amount,
        yearlyPrice: (await this.getPlanDetails(plan2, BillingCycle.YEARLY))
          .amount,
      },
      differences: {
        price: {
          monthly: plan2Details.amount - plan1Details.amount,
          yearly:
            (await this.getPlanDetails(plan2, BillingCycle.YEARLY)).amount -
            (await this.getPlanDetails(plan1, BillingCycle.YEARLY)).amount,
        },
        features: {
          added: Object.entries(plan2Details.features)
            .filter(
              ([key, value]) =>
                plan1Details.features[key] !== value &&
                (typeof value === 'boolean' ? value : true),
            )
            .map(([key]) => key),
          removed: Object.entries(plan1Details.features)
            .filter(
              ([key, value]) =>
                plan2Details.features[key] !== value &&
                (typeof value === 'boolean' ? value : true),
            )
            .map(([key]) => key),
          increased: Object.entries(plan2Details.features)
            .filter(
              ([key, value]) =>
                typeof value === 'number' &&
                value > (plan1Details.features[key] || 0),
            )
            .map(([key, value]) => ({
              feature: key,
              from: plan1Details.features[key] || 0,
              to: value,
            })),
          decreased: Object.entries(plan1Details.features)
            .filter(
              ([key, value]) =>
                typeof value === 'number' &&
                value > (plan2Details.features[key] || 0),
            )
            .map(([key, value]) => ({
              feature: key,
              from: value,
              to: plan2Details.features[key] || 0,
            })),
        },
      },
    };
  }

  async validateFeatureAccess(
    tenantId: string,
    feature: string,
  ): Promise<boolean> {
    const subscription = await this.getCurrentSubscription(tenantId);

    if (!subscription) {
      return false;
    }

    const featureValue = subscription.features?.[feature];

    if (typeof featureValue === 'boolean') {
      return featureValue;
    }

    if (typeof featureValue === 'number') {
      const usage = subscription.metadata?.usage?.[feature] || 0;
      return featureValue === -1 || usage < featureValue;
    }

    return false;
  }

  async getFeatureUsage(tenantId: string, feature: string) {
    const subscription = await this.getCurrentSubscription(tenantId);

    if (!subscription) {
      throw new BadRequestException('No active subscription found');
    }

    const limit = subscription.features?.[feature];
    const currentUsage = subscription.metadata?.usage?.[feature] || 0;

    return {
      feature,
      currentUsage,
      limit: limit === -1 ? 'unlimited' : limit,
      percentage:
        typeof limit === 'number' && limit !== -1
          ? (currentUsage / limit) * 100
          : 0,
      remaining:
        typeof limit === 'number' && limit !== -1
          ? limit - currentUsage
          : 'unlimited',
    };
  }

  async getBillingHistory(tenantId: string) {
    const subscription = await this.getCurrentSubscription(tenantId);

    if (!subscription) {
      throw new BadRequestException('No active subscription found');
    }

    return {
      subscription: {
        plan: subscription.plan,
        billingCycle: subscription.billingCycle,
        amount: subscription.amount,
        currency: subscription.currency,
        currentPeriodStart: subscription.currentPeriodStart,
        currentPeriodEnd: subscription.currentPeriodEnd,
      },
      paymentHistory: subscription.metadata?.paymentHistory || [],
      upgradeHistory: subscription.metadata?.upgradeHistory || [],
      pauseHistory: subscription.metadata?.pauseHistory || [],
    };
  }

  // Add health check method for monitoring
  async checkHealth(): Promise<void> {
    try {
      // Check database connection
      await this.dataSource.query('SELECT 1');

      // Check payment provider connection
      await this.paymentProvider.getSubscription('test');

      // Check for stuck subscriptions
      const stuckSubscriptions = await this.subscriptionRepository.find({
        where: {
          status: SubscriptionStatus.PENDING,
          createdAt: Between(
            new Date(Date.now() - 24 * 60 * 60 * 1000), // 24 hours ago
            new Date(),
          ),
        },
      });

      if (stuckSubscriptions.length > 0) {
        this.logger.warn(
          `Found ${stuckSubscriptions.length} stuck subscriptions`,
        );
      }

      // Check for subscriptions with invalid states
      const invalidSubscriptions = await this.subscriptionRepository.find({
        where: {
          status: SubscriptionStatus.ACTIVE,
          currentPeriodEnd: Between(
            new Date(),
            new Date(Date.now() + 24 * 60 * 60 * 1000), // Next 24 hours
          ),
        },
      });

      for (const subscription of invalidSubscriptions) {
        await this.validateSubscriptionHealth(subscription);
      }
    } catch (error) {
      throw new HealthCheckError(
        'Subscription service health check failed',
        error,
      );
    }
  }

  // Add method to get audit logs
  async getAuditLogs(tenantId: string, startDate?: Date, endDate?: Date) {
    let logs = this.auditLog.filter((log) => log.tenantId === tenantId);

    if (startDate) {
      logs = logs.filter((log) => log.timestamp >= startDate);
    }

    if (endDate) {
      logs = logs.filter((log) => log.timestamp <= endDate);
    }

    return logs;
  }

  // Add method to force subscription recovery
  async forceSubscriptionRecovery(subscriptionId: string): Promise<void> {
    const subscription = await this.subscriptionRepository.findOne({
      where: { subscriptionId },
    });

    if (!subscription) {
      throw new NotFoundException('Subscription not found');
    }

    await this.recoverStuckSubscription(subscription);
  }

  @Cron(CronExpression.EVERY_HOUR)
  async scheduledSubscriptionRecovery() {
    this.logger.log('Starting scheduled subscription recovery check');
    try {
      await this.validateAndRecoverSubscriptions();
      this.logger.log('Completed scheduled subscription recovery check');
    } catch (error) {
      this.logger.error(
        'Failed to complete scheduled subscription recovery check',
        error,
      );
    }
  }

  @Cron(CronExpression.EVERY_DAY_AT_MIDNIGHT)
  async scheduledHealthCheck() {
    this.logger.log('Starting scheduled health check');
    try {
      await this.checkHealth();
      this.logger.log('Completed scheduled health check');
    } catch (error) {
      this.logger.error('Failed to complete scheduled health check', error);
    }
  }
}
