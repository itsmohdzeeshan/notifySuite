import { Injectable, Logger } from '@nestjs/common';
import * as admin from 'firebase-admin';
import { ConfigService } from '../../config/config.service';

// Default service account for fallback
const defaultServiceAccount = require('../../../notifysuite-fb-admin.json');

interface FirebaseProjectConfig {
  projectId: string;
  clientEmail: string;
  privateKey: string;
  databaseURL?: string;
}

@Injectable()
export class FirebaseService {
  private readonly logger = new Logger(FirebaseService.name);
  private initializedApps = new Map<string, admin.app.App>();

  constructor(private configService: ConfigService) {}

  /**
   * Initialize Firebase Admin for a specific project using project configuration
   * @param projectId - The project ID
   * @param firebaseConfig - Firebase configuration from project.domainConfig
   * @returns Firebase Admin app instance
   */
  private async initializeFirebaseForProject(
    projectId: string,
    firebaseConfig: any,
  ): Promise<admin.app.App> {
    // Check if already initialized for this project
    if (this.initializedApps.has(projectId)) {
      return this.initializedApps.get(projectId)!;
    }

    try {
      let app: admin.app.App;

      // If project has specific Firebase Admin credentials, use them
      if (firebaseConfig?.clientEmail && firebaseConfig?.privateKey) {
        const adminConfig: FirebaseProjectConfig = {
          projectId: firebaseConfig.projectId,
          clientEmail: firebaseConfig.clientEmail,
          privateKey: firebaseConfig.privateKey,
          databaseURL: firebaseConfig.databaseURL,
        };

        // Validate required fields
        if (
          !adminConfig.projectId ||
          !adminConfig.clientEmail ||
          !adminConfig.privateKey
        ) {
          throw new Error(
            `Missing Firebase Admin configuration for project ${projectId}`,
          );
        }

        // Create Firebase Admin app with project-specific credentials
        app = admin.initializeApp(
          {
            credential: admin.credential.cert({
              projectId: adminConfig.projectId,
              clientEmail: adminConfig.clientEmail,
              privateKey: adminConfig.privateKey.replace(/\\n/g, '\n'),
            }),
            databaseURL: adminConfig.databaseURL,
          },
          projectId,
        );

        this.logger.log(
          `Firebase Admin initialized for project: ${projectId} (using project-specific config)`,
        );
      } else {
        // Use default service account file for fallback
        app = admin.initializeApp(
          {
            credential: admin.credential.cert(defaultServiceAccount),
          },
          projectId,
        );

        this.logger.log(
          `Firebase Admin initialized for project: ${projectId} (using default service account)`,
        );
      }

      this.initializedApps.set(projectId, app);
      return app;
    } catch (error) {
      this.logger.error(
        `Failed to initialize Firebase Admin for project ${projectId}:`,
        error,
      );
      throw error;
    }
  }

  /**
   * Get Firebase Admin app for a specific project
   * @param projectId - The project ID
   * @param firebaseConfig - Firebase configuration from project.domainConfig
   * @returns Firebase Admin app instance
   */
  async getFirebaseApp(
    projectId: string,
    firebaseConfig: any,
  ): Promise<admin.app.App> {
    return this.initializeFirebaseForProject(projectId, firebaseConfig);
  }

  /**
   * Send a notification using project-specific Firebase configuration
   * @param projectId - The project ID
   * @param firebaseConfig - Firebase configuration from project.domainConfig
   * @param message - Notification message
   * @param dryRun - Whether to run in dry-run mode
   */
  async sendWithProjectConfig(
    projectId: string,
    firebaseConfig: any,
    message: admin.messaging.Message,
    dryRun = false,
  ) {
    try {
      const app = await this.getFirebaseApp(projectId, firebaseConfig);
      const response = await app.messaging().send(message, dryRun);
      this.logger.log(
        `Notification sent for project ${projectId}: ${JSON.stringify(response)}`,
      );
      return response;
    } catch (error) {
      this.logger.error(
        `Error sending notification for project ${projectId}:`,
        error,
      );
      throw error;
    }
  }

  /**
   * Send multicast notification using project-specific Firebase configuration
   * @param projectId - The project ID
   * @param firebaseConfig - Firebase configuration from project.domainConfig
   * @param tokens - Array of device tokens
   * @param message - Notification message (without token/topic/condition)
   * @param dryRun - Whether to run in dry-run mode
   */
  async sendMulticastWithProjectConfig(
    projectId: string,
    firebaseConfig: any,
    tokens: string[],
    message: Omit<admin.messaging.Message, 'token' | 'topic' | 'condition'>,
    dryRun = false,
  ) {
    try {
      const app = await this.getFirebaseApp(projectId, firebaseConfig);
      const response = await app
        .messaging()
        .sendEachForMulticast({ tokens, ...message }, dryRun);
      this.logger.log(
        `Multicast notification sent for project ${projectId}: ${JSON.stringify(response)}`,
      );
      return response;
    } catch (error) {
      this.logger.error(
        `Error sending multicast notification for project ${projectId}:`,
        error,
      );
      throw error;
    }
  }

