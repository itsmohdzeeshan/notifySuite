import { Injectable, Logger } from '@nestjs/common';
import webpush from 'web-push';

export interface WebPushSubscription {
  endpoint: string;
  keys: {
    p256dh: string;
    auth: string;
  };
  vapidPublicKey?: string;
  vapidPrivateKey?: string;
  mailto?: string;
}

export interface WebPushNotification {
  title: string;
  body: string;
  icon?: string;
  badge?: string;
  image?: string;
  tag?: string;
  data?: Record<string, any>;
  actions?: Array<{
    action: string;
    title: string;
    icon?: string;
  }>;
  requireInteraction?: boolean;
  silent?: boolean;
  timestamp?: number;
  vibrate?: number[];
}

@Injectable()
export class WebPushService {
  private readonly logger = new Logger(WebPushService.name);
  private vapidKeys: { publicKey: string; privateKey: string } | null = null;

  constructor() {
    this.initializeVapidKeys();
  }

  /**
   * Initialize VAPID keys for web-push notifications
   * Generates new keys if not already set
   */
  private initializeVapidKeys(): void {
    try {
      // Try to get VAPID keys from environment variables
      const publicKey = process.env.WEB_PUSH_PUBLIC_KEY;
      const privateKey = process.env.WEB_PUSH_PRIVATE_KEY;

      if (publicKey && privateKey) {
        this.vapidKeys = { publicKey, privateKey };
        webpush.setVapidDetails(
          'mailto:ashish.uniyal320@gmail.com',
          publicKey,
          privateKey,
        );
        this.logger.log(
          'WebPush VAPID keys initialized from environment variables',
        );
      } else {
        // Generate new VAPID keys
        this.vapidKeys = webpush.generateVAPIDKeys();
        webpush.setVapidDetails(
          'mailto:ashish.uniyal320@gmail.com',
          this.vapidKeys.publicKey,
          this.vapidKeys.privateKey,
        );
        this.logger.log('WebPush VAPID keys generated automatically');
        this.logger.warn(
          'Please set WEB_PUSH_PUBLIC_KEY and WEB_PUSH_PRIVATE_KEY environment variables for production use',
        );
      }
    } catch (error) {
      this.logger.error('Failed to initialize WebPush VAPID keys:', error);
    }
  }

  /**
   * Get the default TTL from environment or use fallback
   */
  private getDefaultTTL(): number {
    const envTTL = process.env.WEB_PUSH_TTL;
    if (envTTL) {
      const ttl = parseInt(envTTL, 10);
      if (!isNaN(ttl) && ttl >= 0) {
        return ttl;
      }
    }
    return 86400; // Default to 24 hours
  }

  /**
   * Get the public VAPID key for client-side subscription
   */
  getPublicKey(): string | null {
    return this.vapidKeys?.publicKey || null;
  }

  /**
   * Detect the appropriate encoding based on the push service endpoint
   */
  private detectEncoding(endpoint: string): 'aes128gcm' | 'aesgcm' {
    return endpoint.includes('mozilla') ? 'aes128gcm' : 'aesgcm';
  }

  /**
   * Send a web-push notification to a single subscription
   */
  async sendNotification(
    subscription: WebPushSubscription,
    notification: WebPushNotification,
    options?: webpush.RequestOptions & {
      vapidDetails?: { subject: string; publicKey: string; privateKey: string };
    },
  ): Promise<webpush.SendResult> {
    try {
      let payload: string;
      const notificationData = {
        title: notification.title,
        body: notification.body,
        icon: notification.icon,
        badge: notification.badge,
        image: notification.image,
        tag: notification.tag,
        data: notification.data,
        url: notification.data?.deepLink,
        actions: notification.actions,
        requireInteraction: notification.requireInteraction,
        silent: notification.silent,
        timestamp: notification.timestamp || Date.now(),
        vibrate: notification.vibrate,
      };
      const legacy = true;
      if (legacy) {
        // === Larapush Style ===
        payload = JSON.stringify({
          data: {
            notification: JSON.stringify(notificationData),
            ...notificationData.data,
            swVersion: '3.0.9',
          },
          notification: notificationData,
        });
      } else {
        // === Normal WebPush/NotifySuite Style ===
        payload = JSON.stringify({
          notification: {
            title: notification.title,
            body: notification.body,
            icon: notification.icon,
            badge: notification.badge,
            image: notification.image,
            tag: notification.tag,
            data: notification.data,
            actions: notification.actions,
            requireInteraction: notification.requireInteraction,
            silent: notification.silent,
            timestamp: notification.timestamp || Date.now(),
            vibrate: notification.vibrate,
          },
          data: notification.data,
          swVersion: '1.0.0',
        });
      }

      this.logger.log(
        `Sending web-push notification to ${subscription.endpoint}`,
      );
      this.logger.log(
        `Subscription keys: p256dh=${subscription.keys?.p256dh?.substring(0, 20)}..., auth=${subscription.keys?.auth?.substring(0, 20)}...`,
      );
      this.logger.log(`Payload: ${payload}`);

      // Use provided VAPID details if available, otherwise use global settings
      if (options?.vapidDetails) {
        this.logger.log(
          `Using provided VAPID keys: public=${options.vapidDetails.publicKey.substring(0, 20)}...`,
        );
        webpush.setVapidDetails(
          options.vapidDetails.subject,
          options.vapidDetails.publicKey,
          options.vapidDetails.privateKey,
        );
      } else {
        this.logger.log(
          `Using global VAPID keys: public=${this.vapidKeys?.publicKey?.substring(0, 20)}...`,
        );
      }

      // Detect encoding based on endpoint
      const encoding = this.detectEncoding(subscription.endpoint);

      // Set TTL (Time To Live) - use environment variable or default to 24 hours
      const ttl = options?.TTL || this.getDefaultTTL();

      // Prepare web-push options with encoding and TTL
      const webPushOptions: webpush.RequestOptions = {
        ...options,
        TTL: ttl,
        contentEncoding: encoding,
      };

      this.logger.log(`Using encoding: ${encoding}, TTL: ${ttl} seconds`);
      this.logger.log(`Endpoint: ${subscription.endpoint}`);
      this.logger.log(
        `Push service: ${encoding === 'aes128gcm' ? 'Firefox' : 'Chrome/Other'}`,
      );

      const result = await webpush.sendNotification(
        subscription,
        payload,
        webPushOptions,
      );

      // Log detailed response information
      this.logger.log(
        `WebPush notification response for ${subscription.endpoint}:`,
      );
      this.logger.log(`  Status Code: ${result.statusCode}`);
      this.logger.log(`  Headers: ${JSON.stringify(result.headers)}`);

      // Handle specific status codes
      if (
        result.statusCode === 410 ||
        (result.headers && result.headers['x-wns-status'] === 'revoked')
      ) {
        this.logger.warn(
          `Subscription expired/revoked: ${subscription.endpoint}`,
        );
      } else if (result.statusCode >= 200 && result.statusCode < 300) {
        this.logger.log(
          `WebPush notification delivered successfully to ${subscription.endpoint}`,
        );
      } else if (result.statusCode >= 400 && result.statusCode < 500) {
        this.logger.warn(
          `WebPush notification failed (client error ${result.statusCode}): ${subscription.endpoint}`,
        );
      } else if (result.statusCode >= 500) {
        this.logger.error(
          `WebPush notification failed (server error ${result.statusCode}): ${subscription.endpoint}`,
        );
      }

      return result;
    } catch (error) {
      this.logger.error(
        `Failed to send WebPush notification to ${subscription.endpoint}:`,
        error,
      );
      this.logger.error(`Error details:`, {
        message: error.message,
        statusCode: error.statusCode,
        headers: error.headers,
        body: error.body,
      });
      throw error;
    }
  }

