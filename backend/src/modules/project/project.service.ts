import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Project, ProjectStatus } from './entities/project.entity';
import { CreateProjectDto } from './dto/create-project.dto';
import { UpdateProjectDto } from './dto/update-project.dto';
import { User } from '../users/entities/user.entity';
import { TenantService } from '../tenant/tenant.service';
import { ConfigService } from '../../config/config.service';
import { CorsOriginService } from '../../common/services/cors-origin.service';
import { UsageService } from '../usage/services/usage.service';
import axios from 'axios';
import * as cheerio from 'cheerio';
import { parse, URL } from 'url';
import * as webpush from 'web-push';
import * as fs from 'fs';
import * as path from 'path';

@Injectable()
export class ProjectService {
  private SW_TEMPLATE_CACHE: string | null = null;

  constructor(
    @InjectRepository(Project)
    private projectRepository: Repository<Project>,
    private tenantService: TenantService,
    private configService: ConfigService,
    private corsOriginService: CorsOriginService,
    private usageService: UsageService,
  ) {}

  async create(
    createProjectDto: CreateProjectDto,
    user: User,
  ): Promise<Project> {
    // Validate against plan limits
    await this.tenantService.validateProjectCreation(user.tenant_id);

    // Generate VAPID keys for WebPush support
    let webPushConfig: {
      vapidPublicKey?: string;
      vapidPrivateKey?: string;
      enabled: boolean;
    } = { enabled: false };

    try {
      // Auto-generate VAPID keys for new projects
      const webpush = require('web-push');
      const vapidKeys = webpush.generateVAPIDKeys();
      
      webPushConfig = {
        vapidPublicKey: vapidKeys.publicKey,
        vapidPrivateKey: vapidKeys.privateKey,
        enabled: true, // Enable by default for new projects
      };
      
      console.log(`Auto-generated VAPID keys for new project: ${createProjectDto.name}`);
    } catch (error) {
      console.error('Failed to generate VAPID keys for new project:', error);
      // Continue with disabled web-push if key generation fails
    }

    const project = this.projectRepository.create({
      ...createProjectDto,
      domainConfig: {
        sandbox: {
          domain: '',
          installationProgress: {
            script: { verified: false, lastVerifiedAt: null },
            serviceWorker: { verified: false, lastVerifiedAt: null },
            currentStep: 0,
            completedSteps: [],
          },
          webPushConfig,
          vapidKey: webPushConfig.vapidPublicKey, // Legacy support
        },
        production: {
          domain: '',
          installationProgress: {
            script: { verified: false, lastVerifiedAt: null },
            serviceWorker: { verified: false, lastVerifiedAt: null },
            currentStep: 0,
            completedSteps: [],
          },
          webPushConfig,
          vapidKey: webPushConfig.vapidPublicKey, // Legacy support
        },
      },
      owner: user,
      owner_id: user.id,
      tenant: { id: user.tenant_id },
    });

    const savedProject = await this.projectRepository.save(project);

    // Track project creation usage (count as 1 project regardless of environments)
    try {
      await this.usageService.incrementProjectCount(
        user.tenant_id,
        'production',
      );
      // Don't count sandbox separately - it's part of the same project
    } catch (usageError) {
      console.warn(
        `Failed to track project creation usage for tenant ${user.tenant_id}: ${usageError.message}`,
      );
    }

    return savedProject;
  }

  async findAll(user: User): Promise<Project[]> {
    return this.projectRepository.find({
      where: { tenant: { id: user.tenant_id } },
      order: { createdAt: 'ASC' },
    });
  }

  async findOne(id: string, user: User): Promise<Project> {
    const project = await this.projectRepository.findOne({
      where: { id, tenant: { id: user.tenant_id } },
    });
    if (!project) {
      throw new NotFoundException(`Project with ID ${id} not found`);
    }
    return project;
  }

  async update(
    id: string,
    updateProjectDto: UpdateProjectDto,
    user: User,
  ): Promise<Project> {
    const project = await this.findOne(id, user);
    Object.assign(project, updateProjectDto);
    return this.projectRepository.save(project);
  }

  async remove(id: string, user: User): Promise<void> {
    const result = await this.projectRepository.delete({
      id,
      tenant: { id: user.tenant_id },
    });
    if (result.affected === 0) {
      throw new NotFoundException(`Project with ID ${id} not found`);
    }
  }

