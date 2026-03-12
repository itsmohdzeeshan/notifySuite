# NotifySuite Backend

A robust, scalable backend service built with NestJS for managing multi-tenant notification services. The backend provides RESTful APIs for subscriber management, campaign orchestration, push notifications (FCM and Web Push), analytics, and comprehensive multi-tenancy support.

## Table of Contents

- [Overview](#overview)
- [Architecture](#architecture)
- [Key Features](#key-features)
- [Prerequisites](#prerequisites)
- [Installation](#installation)
- [Configuration](#configuration)
- [Development](#development)
- [API Documentation](#api-documentation)
- [Database](#database)
- [Testing](#testing)
- [Scripts](#scripts)
- [Project Structure](#project-structure)
- [Common Workflows](#common-workflows)
- [Troubleshooting](#troubleshooting)

## Overview

NotifySuite Backend is a TypeScript-based server application built on the NestJS framework. It provides a complete API for managing notification services across multiple tenants and projects, supporting various notification channels including Firebase Cloud Messaging (FCM), Web Push, Email, and SMS.

### Core Capabilities

- **Multi-tenant Architecture**: Complete tenant isolation with role-based access control
- **Project Management**: Multiple notification projects per tenant
- **Subscriber Management**: Comprehensive subscriber database with segmentation and tagging
- **Campaign Management**: Create, schedule, and track notification campaigns
- **Real-time Analytics**: Track delivery, opens, clicks, and engagement metrics
- **Queue Processing**: Background job processing with Bull Queue and Redis
- **File Operations**: Bulk subscriber import/export with CSV support
- **API Key Management**: Sandbox and production API keys with usage tracking

## Architecture

The backend follows NestJS modular architecture with clear separation of concerns:

```
backend/
├── src/
│   ├── modules/              # Feature modules
│   │   ├── auth/             # Authentication & authorization (JWT, OAuth)
│   │   ├── tenant/           # Multi-tenant management
│   │   ├── project/          # Project management
│   │   ├── subscriber/       # Subscriber management
│   │   ├── campaign/         # Campaign management
│   │   ├── api-keys/         # API key management
│   │   ├── template/         # Template management
│   │   ├── tag/              # Tagging system
│   │   ├── firebase/         # Firebase integration
│   │   ├── web-push/         # Web push notifications
│   │   ├── queue/            # Background job processing
│   │   ├── tracking/         # Analytics & tracking
│   │   ├── file-ops/         # File operations (CSV import/export)
│   │   ├── tenant-subscription/ # Billing & subscriptions
│   │   ├── tenant-notification/ # Tenant notifications
│   │   ├── usage/            # Usage tracking
│   │   ├── super-admin/      # Super admin dashboard
│   │   ├── support-ticket/   # Support ticket system
│   │   └── blog/             # Blog management
│   ├── common/               # Shared utilities
│   │   ├── config/           # Configuration utilities
│   │   ├── controllers/      # Shared controllers
│   │   ├── decorators/       # Custom decorators
│   │   ├── filters/          # Exception filters
│   │   ├── interceptors/     # Request/response interceptors
│   │   ├── interfaces/       # Shared interfaces
│   │   ├── logger/           # Logging service
│   │   ├── middleware/       # Custom middleware
│   │   ├── services/         # Shared services
│   │   └── validators/       # Custom validators
│   ├── config/               # Configuration management
│   ├── database/             # Database configuration
│   ├── health/               # Health checks
│   ├── migrations/           # Database migrations
│   ├── scripts/              # Utility scripts
│   └── main.ts               # Application entry point
├── scripts/                  # Standalone scripts
├── public/                   # Static files
└── package.json
```

### Module Descriptions

- **Auth Module**: Handles JWT authentication, Google OAuth, password reset, and user sessions
- **Tenant Module**: Manages multi-tenant organizations, plan validation, and tenant settings
- **Project Module**: Project creation, configuration, and environment management (production/sandbox)
- **Subscriber Module**: Subscriber CRUD operations, token management, segmentation, and webhook handling
- **Campaign Module**: Campaign creation, scheduling, delivery, event tracking, and analytics
- **Queue Module**: Background job processing with Bull Queue, tenant-isolated queues, and job monitoring
- **Firebase Module**: Firebase Admin SDK integration for FCM push notifications
- **Web Push Module**: Web Push API integration with VAPID keys
- **File Ops Module**: CSV import/export, bulk operations, and file processing
- **Usage Module**: Tracks notification usage, plan limits, and billing metrics
- **Tracking Module**: Event tracking, analytics aggregation, and reporting

## Key Features

### Notification Channels

- **Firebase Cloud Messaging (FCM)**: Android and iOS push notifications
- **Web Push**: Browser-based push notifications with service worker support
- **Email**: SMTP-based email delivery (ready for integration)
- **SMS**: SMS provider integration (ready for integration)

### Multi-Tenancy

- Complete tenant isolation at database and queue level
- Role-based access control (RBAC)
- Per-tenant rate limiting and quotas
- Tenant-specific configurations

### Queue System

- Bull Queue with Redis backend
- Tenant-isolated job processing
- Automatic retry with exponential backoff
- Job monitoring and management APIs

### Analytics & Tracking

- Real-time campaign metrics
- Delivery, open, and click tracking
- Subscriber engagement analytics
- Usage tracking for billing

## Prerequisites

- **Node.js**: v16 or higher
- **npm** or **yarn**: Package manager
- **PostgreSQL**: 12 or higher
- **Redis**: 6 or higher
- **Docker** (optional): For containerized deployment

## Installation

1. **Clone the repository**:
   ```bash
   git clone <repository-url>
   cd notifysuite/backend
   ```

2. **Install dependencies**:
   ```bash
   npm install
   ```

3. **Set up environment variables**:
   ```bash
   cp ../example.env.development .env
   # Edit .env with your configuration
   ```

4. **Set up the database**:
   ```bash
   # Run migrations
   npm run migration:run
   
   # Seed initial data (optional)
   npm run seed-data
   ```

## Configuration

### Environment Variables

Key environment variables (see [ENV_VARIABLES.md](../ENV_VARIABLES.md) for complete list):

```env
# Application
NODE_ENV=development
PORT=3000

# Database
DB_HOST=localhost
DB_PORT=5432
DB_USERNAME=postgres
DB_PASSWORD=your-password
DB_NAME=notifysuite

# Redis
REDIS_HOST=localhost
REDIS_PORT=6379
REDIS_PASSWORD=

# JWT
JWT_SECRET=your-jwt-secret
JWT_EXPIRES_IN=7d

# Firebase
FIREBASE_PROJECT_ID=your-project-id
FIREBASE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\n...\n-----END PRIVATE KEY-----\n"
FIREBASE_CLIENT_EMAIL=firebase-adminsdk@your-project.iam.gserviceaccount.com

# CORS
CORS_ORIGINS=http://localhost:5173,http://localhost:3000
```

### Configuration Service

The application uses `ConfigService` for centralized configuration management. Configuration is loaded from environment variables with validation and type safety.

## Development

### Start Development Server

```bash
npm run start:dev
```

The server will start on `http://localhost:3000` (or the port specified in your `.env` file).

### Watch Mode

The development server automatically restarts on file changes.

### Debug Mode

```bash
npm run start:debug
```

### Code Formatting

```bash
npm run format
```

### Linting

```bash
npm run lint
```

## API Documentation

### Swagger UI

When running in development mode, Swagger documentation is available at:

```
http://localhost:3000/api/docs
```

### API Endpoints

All API endpoints are prefixed with `/api` except for OAuth callbacks.

#### Authentication
- `POST /api/auth/login` - User login
- `POST /api/auth/register` - User registration
- `POST /api/auth/refresh` - Refresh JWT token
- `GET /api/auth/google` - Google OAuth initiation
- `GET /auth/google/callback` - Google OAuth callback

#### Projects
- `GET /api/projects` - List projects
- `POST /api/projects` - Create project
- `GET /api/projects/:id` - Get project details
- `PUT /api/projects/:id` - Update project
- `DELETE /api/projects/:id` - Delete project

#### Subscribers
- `GET /api/projects/:projectId/subscribers` - List subscribers
- `POST /api/projects/:projectId/subscribers` - Create subscriber
- `GET /api/projects/:projectId/subscribers/:id` - Get subscriber
- `PUT /api/projects/:projectId/subscribers/:id` - Update subscriber
- `DELETE /api/projects/:projectId/subscribers/:id` - Delete subscriber

#### Campaigns
- `GET /api/projects/:projectId/campaigns` - List campaigns
- `POST /api/projects/:projectId/campaigns` - Create campaign
- `GET /api/projects/:projectId/campaigns/:id` - Get campaign details
- `POST /api/projects/:projectId/campaigns/:id/send` - Send campaign
- `GET /api/projects/:projectId/campaigns/:id/analytics` - Get campaign analytics

### Authentication

Most endpoints require JWT authentication. Include the token in the Authorization header:

```
Authorization: Bearer <your-jwt-token>
```

## Database

### Migrations

Create a new migration:
```bash
npm run migration:create -- -n MigrationName
```

Generate migration from entity changes:
```bash
npm run migration:generate -- -n MigrationName
```

Run migrations:
```bash
npm run migration:run
```

Revert last migration:
```bash
npm run migration:revert
```

### Database Schema

Key entities:
- **Tenant**: Multi-tenant organizations
- **User**: User accounts with roles
- **Project**: Notification projects
- **Subscriber**: Notification recipients
- **SubscriberToken**: Device tokens (FCM, Web Push)
- **Campaign**: Notification campaigns
- **CampaignEvent**: Campaign tracking events
- **Tag**: Subscriber tags for segmentation
- **Template**: Notification templates
- **APIKey**: API authentication keys

### TypeORM Configuration

The application uses TypeORM with PostgreSQL. Configuration is in `src/config/typeorm.config.ts`.

## Testing

### Unit Tests

```bash
npm run test
```

### Watch Mode

```bash
npm run test:watch
```

### Coverage

```bash
npm run test:cov
```

### E2E Tests

```bash
npm run test:e2e
```

### Load Testing

See [TESTING_GUIDE.md](./TESTING_GUIDE.md) for comprehensive testing instructions.

```bash
# Generate mock data
npm run test:mock-data small

# Run load tests
npm run test:load light

# Monitor queues
npm run test:monitor
```

## Scripts

### Development Scripts

- `npm run start` - Start production server
- `npm run start:dev` - Start development server with hot reload
- `npm run start:debug` - Start in debug mode
- `npm run start:prod` - Start optimized production server
- `npm run build` - Build for production
- `npm run format` - Format code with Prettier
- `npm run lint` - Run ESLint

### Database Scripts

- `npm run migration:create` - Create new migration
- `npm run migration:generate` - Generate migration from entities
- `npm run migration:run` - Run pending migrations
- `npm run migration:revert` - Revert last migration
- `npm run reset-db` - Reset database (development only)
- `npm run seed-data` - Seed initial data
- `npm run add-demo` - Add demo data

### Testing Scripts

- `npm run test` - Run unit tests
- `npm run test:watch` - Run tests in watch mode
- `npm run test:cov` - Generate test coverage
- `npm run test:e2e` - Run end-to-end tests
- `npm run test:mock-data` - Generate mock data (small/medium/large)
- `npm run test:load` - Run load tests (light/medium/heavy)
- `npm run test:performance` - Run performance tests
- `npm run test:monitor` - Monitor queue status
- `npm run test:all` - Run complete test suite

### Utility Scripts

- `npm run test:fix-projects` - Fix project assignments
- `npm run test:password-reset` - Test password reset flow
- `npm run test:token-invalidation` - Test token invalidation

## Project Structure

### Module Pattern

Each feature module follows NestJS conventions:

```
modules/feature-name/
├── entities/          # TypeORM entities
├── dto/              # Data Transfer Objects
├── feature-name.controller.ts
├── feature-name.service.ts
├── feature-name.module.ts
└── *.spec.ts         # Unit tests
```

### Common Utilities

The `common/` directory contains shared utilities:

- **Decorators**: Custom decorators for validation, authentication, etc.
- **Filters**: Global exception filters
- **Interceptors**: Request/response transformation
- **Middleware**: Custom middleware (environment, logging, etc.)
- **Services**: Shared services (cache, encryption, etc.)
- **Validators**: Custom validation rules

## Common Workflows

### Creating a Campaign

1. Create or select a project
2. Ensure subscribers exist
3. Create campaign via `POST /api/projects/:projectId/campaigns`
4. Campaign is queued for processing
5. Monitor via campaign analytics endpoint

### Importing Subscribers

1. Prepare CSV file with subscriber data
2. Upload via `POST /api/projects/:projectId/file-ops/import`
3. Job is queued for background processing
4. Monitor job status via queue management API
5. Subscribers are created/updated in batches

### Sending Notifications

1. Create campaign with target audience
2. Campaign processor evaluates segments
3. Jobs are enqueued per subscriber
4. Notification processor sends via FCM/Web Push
5. Events are tracked for analytics

### Managing API Keys

1. Generate API key via dashboard or API
2. Use key for authentication in API requests
3. Monitor usage via usage tracking
4. Rotate keys periodically for security

## Troubleshooting

### Database Connection Issues

- Verify PostgreSQL is running
- Check database credentials in `.env`
- Ensure database exists: `CREATE DATABASE notifysuite;`
- Check network connectivity

### Redis Connection Issues

- Verify Redis is running: `redis-cli ping`
- Check Redis configuration in `.env`
- Ensure Redis is accessible from application

### Queue Processing Issues

- Check Redis connection
- Verify queue workers are running
- Check job logs in Redis: `redis-cli`
- Monitor queue status: `npm run test:monitor`

### Firebase Issues

- Verify Firebase credentials in `.env`
- Check Firebase project ID matches
- Ensure service account has proper permissions
- Verify FCM tokens are valid

### Port Already in Use

```bash
# Find process using port 3000
lsof -i :3000

# Kill process
kill -9 <PID>
```

### Migration Issues

- Ensure database is up to date
- Check migration files are valid
- Run migrations in order: `npm run migration:run`
- For development, reset database: `npm run reset-db`

### Build Issues

- Clear node_modules: `rm -rf node_modules && npm install`
- Clear build cache: `rm -rf dist`
- Check TypeScript errors: `npm run build`

## Additional Resources

- [NestJS Documentation](https://docs.nestjs.com)
- [TypeORM Documentation](https://typeorm.io)
- [Bull Queue Documentation](https://github.com/OptimalBits/bull)
- [Firebase Admin SDK](https://firebase.google.com/docs/admin/setup)
- [Testing Guide](./TESTING_GUIDE.md)
- [Environment Variables](../ENV_VARIABLES.md)

## Support

For issues, questions, or contributions:
- GitHub Issues: [Create an issue](https://github.com/your-org/notifysuite/issues)
- Documentation: [docs.notifysuite.com](https://docs.notifysuite.com)
- Email: support@notifysuite.com
