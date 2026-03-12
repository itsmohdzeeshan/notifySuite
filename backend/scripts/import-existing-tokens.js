const { DataSource } = require('typeorm');
const { Subscriber, SubscriberType, SubscriberStatus } = require('../src/modules/subscriber/entities/subscriber.entity');
const { SubscriberToken, SubscriberTokenType } = require('../src/modules/subscriber/entities/subscriber-token.entity');
const { Project } = require('../src/modules/project/entities/project.entity');

const existingTokens = [
  {
    "token": "eTohN3Ck-RGP3MvWS9tWjZ:APA91bEJ7Zf6H_vzXg4e27vuz_U2GsBl0kEn9q3Y5Itp2vtFPRa0s3-V0WorUc2n9ogt5yGbj1kc8IiCzzJh3ZdTPH0pVT2iytM-iGRu0Op3tp8yJLI8w9U",
    "ip": "106.78.79.115",
    "country": "India",
    "state": "Unknown",
    "browser_name": "Chrome",
    "operating_system": "AndroidOS",
    "platform": "Mobile",
    "created_at": "2025-02-20T16:51:20.000Z",
    "version": 2,
    "endpoint": "https://fcm.googleapis.com/fcm/send/fV_hS7dvx5o:APA91bFrCeMJZGo6IMZC1ZOWNSFic0Y1eS-YjV4a5gJX7KrayghJVmNjHx-ILvubcsZv7LVHUC-yUNZJiLjtRft3RXPanxH-DJ15c11t3LpUBQ_M6VOaTbQDMNYg4iPM1sH3ykYW5V82",
    "p256dh": "BD9U-_aA8yQ3DKibggZXa9y0yUSEK8YIXbtyO4X6pbDYQe5dfTLk6Btb6uTGbDv4Ciy14QNPpnwtpB8ByE_VFh4",
    "auth": "1lEMssyjVwZRuNOXqvramA",
    "url": "https://sancharnet.in/?s=2519124301",
    "active": 1
  },
];

async function importExistingTokens() {
  const dataSource = new DataSource({
    type: 'postgres',
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT) || 5432,
    username: process.env.DB_USERNAME || 'postgres',
    password: process.env.DB_PASSWORD || 'password',
    database: process.env.DB_DATABASE || 'notifysuite',
    entities: [Subscriber, SubscriberToken, Project],
    synchronize: false,
  });

  await dataSource.initialize();

  const projectId = process.env.PROJECT_ID;
  const tenantId = process.env.TENANT_ID;
  const environment = process.env.ENVIRONMENT || 'production';

  if (!projectId || !tenantId) {
    console.error('Please set PROJECT_ID and TENANT_ID environment variables');
    process.exit(1);
  }

  const project = await dataSource.getRepository(Project).findOne({
    where: { id: projectId }
  });

  if (!project) {
    console.error(`Project ${projectId} not found`);
    process.exit(1);
  }

  console.log(`Importing ${existingTokens.length} tokens for project ${projectId}`);

  let imported = 0;
  let updated = 0;
  let failed = 0;

  for (const tokenData of existingTokens) {
    try {
      // Create or find subscriber
      let subscriber = await dataSource.getRepository(Subscriber).findOne({
        where: {
          identifier: tokenData.token,
          projectId: projectId,
          environment: environment
        }
      });

      if (!subscriber) {
        subscriber = dataSource.getRepository(Subscriber).create({
          identifier: tokenData.token,
          type: SubscriberType.DEVICE,
          status: tokenData.active ? SubscriberStatus.ACTIVE : SubscriberStatus.INACTIVE,
          projectId: projectId,
          tenantId: tenantId,
          environment: environment,
          deviceInfo: {
            browser: tokenData.browser_name,
            os: tokenData.operating_system,
            platform: tokenData.platform,
            ip: tokenData.ip,
          },
          metadata: {
            importedFrom: 'existing_data',
            originalData: tokenData,
            webPushData: {
              endpoint: tokenData.endpoint,
              p256dh: tokenData.p256dh,
              auth: tokenData.auth,
            }
          },
          subscribedAt: new Date(tokenData.created_at),
          lastActive: new Date(tokenData.created_at),
        });

        subscriber = await dataSource.getRepository(Subscriber).save(subscriber);
        console.log(`Created subscriber for token: ${tokenData.token.substring(0, 20)}...`);
      }

      // Create token with web-push data
      const existingToken = await dataSource.getRepository(SubscriberToken).findOne({
        where: { token: tokenData.token }
      });

      if (existingToken) {
        // Update existing token
        await dataSource.getRepository(SubscriberToken).update(
          { token: tokenData.token },
          {
            lastUsedAt: new Date(),
            deviceInfo: {
              browser: { name: tokenData.browser_name },
              os: { name: tokenData.operating_system },
              geo: { ip: tokenData.ip, country: tokenData.country, state: tokenData.state },
            },
            webPushData: {
              endpoint: tokenData.endpoint,
              keys: {
                p256dh: tokenData.p256dh,
                auth: tokenData.auth,
              },
              pushSubscription: {
                endpoint: tokenData.endpoint,
                keys: {
                  p256dh: tokenData.p256dh,
                  auth: tokenData.auth,
                },
              },
            },
            appVersion: tokenData.version?.toString(),
          }
        );
        updated++;
        console.log(`Updated token: ${tokenData.token.substring(0, 20)}...`);
      } else {
        // Create new token
        const token = dataSource.getRepository(SubscriberToken).create({
          subscriberId: subscriber.id,
          type: SubscriberTokenType.FCM, // Primary type is FCM
          token: tokenData.token,
          deviceInfo: {
            browser: { name: tokenData.browser_name },
            os: { name: tokenData.operating_system },
            geo: { ip: tokenData.ip, country: tokenData.country, state: tokenData.state },
          },
          webPushData: {
            endpoint: tokenData.endpoint,
            keys: {
              p256dh: tokenData.p256dh,
              auth: tokenData.auth,
            },
            pushSubscription: {
              endpoint: tokenData.endpoint,
              keys: {
                p256dh: tokenData.p256dh,
                auth: tokenData.auth,
              },
            },
          },
          appVersion: tokenData.version?.toString(),
          lastUsedAt: new Date(tokenData.created_at),
          createdAt: new Date(tokenData.created_at),
        });

        await dataSource.getRepository(SubscriberToken).save(token);
        imported++;
        console.log(`Imported token: ${tokenData.token.substring(0, 20)}...`);
      }

    } catch (error) {
      failed++;
      console.error(`Failed to import token ${tokenData.token.substring(0, 20)}...:`, error.message);
    }
  }

  console.log(`\nImport completed:`);
  console.log(`- Imported: ${imported}`);
  console.log(`- Updated: ${updated}`);
  console.log(`- Failed: ${failed}`);
  console.log(`- Total processed: ${existingTokens.length}`);

  await dataSource.destroy();
}

// Run the import
importExistingTokens().catch(console.error); 