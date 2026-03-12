import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  UseGuards,
  Request,
  Query,
  Put,
  Inject,
  forwardRef,
  Res,
  Options,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiTags,
  ApiOperation,
  ApiResponse,
} from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { ProjectService } from './project.service';
import { CreateProjectDto } from './dto/create-project.dto';
import { Project, ProjectStatus } from './entities/project.entity';
import { Public } from '../auth/decorators/public.decorator';
import { SubscriberService } from '../subscriber/subscriber.service';
import { SubscriberTokenType } from '../subscriber/entities/subscriber-token.entity';
import {
  SubscriberType,
  SubscriberStatus,
} from '../subscriber/entities/subscriber.entity';
import { ConfigService } from '../../config/config.service';
import { UpdateDomainConfigDto } from './dto/update-domain-config.dto';
import { UpdateFirebaseConfigDto } from './dto/update-firebase-config.dto';
import { ProjectSettingsService } from './project-settings.service';
import { ProjectSettingsDto } from './dto/project-settings.dto';
import { RegisterTokenDto } from './dto/register-token.dto';
import {
  WebPushService,
  WebPushSubscription,
} from '../web-push/web-push.service';

@ApiTags('Projects')
@Controller('projects')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
export class ProjectController {
  constructor(
    private readonly projectService: ProjectService,
    private readonly settingsService: ProjectSettingsService,
    private readonly subscriberService: SubscriberService,
    private readonly configService: ConfigService,
    private readonly webPushService: WebPushService,
  ) {}

  @Post()
  @ApiOperation({ summary: 'Create a new project' })
  @ApiResponse({
    status: 201,
    description: 'Project created successfully',
    type: Project,
  })
  create(@Body() createProjectDto: CreateProjectDto, @Request() req) {
    return this.projectService.create(createProjectDto, req.user);
  }

  @Get()
  @ApiOperation({ summary: 'Get all projects for the current tenant' })
  @ApiResponse({
    status: 200,
    description: 'Returns all projects',
    type: [Project],
  })
  findAll(@Request() req) {
    return this.projectService.findAll(req.user);
  }

  // Public config endpoint for SDK
  @Public()
  @Get(':id/config')
  async getConfig(
    @Request() req,
    @Param('id') id: string,
    @Query('host') host: string,
  ) {
    if (!host) {
      return { error: 'host is required' };
    }
    const project = await this.projectService.findByDomain(
      id,
      host,
      req.environment,
    );
    if (!project) {
      return { error: 'No project found for this domain' };
    }
    const envConfig = project.domainConfig?.[req.environment] || {};

    const uiSettings = await this.settingsService.getUiSettingsByProjectId(
      project.id,
    );

    // Get default Firebase config from ConfigService
    const defaultFirebaseConfig =
      this.configService.firebaseDefaultConfig.firebaseConfig;
    let firebaseConfig: any;
    // Return firebaseConfig with individual fields
    if (
      envConfig.firebaseConfig &&
      Object.keys(envConfig.firebaseConfig).length > 0
    ) {
      firebaseConfig = envConfig.firebaseConfig;
    } else {
      firebaseConfig = defaultFirebaseConfig;
    }

    // Check if FCM configuration is available
    // const hasFcmConfig = envConfig.clientEmail && envConfig.privateKey;
    const hasFcmConfig = false;
    const hasVapidKey = envConfig.vapidKey;

    // Get web-push VAPID public key from project config
    const vapidPublicKey =
      envConfig.webPushConfig?.vapidPublicKey ||
      envConfig.vapidKey ||
      this.webPushService.getPublicKey();

    return {
      firebaseConfig,
      vapidKey:
        envConfig.vapidKey || this.configService.firebaseDefaultConfig.vapidKey,
      vapidPublicKey,
      tenantId: project.tenant_id,
      projectId: project.id,
      environment: req.environment,
      showRibbon: project.metadata?.showRibbon || true,
      //TODO:
      requestPermissionTitle:
        project.metadata?.requestPermissionTitle ||
        'Would like to send you updates',
      ui: uiSettings,
      // Web-push configuration
      webPush: {
        enabled: envConfig.webPushConfig?.enabled !== false, // Default to true
        fallbackAvailable: !hasFcmConfig && (hasVapidKey || vapidPublicKey),
        vapidPublicKey,
      },
      // Notification delivery method
      deliveryMethod: hasFcmConfig ? 'fcm' : 'webpush',
    };
  }

  // Public endpoint for token registration
  @Public()
  @Post(':id/register-token')
  @ApiOperation({ summary: 'Register a push notification token for a domain' })
  @ApiResponse({ status: 201, description: 'Token registered successfully' })
  async registerToken(@Param('id') id: string, @Body() body: RegisterTokenDto) {
    return this.handleTokenRegistration(id, body);
  }