  /**
   * Subscribe tokens to a topic using project-specific Firebase configuration
   * @param projectId - The project ID
   * @param firebaseConfig - Firebase configuration from project.domainConfig
   * @param tokens - Array of device tokens
   * @param topic - Topic name
   */
  async subscribeToTopicWithProjectConfig(
    projectId: string,
    firebaseConfig: any,
    tokens: string[],
    topic: string,
  ) {
    try {
      const app = await this.getFirebaseApp(projectId, firebaseConfig);
      const response = await app.messaging().subscribeToTopic(tokens, topic);
      this.logger.log(
        `Subscribed tokens to topic for project ${projectId}: ${JSON.stringify(response)}`,
      );
      return response;
    } catch (error) {
      this.logger.error(
        `Error subscribing tokens to topic for project ${projectId}:`,
        error,
      );
      throw error;
    }
  }

  /**
   * Unsubscribe tokens from a topic using project-specific Firebase configuration
   * @param projectId - The project ID
   * @param firebaseConfig - Firebase configuration from project.domainConfig
   * @param tokens - Array of device tokens
   * @param topic - Topic name
   */
  async unsubscribeFromTopicWithProjectConfig(
    projectId: string,
    firebaseConfig: any,
    tokens: string[],
    topic: string,
  ) {
    try {
      const app = await this.getFirebaseApp(projectId, firebaseConfig);
      const response = await app
        .messaging()
        .unsubscribeFromTopic(tokens, topic);
      this.logger.log(
        `Unsubscribed tokens from topic for project ${projectId}: ${JSON.stringify(response)}`,
      );
      return response;
    } catch (error) {
      this.logger.error(
        `Error unsubscribing tokens from topic for project ${projectId}:`,
        error,
      );
      throw error;
    }
  }

  /**
   * Validate a device token using project-specific Firebase configuration
   * @param projectId - The project ID
   * @param firebaseConfig - Firebase configuration from project.domainConfig
   * @param token - Device token to validate
   */
  async validateTokenWithProjectConfig(
    projectId: string,
    firebaseConfig: any,
    token: string,
  ): Promise<boolean> {
    try {
      const app = await this.getFirebaseApp(projectId, firebaseConfig);
      await app
        .messaging()
        .send(
          { token, notification: { title: 'Validation', body: 'Test' } },
          true,
        );
      this.logger.debug(`Valid token for project ${projectId}: ${token}`);
      return true;
    } catch (error) {
      this.logger.warn(`Invalid token for project ${projectId}: ${token}`);
      return false;
    }
  }

  /**
   * Send web push notification using project-specific Firebase configuration
   * @param projectId - The project ID
   * @param firebaseConfig - Firebase configuration from project.domainConfig
   * @param token - Device token
   * @param notification - Notification content
   * @param data - Custom data
   * @param webpushOptions - Web push options
   * @param dryRun - Whether to run in dry-run mode
   */
  async sendWebPushNotificationWithProjectConfig(
    projectId: string,
    firebaseConfig: any,
    token: string,
    notification: { title: string; body: string },
    data?: Record<string, string>,
    webpushOptions?: admin.messaging.WebpushConfig,
    dryRun = false,
  ) {
    const message: admin.messaging.Message = {
      token,
      notification,
      data,
      webpush: webpushOptions,
    };
    return this.sendWithProjectConfig(
      projectId,
      firebaseConfig,
      message,
      dryRun,
    );
  }

  // Legacy methods for backward compatibility (using default Firebase config)
  async send(message: admin.messaging.Message, dryRun = false) {
    // Use default Firebase config for backward compatibility
    const defaultConfig = this.configService.firebaseAdminConfig;
    return this.sendWithProjectConfig(
      'default',
      defaultConfig,
      message,
      dryRun,
    );
  }

  async sendMulticast(
    tokens: string[],
    message: Omit<admin.messaging.Message, 'token' | 'topic' | 'condition'>,
    dryRun = false,
  ) {
    const defaultConfig = this.configService.firebaseAdminConfig;
    return this.sendMulticastWithProjectConfig(
      'default',
      defaultConfig,
      tokens,
      message,
      dryRun,
    );
  }

  async subscribeToTopic(tokens: string[], topic: string) {
    const defaultConfig = this.configService.firebaseAdminConfig;
    return this.subscribeToTopicWithProjectConfig(
      'default',
      defaultConfig,
      tokens,
      topic,
    );
  }

  async unsubscribeFromTopic(tokens: string[], topic: string) {
    const defaultConfig = this.configService.firebaseAdminConfig;
    return this.unsubscribeFromTopicWithProjectConfig(
      'default',
      defaultConfig,
      tokens,
      topic,
    );
  }

  async validateToken(token: string) {
    const defaultConfig = this.configService.firebaseAdminConfig;
    return this.validateTokenWithProjectConfig('default', defaultConfig, token);
  }

  async sendWebPushNotification(
    token: string,
    notification: { title: string; body: string },
    data?: Record<string, string>,
    webpushOptions?: admin.messaging.WebpushConfig,
    dryRun = false,
  ) {
    const defaultConfig = this.configService.firebaseAdminConfig;
    return this.sendWebPushNotificationWithProjectConfig(
      'default',
      defaultConfig,
      token,
      notification,
      data,
      webpushOptions,
      dryRun,
    );
  }
}
