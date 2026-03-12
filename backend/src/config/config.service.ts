import { Injectable } from '@nestjs/common';
import { ConfigService as NestConfigService } from '@nestjs/config';

@Injectable()
export class ConfigService {
  constructor(private configService: NestConfigService) {}

  get port(): number {
    return this.configService.get('port', 3000);
  }

  get nodeEnv(): string {
    return this.configService.get('NODE_ENV', 'development');
  }

  get database() {
    return {
      host: this.configService.get('database.host', 'localhost'),
      port: this.configService.get('database.port', 5432),
      username: this.configService.get('database.username', 'postgres'),
      password: this.configService.get('database.password', 'postgres'),
      database: this.configService.get('database.database', 'notifysuite'),
      schema: this.configService.get('database.schema', 'public'),
      ssl: this.configService.get('database.ssl', false),
      sslMode: this.configService.get('database.sslMode', 'require'),
    };
  }

  get jwt() {
    return {
      secret: this.configService.get('jwt.secret', 'your-secret-key'),
      expiresIn: this.configService.get('jwt.expiresIn', '1d'),
    };
  }

  get firebaseDefaultConfig() {
    return {
      firebaseConfig: {
        apiKey: this.configService.get('firebase.apiKey'),
        authDomain: this.configService.get('firebase.authDomain'),
        projectId: this.configService.get('firebase.projectId'),
        storageBucket: this.configService.get('firebase.storageBucket'),
        messagingSenderId: this.configService.get('firebase.messagingSenderId'),
        appId: this.configService.get('firebase.appId'),
      },
      vapidKey: this.configService.get('firebase.vapidKey'),
    };
  }
  get firebaseAdminConfig() {
    return {
      clientEmail: this.configService.get('firebaseAdminConfig.clientEmail'),
      privateKey: this.configService.get('firebaseAdminConfig.privateKey'),
      databaseURL: this.configService.get('firebaseAdminConfig.databaseURL'),
    };
  }

  get corsOrigins(): string[] {
    const origins = this.configService.get('CORS_ORIGINS', '');
    if (origins) {
      return origins.split(',');
    }

    // Default origins based on environment
    if (this.isProduction) {
      return [
        `http://localhost:${this.configService.get('FRONTEND_PORT', '3000')}`,
        `http://localhost:${this.configService.get('BACKEND_PROD_PORT', '3001')}`,
      ];
    } else if (this.isDevelopment) {
      return [
        `http://localhost:${this.configService.get('FRONTEND_DEV_PORT', '5173')}`,
        `http://localhost:${this.configService.get('BACKEND_PORT', '3000')}`,
      ];
    } else {
      // Testing environment
      return [
        `http://localhost:${this.configService.get('FRONTEND_TEST_PORT', '5173')}`,
        `http://localhost:${this.configService.get('BACKEND_TEST_PORT', '3002')}`,
      ];
    }
  }

  get isProduction(): boolean {
    return this.nodeEnv === 'production';
  }

  get isDevelopment(): boolean {
    return this.nodeEnv === 'development';
  }

  get isTest(): boolean {
    return this.nodeEnv === 'test';
  }

  get getClientCdnUrl(): string {
    return this.configService.get('client_js_cdn', '');
  }

  get getSiteUrl(): string {
    return this.configService.get('siteUrl', '');
  }

  get getApiUrl(): string { 
    return this.configService.get('apiUrl', '');
  }
  
  get getMixpanelToken(): string {
    return this.configService.get('mixpanelToken', '');
  }

  get redis() {
    return {
      host: this.configService.get('redis.host', 'localhost'),
      port: this.configService.get('redis.port', 6379),
      password: this.configService.get('redis.password'),
      db: this.configService.get('redis.db', 0),
      ssl: this.configService.get('redis.ssl', false),
      tls: this.configService.get('redis.tls', false),
      retryDelayOnFailover: this.configService.get(
        'redis.retryDelayOnFailover',
        100,
      ),
      maxRetriesPerRequest: this.configService.get(
        'redis.maxRetriesPerRequest',
        3,
      ),
      enableReadyCheck: this.configService.get('redis.enableReadyCheck', true),
    };
  }

  get bull() {
    const redisConfig = this.redis;

    const bullConfig: any = {
      redis: {
        host: redisConfig.host,
        port: redisConfig.port,
        db: redisConfig.db,
      },
      defaultJobOptions: {
        attempts: 3,
        backoff: {
          type: 'exponential',
          delay: 1000,
        },
        removeOnComplete: true,
        removeOnFail: false,
      },
    };

    // Add password if provided (for ElastiCache with auth)
    if (redisConfig.password) {
      bullConfig.redis.password = redisConfig.password;
    }

    // Add SSL/TLS configuration for ElastiCache
    if (redisConfig.ssl || redisConfig.tls) {
      bullConfig.redis.tls = {
        rejectUnauthorized: false,
      };
    }

    return bullConfig;
  }

  get msg91() {
    return {
      authKey: this.configService.get('MSG91_AUTH_KEY', ''),
      templateId: this.configService.get('MSG91_TEMPLATE_ID', ''),
      senderId: this.configService.get('MSG91_SENDER_ID', 'NOTIFY'),
      emailApiKey: this.configService.get('MSG91_EMAIL_API_KEY', ''),
      emailTemplateId: this.configService.get('MSG91_EMAIL_TEMPLATE_ID', ''),
      emailSenderId: this.configService.get('MSG91_EMAIL_SENDER_ID', 'notify@notifysuite.com'),
      baseUrl: this.configService.get('MSG91_BASE_URL', 'https://api.msg91.com/api/v5'),
      emailBaseUrl: this.configService.get('MSG91_EMAIL_BASE_URL', 'https://api.msg91.com/api/v1'),
    };
  }

  get gmailSmtp() {
    return {
      enabled: this.configService.get('GMAIL_SMTP_ENABLED', false),
      email: this.configService.get('GMAIL_SMTP_EMAIL', ''),
      appPassword: this.configService.get('GMAIL_SMTP_APP_PASSWORD', ''),
      displayName: this.configService.get('GMAIL_SMTP_DISPLAY_NAME', 'NotifySuite'),
    };
  }

  get google() {
    return {
      clientId: this.configService.get('GOOGLE_CLIENT_ID', ''),
      clientSecret: this.configService.get('GOOGLE_CLIENT_SECRET', ''),
      callbackUrl: this.configService.get('GOOGLE_CALLBACK_URL', 'http://localhost:3000/auth/google/callback'),
    };
  }
}
