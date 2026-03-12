import {
  Controller,
  Post,
  Body,
  Get,
  UseGuards,
  Param,
  forwardRef,
  Inject,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiBody,
  ApiProperty,
} from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import {
  WebPushService,
  WebPushSubscription,
  WebPushNotification,
} from './web-push.service';
import { Logger } from '@nestjs/common';
import { ProjectService } from '../project/project.service';
import { SubscriberService } from '../subscriber/subscriber.service';
import { FirebaseService } from '../firebase/firebase.service';
import { TestWebPushDto } from './dto/web-push-dto';
import { SubscriberTokenType } from '../subscriber/entities/subscriber-token.entity';

@ApiTags('Web Push')
@Controller('web-push')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
export class WebPushController {
  private readonly logger = new Logger(WebPushController.name);

  constructor(
    private readonly webPushService: WebPushService,
    @Inject(forwardRef(() => ProjectService))
    private readonly projectService: ProjectService,
    @Inject(forwardRef(() => SubscriberService))
    private readonly subscriberService: SubscriberService,
    private readonly firebaseService: FirebaseService,
  ) {}

  @Get('projects/:projectId/public-key')
  @ApiOperation({ summary: 'Get public VAPID key for a specific project' })
  @ApiResponse({
    status: 200,
    description: 'Returns the public VAPID key for the project',
  })
  async getPublicKey(@Param('projectId') projectId: string) {
    // This endpoint should get the VAPID public key from the project configuration
    // For now, we'll return a message indicating this should be implemented
    return {
      message:
        'VAPID keys are now project-specific. Use the project config endpoint to get the public key.',
      projectId,
    };
  }

  @Post('test')
  @ApiOperation({ summary: 'Send a test web-push notification' })
  @ApiResponse({
    status: 200,
    description: 'Test notification sent successfully',
  })
  @ApiBody({ type: TestWebPushDto })
  async sendTestNotification(
    @Body()
    body: {
      subscription: WebPushSubscription;
      notification: WebPushNotification;
    },
  ) {
    const notification = body.notification;

    const result = await this.webPushService.sendNotification(
      body.subscription,
      notification,
      {
        vapidDetails: {
          subject:
            body.subscription.mailto || 'mailto:ashish.uniyal320@gmail.com',
          publicKey: body.subscription.vapidPublicKey || '',
          privateKey: body.subscription.vapidPrivateKey || '',
        },
        TTL: 3600, // 1 hour TTL for test notifications
      },
    );

    return {
      success: true,
      message: 'Test notification sent successfully',
      result,
    };
  }

  @Post('validate')
  @ApiOperation({ summary: 'Validate a web-push subscription format' })
  @ApiResponse({
    status: 200,
    description: 'Subscription format validation result',
  })
  async validateSubscription(
    @Body() body: { subscription: WebPushSubscription },
  ) {
    const isValid = await this.webPushService.validateSubscription(
      body.subscription,
    );
    return {
      valid: isValid,
      message: isValid
        ? 'Subscription format is valid'
        : 'Subscription format is invalid',
    };
  }

  @Post('generate-keys')
  @ApiOperation({ summary: 'Generate new VAPID keys' })
  @ApiResponse({ status: 200, description: 'New VAPID keys generated' })
  async generateKeys() {
    const keys = this.webPushService.generateVapidKeys();
    return {
      publicKey: keys.publicKey,
      privateKey: keys.privateKey,
      message: 'New VAPID keys generated successfully',
    };
  }

