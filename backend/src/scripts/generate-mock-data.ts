import { NestFactory } from '@nestjs/core';
import { AppModule } from '../app.module';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Tenant } from '../modules/tenant/entities/tenant.entity';
import { Project } from '../modules/project/entities/project.entity';
import { Subscriber } from '../modules/subscriber/entities/subscriber.entity';
import { SubscriberToken } from '../modules/subscriber/entities/subscriber-token.entity';
import { Campaign } from '../modules/campaign/entities/campaign.entity';
import { CampaignEvent } from '../modules/campaign/entities/campaign-event.entity';
import { TenantSubscription } from '../modules/tenant-subscription/tenant-subscription.entity';
import { SubscriptionPlan, SubscriptionStatus } from '../modules/tenant-subscription/tenant-subscription.entity';
import { TenantQueueManagerService } from '../modules/queue/tenant-queue-manager.service';
import { faker } from '@faker-js/faker';

interface MockDataConfig {
  tenants: number;
  projectsPerTenant: number;
  subscribersPerProject: number;
  campaignsPerProject: number;
  eventsPerCampaign: number;
}

class MockDataGenerator {
  private tenantRepo: Repository<Tenant>;
  private projectRepo: Repository<Project>;
  private subscriberRepo: Repository<Subscriber>;
  private tokenRepo: Repository<SubscriberToken>;
  private campaignRepo: Repository<Campaign>;
  private eventRepo: Repository<CampaignEvent>;
  private subscriptionRepo: Repository<TenantSubscription>;
  private queueManager: TenantQueueManagerService;

  constructor(
    tenantRepo: Repository<Tenant>,
    projectRepo: Repository<Project>,
    subscriberRepo: Repository<Subscriber>,
    tokenRepo: Repository<SubscriberToken>,
    campaignRepo: Repository<Campaign>,
    eventRepo: Repository<CampaignEvent>,
    subscriptionRepo: Repository<TenantSubscription>,
    queueManager: TenantQueueManagerService,
  ) {
    this.tenantRepo = tenantRepo;
    this.projectRepo = projectRepo;
    this.subscriberRepo = subscriberRepo;
    this.tokenRepo = tokenRepo;
    this.campaignRepo = campaignRepo;
    this.eventRepo = eventRepo;
    this.subscriptionRepo = subscriptionRepo;
    this.queueManager = queueManager;
  }

  async generateMockData(config: MockDataConfig) {
    console.log('🚀 Starting mock data generation...');
    
    const tenants = await this.generateTenants(config.tenants);
    console.log(`✅ Generated ${tenants.length} tenants`);

    for (const tenant of tenants) {
      const projects = await this.generateProjects(tenant.id, config.projectsPerTenant);
      console.log(`✅ Generated ${projects.length} projects for tenant ${tenant.id}`);

      for (const project of projects) {
        // Generate subscribers in batches to avoid memory issues
        const subscribers = await this.generateSubscribersInBatches(tenant.id, project.id, config.subscribersPerProject);
        console.log(`✅ Generated ${subscribers.length} subscribers for project ${project.id}`);

        const campaigns = await this.generateCampaigns(tenant.id, project.id, config.campaignsPerProject);
        console.log(`✅ Generated ${campaigns.length} campaigns for project ${project.id}`);

        for (const campaign of campaigns) {
          await this.generateCampaignEvents(campaign.id, subscribers, config.eventsPerCampaign);
        }
      }
    }

    console.log('🎉 Mock data generation completed!');
  }

