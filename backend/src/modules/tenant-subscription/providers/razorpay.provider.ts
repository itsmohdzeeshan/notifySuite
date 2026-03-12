// src/providers/razorpay.provider.ts
import { Injectable, BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  PaymentProvider,
  CustomerDetails,
  SubscriptionDetails,
} from '../interfaces/payment-provider.interface';
import { BillingCycle } from '../tenant-subscription.entity';
import * as crypto from 'crypto';

const Razorpay = require('razorpay');

@Injectable()
export class RazorpayProvider implements PaymentProvider {
  private readonly razorpay: any;

  constructor(private readonly configService: ConfigService) {
    const keyId =
      this.configService.get<string>('RAZORPAY_KEY_ID') ||
      'rzp_test_ABC123xyzDEF456';
    const keySecret =
      this.configService.get<string>('RAZORPAY_KEY_SECRET') ||
      'ABC123xyzDEF456';
    if (!keyId || !keySecret) {
      throw new Error('Razorpay credentials are required');
    }
    this.razorpay = new Razorpay({ key_id: keyId, key_secret: keySecret });
  }

  async createCustomer(details: CustomerDetails): Promise<string> {
    try {
      // Create new customer
      const customer = await this.razorpay.customers.create({
        name: details.name,
        email: details.email,
        contact: details.contact,
      });
      return customer.id;
    } catch (error) {
      throw new BadRequestException(
        'Failed to create/get customer: ' + error.message,
      );
    }
  }

  async createSubscription(params: {
    customerId: string;
    planId: string;
    billingCycle: BillingCycle;
    metadata?: Record<string, any>;
  }): Promise<SubscriptionDetails> {
    try {
      const subscription = await this.razorpay.subscriptions.create({
        plan_id: params.planId,
        customer_notify: true,
        total_count: params.billingCycle === BillingCycle.YEARLY ? 12 : 1,
        quantity: 1,
        notes: params.metadata,
        start_at: Math.floor(Date.now() / 1000), // Start immediately
        addons: [], // Optional addons
        offer_id: undefined, // Optional offer ID
        notify_info: {
          notify_phone: params.metadata?.phone,
          notify_email: params.metadata?.email,
        },
      });
      return this.mapSubscription(subscription);
    } catch (error) {
      throw new BadRequestException(
        'Failed to create subscription: ' + error.message,
      );
    }
  }

  async cancelSubscription(
    subscriptionId: string,
    cancelAtPeriodEnd: boolean = false,
  ): Promise<SubscriptionDetails> {
    try {
      const subscription = await this.razorpay.subscriptions.cancel(
        subscriptionId,
        cancelAtPeriodEnd,
      );
      return this.mapSubscription(subscription);
    } catch (error) {
      throw new BadRequestException(
        'Failed to cancel subscription: ' + error.message,
      );
    }
  }

  async getSubscription(subscriptionId: string): Promise<SubscriptionDetails> {
    try {
      const subscription =
        await this.razorpay.subscriptions.fetch(subscriptionId);
      return this.mapSubscription(subscription);
    } catch (error) {
      throw new BadRequestException(
        'Failed to get subscription: ' + error.message,
      );
    }
  }

  async upgradeSubscription(params: {
    subscriptionId: string;
    newPlanId: string;
    billingCycle: BillingCycle;
    metadata?: Record<string, any>;
  }): Promise<SubscriptionDetails> {
    try {
      const subscription = await this.razorpay.subscriptions.update(
        params.subscriptionId,
        {
          plan_id: params.newPlanId,
          notes: params.metadata,
          schedule_change_at: 'now',
          total_count: params.billingCycle === BillingCycle.YEARLY ? 12 : 1,
          remaining_count: params.billingCycle === BillingCycle.YEARLY ? 12 : 1,
        },
      );
      return this.mapSubscription(subscription);
    } catch (error) {
      throw new BadRequestException(
        'Failed to upgrade subscription: ' + error.message,
      );
    }
  }

  async pauseSubscription(
    subscriptionId: string,
  ): Promise<SubscriptionDetails> {
    try {
      const subscription = await this.razorpay.subscriptions.pause(
        subscriptionId,
        {
          pause_at: 'now',
        },
      );
      return this.mapSubscription(subscription);
    } catch (error) {
      throw new BadRequestException(
        'Failed to pause subscription: ' + error.message,
      );
    }
  }

  async resumeSubscription(
    subscriptionId: string,
  ): Promise<SubscriptionDetails> {
    try {
      const subscription = await this.razorpay.subscriptions.resume(
        subscriptionId,
        { resume_at: 'now' },
      );
      return this.mapSubscription(subscription);
    } catch (error) {
      throw new BadRequestException(
        'Failed to resume subscription: ' + error.message,
      );
    }
  }

  async handleWebhook(payload: any): Promise<void> {
    try {
      // Verify webhook signature
      const signature = payload.headers['x-razorpay-signature'];
      const secret = this.configService.get<string>('RAZORPAY_WEBHOOK_SECRET');

      if (!secret) {
        throw new BadRequestException('Webhook secret not configured');
      }

      if (!this.verifyWebhookSignature(payload.body, signature, secret)) {
        throw new BadRequestException('Invalid webhook signature');
      }

      const event = payload.body;

      // Handle different webhook events
      switch (event.event) {
        case 'subscription.created':
          // Handle subscription created
          break;
        case 'subscription.activated':
          // Handle subscription activated
          break;
        case 'subscription.charged':
          // Handle subscription charged
          break;
        case 'subscription.cancelled':
          // Handle subscription cancelled
          break;
        case 'subscription.paused':
          // Handle subscription paused
          break;
        case 'subscription.resumed':
          // Handle subscription resumed
          break;
        case 'subscription.completed':
          // Handle subscription completed
          break;
        case 'subscription.authenticated':
          // Handle subscription authenticated
          break;
        case 'subscription.updated':
          // Handle subscription updated
          break;
        default:
          // Handle unknown event
          break;
      }
    } catch (error) {
      throw new BadRequestException(
        'Failed to process webhook: ' + error.message,
      );
    }
  }

  /** Map Razorpay subscription to our SubscriptionDetails */
  private mapSubscription(sub: any): SubscriptionDetails {
    return {
      id: sub.id,
      status: sub.status,
      startDate: new Date(sub.start_at * 1000),
      endDate: new Date(sub.end_at * 1000),
      amount: sub.plan.amount,
      currency: sub.plan.currency,
      currentStart: new Date(sub.current_start * 1000),
      currentEnd: new Date(sub.current_end * 1000),
      remainingCount: sub.remaining_count,
      paidCount: sub.paid_count,
      shortUrl: sub.short_url,
      hasScheduledChanges: sub.has_scheduled_changes,
      scheduleChangeAt: sub.schedule_change_at
        ? new Date(sub.schedule_change_at * 1000)
        : undefined,
      scheduleChangeReason: sub.schedule_change_reason,
      scheduleChangePlanId: sub.schedule_change_plan_id,
      scheduleChangeQuantity: sub.schedule_change_quantity,
      scheduleChangeTotalCount: sub.schedule_change_total_count,
      scheduleChangeRemainingCount: sub.schedule_change_remaining_count,
    };
  }

  /** Verify webhook signature */
  private verifyWebhookSignature(
    payload: string,
    signature: string,
    secret: string,
  ): boolean {
    const expectedSignature = crypto
      .createHmac('sha256', secret)
      .update(payload)
      .digest('hex');
    return expectedSignature === signature;
  }
}
