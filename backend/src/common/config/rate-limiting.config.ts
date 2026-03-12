import { ThrottlerModule } from '@nestjs/throttler';
import { ConfigService } from '../../config/config.service';

export const getRateLimitConfig = (configService: ConfigService) => {
  const isDevelopment = configService.isDevelopment;
  
  return ThrottlerModule.forRoot([
    {
      name: 'short',
      ttl: 1000, // 1 second
      limit: isDevelopment ? 100 : 20, // 20 requests per second in production
    },
    {
      name: 'medium',
      ttl: 10000, // 10 seconds
      limit: isDevelopment ? 1000 : 100, // 100 requests per 10 seconds in production
    },
    {
      name: 'long',
      ttl: 60000, // 1 minute
      limit: isDevelopment ? 10000 : 1000, // 1000 requests per minute in production
    },
    {
      name: 'auth',
      ttl: 900000, // 15 minutes
      limit: isDevelopment ? 100 : 5, // 5 auth attempts per 15 minutes in production
    },
    {
      name: 'file-upload',
      ttl: 60000, // 1 minute
      limit: isDevelopment ? 100 : 10, // 10 file uploads per minute in production
    },
    {
      name: 'campaign',
      ttl: 60000, // 1 minute
      limit: isDevelopment ? 1000 : 50, // 50 campaign operations per minute in production
    },
  ]);
};

export const rateLimitConfig = {
  // Rate limit configurations for different endpoints
  auth: {
    login: { ttl: 900000, limit: 5 }, // 5 login attempts per 15 minutes
    register: { ttl: 3600000, limit: 3 }, // 3 registrations per hour
    passwordReset: { ttl: 900000, limit: 3 }, // 3 password reset attempts per 15 minutes
  },
  api: {
    general: { ttl: 60000, limit: 100 }, // 100 requests per minute
    heavy: { ttl: 60000, limit: 20 }, // 20 heavy operations per minute
    fileUpload: { ttl: 60000, limit: 10 }, // 10 file uploads per minute
  },
  campaign: {
    create: { ttl: 60000, limit: 10 }, // 10 campaign creations per minute
    activate: { ttl: 60000, limit: 20 }, // 20 campaign activations per minute
    analytics: { ttl: 60000, limit: 30 }, // 30 analytics requests per minute
  },
  subscriber: {
    create: { ttl: 60000, limit: 100 }, // 100 subscriber creations per minute
    bulk: { ttl: 60000, limit: 5 }, // 5 bulk operations per minute
  },
};