  private async generateTenants(count: number): Promise<Tenant[]> {
    const tenants: Tenant[] = [];
    const plans = Object.values(SubscriptionPlan);
    
    for (let i = 0; i < count; i++) {
      const tenant = this.tenantRepo.create({
        name: faker.company.name(),
        description: faker.company.catchPhrase(),
        slug: faker.helpers.slugify(faker.company.name()).toLowerCase(),
        settings: {
          timezone: faker.location.timeZone(),
          language: faker.location.countryCode(),
        },
        metadata: {
          industry: faker.company.buzzNoun(),
          size: faker.helpers.arrayElement(['startup', 'small', 'medium', 'enterprise']),
        },
      });
      
      const savedTenant = await this.tenantRepo.save(tenant);
      tenants.push(savedTenant);

      // Create subscription for each tenant
      const subscription = this.subscriptionRepo.create({
        tenantId: savedTenant.id,
        plan: faker.helpers.arrayElement(plans),
        status: faker.helpers.arrayElement([SubscriptionStatus.ACTIVE, SubscriptionStatus.TRIALING]),
        currentPeriodStart: new Date(),
        currentPeriodEnd: faker.date.future(),
        features: this.getFeaturesForPlan(faker.helpers.arrayElement(plans)),
      });
      
      await this.subscriptionRepo.save(subscription);
    }

    return tenants;
  }

  private async generateProjects(tenantId: string, count: number): Promise<Project[]> {
    const projects: Project[] = [];
    
    for (let i = 0; i < count; i++) {
      const project = this.projectRepo.create({
        name: faker.company.catchPhrase(),
        description: faker.lorem.sentence(),
        tenant_id: tenantId,
        owner_id: faker.string.uuid(), // Mock owner ID
        platformConfig: {
          sandbox: {
            web: {
              enabled: true,
              vapidKey: faker.string.alphanumeric(40),
              origin: faker.internet.url(),
            },
          },
          production: {
            web: {
              enabled: true,
              vapidKey: faker.string.alphanumeric(40),
              origin: faker.internet.url(),
            },
          },
        },
        settings: {
          sandbox: {
            notificationDefaults: {
              icon: faker.image.url(),
              priority: faker.helpers.arrayElement(['default', 'high', 'low']),
            },
          },
          production: {
            notificationDefaults: {
              icon: faker.image.url(),
              priority: faker.helpers.arrayElement(['default', 'high', 'low']),
            },
          },
        },
      });
      
      const savedProject = await this.projectRepo.save(project);
      projects.push(savedProject);
    }

    return projects;
  }

  private async generateSubscribersInBatches(tenantId: string, projectId: string, totalCount: number): Promise<Subscriber[]> {
    const batchSize = 1000; // Process 1000 subscribers at a time
    const allSubscribers: Subscriber[] = [];
    
    for (let offset = 0; offset < totalCount; offset += batchSize) {
      const currentBatchSize = Math.min(batchSize, totalCount - offset);
      console.log(`📦 Generating batch ${Math.floor(offset / batchSize) + 1}: ${currentBatchSize} subscribers...`);
      
      const batchSubscribers = await this.generateSubscribers(tenantId, projectId, currentBatchSize);
      allSubscribers.push(...batchSubscribers);
      
      // Force garbage collection between batches
      if (global.gc) {
        global.gc();
      }
      
      console.log(`✅ Batch completed. Total subscribers so far: ${allSubscribers.length}`);
    }

    return allSubscribers;
  }

  private async generateSubscribers(tenantId: string, projectId: string, count: number): Promise<Subscriber[]> {
    const subscribers: Subscriber[] = [];
    
    for (let i = 0; i < count; i++) {
      const subscriber = this.subscriberRepo.create({
        identifier: faker.internet.email(),
        name: faker.person.fullName(),
        type: faker.helpers.arrayElement(['email', 'device', 'web_push']) as any,
        status: faker.helpers.arrayElement(['active', 'inactive', 'blocked']) as any,
        tenantId,
        projectId,
        environment: faker.helpers.arrayElement(['sandbox', 'production']),
        preferences: {
          push: faker.datatype.boolean(),
          email: faker.datatype.boolean(),
          sms: faker.datatype.boolean(),
        },
        tags: faker.helpers.arrayElements(['vip', 'premium', 'beta', 'new'], { min: 0, max: 3 }),
        deviceInfo: {
          browser: faker.helpers.arrayElement(['Chrome', 'Firefox', 'Safari', 'Edge']),
          os: faker.helpers.arrayElement(['Windows', 'macOS', 'Linux', 'iOS', 'Android']),
          platform: faker.helpers.arrayElement(['web', 'mobile', 'desktop']),
        },
        subscribedAt: faker.date.past(),
        lastActive: faker.date.recent(),
      });
      
      const savedSubscriber = await this.subscriberRepo.save(subscriber);
      subscribers.push(savedSubscriber);

      // Generate tokens for the subscriber
      await this.generateSubscriberTokens(savedSubscriber.id);
    }

    return subscribers;
  }

