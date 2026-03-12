import { DataSource } from 'typeorm';
import { config } from 'dotenv';
import { join } from 'path';
import * as bcrypt from 'bcrypt';
import {
  User,
  UserRole,
  UserStatus,
} from '../modules/users/entities/user.entity';
import {
  Tenant,
  TenantStatus,
  TenantPlan,
} from '../modules/tenant/entities/tenant.entity';
import {
  Project,
  ProjectStatus,
  ProjectType,
} from '../modules/project/entities/project.entity';
import {
  Subscriber,
  SubscriberStatus,
  SubscriberType,
} from '../modules/subscriber/entities/subscriber.entity';

async function addDemoData() {
  // Load environment variables
  config();

  // Create a new DataSource instance
  const dataSourceConfig: any = {
    type: 'postgres',
    host: process.env.DB_HOST || 'postgres',
    port: parseInt(process.env.DB_PORT || '5432'),
    username: process.env.DB_USERNAME || 'postgres',
    password: process.env.DB_PASSWORD || 'postgres',
    database: process.env.DB_NAME || 'notifysuite_dev',
    entities: [join(__dirname, '..', '**', '*.entity{.ts,.js}')],
    synchronize: false,
  };

  // Add SSL configuration for RDS
  if (process.env.DB_SSL === 'true') {
    dataSourceConfig.ssl = {
      rejectUnauthorized: false,
      sslmode: process.env.DB_SSL_MODE || 'require',
    };
  }

  const dataSource = new DataSource(dataSourceConfig);

  try {
    // Initialize the data source
    await dataSource.initialize();
    console.log('✅ Connected to database');

    // Get repositories
    const tenantRepository = dataSource.getRepository(Tenant);
    const userRepository = dataSource.getRepository(User);
    const projectRepository = dataSource.getRepository(Project);
    const subscriberRepository = dataSource.getRepository(Subscriber);

    console.log('🚀 Starting demo data creation...');

    // ========================================
    // 1. CREATE TENANT
    // ========================================
    console.log('\n📋 Creating Tenant...');

    const tenant = new Tenant();
    tenant.name = 'Sancharnet';
    tenant.slug = 'sancharnet';
    tenant.description = 'A Sancharnet company for testing NotifySuite';
    tenant.status = TenantStatus.ACTIVE;
    tenant.plan = TenantPlan.FREE;
    tenant.settings = {
      branding: {
        logo: 'https://sancharnet.co.in/wp-content/uploads/2025/03/image-57.png',
        colors: {
          primary: '#3B82F6',
          secondary: '#1E40AF',
        },
        customDomain: 'https://sancharnet.co.in',
      },
      features: {
        maxUsers: 100,
        maxProjects: 100,
        maxApiKeys: 100,
        customIntegrations: false,
        advancedAnalytics: false,
      },
      notifications: {
        emailNotifications: true,
        // webhookUrl: null
      },
    };
    tenant.metadata = {
      industry: 'New Media',
      size: 'Enterprise',
      region: 'India',
    };

    const savedTenant = await tenantRepository.save(tenant);
    console.log(
      `✅ Created tenant: ${savedTenant.name} (ID: ${savedTenant.id})`,
    );

    // ========================================
    // 2. CREATE USER (Tenant Owner)
    // ========================================
    console.log('\n👤 Creating User...');

    const userPassword = await bcrypt.hash('sancharnet@123', 10);
    const user = new User();
    user.firstName = 'Aarti';
    user.lastName = 'Joshi';
    user.email = 'artijoshi@webkro.in';
    user.password = userPassword;
    user.role = UserRole.ADMIN;
    user.status = UserStatus.ACTIVE;
    user.isEmailVerified = true;    user.tenant_id = savedTenant.id;
    user.owner_tenant_id = savedTenant.id; // This user owns the tenant
    user.preferences = {
      notifications: {
        email: true,
        push: true,
      },
      theme: 'dark',
      language: 'en',
    };
    user.lastLoginAt = new Date();
    user.metadata = {
      department: 'Engineering',
      position: 'CTO',
      joinDate: '2024-01-01',
    };

    const savedUser = await userRepository.save(user);
    console.log(
      `✅ Created user: ${savedUser.firstName} ${savedUser.lastName} (${savedUser.email})`,
    );
    console.log(`   Role: ${savedUser.role}, Tenant Owner: Yes`);

    // ========================================
    // 3. CREATE PROJECT
    // ========================================
    console.log('\n📱 Creating Project...');

    const project = new Project();
    project.name = 'Sancharnet Web App';
    project.description =
      'Main web application for Sancharnet Company customers';
    project.status = ProjectStatus.ACTIVE;
    project.types = [
      ProjectType.MULTI_PLATFORM,
      ProjectType.ANDROID,
      ProjectType.IOS,
    ];
    project.owner_id = savedUser.id;
    project.tenant_id = savedTenant.id;
    project.settings = {
      sandbox: {
        notificationDefaults: {
          icon: 'https://sancharnet.co.in/wp-content/uploads/2025/03/image-57.png',
          clickAction: 'https://sancharnet.co.in',
          badgeCount: true,
          sound: true,
          priority: 'high',
        },
        deliveryRules: {
          quietHours: {
            enabled: true,
            start: '22:00',
            end: '08:00',
            timezone: 'America/New_York',
          },
          frequencyCapping: {
            enabled: true,
            maxPerDay: 5,
            maxPerWeek: 20,
          },
        },
      },
      production: {
        notificationDefaults: {
          icon: 'https://sancharnet.co.in/wp-content/uploads/2025/03/image-57.png',
          clickAction: 'https://sancharnet.co.in',
          badgeCount: true,
          sound: true,
          priority: 'high',
        },
        deliveryRules: {
          quietHours: {
            enabled: true,
            start: '22:00',
            end: '08:00',
            timezone: 'America/New_York',
          },
          frequencyCapping: {
            enabled: true,
            maxPerDay: 10,
            maxPerWeek: 50,
          },
        },
      },
    };

    project.platformConfig = {
      sandbox: {
        android: {
          enabled: false,
          fcmKey: 'demo_sandbox_fcm_key',
          packageName: 'com.democompany.app',
        },
        ios: {
          enabled: false,
          certificate: 'demo_sandbox_cert',
          bundleId: 'com.democompany.app',
          teamId: 'DEMO123',
        },
        web: {
          enabled: true,
          vapidKey: 'demo_sandbox_vapid_key',
          origin: 'https://sandbox.demo-company.com',
        },
      },
      production: {
        android: {
          enabled: true,
          fcmKey: 'demo_prod_fcm_key',
          packageName: 'com.democompany.app',
        },
        ios: {
          enabled: true,
          certificate: 'demo_prod_cert',
          bundleId: 'com.democompany.app',
          teamId: 'DEMO123',
        },
        web: {
          enabled: true,
          vapidKey: 'demo_prod_vapid_key',
          origin: 'https://app.demo-company.com',
        },
      },
    };
    project.metadata = {
      appVersion: '1.0.0',
      targetAudience: 'B2C',
      estimatedUsers: 1000,
    };

    // Add domains configuration
    project.domains = {
      sandbox: 'https://daysto.world',
      production: 'https://daysto.world',
    };

    // Add comprehensive domainConfig
    project.domainConfig = {
      sandbox: {
        domain: 'https://sancharnet.co.in',
        installationProgress: {
          script: {
            verified: true,
            lastVerifiedAt: new Date().toISOString(),
          },
          serviceWorker: {
            verified: true,
            lastVerifiedAt: new Date().toISOString(),
          },

          currentStep: 3,
          completedSteps: [
            'domain_setup',
            'script_verification',
            'service_worker_verification',
          ],
        },
        firebaseConfig: {
          // apiKey: 'AIzaSyA2Utt-wcUs2KjzJdJ1Fi_AO8O_Ttb7zr0',
          // authDomain: 'notifysuite-30d20.firebaseapp.com',
          // projectId: 'notifysuite-30d20',
          // storageBucket: 'notifysuite-30d20.firebasestorage.app',
          // messagingSenderId: '18376700377',
          // appId: '1:18376700377:web:c732dfcf554cca933b29c8'
        },
        webPushConfig: {
          vapidPublicKey: '',
          vapidPrivateKey: '',
          enabled: false,
        },
        // vapidKey: 'BMSkqYl0360w6AngEOXEHxd4w0Z1vDt82d8-n5NpfqVAtxiwkyZXGZPW1BVBkUnogc1tF9ipBinsJhxD2m41gxI',
        // Firebase Admin credentials for this project
        // clientEmail: 'firebase-adminsdk-fbsvc@notifysuite-30d20.iam.gserviceaccount.com',
        // privateKey: '-----BEGIN PRIVATE KEY-----\nMIIEvwIBADANBgkqhkiG9w0BAQEFAASCBKkwggSlAgEAAoIBAQDAJn/tMFg3k+ib\nOvc53WlaIgitNW3ShqHeQlXroy91TE7XiJKQ2l16rNi1bCeHM/o8gFW/G2rsOOPo\nvHQ4Uf/3bjkOgDsLmdvr5yvMz8xDzdoEbMw0mnyKu9YuMItdl7AFsMDqN8RWziKm\n2yGN9RUzFTAZju3O4O/B87CByz+gFkO/CkLNmnDfSkixu+Ll0nBdUHbKChIkThzh\nPKxfIN9YSRbCnjhzC2U301gJn2o44qANp0ENIQGhL08HqlMasrJZ9DgfDYcFSenH\nCWU9JEX5SzRhn01G5xceKw19eSaGTnFG9JETT9FwJLa6/+h8LGF/St3A5X3v0bYS\nGYMTxh6rAgMBAAECggEAHYZM5c8l3vRVK3T2A+gnhffwyVyKUWzqdlJPDXP3mNhu\nzONpUeSbtHvWmJnTwQyViLJXepPl7AIZ0usSGI1Q/V3sWnQNnoy3pBnTOxc61bhN\npZxqDDMoq9CM6m//GhRysY0lN1f2TThDTswg7cUYys6Yo3S4ya76aBzfpDHsxtYg\nOlKniMaqQjKdrlVNNtMfkyq7qlmRfyIGXxFZVp/E3T2AszpGXwsy4hrKJxv7ojk9\nwMDVtfqkFn3cRl7V1X2Sgj4Mk6qzpARGuRiV2cNUFoFOHt8qu5kaJIl2mctV7qBt\ngWjz9K3g1onfc6ff8AGOfQngPAe9KbTY84/RBBm84QKBgQD8mbO1ikUY/xF349Ws\nFH1qW54DssYSxPFV6wdb2kx2VfTvCgoP/WAWxcWCA5u4pW7NzC6cVrnrgUJVBxxx\nK3fZm+azZGf36fcKDFvo94bz3XRM+Y8sLrsM7weu0SVmJluHl356LVbviIKGARPi\nmvB4XXp7zd0YkST/mOJley9AcwKBgQDCvIanaU8QKexzbi+K9iJ5alONp6GoASkU\n0746MvFNeg6nHiP0kK2lqS1nVqZTNEADA+9aQY3T8p/6qEK6070B7konlwX6HYMb\nLpGmT6bVFl0dziANtBBwIr4CNOVgOsXPjj+Zx8ZoEmAX4B98zqNQorHK/uFRP+np\nj7g+spoy6QKBgQD1IXebUg6SHl1mWkxuDQhUYYprjl7XshV9ynI+ug7/u5TRMI3p\nTHqmPtDXxgalXq2zu1T0VNlh6PNlLlx0mrlZDQkJyAN5O6yILMw4vZVSLPODC5/c\nQZE2EPUEumQvyEOExwhvKna2R2RbBMq2WqPIOvb1FCdeguRDwqrZznxhbwKBgQCv\nqPnaF79u+DJHaZRPSHmOhl/6PsUu1GUnWV2WCA/s8HY5P5H1cXCCJ9pCBkKgeVho\nn+sPwmRaVNkEdTVEa+1pyXZwweVtWaPDKD3QBLecLcEvOpllYxEU5fH58ZcbN8jp\n0goDANczV6gAwXYF0iw1d5zjXQkIjpvEyJTNUbSQyQKBgQCeMpl2H0gWyLCmJaFb\niCX6RPjj710sTCtxy43VlIvDohGdt0Ic8vKxw5ODf+PVSaYsXwG0T5vrCrhle0hm\n+Lo2E25dEynvJjEWIYFXE159zqubdDBmKUOCR8+pzbik8Z7RngQbCcO53OdVNgzc\nj4itcqmJ67udDarOaQ4d+kFGhw==\n-----END PRIVATE KEY-----\n',
        databaseURL: '',
      },
      production: {
        domain: 'https://sancharnet.co.in',
        installationProgress: {
          script: {
            verified: true,
            lastVerifiedAt: new Date().toISOString(),
          },
          serviceWorker: {
            verified: true,
            lastVerifiedAt: new Date().toISOString(),
          },

          currentStep: 3,
          completedSteps: [
            'domain_setup',
            'script_verification',
            'service_worker_verification',
          ],
        },
        webPushConfig: {
          vapidPublicKey: '',
          vapidPrivateKey: '',
          enabled: false,
        },
        firebaseConfig: {
          // apiKey: 'AIzaSyA2Utt-wcUs2KjzJdJ1Fi_AO8O_Ttb7zr0',
          // authDomain: 'notifysuite-30d20.firebaseapp.com',
          // projectId: 'notifysuite-30d20',
          // storageBucket: 'notifysuite-30d20.firebasestorage.app',
          // messagingSenderId: '18376700377',
          // appId: '1:18376700377:web:c732dfcf554cca933b29c8'
        },

        // vapidKey: 'BMSkqYl0360w6AngEOXEHxd4w0Z1vDt82d8-n5NpfqVAtxiwkyZXGZPW1BVBkUnogc1tF9ipBinsJhxD2m41gxI',
        // Firebase Admin credentials for this project
        // clientEmail: 'firebase-adminsdk-fbsvc@notifysuite-30d20.iam.gserviceaccount.com',
        // privateKey: '-----BEGIN PRIVATE KEY-----\nMIIEvwIBADANBgkqhkiG9w0BAQEFAASCBKkwggSlAgEAAoIBAQDAJn/tMFg3k+ib\nOvc53WlaIgitNW3ShqHeQlXroy91TE7XiJKQ2l16rNi1bCeHM/o8gFW/G2rsOOPo\nvHQ4Uf/3bjkOgDsLmdvr5yvMz8xDzdoEbMw0mnyKu9YuMItdl7AFsMDqN8RWziKm\n2yGN9RUzFTAZju3O4O/B87CByz+gFkO/CkLNmnDfSkixu+Ll0nBdUHbKChIkThzh\nPKxfIN9YSRbCnjhzC2U301gJn2o44qANp0ENIQGhL08HqlMasrJZ9DgfDYcFSenH\nCWU9JEX5SzRhn01G5xceKw19eSaGTnFG9JETT9FwJLa6/+h8LGF/St3A5X3v0bYS\nGYMTxh6rAgMBAAECggEAHYZM5c8l3vRVK3T2A+gnhffwyVyKUWzqdlJPDXP3mNhu\nzONpUeSbtHvWmJnTwQyViLJXepPl7AIZ0usSGI1Q/V3sWnQNnoy3pBnTOxc61bhN\npZxqDDMoq9CM6m//GhRysY0lN1f2TThDTswg7cUYys6Yo3S4ya76aBzfpDHsxtYg\nOlKniMaqQjKdrlVNNtMfkyq7qlmRfyIGXxFZVp/E3T2AszpGXwsy4hrKJxv7ojk9\nwMDVtfqkFn3cRl7V1X2Sgj4Mk6qzpARGuRiV2cNUFoFOHt8qu5kaJIl2mctV7qBt\ngWjz9K3g1onfc6ff8AGOfQngPAe9KbTY84/RBBm84QKBgQD8mbO1ikUY/xF349Ws\nFH1qW54DssYSxPFV6wdb2kx2VfTvCgoP/WAWxcWCA5u4pW7NzC6cVrnrgUJVBxxx\nK3fZm+azZGf36fcKDFvo94bz3XRM+Y8sLrsM7weu0SVmJluHl356LVbviIKGARPi\nmvB4XXp7zd0YkST/mOJley9AcwKBgQDCvIanaU8QKexzbi+K9iJ5alONp6GoASkU\n0746MvFNeg6nHiP0kK2lqS1nVqZTNEADA+9aQY3T8p/6qEK6070B7konlwX6HYMb\nLpGmT6bVFl0dziANtBBwIr4CNOVgOsXPjj+Zx8ZoEmAX4B98zqNQorHK/uFRP+np\nj7g+spoy6QKBgQD1IXebUg6SHl1mWkxuDQhUYYprjl7XshV9ynI+ug7/u5TRMI3p\nTHqmPtDXxgalXq2zu1T0VNlh6PNlLlx0mrlZDQkJyAN5O6yILMw4vZVSLPODC5/c\nQZE2EPUEumQvyEOExwhvKna2R2RbBMq2WqPIOvb1FCdeguRDwqrZznxhbwKBgQCv\nqPnaF79u+DJHaZRPSHmOhl/6PsUu1GUnWV2WCA/s8HY5P5H1cXCCJ9pCBkKgeVho\nn+sPwmRaVNkEdTVEa+1pyXZwweVtWaPDKD3QBLecLcEvOpllYxEU5fH58ZcbN8jp\n0goDANczV6gAwXYF0iw1d5zjXQkIjpvEyJTNUbSQyQKBgQCeMpl2H0gWyLCmJaFb\niCX6RPjj710sTCtxy43VlIvDohGdt0Ic8vKxw5ODf+PVSaYsXwG0T5vrCrhle0hm\n+Lo2E25dEynvJjEWIYFXE159zqubdDBmKUOCR8+pzbik8Z7RngQbCcO53OdVNgzc\nj4itcqmJ67udDarOaQ4d+kFGhw==\n-----END PRIVATE KEY-----\n',
        databaseURL: '',
      },
    };

    const savedProject = await projectRepository.save(project);
    console.log(
      `✅ Created project: ${savedProject.name} (ID: ${savedProject.id})`,
    );

    // ========================================
    // 4. CREATE SUBSCRIBER
    // ========================================
    console.log('\n👥 Creating Subscriber...');

    const subscriber = new Subscriber();
    subscriber.identifier = 'demo_user@example.com';
    subscriber.name = 'Demo User';
    subscriber.type = SubscriberType.EMAIL;
    subscriber.status = SubscriberStatus.ACTIVE;
    subscriber.preferences = {
      push: true,
      inapp: true,
      email: true,
      sms: false,
      web: true,
      mobile: true,
    };
    subscriber.tags = ['demo', 'early-adopter', 'premium'];
    subscriber.metadata = {
      plan: 'premium',
      signupDate: '2024-01-15',
      source: 'website',
      interests: ['technology', 'mobile apps'],
    };
    subscriber.deviceInfo = {
      browser: 'Chrome',
      os: 'Windows',
      platform: 'desktop',
      userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
      ip: '192.168.1.100',
    };
    subscriber.projectId = savedProject.id;
    subscriber.tenantId = savedTenant.id;
    subscriber.environment = 'sandbox';
    subscriber.subscribedAt = new Date();
    subscriber.lastActive = new Date();

    const savedSubscriber = await subscriberRepository.save(subscriber);
    console.log(
      `✅ Created subscriber: ${savedSubscriber.name} (${savedSubscriber.type})`,
    );
    console.log(`   Identifier: ${savedSubscriber.identifier}`);
    console.log(`   Environment: ${savedSubscriber.environment}`);

    // ========================================
    // SUMMARY
    // ========================================
    console.log('\n🎉 Demo data creation completed successfully!');
    console.log('==============================================');
    console.log(`📋 Tenant: ${savedTenant.name} (${savedTenant.slug})`);
    console.log(
      `👤 User: ${savedUser.firstName} ${savedUser.lastName} (${savedUser.email})`,
    );
    console.log(`📱 Project: ${savedProject.name}`);
    console.log(
      `👥 Subscriber: ${savedSubscriber.name} (${savedSubscriber.identifier})`,
    );
    console.log('\n🔑 Login Credentials:');
    console.log(`   Email: ${savedUser.email}`);
    console.log(`   Password: Demo@123`);
    console.log('\n📊 Relationships:');
    console.log(
      `   User → Tenant: ${savedUser.tenant_id} (Owner: ${savedUser.owner_tenant_id})`,
    );
    console.log(`   Project → Tenant: ${savedProject.tenant_id}`);
    console.log(`   Project → User: ${savedProject.owner_id}`);
    console.log(`   Subscriber → Project: ${savedSubscriber.projectId}`);
    console.log(`   Subscriber → Tenant: ${savedSubscriber.tenantId}`);
  } catch (error) {
    console.error('❌ Error creating demo data:', error);
    throw error;
  } finally {
    // Close the data source
    if (dataSource.isInitialized) {
      await dataSource.destroy();
      console.log('🔌 Database connection closed');
    }
  }
}

// Run the script if called directly
if (require.main === module) {
  addDemoData()
    .then(() => {
      console.log('\n✅ Demo data script completed successfully!');
      process.exit(0);
    })
    .catch((error) => {
      console.error('\n❌ Demo data script failed:', error);
      process.exit(1);
    });
}

export { addDemoData };

// DB_SSL=true DB_SSL_MODE=require npx ts-node src/scripts/add-demo-data.ts