  // Public endpoint for subscription registration (alias for register-token)
  @Public()
  @Post(':id/register-subscription')
  @ApiOperation({ summary: 'Register a web-push subscription for a domain' })
  @ApiResponse({
    status: 201,
    description: 'Subscription registered successfully',
  })
  async registerSubscription(
    @Param('id') id: string,
    @Body() body: RegisterTokenDto,
  ) {
    return this.handleTokenRegistration(id, body);
  }

  /**
   * Handle token/subscription registration logic
   */
  private async handleTokenRegistration(id: string, body: RegisterTokenDto) {
    const {
      host,
      token,
      browserId,
      type,
      environment = 'production',
      deviceInfo,
      appVersion,
    } = body;

    if (!host || !token || !type || !browserId) {
      return { error: 'host, token, type, and browserId are required' };
    }

    const project = await this.projectService.findByDomain(
      id,
      host,
      environment,
    );
    if (!project) {
      return { error: 'No project found for this domain' };
    }

    let webPushData: WebPushSubscription | null = null;
    // Determine the actual token type based on the token format
    let actualTokenType: SubscriberTokenType;
    if (type === 'web_push' || this.isWebPushToken(token)) {
      actualTokenType = SubscriberTokenType.WEB_PUSH;
      const subscription = JSON.parse(token);
      const webPushConfig = project.domainConfig?.[environment]?.webPushConfig;
      webPushData = {
        endpoint: subscription.endpoint,
        keys: subscription.keys,
        vapidPublicKey: webPushConfig?.vapidPublicKey,
        vapidPrivateKey: webPushConfig?.vapidPrivateKey,
      };
    } else if (token.length >= 140 && token.length <= 160) {
      actualTokenType = SubscriberTokenType.FCM;
    } else if (token.length === 64) {
      actualTokenType = SubscriberTokenType.APNS;
    } else {
      actualTokenType = SubscriberTokenType.FCM; // Default to FCM
    }

    // Use browserId as the identifier for anonymous subscribers
    let subscriber = await this.subscriberService.findByIdentifier(
      project.id,
      browserId,
      environment,
    );

    let isNewSubscriber = false;

    if (!subscriber) {
      isNewSubscriber = true;
      subscriber = await this.subscriberService.create(
        project.tenant_id,
        project.id,
        {
          identifier: browserId,
          type:
            actualTokenType === SubscriberTokenType.WEB_PUSH
              ? SubscriberType.WEB_PUSH
              : SubscriberType.DEVICE,
          token,

          metadata: {
            registeredVia: 'public_endpoint',
            registeredAt: new Date().toISOString(),
            deviceInfo: {
              browser: deviceInfo?.browser,
              os: deviceInfo?.os,
              deviceType: deviceInfo?.deviceType,
              screen: deviceInfo?.screen,
              viewport: deviceInfo?.viewport,
              performance: deviceInfo?.performance,
              connection: deviceInfo?.connection,
              time: deviceInfo?.time,
              battery: deviceInfo?.battery,
              geo: deviceInfo?.geo,
              additional: deviceInfo?.additional,
            },
            webPushData,
          },
        },
        environment,
      );
    } else {
      // Update existing subscriber's device info
      await this.subscriberService.update(
        project.tenant_id,
        project.id,
        subscriber.id,
        {
          metadata: {
            ...subscriber.metadata,
            deviceInfo: {
              browser: deviceInfo?.browser,
              os: deviceInfo?.os,
              deviceType: deviceInfo?.deviceType,
              screen: deviceInfo?.screen,
              viewport: deviceInfo?.viewport,
              performance: deviceInfo?.performance,
              connection: deviceInfo?.connection,
              time: deviceInfo?.time,
              battery: deviceInfo?.battery,
              geo: deviceInfo?.geo,
              additional: deviceInfo?.additional,
            },
            webPushData,
          },
        },
      );
    }

    // Add token to subscriber with full device info and proper type
    const subscriberToken = await this.subscriberService.addToken(
      subscriber.id,
      actualTokenType,
      token,
      {
        browser: deviceInfo?.browser,
        os: deviceInfo?.os,
        deviceType: deviceInfo?.deviceType,
        screen: deviceInfo?.screen,
        viewport: deviceInfo?.viewport,
        performance: deviceInfo?.performance,
        connection: deviceInfo?.connection,
        time: deviceInfo?.time,
        battery: deviceInfo?.battery,
        geo: deviceInfo?.geo,
        additional: deviceInfo?.additional,
      },
      appVersion,
      webPushData,
    );

    // Send welcome notification for new subscribers or when registering a new token
    try {
      if (isNewSubscriber) {
        //TODO: Send welcome notification
        // await this.sendWelcomeNotification(project, subscriber, environment, isNewSubscriber);
      }
    } catch (error) {
      // Log error but don't fail the registration
      console.error('Failed to send welcome notification:', error);
    }
    return {
      success: true,
      subscriberId: subscriber.id,
      tokenId: subscriberToken.id,
      tokenType: actualTokenType,
      webPushData: {
        vapidPublicKey: subscriberToken.webPushData?.vapidPublicKey,
        subscriptionId: subscriberToken.webPushData?.subscriptionId,
      },
    };
  }