  async findByOwner(user: User): Promise<Project[]> {
    return this.projectRepository.find({
      where: { owner_id: user.id },
      relations: ['notifications', 'apiKeys'],
    });
  }

  async updateStatus(
    id: string,
    status: ProjectStatus,
    user: User,
  ): Promise<Project> {
    const project = await this.findOne(id, user);

    // Only owner can update the project status
    if (project.owner_id !== user.id) {
      throw new ForbiddenException(
        'Only the project owner can update the project status',
      );
    }

    project.status = status;
    return this.projectRepository.save(project);
  }

  async updatePlatformConfig(
    id: string,
    platformConfig: any,
    user: User,
  ): Promise<Project> {
    const project = await this.findOne(id, user);

    // Check if user is the owner
    if (project.owner_id !== user.id) {
      throw new ForbiddenException(
        'You do not have permission to update this project',
      );
    }

    project.platformConfig = {
      ...project.platformConfig,
      ...platformConfig,
    };

    return this.projectRepository.save(project);
  }

  async updateSettings(
    id: string,
    settings: any,
    user: User,
  ): Promise<Project> {
    const project = await this.findOne(id, user);

    // Check if user is the owner
    if (project.owner_id !== user.id) {
      throw new ForbiddenException(
        'You do not have permission to update this project',
      );
    }

    project.settings = {
      ...project.settings,
      ...settings,
    };

    return this.projectRepository.save(project);
  }

  async getProjectStats(
    id: string,
    user: User,
  ): Promise<{
    apiKeyCount: number;
    // Add more stats as needed
  }> {
    const project = await this.findOne(id, user);

    return {
      apiKeyCount: project.apiKeys?.length || 0,
    };
  }

  async findByDomain(
    projectId: string,
    domain: string,
    environment: 'sandbox' | 'production',
  ): Promise<Project | null> {
    domain = this.normalizeDomain(domain);

    // allow matching "localhost", "localhost:8080", "foo.localhost.bar", etc.
    const pattern = `%${domain}%`;

    return this.projectRepository
      .createQueryBuilder('project')
      .where('project.id = :id', { id: projectId })
      .andWhere(`(project.domainConfig -> :env ->> 'domain') ILIKE :pattern`, {
        env: environment,
        pattern,
      })
      .getOne();
  }

