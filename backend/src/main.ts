import { NestFactory } from '@nestjs/core';
import { ValidationPipe, RequestMethod } from '@nestjs/common';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import { NestExpressApplication } from '@nestjs/platform-express';
import compression from 'compression';
import { join } from 'path';
import * as fs from 'fs';
import { AppModule } from './app.module';
import { ConfigService } from './config/config.service';
import { TransformInterceptor } from './common/interceptors/transform.interceptor';
import { AllExceptionsFilter } from './common/filters/http-exception.filter';
import { setupSecurity } from './common/config/security.config';
import { CacheControlInterceptor } from './common/interceptors/cache-control.interceptor';
import { LoggerService } from './common/logger/logger.service';

async function bootstrap() {
  let app: NestExpressApplication | undefined;

  try {
    // Create temp directories for file uploads
    const tempUploadDir = join('/tmp', 'notifysuite', 'uploads');
    try {
      if (!fs.existsSync(tempUploadDir)) {
        fs.mkdirSync(tempUploadDir, { recursive: true });
        console.log(`Created temp upload directory: ${tempUploadDir}`);
      }
    } catch (error) {
      console.warn(
        `Warning: Could not create temp upload directory at ${tempUploadDir}: ${error.message}`,
      );
      console.warn(
        'File uploads may not work properly. Please ensure the application has write permissions to /tmp',
      );
    }

    // Create app with custom logger
    app = await NestFactory.create<NestExpressApplication>(AppModule, {
      logger: new LoggerService(),
    });
    const configService = app.get(ConfigService);
    const logger = app.get(LoggerService);

    // Global prefix (excluding auth routes for OAuth)
    app.setGlobalPrefix('api', {
      exclude: [
        { path: 'auth/google', method: RequestMethod.GET },
        { path: 'auth/google/callback', method: RequestMethod.GET },
        { path: 'auth/google/test', method: RequestMethod.GET },
      ],
    });

    // Serve static files from public folder
    app.useStaticAssets(join(__dirname, '..', 'public'), {
      prefix: '/',
    });

    // Enable compression
    app.use(compression());

    // Global pipes with enhanced validation
    app.useGlobalPipes(
      new ValidationPipe({
        transform: true,
        whitelist: true, // Strip properties that don't have decorators
        forbidNonWhitelisted: true, // Throw error for non-whitelisted properties
        validationError: {
          target: false,
          value: false,
        },
        enableDebugMessages: configService.isDevelopment,
        disableErrorMessages: false,
        transformOptions: {
          enableImplicitConversion: true, // Auto-convert types
        },
        exceptionFactory: (errors) => {
          const result = errors.map((error) => ({
            property: error.property,
            value: error.value,
            constraints: error.constraints,
            children: error.children,
          }));
          return new Error(JSON.stringify(result));
        },
      }),
    );

    // Global filters
    app.useGlobalFilters(new AllExceptionsFilter(app.get(LoggerService)));

    // Global interceptors
    app.useGlobalInterceptors(
      new TransformInterceptor(),
      // new PerformanceInterceptor(app.get(ModuleRef)),
      new CacheControlInterceptor(configService),
    );

    // Setup security
    setupSecurity(app, configService);

    // Setup Swagger
    const config = new DocumentBuilder()
      .setTitle('Notify Suite API')
      .setDescription('The Notify Suite API description')
      .setVersion('1.0')
      .addBearerAuth()
      .build();
    const document = SwaggerModule.createDocument(app, config);
    SwaggerModule.setup('api/docs', app, document);

    // Enable shutdown hooks
    app.enableShutdownHooks();

    const port = configService.port;
    await app.listen(port, '0.0.0.0');
    logger.log(`Application is running on: http://localhost:${port}`);
    logger.log(
      `Swagger documentation is available at: http://localhost:${port}/api/docs`,
    );

    // Handle shutdown gracefully
    const signals = ['SIGTERM', 'SIGINT'];
    signals.forEach((signal) => {
      process.on(signal, async () => {
        logger.log(`Received ${signal}, shutting down gracefully...`);
        if (app) {
          await app.close();
        }
        process.exit(0);
      });
    });
  } catch (error) {
    const logger = app?.get(LoggerService) || new LoggerService();
    logger.error(
      'Error starting the application:',
      error instanceof Error ? error.stack : 'Unknown error',
    );
    if (app) {
      await app.close();
    }
    process.exit(1);
  }
}

bootstrap();
