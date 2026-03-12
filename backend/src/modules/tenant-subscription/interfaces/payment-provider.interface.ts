import { SubscriptionPlan, BillingCycle } from '../tenant-subscription.entity';

export const PAYMENT_PROVIDER = 'PAYMENT_PROVIDER';

export interface CustomerDetails {
  /** Customer's full name */
  name: string;
  /** Customer's email address */
  email: string;
  /** Optional contact number */
  contact?: string;
}

export interface SubscriptionDetails {
  /** Subscription identifier */
  id: string;
  /** Current subscription status */
  status: string;
  /** When the subscription starts */
  startDate: Date;
  /** When the subscription ends */
  endDate: Date;
  /** Amount charged each cycle (in paise for INR) */
  amount: number;
  /** Currency code (e.g. "INR") */
  currency: string;
  /** Current period start date */
  currentStart?: Date;
  /** Current period end date */
  currentEnd?: Date;
  /** Number of remaining cycles */
  remainingCount?: number;
  /** Number of paid cycles */
  paidCount?: number;
  /** Short URL for subscription management */
  shortUrl?: string;
  /** Whether subscription has scheduled changes */
  hasScheduledChanges?: boolean;
  /** When scheduled changes will take effect */
  scheduleChangeAt?: Date;
  /** Reason for scheduled changes */
  scheduleChangeReason?: string;
  /** New plan ID for scheduled changes */
  scheduleChangePlanId?: string;
  /** New quantity for scheduled changes */
  scheduleChangeQuantity?: number;
  /** New total count for scheduled changes */
  scheduleChangeTotalCount?: number;
  /** New remaining count for scheduled changes */
  scheduleChangeRemainingCount?: number;
}

export interface PaymentProvider {
  /** Creates or fetches a customer in the payment gateway */
  createCustomer(details: CustomerDetails): Promise<string>;

  /**
   * Creates a recurring subscription for a given plan
   * @param params.customerId  Razorpay customer ID
   * @param params.planId      Razorpay plan ID
   * @param params.billingCycle  Your internal enum for cycle (MONTHLY or YEARLY)
   * @param params.metadata    Optional notes/metadata
   */
  createSubscription(params: {
    customerId: string;
    planId: string;
    billingCycle: BillingCycle;
    metadata?: Record<string, any>;
  }): Promise<SubscriptionDetails>;

  /** Cancels immediately or at period end */
  cancelSubscription(
    subscriptionId: string,
    cancelAtPeriodEnd?: boolean,
  ): Promise<SubscriptionDetails>;

  /** Fetches a subscription by ID */
  getSubscription(subscriptionId: string): Promise<SubscriptionDetails>;

  /** Upgrades or downgrades a subscription to a new plan */
  upgradeSubscription(params: {
    subscriptionId: string;
    newPlanId: string;
    billingCycle: BillingCycle;
    metadata?: Record<string, any>;
  }): Promise<SubscriptionDetails>;

  /** Pauses an active subscription */
  pauseSubscription(subscriptionId: string): Promise<SubscriptionDetails>;

  /** Resumes a paused subscription */
  resumeSubscription(subscriptionId: string): Promise<SubscriptionDetails>;

  /** Handles incoming webhooks from Razorpay */
  handleWebhook(payload: any): Promise<void>;
}