  private async generateSubscriberTokens(subscriberId: string): Promise<void> {
    const tokenCount = faker.number.int({ min: 1, max: 3 });
    
    for (let i = 0; i < tokenCount; i++) {
      const token = this.tokenRepo.create({
        subscriberId,
        type: faker.helpers.arrayElement(['fcm', 'web_push', 'apns']) as any,
        token: faker.string.alphanumeric(64),
        lastValidationStatus: faker.helpers.arrayElement(['valid', 'invalid', 'expired']),
        lastUsedAt: faker.date.recent(),
        deviceInfo: {
          deviceType: faker.helpers.arrayElement(['mobile', 'desktop', 'tablet']),
          browser: {
            name: faker.helpers.arrayElement(['Chrome', 'Firefox', 'Safari', 'Edge']),
            version: faker.system.semver(),
          },
        },
      } as any);
      
      await this.tokenRepo.save(token);
    }
  }

  private async generateCampaigns(tenantId: string, projectId: string, count: number): Promise<Campaign[]> {
    const campaigns: Campaign[] = [];
    
    for (let i = 0; i < count; i++) {
      const campaign = this.campaignRepo.create({
        title: faker.lorem.sentence(),
        message: faker.lorem.paragraph(),
        description: faker.lorem.paragraph(),
        tenantId,
        projectId,
        environment: faker.helpers.arrayElement(['sandbox', 'production']),
        status: faker.helpers.arrayElement(['draft', 'scheduled', 'active', 'completed', 'paused']) as any,
        channel: faker.helpers.arrayElement(['web_push', 'fcm', 'email', 'sms']) as any,
        priority: faker.helpers.arrayElement(['low', 'normal', 'high']) as any,
        scheduledAt: faker.date.future(),
        data: {
          title: faker.lorem.sentence(),
          body: faker.lorem.paragraph(),
          icon: faker.image.url(),
          image: faker.image.url(),
          actionUrl: faker.internet.url(),
        },
        filterDefinition: {
          tags: faker.helpers.arrayElements(['vip', 'premium', 'beta'], { min: 0, max: 2 }),
          status: 'active',
        },
        metadata: {
          batchSize: faker.number.int({ min: 100, max: 1000 }),
          delayBetweenBatches: faker.number.int({ min: 1000, max: 5000 }),
        },
      });
      
      const savedCampaign = await this.campaignRepo.save(campaign);
      campaigns.push(savedCampaign);
    }

    return campaigns;
  }

  private async generateCampaignEvents(campaignId: string, subscribers: Subscriber[], count: number): Promise<void> {
    const events: CampaignEvent[] = [];
    const eventTypes = ['sent', 'delivered', 'opened', 'clicked', 'failed'];
    
    for (let i = 0; i < count; i++) {
      const subscriber = faker.helpers.arrayElement(subscribers);
      const eventType = faker.helpers.arrayElement(eventTypes);
      
      const event = this.eventRepo.create({
        campaignId,
        subscriberId: subscriber.id,
        tenantId: subscriber.tenantId,
        projectId: subscriber.projectId,
        environment: subscriber.environment,
        isSent: eventType === 'sent',
        isDelivered: ['delivered', 'opened', 'clicked'].includes(eventType),
        isOpened: ['opened', 'clicked'].includes(eventType),
        isClicked: eventType === 'clicked',
        isFailed: eventType === 'failed',
        sentAt: eventType === 'sent' ? faker.date.recent() : null,
        deliveredAt: ['delivered', 'opened', 'clicked'].includes(eventType) ? faker.date.recent() : null,
        openedAt: ['opened', 'clicked'].includes(eventType) ? faker.date.recent() : null,
        clickedAt: eventType === 'clicked' ? faker.date.recent() : null,
        errorMessage: eventType === 'failed' ? faker.lorem.sentence() : null,
        metadata: {
          userAgent: faker.internet.userAgent(),
          ipAddress: faker.internet.ip(),
          deviceType: faker.helpers.arrayElement(['mobile', 'desktop', 'tablet']),
        },
      } as any);
      
      events.push(event as unknown as CampaignEvent);
    }

    // Batch insert for performance
    await this.eventRepo.save(events);
  }

