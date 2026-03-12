import { INestApplication } from '@nestjs/common';
import { NestExpressApplication } from '@nestjs/platform-express';
import { ConfigService } from '../../config/config.service';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import compression from 'compression';

// Global variable to store dynamic origins
let dynamicOrigins: string[] = [];
let corsRefreshFunction: (() => Promise<string[]>) | null = null;

// Function to update dynamic origins
export function updateDynamicOrigins(origins: string[]) {
  dynamicOrigins = origins;
}

// Function to set the CORS refresh function
export function setCorsRefreshFunction(refreshFn: () => Promise<string[]>) {
  corsRefreshFunction = refreshFn;
}

export function setupSecurity(
  app: NestExpressApplication,
  config: ConfigService,
) {
  //
  // 1) Trust proxy (if behind ALB / Nginx / ELB)
  //
  if (config.isProduction) {
    app.set('trust proxy', 1);
  }

  //
  // 2) Basic security headers
  //
  app.use(
    helmet({
      // you may need to disable CSP or adjust it if it breaks your SPA:
      contentSecurityPolicy: false,
    }),
  );

  //
  // 3) Prevent HTTP param pollution & enable compression
  //
  app.use(compression());

  //
  // 4) Rate limiting (only in prod)
  //
  // if (config.isProduction) {
  //   app.use(
  //     rateLimit({
  //       windowMs: 15 * 60 * 1000,
  //       max: 100,
  //       standardHeaders: true, // RFC 0xx4
  //       legacyHeaders: false, // disable `X-RateLimit-*` headers
  //       message: 'Too many requests, please try again later.',
  //     }),
  //   );
  // }

  //
  // 5) CORS Configuration - Dynamic origins with real-time refresh capability
  //
  const devOrigins = [
    'http://localhost:5173',
    'http://localhost:3000',
    'http://localhost:8080',
    'http://127.0.0.1:5173',
    'http://127.0.0.1:3000',
    'http://127.0.0.1:8080',
    'http://localhost:3001',
    'http://127.0.0.1:3001',
  ];

  const prodOrigins = [];

  // Function to get all allowed origins including dynamic project domains
  const getAllowedOrigins = async (): Promise<string[] | true> => {
    if (config.isDevelopment) {
      return true; // Allow all origins in development
    }

    const baseOrigins = config.isProduction ? prodOrigins : devOrigins;

    // If we have a refresh function, use it to get fresh origins
    if (corsRefreshFunction) {
      try {
        const freshOrigins = await corsRefreshFunction();
        return [...baseOrigins, ...freshOrigins];
      } catch (error) {
        console.error('CORS: Failed to refresh origins, using cached:', error);
        // Fallback to cached origins
        return [...baseOrigins, ...dynamicOrigins];
      }
    }

    // Fallback to cached origins
    return [...baseOrigins, ...dynamicOrigins];
  };

  app.enableCors({
    origin: async (origin, callback) => {
      // Allow requests with no origin (like mobile apps or curl requests)
      if (!origin) return callback(null, true);

      const allowedOrigins = await getAllowedOrigins();
      // If allowedOrigins is true (development), allow all
      if (allowedOrigins === true) {
        return callback(null, true);
      }

      // Check if origin is in allowed list
      if (allowedOrigins.includes(origin)) {
        return callback(null, true);
      }

      // For production, log unauthorized origins for security monitoring
      if (config.isProduction) {
        console.warn(`CORS: Unauthorized origin attempted: ${origin}`);
      }

      return callback(null, false);
    },
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: [
      'Content-Type',
      'Authorization',
      'Accept',
      'x-environment',
    ],
    credentials: true,
    optionsSuccessStatus: 204,
  });
}