  /**
   * Helper method to determine if a token is a web-push subscription
   */
  private isWebPushToken(token: string): boolean {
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

  @Get(':id/installation')
  @ApiOperation({ summary: 'Get installation progress' })
  @ApiResponse({
    status: 200,
    description: 'Installation progress retrieved successfully',
  })
  @ApiResponse({ status: 404, description: 'Project not found' })
  async getInstallationProgress(@Param('id') id: string, @Request() req) {
    return {
      data: await this.projectService.getInstallationProgress(
        id,
        req.environment,
      ),
    };
  }

  @Post(':id/installation/verify/:type')
  @ApiOperation({ summary: 'Verify installation of script or service worker' })
  @ApiResponse({
    status: 200,
    description: 'Installation verified successfully',
  })
  @ApiResponse({ status: 404, description: 'Project not found' })
  async verifyInstallation(
    @Param('id') projectId: string,
    @Param('type') type: 'script' | 'serviceWorker',
    @Request() req,
  ) {
    return this.projectService.verifyInstallation(
      projectId,
      type,
      req.environment,
    );
  }

  @Get(':id/installation/service-worker')
  @ApiOperation({ summary: 'Get service worker file' })
  @ApiResponse({
    status: 200,
    description: 'Service worker file retrieved successfully',
  })
  @ApiResponse({ status: 404, description: 'Project not found' })
  async getServiceWorkerFile(@Param('id') projectId: string, @Request() req, @Res() res) {
    try {
      console.log(`[SW] Requesting service worker for project: ${projectId}, environment: ${req.environment}`);
      
      const serviceWorkerContent = await this.projectService.getServiceWorkerFile(projectId, req.environment);
      
      if (!serviceWorkerContent) {
        console.error('[SW] Service worker content is empty or undefined');
        return res.status(500).send('// Error: Service worker content not found');
      } 
      res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
      res.setHeader('Service-Worker-Allowed', '/');
      res.setHeader('Cache-Control', 'public, max-age=3600'); // Cache for 1 hour
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('X-Frame-Options', 'DENY');
      res.setHeader('X-XSS-Protection', '1; mode=block');
      res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
      res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
      // Antivirus-friendly headers
      res.setHeader('X-Service-Worker', 'true');
      res.setHeader('X-Content-Source', 'notifysuite');
      res.setHeader('X-File-Purpose', 'web-push-notifications');
      
      // Add content security policy for service worker
      res.setHeader('Content-Security-Policy', "script-src 'self' 'unsafe-inline' https://www.gstatic.com; object-src 'none';");
      
      return res.send(serviceWorkerContent);
    } catch (error) {
      console.error('[SW] Error serving service worker:', error);
      return res.status(500).send('// Error loading service worker');
    }
  }

  @Get(':id/installation/service-worker-simple')
  @ApiOperation({ summary: 'Get simple service worker file (antivirus-friendly)' })
  @ApiResponse({
    status: 200,
    description: 'Simple service worker file retrieved successfully',
  })
  @ApiResponse({ status: 404, description: 'Project not found' })
  async getSimpleServiceWorkerFile(@Param('id') projectId: string, @Request() req, @Res() res) {
    try {
      console.log(`[SW] Requesting simple service worker for project: ${projectId}, environment: ${req.environment}`);
      
      const project = await this.projectService.findOne(projectId, req.user);
      if (!project) {
        return res.status(404).send('// Project not found');
      }
      
      const envConfig = project.domainConfig[req.environment] || {};
      const webPushConfig = envConfig.webPushConfig || {};
      
      // Read the simple service worker template
      const fs = require('fs');
      const path = require('path');
      const simpleSwPath = path.join(__dirname, '../../assets/notifysuite-service-worker-simple.js');
      let content = fs.readFileSync(simpleSwPath, 'utf8');
      
      // Inject configuration
      const configBlock = `let CONFIG = {
  environment: "${req.environment}",
  projectId: "${projectId}",
  backendApi: "${this.configService.getApiUrl}",
  vapidPublicKey: "${webPushConfig.vapidPublicKey || ''}"
};`;
      
      content = content.replace(/let CONFIG = \{[^}]*\};/s, configBlock);
      
      // Set headers for simple service worker
      res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
      res.setHeader('Service-Worker-Allowed', '/');
      res.setHeader('Cache-Control', 'public, max-age=3600');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('X-Service-Worker', 'true');
      res.setHeader('X-Content-Source', 'notifysuite');
      res.setHeader('X-File-Purpose', 'web-push-notifications');
      res.setHeader('X-Simple-Version', 'true');
      res.setHeader('Access-Control-Allow-Origin', '*');
      
      return res.send(content);
    } catch (error) {
      console.error('[SW] Error serving simple service worker:', error);
      return res.status(500).send('// Error loading simple service worker');
    }
  }