  /**
   * Send web-push notifications to multiple subscriptions
   */
  async sendMulticast(
    subscriptions: WebPushSubscription[],
    notification: WebPushNotification,
    options?: webpush.RequestOptions,
  ): Promise<{
    successCount: number;
    failureCount: number;
    responses: Array<{
      subscription: WebPushSubscription;
      success: boolean;
      error?: string;
    }>;
  }> {
    const results = await Promise.allSettled(
      subscriptions.map((subscription) =>
        this.sendNotification(subscription, notification, options)
          .then((result) => ({ subscription, success: true, result }))
          .catch((error) => ({
            subscription,
            success: false,
            error: error.message,
          })),
      ),
    );

    const responses = results.map((result, index) => {
      if (result.status === 'fulfilled') {
        return {
          subscription: subscriptions[index],
          success: result.value.success,
          error: 'error' in result.value ? result.value.error : undefined,
        };
      } else {
        return {
          subscription: subscriptions[index],
          success: false,
          error: result.reason?.message || 'Unknown error',
        };
      }
    });

    const successCount = responses.filter((r) => r.success).length;
    const failureCount = responses.filter((r) => !r.success).length;

    this.logger.log(
      `WebPush multicast completed: ${successCount} successful, ${failureCount} failed`,
    );

    return {
      successCount,
      failureCount,
      responses,
    };
  }

  /**
   * Validate a web-push subscription
   */
  async validateSubscription(
    subscription: WebPushSubscription,
  ): Promise<boolean> {
    try {
      // Just validate the subscription format without sending a test notification
      // This prevents sending test notifications before each actual notification
      return (
        subscription &&
        typeof subscription === 'object' &&
        typeof subscription.endpoint === 'string' &&
        subscription.endpoint.length > 0 &&
        subscription.keys &&
        typeof subscription.keys.p256dh === 'string' &&
        subscription.keys.p256dh.length > 0 &&
        typeof subscription.keys.auth === 'string' &&
        subscription.keys.auth.length > 0
      );
    } catch (error) {
      this.logger.debug(`Invalid web-push subscription: ${error.message}`);
      return false;
    }
  }

  /**
   * Test a web-push subscription by sending an actual test notification
   * Use this method when you explicitly want to test if a subscription is working
   */
  async testSubscription(subscription: WebPushSubscription): Promise<boolean> {
    try {
      // Send a test notification to validate the subscription using our method with proper encoding
      await this.sendNotification(
        subscription,
        {
          title: 'Test',
          body: 'This is a test notification',
          data: { test: true },
        },
        { TTL: 0 },
      ); // TTL 0 means immediate delivery
      return true;
    } catch (error) {
      this.logger.debug(`Invalid web-push subscription: ${error.message}`);
      return false;
    }
  }

  /**
   * Convert a web-push token to subscription object
   */
  parseSubscription(token: string): WebPushSubscription | null {
    try {
      return JSON.parse(token);
    } catch (error) {
      this.logger.warn(
        `Invalid web-push subscription token format: ${error.message}`,
      );
      return null;
    }
  }

  /**
   * Check if a token is a valid web-push subscription
   */
  isValidWebPushToken(token: string): boolean {
    try {
      const subscription = JSON.parse(token);
      return (
        subscription &&
        typeof subscription === 'object' &&
        typeof subscription.endpoint === 'string' &&
        subscription.keys &&
        typeof subscription.keys.p256dh === 'string' &&
        typeof subscription.keys.auth === 'string'
      );
    } catch {
      return false;
    }
  }

  /**
   * Generate new VAPID keys for a project
   */
  generateVapidKeys(): { publicKey: string; privateKey: string } {
    return webpush.generateVAPIDKeys();
  }
}