  private getFeaturesForPlan(plan: SubscriptionPlan) {
    const features = {
      [SubscriptionPlan.FREE]: {
        maxProjects: 2,
        maxUsers: 1,
        maxSubscribers: 1000,
        maxNotifications: 10000,
        apiAccess: false,
        customDomain: false,
        prioritySupport: false,
      },
      [SubscriptionPlan.BASIC]: {
        maxProjects: 5,
        maxUsers: 3,
        maxSubscribers: 10000,
        maxNotifications: 100000,
        apiAccess: true,
        customDomain: false,
        prioritySupport: false,
      },
      [SubscriptionPlan.PROFESSIONAL]: {
        maxProjects: 20,
        maxUsers: 10,
        maxSubscribers: 100000,
        maxNotifications: 1000000,
        apiAccess: true,
        customDomain: true,
        prioritySupport: true,
      },
      [SubscriptionPlan.ENTERPRISE]: {
        maxProjects: -1, // Unlimited
        maxUsers: -1,
        maxSubscribers: -1,
        maxNotifications: -1,
        apiAccess: true,
        customDomain: true,
        prioritySupport: true,
      },
    };

    return features[plan] || features[SubscriptionPlan.FREE];
  }
}

async function main() {
  const app = await NestFactory.createApplicationContext(AppModule);
  
  const tenantRepo = app.get<Repository<Tenant>>(getRepositoryToken(Tenant));
  const projectRepo = app.get<Repository<Project>>(getRepositoryToken(Project));
  const subscriberRepo = app.get<Repository<Subscriber>>(getRepositoryToken(Subscriber));
  const tokenRepo = app.get<Repository<SubscriberToken>>(getRepositoryToken(SubscriberToken));
  const campaignRepo = app.get<Repository<Campaign>>(getRepositoryToken(Campaign));
  const eventRepo = app.get<Repository<CampaignEvent>>(getRepositoryToken(CampaignEvent));
  const subscriptionRepo = app.get<Repository<TenantSubscription>>(getRepositoryToken(TenantSubscription));
  const queueManager = app.get<TenantQueueManagerService>(TenantQueueManagerService);

  const generator = new MockDataGenerator(
    tenantRepo,
    projectRepo,
    subscriberRepo,
    tokenRepo,
    campaignRepo,
    eventRepo,
    subscriptionRepo,
    queueManager,
  );

  // Configuration for different test scenarios
  const configs = {
    small: {
      tenants: 5,
      projectsPerTenant: 2,
      subscribersPerProject: 100,
      campaignsPerProject: 10,
      eventsPerCampaign: 50,
    },
    medium: {
      tenants: 20,
      projectsPerTenant: 3,
      subscribersPerProject: 500,
      campaignsPerProject: 20,
      eventsPerCampaign: 100,
    },
    large: {
      tenants: 50,
      projectsPerTenant: 5,
      subscribersPerProject: 1000,
      campaignsPerProject: 50,
      eventsPerCampaign: 200,
    },
    realistic: {
      tenants: 10,
      projectsPerTenant: 2,
      subscribersPerProject: 20000, // 20k tokens per tenant
      campaignsPerProject: 100,
      eventsPerCampaign: 10, // 10 notifications at a time
    },
    minimal: {
      tenants: 2,
      projectsPerTenant: 1,
      subscribersPerProject: 100, // Start small
      campaignsPerProject: 5,
      eventsPerCampaign: 10,
    },
  };

  const scenario = process.argv[2] || 'small';
  const config = configs[scenario as keyof typeof configs] || configs.small;

  console.log(`🎯 Generating ${scenario} test data...`);
  console.log('Configuration:', config);

  await generator.generateMockData(config);
  
  await app.close();
  process.exit(0);
}

main().catch(console.error);