  @Options(':id/installation/service-worker')
  @ApiOperation({ summary: 'Handle CORS preflight for service worker' })
  async handleServiceWorkerOptions(@Res() res) {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    res.setHeader('Access-Control-Max-Age', '86400');
    return res.status(204).end();
  }

  @Patch(':id/installation/steps/:step')
  @ApiOperation({ summary: 'Update installation step progress' })
  @ApiResponse({
    status: 200,
    description: 'Step progress updated successfully',
  })
  @ApiResponse({ status: 404, description: 'Project not found' })
  async updateStepProgress(
    @Param('id') projectId: string,
    @Param('step') step: number,
    @Request() req,
  ) {
    return this.projectService.updateStepProgress(
      projectId,
      step,
      req.user,
      req.environment,
    );
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a project by ID' })
  @ApiResponse({
    status: 200,
    description: 'Returns the project',
    type: Project,
  })
  @ApiResponse({ status: 404, description: 'Project not found' })
  findOne(@Param('id') id: string, @Request() req) {
    return this.projectService.findOne(id, req.user);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update a project' })
  @ApiResponse({
    status: 200,
    description: 'Project updated successfully',
    type: Project,
  })
  @ApiResponse({
    status: 403,
    description: 'Forbidden - Only project owner can update',
  })
  @ApiResponse({ status: 404, description: 'Project not found' })
  update(
    @Param('id') id: string,
    @Body() updateProjectDto: Partial<CreateProjectDto>,
    @Request() req,
  ) {
    return this.projectService.update(id, updateProjectDto, req.user);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete a project' })
  @ApiResponse({ status: 200, description: 'Project deleted successfully' })
  @ApiResponse({
    status: 403,
    description: 'Forbidden - Only project owner can delete',
  })
  @ApiResponse({ status: 404, description: 'Project not found' })
  remove(@Param('id') id: string, @Request() req) {
    return this.projectService.remove(id, req.user);
  }

  @Patch(':id/status')
  @ApiOperation({ summary: 'Update project status' })
  @ApiResponse({
    status: 200,
    description: 'Project status updated successfully',
    type: Project,
  })
  @ApiResponse({
    status: 403,
    description: 'Forbidden - Only project owner can update status',
  })
  @ApiResponse({ status: 404, description: 'Project not found' })
  updateStatus(
    @Param('id') id: string,
    @Body('status') status: ProjectStatus,
    @Request() req,
  ) {
    return this.projectService.updateStatus(id, status, req.user);
  }

  @Get(':id/stats')
  @ApiOperation({ summary: 'Get project statistics' })
  @ApiResponse({ status: 200, description: 'Returns project statistics' })
  @ApiResponse({ status: 404, description: 'Project not found' })
  getProjectStats(@Param('id') id: string, @Request() req) {
    return this.projectService.getProjectStats(id, req.user);
  }

  @Patch(':id/domain-config')
  @ApiOperation({ summary: 'Update domain config for a project' })
  @ApiResponse({
    status: 200,
    description: 'Domain config updated successfully',
    type: Project,
  })
  @ApiResponse({
    status: 403,
    description: 'Forbidden - Only project owner can update',
  })
  @ApiResponse({ status: 404, description: 'Project not found' })
  async updateDomainConfig(
    @Param('id') id: string,
    @Body() config: UpdateDomainConfigDto,
    @Request() req,
  ) {
    return this.projectService.updateDomainConfig(
      id,
      config,
      req.user,
      req.environment,
    );
  }

  @Patch(':id/firebase-config')
  @ApiOperation({ summary: 'Update Firebase configuration for a project' })
  @ApiResponse({
    status: 200,
    description: 'Firebase config updated successfully',
    type: Project,
  })
  @ApiResponse({
    status: 403,
    description: 'Forbidden - Only project owner can update',
  })
  @ApiResponse({ status: 404, description: 'Project not found' })
  async updateFirebaseConfig(
    @Param('id') id: string,
    @Body() firebaseConfig: UpdateFirebaseConfigDto,
    @Request() req,
  ) {
    return this.projectService.updateFirebaseConfig(
      id,
      firebaseConfig,
      req.user,
      req.environment,
    );
  }

  @Patch(':id/webpush-config')
  @ApiOperation({ summary: 'Update WebPush configuration for a project' })
  @ApiResponse({
    status: 200,
    description: 'WebPush configuration updated successfully',
    type: Project,
  })
  @ApiResponse({
    status: 403,
    description: 'Forbidden - Only project owner can update',
  })
  @ApiResponse({ status: 404, description: 'Project not found' })
  async updateWebPushConfig(
    @Param('id') id: string,
    @Body()
    webPushConfig: {
      vapidPublicKey?: string;
      vapidPrivateKey?: string;
      enabled?: boolean;
    },
    @Request() req,
  ) {
    return this.projectService.updateWebPushConfig(
      id,
      webPushConfig,
      req.user,
      req.environment,
    );
  }

  @Post(':id/webpush-config/generate-keys')
  @ApiOperation({ summary: 'Generate new WebPush VAPID keys for a project' })
  @ApiResponse({
    status: 200,
    description: 'New VAPID keys generated and saved successfully',
  })
  @ApiResponse({
    status: 403,
    description: 'Forbidden - Only project owner can update',
  })
  @ApiResponse({ status: 404, description: 'Project not found' })
  async generateWebPushKeys(@Param('id') id: string, @Request() req) {
    const keys = await this.projectService.generateWebPushKeys(
      id,
      req.user,
      req.environment,
    );
    return {
      vapidPublicKey: keys.vapidPublicKey,
      vapidPrivateKey: keys.vapidPrivateKey,
    };
  }

  @Post(':id/webpush-config/get-private-key')
  @ApiOperation({ summary: 'Get private VAPID key with JWT authentication' })
  @ApiResponse({
    status: 200,
    description: 'Private key retrieved successfully',
  })
  @ApiResponse({ status: 403, description: 'Forbidden - Unauthorized' })
  @ApiResponse({ status: 404, description: 'Project not found' })
  async getPrivateKey(@Param('id') id: string, @Request() req) {
    const privateKey = await this.projectService.getPrivateKey(
      id,
      req.user,
      req.environment,
    );
    return {
      vapidPrivateKey: privateKey,
    };
  }

  @Get(':id/settings')
  async getSettings(@Param('id') projectId: string) {
    return this.settingsService.getByProjectId(projectId);
  }

  @Put(':id/settings')
  async updateSettings(
    @Param('id') projectId: string,
    @Body() dto: ProjectSettingsDto,
  ) {
    return this.settingsService.upsertByProjectId(projectId, dto);
  }

  @Get(':id/firebase-config')
  @ApiOperation({
    summary: 'Get Firebase configuration for a project/environment',
  })
  @ApiResponse({
    status: 200,
    description: 'Returns the Firebase config for the project/environment',
  })
  async getFirebaseConfig(@Param('id') id: string, @Request() req) {
    // Get the project and environment config
    const project = await this.projectService.findOne(id, req.user);
    const envConfig = project.domainConfig?.[req.environment] || {};
    return {
      firebaseConfig: {
        ...envConfig.firebaseConfig,
        vapidKey: envConfig.vapidKey,
        clientEmail: envConfig.clientEmail,
        privateKey: envConfig.privateKey,
        vapidPublicKey: envConfig.webPushConfig?.vapidPublicKey,
      },
    };
  }

  @Get(':id/webpush-config')
  @ApiOperation({ summary: 'Get WebPush configuration for a project' })
  @ApiResponse({
    status: 200,
    description:
      'Returns the WebPush configuration for the project/environment',
  })
  async getWebPushConfig(@Param('id') id: string, @Request() req) {
    // Get the project and environment config
    const project = await this.projectService.findOne(id, req.user);
    const envConfig = project.domainConfig?.[req.environment] || {};

    return {
      webPushConfig: {
        enabled: envConfig.webPushConfig?.enabled !== false, // Default to true
        vapidPublicKey:
          envConfig.webPushConfig?.vapidPublicKey || envConfig.vapidKey,
        // Don't return private key for security
        hasPrivateKey: !!envConfig.webPushConfig?.vapidPrivateKey,
      },
    };
  }
}