  private normalizeDomain(domain: string): string {
    try {
      const url = new URL(
        domain.includes('://') ? domain : `https://${domain}`,
      );
      const hostname = url.hostname;
      return hostname.replace(/^www\./, ''); // remove www prefix
    } catch (error) {
      // fallback if domain is not a valid URL
      return domain
        .replace(/^https?:\/\//, '')
        .replace(/^www\./, '')
        .replace(/\/$/, '');
    }
  }

  async verifyInstallation(
    projectId: string,
    type: 'script' | 'serviceWorker',
    environment: 'sandbox' | 'production',
  ): Promise<{
    domain: string;
    installationProgress: {
      script: { verified: boolean; lastVerifiedAt: string | null };
      serviceWorker: { verified: boolean; lastVerifiedAt: string | null };
      currentStep: number;
      completedSteps: string[];
    };
  }> {
    const project = await this.projectRepository.findOne({
      where: { id: projectId },
    });
    if (!project) {
      throw new NotFoundException('Project not found');
    }

    const envConfig = project.domainConfig[environment];
    if (!envConfig?.domain) {
      throw new BadRequestException(
        'Domain not configured for current environment',
      );
    }

    try {
      if (type === 'script') {
        console.log('envConfig.domain', envConfig.domain);
        const response = await axios.get(`${envConfig.domain}`);
        const $ = cheerio.load(response.data);
        const scriptFound = $('head script')
          .toArray()
          .some((script) => {
            const src = $(script).attr('src');
            if (!src || !src.includes('notifysuite-client.js')) return false;

            // Parse the URL and query params
            const parsedUrl = new URL(src);
            const queryParams = Object.fromEntries(
              parsedUrl.searchParams.entries(),
            );

            // Validate projectId and env
            const matchesProjectId = queryParams.projectId === projectId;
            const matchesEnv = queryParams.env === environment;
            return matchesProjectId && matchesEnv;
          });
        console.log('scriptFound', scriptFound);
        if (!scriptFound) {
          throw new BadRequestException(
            'Script not found or not verified on the website.',
          );
        }
      } else {
        const response = await axios.get(
          `${envConfig.domain}/push-worker.js`,
        );
        console.log('response', response);
        if (response.status !== 200) {
          throw new BadRequestException(
            'Service worker not found or not accessible.',
          );
        }
      }

      // Update installation progress
      const progress = envConfig.installationProgress;
      if (type === 'script') {
        progress.script = {
          verified: true,
          lastVerifiedAt: new Date().toISOString(),
        };
        if (!progress.completedSteps.includes('script')) {
          progress.completedSteps.push('script');
        }
      } else {
        progress.serviceWorker = {
          verified: true,
          lastVerifiedAt: new Date().toISOString(),
        };
        if (!progress.completedSteps.includes('serviceWorker')) {
          progress.completedSteps.push('serviceWorker');
        }
      }

      await this.projectRepository.update(projectId, {
        domainConfig: {
          ...project.domainConfig,
          [environment]: envConfig,
        },
      });
      return {
        domain: envConfig.domain,
        installationProgress: envConfig.installationProgress,
      };
    } catch (error) {
      console.error(error);
      console.log('error', error);
      if (error instanceof BadRequestException) throw error;
      throw new BadRequestException('Verification failed.');
    }
  }

  async updateStepProgress(
    projectId: string,
    step: number,
    user: User,
    environment: 'sandbox' | 'production',
  ): Promise<{
    domain: string;
    installationProgress: {
      script: { verified: boolean; lastVerifiedAt: string | null };
      serviceWorker: { verified: boolean; lastVerifiedAt: string | null };
      currentStep: number;
      completedSteps: string[];
    };
  }> {
    const project = await this.projectRepository.findOne({
      where: { id: projectId, owner_id: user.id },
    });

    if (!project) {
      throw new NotFoundException('Project not found');
    }

    if (step < 0 || step > 3) {
      throw new BadRequestException('Invalid step number');
    }

    const envConfig = project.domainConfig[environment];
    envConfig.installationProgress.currentStep = step;

    project.domainConfig = {
      ...project.domainConfig,
      [environment]: envConfig,
    };
    console.log(project.domainConfig);
    await this.projectRepository.save(project);
    return project.domainConfig[environment];
  }

  async getInstallationProgress(
    projectId: string,
    environment: 'sandbox' | 'production',
  ): Promise<{
    domain: string;
    installationProgress: {
      script: { verified: boolean; lastVerifiedAt: string | null };
      serviceWorker: { verified: boolean; lastVerifiedAt: string | null };
      currentStep: number;
      completedSteps: string[];
    };
    cdnUrl: string;
    siteUrl: string;
  }> {
    const project = await this.projectRepository.findOne({
      where: { id: projectId },
    });
    if (!project) {
      throw new NotFoundException('Project not found');
    }

    return {
      ...project.domainConfig[environment],
      cdnUrl: this.configService.getClientCdnUrl,
      siteUrl: this.configService.getApiUrl,
    };
  }

//   async getServiceWorkerFile(
//     projectId: string,
//     environment: 'sandbox' | 'production',
//   ): Promise<string> {
//     const project = await this.projectRepository.findOne({
//       where: { id: projectId },
//     });
//     if (!project) {
//       throw new Error('Project not found');
//     }

//     const envConfig = project.domainConfig[environment];
//     if (!envConfig?.firebaseConfig) {
//       envConfig.firebaseConfig =
//         this.configService.firebaseDefaultConfig.firebaseConfig;
//     }

//     // Read the enhanced service worker file
//     const fs = require('fs');
//     const path = require('path');
//     const serviceWorkerPath = path.join(__dirname, '../../assets/push-worker.js');
    
//     try {
//       let serviceWorkerContent = fs.readFileSync(serviceWorkerPath, 'utf8');
      
      
//       // Replace placeholders with actual values
//       serviceWorkerContent = serviceWorkerContent
//         .replace('const FIREBASE_VERSION = "10.7.1";', `const FIREBASE_VERSION = "10.7.1";`)
//         .replace('let CONFIG = {', `let CONFIG = {
//         environment: "${environment}",
//         projectId: "${projectId}",
//         backendApi: "${this.configService.getApiUrl}",
//         deliveryMethod: null, // "fcm" or "webpush"
//         firebaseConfig: ${JSON.stringify(envConfig.firebaseConfig)},
//         vapidPublicKey: "${envConfig.webPushConfig.vapidPublicKey}",
//       };`);

//       return serviceWorkerContent;
//     } catch (error) {
//       console.error('Failed to read service worker file:', error);
//       // Fallback to basic service worker
//       return `
// /**
//  * NotifySuite Service Worker (Fallback)
//  * Basic service worker when file reading fails
//  */

// const SW_VERSION = "3.0.0";
// let CONFIG = {
//   environment: "${environment}",
//   projectId: "${projectId}",
//   backendApi: "${this.configService.getApiUrl}",
//   deliveryMethod: null,
//   firebaseConfig: ${JSON.stringify(envConfig.firebaseConfig)},
//   vapidPublicKey: "${envConfig.webPushConfig.vapidPublicKey}",
// };

// // Basic lifecycle
// self.addEventListener("install", () => {
//   console.log("[SW] Installed, waiting for activation");
//   self.skipWaiting();
// });

// self.addEventListener("activate", (e) => {
//   e.waitUntil(clients.claim());
// });

// // Basic push handler
// self.addEventListener("push", (event) => {
//   if (!event.data) return;
  
//   event.waitUntil(
//     (async () => {
//       let payload;
//       try {
//         payload = event.data.json();
//       } catch {
//         const txt = await event.data.text();
//         payload = {
//           notification: { title: "New Notification", body: txt },
//           data: {},
//         };
//       }

//       await self.registration.showNotification(
//         payload.notification?.title || "New Notification",
//         {
//           body: payload.notification?.body || "",
//           icon: payload.notification?.icon || "/favicon.ico",
//           badge: payload.notification?.badge || "/favicon.ico",
//           data: payload.data || {},
//         }
//       );
//     })()
//   );
// });

// // Basic click handler
// self.addEventListener("notificationclick", (event) => {
//   event.notification.close();
//   const data = event.notification.data || {};
//   const clickAction = data.click_action || data.deepLink || "/";
  
//   event.waitUntil(
//     clients.openWindow(clickAction)
//   );
// });

// console.log("[SW] NotifySuite Service Worker (Fallback) loaded");
// `;
//     }
//   }

  async updateDomainConfig(
    id: string,
    config: any,
    user: User,
    environment: 'sandbox' | 'production',
  ): Promise<Project> {
    const project = await this.projectRepository.findOne({
      where: { id, owner_id: user.id },
    });
    if (!project) {
      throw new NotFoundException('Project not found');
    }
    if (project.owner_id !== user.id) {
      throw new ForbiddenException(
        'You do not have permission to update this project',
      );
    }

    // --- Domain protocol validation ---
    const envConfig = config[environment];
    if (envConfig && envConfig.domain) {
      const domain = envConfig.domain.trim();
      // Allow plain 'localhost' or 'localhost:port'
      if (!/^localhost(:\d+)?$/.test(domain)) {
        try {
          const url = new URL(
            domain.startsWith('http') ? domain : `http://${domain}`,
          );
          // Allow localhost with protocol
          if (url.hostname !== 'localhost') {
            if (environment === 'production' && url.protocol !== 'https:') {
              throw new BadRequestException(
                'Production domains must use HTTPS (except localhost).',
              );
            }
            if (
              environment === 'sandbox' &&
              url.protocol !== 'http:' &&
              url.protocol !== 'https:'
            ) {
              throw new BadRequestException(
                'Sandbox domains must use HTTP or HTTPS.',
              );
            }
          }
        } catch {
          throw new BadRequestException('Invalid domain format.');
        }
      }
    }
    // --- End domain protocol validation ---
    // Preserve existing webPushConfig when updating domain config
    const existingWebPushConfig = project.domainConfig[environment]?.webPushConfig;
    project.domainConfig = {
      ...project.domainConfig,
      [environment]: {
        ...envConfig,
        webPushConfig: existingWebPushConfig || envConfig.webPushConfig, // Preserve existing or use new
      },
    };

    const savedProject = await this.projectRepository.save(project);

    // Refresh CORS origins after domain configuration update
    try {
      await this.corsOriginService.refreshDynamicOrigins();
    } catch (error) {
      console.error(
        'Failed to refresh CORS origins after domain update:',
        error,
      );
      // Don't fail the request if CORS refresh fails
    }

    return savedProject;
  }

  async updateFirebaseConfig(
    id: string,
    firebaseConfig: {
      apiKey?: string;
      authDomain?: string;
      projectId?: string;
      storageBucket?: string;
      messagingSenderId?: string;
      appId?: string;
      vapidKey?: string;
      clientEmail?: string;
      privateKey?: string;
      databaseURL?: string;
    },
    user: User,
    environment: 'sandbox' | 'production',
  ): Promise<Project> {
    const project = await this.projectRepository.findOne({
      where: { id, owner_id: user.id },
    });
    if (!project) {
      throw new NotFoundException('Project not found');
    }
    if (project.owner_id !== user.id) {
      throw new ForbiddenException(
        'You do not have permission to update this project',
      );
    }

    // Get current environment config
    const currentEnvConfig = project.domainConfig[environment] || {};

    // Update only Firebase-related fields
    const updatedEnvConfig = {
      ...currentEnvConfig,
      firebaseConfig: {
        ...currentEnvConfig.firebaseConfig,
        ...(firebaseConfig.apiKey && { apiKey: firebaseConfig.apiKey }),
        ...(firebaseConfig.authDomain && {
          authDomain: firebaseConfig.authDomain,
        }),
        ...(firebaseConfig.projectId && {
          projectId: firebaseConfig.projectId,
        }),
        ...(firebaseConfig.storageBucket && {
          storageBucket: firebaseConfig.storageBucket,
        }),
        ...(firebaseConfig.messagingSenderId && {
          messagingSenderId: firebaseConfig.messagingSenderId,
        }),
        ...(firebaseConfig.appId && { appId: firebaseConfig.appId }),
      },
      ...(firebaseConfig.vapidKey && { vapidKey: firebaseConfig.vapidKey }),
      ...(firebaseConfig.clientEmail && {
        clientEmail: firebaseConfig.clientEmail,
      }),
      ...(firebaseConfig.privateKey && {
        privateKey: firebaseConfig.privateKey,
      }),
      ...(firebaseConfig.databaseURL && {
        databaseURL: firebaseConfig.databaseURL,
      }),
    };

    // Update the domain config
    project.domainConfig = {
      ...project.domainConfig,
      [environment]: updatedEnvConfig,
    };

    return this.projectRepository.save(project);
  }

  async updateWebPushConfig(
    id: string,
    webPushConfig: {
      vapidPublicKey?: string;
      vapidPrivateKey?: string;
      enabled?: boolean;
    },
    user: User,
    environment: 'sandbox' | 'production',
  ): Promise<Project> {
    const project = await this.projectRepository.findOne({
      where: { id, owner_id: user.id },
    });
    if (!project) {
      throw new NotFoundException('Project not found');
    }
    if (project.owner_id !== user.id) {
      throw new ForbiddenException(
        'You do not have permission to update this project',
      );
    }

    // Get current environment config
    const currentEnvConfig = project.domainConfig[environment] || {};

    // Auto-generate keys if:
    // 1. WebPush is being enabled but no keys exist
    // 2. User wants to enable but doesn't provide keys
    const shouldGenerateKeys =
      webPushConfig.enabled &&
      !webPushConfig.vapidPublicKey &&
      !webPushConfig.vapidPrivateKey &&
      (!currentEnvConfig.webPushConfig?.vapidPublicKey ||
        !currentEnvConfig.webPushConfig?.vapidPrivateKey);

    if (shouldGenerateKeys) {
      try {
        const vapidKeys = webpush.generateVAPIDKeys();
        webPushConfig.vapidPublicKey = vapidKeys.publicKey;
        webPushConfig.vapidPrivateKey = vapidKeys.privateKey;
        console.log(
          `Auto-generated VAPID keys for project ${id} (${environment})`,
        );
      } catch (error) {
        console.error(
          `Failed to generate VAPID keys for project ${id}:`,
          error,
        );
        throw new BadRequestException('Failed to generate VAPID keys');
      }
    }

    // Update WebPush configuration
    const updatedEnvConfig = {
      ...currentEnvConfig,
      webPushConfig: {
        ...currentEnvConfig.webPushConfig,
        ...(webPushConfig.vapidPublicKey && {
          vapidPublicKey: webPushConfig.vapidPublicKey,
        }),
        ...(webPushConfig.vapidPrivateKey && {
          vapidPrivateKey: webPushConfig.vapidPrivateKey,
        }),
        ...(webPushConfig.enabled !== undefined && {
          enabled: webPushConfig.enabled,
        }),
      },
      // Also update legacy vapidKey for backward compatibility
      ...(webPushConfig.vapidPublicKey && {
        vapidKey: webPushConfig.vapidPublicKey,
      }),
    };

    // Update the domain config
    project.domainConfig = {
      ...project.domainConfig,
      [environment]: updatedEnvConfig,
    };

    return this.projectRepository.save(project);
  }

  /**
   * Generate new VAPID keys for a project and save them
   */
  async generateWebPushKeys(
    id: string,
    user: User,
    environment: 'sandbox' | 'production',
  ): Promise<{ vapidPublicKey: string; vapidPrivateKey: string }> {
    const project = await this.projectRepository.findOne({
      where: { id, owner_id: user.id },
    });
    if (!project) {
      throw new NotFoundException('Project not found');
    }
    if (project.owner_id !== user.id) {
      throw new ForbiddenException(
        'You do not have permission to update this project',
      );
    }

    try {
      const vapidKeys = webpush.generateVAPIDKeys();

      // Get current environment config
      const currentEnvConfig = project.domainConfig[environment] || {};

      // Update with new keys
      const updatedEnvConfig = {
        ...currentEnvConfig,
        webPushConfig: {
          ...currentEnvConfig.webPushConfig,
          vapidPublicKey: vapidKeys.publicKey,
          vapidPrivateKey: vapidKeys.privateKey,
          enabled: true,
        },
        vapidKey: vapidKeys.publicKey, // Legacy support
      };

      // Update the domain config
      project.domainConfig = {
        ...project.domainConfig,
        [environment]: updatedEnvConfig,
      };

      await this.projectRepository.save(project);

      console.log(
        `Generated new VAPID keys for project ${id} (${environment})`,
      );

      return {
        vapidPublicKey: vapidKeys.publicKey,
        vapidPrivateKey: vapidKeys.privateKey,
      };
    } catch (error) {
      console.error(`Failed to generate VAPID keys for project ${id}:`, error);
      throw new BadRequestException('Failed to generate VAPID keys');
    }
  }

  /**
   * Get private VAPID key with JWT authentication
   */
  async getPrivateKey(
    id: string,
    user: User,
    environment: 'sandbox' | 'production',
  ): Promise<string> {
    const project = await this.projectRepository.findOne({
      where: { id, owner_id: user.id },
    });
    if (!project) {
      throw new NotFoundException('Project not found');
    }
    if (project.owner_id !== user.id) {
      throw new ForbiddenException(
        'You do not have permission to access this project',
      );
    }

    const envConfig = project.domainConfig[environment] || {};
    const privateKey = envConfig.webPushConfig?.vapidPrivateKey;

    if (!privateKey) {
      throw new NotFoundException('No private key found for this project');
    }

    return privateKey;
  }

  async getProjectConfig(
    projectId: string,
    environment: 'sandbox' | 'production',
  ): Promise<any> {
    const project = await this.projectRepository.findOne({
      where: { id: projectId },
    });
    if (!project) {
      throw new NotFoundException('Project not found');
    }

    const envConfig = project.domainConfig[environment] || {};

    // Check if FCM configuration is available
    const hasFcmConfig = envConfig.clientEmail && envConfig.privateKey;

    // Check if WebPush configuration is available
    const hasWebPushConfig =
      envConfig.webPushConfig?.vapidPublicKey &&
      envConfig.webPushConfig?.vapidPrivateKey;

    // If no FCM config and no WebPush config, generate WebPush keys for fallback
    if (!hasFcmConfig && !hasWebPushConfig) {
      try {
        // Import web-push dynamically to avoid circular dependency
        const vapidKeys = webpush.generateVAPIDKeys();

        // Update the project with generated VAPID keys
        const updatedEnvConfig = {
          ...envConfig,
          webPushConfig: {
            vapidPublicKey: vapidKeys.publicKey,
            vapidPrivateKey: vapidKeys.privateKey,
            enabled: true,
          },
        };

        project.domainConfig = {
          ...project.domainConfig,
          [environment]: updatedEnvConfig,
        };

        await this.projectRepository.save(project);

        console.log(
          `Generated WebPush VAPID keys for project ${projectId} (${environment}) - web-push fallback enabled`,
        );

        return updatedEnvConfig;
      } catch (error) {
        console.error(
          `Failed to generate VAPID keys for project ${projectId}:`,
          error,
        );
        // Return original config even if VAPID generation fails
        return envConfig;
      }
    }

    return envConfig;
  }

async getSwTemplate(): Promise<string> {
  // simple in-memory cache to avoid repeated fs reads
  if (this.SW_TEMPLATE_CACHE) return this.SW_TEMPLATE_CACHE;
  
  // Try multiple possible paths
  const possiblePaths = [
    path.resolve(process.cwd(), 'dist/assets/push-worker.js'),
    path.resolve(process.cwd(), 'src/assets/push-worker.js'),
    path.resolve(__dirname, '../../assets/push-worker.js'),
    path.resolve(__dirname, '../../../backend/src/assets/push-worker.js'),
  ];
  
  let content: string | null = null;
  for (const templatePath of possiblePaths) {
    try {
      content = fs.readFileSync(templatePath, 'utf8');
      console.log(`[SW] Template loaded from: ${templatePath}`);
      break;
    } catch (error) {
      console.log(`[SW] Failed to load from: ${templatePath}`);
    }
  }
  
  if (!content) {
    throw new Error('Service worker template not found in any expected location');
  }
  
  this.SW_TEMPLATE_CACHE = content;
  return content;
}

async buildConfigBlock({
  environment,
  projectId,
  apiUrl,
  deliveryMethod,
  envConfig,
}: {
  environment: 'sandbox' | 'production';
  projectId: string;
  apiUrl: string;
  deliveryMethod: 'fcm' | 'webpush' | null;
  envConfig: {
    firebaseConfig: Record<string, unknown>;
    webPushConfig?: { vapidPublicKey?: string | null } | null;
  };
}) {
  return `let CONFIG = {
  environment: ${JSON.stringify(environment)},
  projectId: ${JSON.stringify(projectId)},
  backendApi: ${JSON.stringify(apiUrl)},
  deliveryMethod: ${deliveryMethod ? JSON.stringify(deliveryMethod) : 'null'}, // "fcm" or "webpush"
  firebaseConfig: ${JSON.stringify(envConfig.firebaseConfig, null, 2)}, // only if deliveryMethod === "fcm"
  vapidPublicKey: ${JSON.stringify(envConfig.webPushConfig?.vapidPublicKey ?? null)} // only if deliveryMethod === "webpush"
};`;
}

async  getServiceWorkerFile(
  projectId: string,
  environment: 'sandbox' | 'production',
): Promise<string> {
  const project = await this.projectRepository.findOne({ where: { id: projectId } });
  if (!project) throw new Error('Project not found');

  const envConfig = project.domainConfig[environment] ?? {};
  if (!envConfig.firebaseConfig) {
    envConfig.firebaseConfig = this.configService.firebaseDefaultConfig.firebaseConfig;
  }

  // 1) read template (from cache)
  let content = await this.getSwTemplate();

  // 2) replace CONFIG block (non-greedy)
  const CONFIG_BLOCK = /let\s+CONFIG\s*=\s*\{[\s\S]*?\};/m;
  if (!CONFIG_BLOCK.test(content)) {
    throw new Error('CONFIG block not found in service worker template');
  }

  content = content.replace(
    CONFIG_BLOCK,
    await this.buildConfigBlock({
      environment,
      projectId,
      apiUrl: this.configService.getApiUrl,
      deliveryMethod: 'webpush',
      envConfig,
    })
  );

  // 3) normalize Firebase SDK version (optional)
  content = content.replace(
    /const\s+FIREBASE_VERSION\s*=\s*".*?";/m,
    `const FIREBASE_VERSION = "10.7.1";`
  );

  return content;
}
}