  @Post('test-existing-tokens')
  @ApiOperation({ summary: 'Test sending notifications to existing tokens' })
  @ApiResponse({
    status: 200,
    description: 'Test notification sent successfully',
  })
  async testExistingTokens(
    @Body()
    body: {
      projectId: string;
      environment?: 'sandbox' | 'production';
      title?: string;
      message?: string;
    },
  ) {
    const {
      projectId,
      environment = 'production',
      title = 'Test Notification',
      message = 'This is a test notification from NotifySuite',
    } = body;

    try {
      // Get project configuration
      const projectConfig = await this.projectService.getProjectConfig(
        projectId,
        environment,
      );

      // Get all tokens for the project
      const tokens = await this.subscriberService.getAllTokensForProject(
        projectId,
        environment,
      );

      console.log(`Found ${tokens.length} tokens for project ${projectId}`);

      const fcmTokens: string[] = [];
      const webPushSubscriptions: any[] = [];

      // Separate FCM and web-push tokens
      for (const tokenRecord of tokens) {
        if (tokenRecord.type === 'fcm') {
          fcmTokens.push(tokenRecord.token);
        } else if (
          tokenRecord.type === SubscriberTokenType.WEB_PUSH &&
          tokenRecord.webPushData?.endpoint
        ) {
          webPushSubscriptions.push({
            endpoint: tokenRecord.webPushData.endpoint,
            keys: tokenRecord.webPushData.keys,
            mailto: tokenRecord.webPushData.mailto,
          });
        }
      }

      console.log(
        `FCM tokens: ${fcmTokens.length}, Web-push subscriptions: ${webPushSubscriptions.length}`,
      );

      const results = {
        fcm: { success: 0, failed: 0, errors: [] as string[] },
        webPush: { success: 0, failed: 0, errors: [] as string[] },
        total: tokens.length,
      };

      // Send FCM notifications if Firebase config is available
      if (
        fcmTokens.length > 0 &&
        projectConfig.clientEmail &&
        projectConfig.privateKey
      ) {
        try {
          const fcmResult =
            await this.firebaseService.sendMulticastWithProjectConfig(
              projectId,
              projectConfig,
              fcmTokens,
              {
                notification: {
                  title,
                  body: message,
                },
                data: {
                  test: 'true',
                  timestamp: Date.now().toString(),
                },
              },
            );

          results.fcm.success = fcmResult.successCount || 0;
          results.fcm.failed = fcmResult.failureCount || 0;

          console.log(
            `FCM results: ${results.fcm.success} success, ${results.fcm.failed} failed`,
          );
        } catch (error) {
          results.fcm.failed = fcmTokens.length;
          results.fcm.errors.push(error.message);
          console.error('FCM sending failed:', error.message);
        }
      }

      // Send web-push notifications
      if (webPushSubscriptions.length > 0) {
        try {
          // Set VAPID keys for this project
          if (
            projectConfig.webPushConfig?.vapidPublicKey &&
            projectConfig.webPushConfig?.vapidPrivateKey
          ) {
            const webpush = require('web-push');
            webpush.setVapidDetails(
              'mailto:notifications@notifysuite.com', // Default mailto for project-level VAPID keys
              projectConfig.webPushConfig.vapidPublicKey,
              projectConfig.webPushConfig.vapidPrivateKey,
            );
          }

          const webPushResult = await this.webPushService.sendMulticast(
            webPushSubscriptions,
            {
              title,
              body: message,
              data: {
                test: 'true',
                timestamp: Date.now().toString(),
              },
            },
          );

          results.webPush.success = webPushResult.successCount;
          results.webPush.failed = webPushResult.failureCount;

          console.log(
            `Web-push results: ${results.webPush.success} success, ${results.webPush.failed} failed`,
          );
        } catch (error) {
          results.webPush.failed = webPushSubscriptions.length;
          results.webPush.errors.push(error.message);
          console.error('Web-push sending failed:', error.message);
        }
      }

      return {
        success: true,
        message: 'Test notification sent',
        results,
        projectConfig: {
          hasFcmConfig: !!(
            projectConfig.clientEmail && projectConfig.privateKey
          ),
          hasWebPushConfig: !!(
            projectConfig.webPushConfig?.vapidPublicKey &&
            projectConfig.webPushConfig?.vapidPrivateKey
          ),
          vapidPublicKey:
            projectConfig.webPushConfig?.vapidPublicKey ||
            projectConfig.vapidKey,
        },
      };
    } catch (error) {
      console.error('Test notification failed:', error);
      return {
        success: false,
        error: error.message,
      };
    }
  }
}
