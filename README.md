# NotifySuite - Multi-tenant Notification Service

A comprehensive, scalable notification service built with modern technologies, supporting both SaaS and self-hosted deployments. NotifySuite provides a complete solution for managing push notifications, email campaigns, and subscriber management across multiple projects and tenants.

## 🚀 Key Features

### Core Functionality
- **Multi-tenant Architecture**: Complete tenant isolation with role-based access control
- **Project Management**: Create and manage multiple notification projects per tenant
- **Subscriber Management**: Comprehensive subscriber database with segmentation and tagging
- **Campaign Management**: Create, schedule, and track notification campaigns
- **Real-time Analytics**: Track delivery, opens, clicks, and engagement metrics
- **API Management**: Sandbox and production API keys with usage tracking

### Notification Channels
- **Web Push Notifications**: VAPID-based web push with service worker support
- **Firebase Cloud Messaging (FCM)**: Android and iOS push notifications
- **Email Notifications**: SMTP-based email delivery system
- **SMS Notifications**: Ready for SMS provider integration
- **In-App Notifications**: Real-time in-app notification system

### Developer Experience
- **JavaScript SDK**: Easy integration with client-side applications
- **RESTful API**: Comprehensive API with Swagger documentation
- **Webhook Support**: Real-time event notifications
- **File Operations**: Bulk subscriber import/export with CSV support
- **Template Management**: Reusable notification templates

### Deployment Options
- **Self-Hosted**: Single-user deployment with full feature access
- **SaaS Mode**: Multi-tenant cloud deployment with billing integration
- **Docker Support**: Containerized deployment with Docker Compose

## 🏗️ Architecture

### Backend (NestJS)
```
backend/
├── src/
│   ├── modules/
│   │   ├── auth/              # Authentication & authorization
│   │   ├── tenant/            # Multi-tenant management
│   │   ├── project/           # Project management
│   │   ├── subscriber/        # Subscriber management
│   │   ├── campaign/          # Campaign management
│   │   ├── api-keys/          # API key management
│   │   ├── template/          # Template management
│   │   ├── tag/               # Tagging system
│   │   ├── firebase/          # Firebase integration
│   │   ├── web-push/          # Web push notifications
│   │   ├── queue/             # Background job processing
│   │   ├── tracking/          # Analytics & tracking
│   │   ├── file-ops/          # File operations
│   │   └── tenant-subscription/ # Billing & subscriptions
│   ├── common/                # Shared utilities
│   ├── config/                # Configuration management
│   ├── database/              # Database configuration
│   └── health/                # Health checks
```

### Frontend (React + Vite)
```
frontend/
├── src/
│   ├── components/            # Reusable UI components
│   ├── pages/                 # Application pages
│   │   ├── auth/              # Authentication pages
│   │   ├── dashboard/         # Main dashboard
│   │   ├── management/        # Management interfaces
│   │   └── billing/           # Billing management
│   ├── services/              # API services
│   ├── contexts/              # React contexts
│   ├── hooks/                 # Custom hooks
│   └── layouts/               # Layout components
└── public/
    ├── notifysuite-client.js      # JavaScript SDK v1
    ├── notifysuite-client-v2.js   # JavaScript SDK v2
    └── push-worker.js # Service worker
```

## 🛠️ Tech Stack

### Backend
- **Framework**: NestJS (Node.js/TypeScript)
- **Database**: PostgreSQL with TypeORM
- **Cache**: Redis with Bull Queue
- **Authentication**: JWT with Passport
- **Push Notifications**: Firebase Admin SDK, Web Push API
- **Queue Processing**: Bull Queue with Redis
- **File Processing**: CSV parsing with streaming
- **Monitoring**: Winston logging, health checks

### Frontend
- **Framework**: React 18 with TypeScript
- **Build Tool**: Vite
- **UI Library**: Tailwind CSS + Headless UI
- **State Management**: React Query (TanStack Query)
- **Routing**: React Router v6
- **Charts**: Recharts
- **Forms**: React Hook Form with validation

### Infrastructure
- **Containerization**: Docker + Docker Compose
- **Database**: PostgreSQL 15
- **Cache**: Redis 7
- **Reverse Proxy**: Nginx (production)
- **SSL**: Let's Encrypt support

## 🚀 Quick Start

### Self-Hosted Deployment (Recommended for single users)

1. **Clone and setup**:
   ```bash
   git clone <repository-url>
   cd notifysuite
   ```

2. **Create environment file**:
   ```bash
   cp example.env.development .env.self-hosted
   # Edit .env.self-hosted with your configuration
   ```

3. **Deploy with Docker**:
   ```bash
   docker-compose -f docker-compose.self-hosted.yml up -d
   ```

4. **Access the application**:
   - Frontend: http://localhost:3000
   - Backend API: http://localhost:3001
   - Admin Login: Use credentials from .env.self-hosted

### SaaS Deployment (Multi-tenant)

1. **Configure environment**:
   ```bash
   cp example.env.development .env.saas
   # Edit .env.saas with Stripe keys and other SaaS settings
   ```

2. **Deploy**:
   ```bash
   docker-compose -f docker-compose.saas.yml up -d
   ```

### Development Setup

1. **Start development services**:
   ```bash
   docker-compose -f docker-compose.dev.yml up -d
   ```

2. **Install dependencies**:
   ```bash
   # Backend
   cd backend && npm install
   
   # Frontend
   cd frontend && npm install
   ```

3. **Run migrations**:
   ```bash
   cd backend
   npm run migration:run
   npm run seed:data
   ```

4. **Start development servers**:
   ```bash
   # Backend (terminal 1)
   cd backend && npm run start:dev
   
   # Frontend (terminal 2)
   cd frontend && npm run dev
   ```

## 📊 Database Schema

### Core Entities
- **Tenants**: Multi-tenant organization management
- **Users**: User accounts with role-based access
- **Projects**: Notification projects within tenants
- **Subscribers**: End-user notification recipients
- **Campaigns**: Notification campaigns and scheduling
- **API Keys**: Authentication for external integrations
- **Templates**: Reusable notification templates
- **Tags**: Subscriber segmentation and organization

### Key Relationships
- Tenant → Users (1:many)
- Tenant → Projects (1:many)
- Project → Subscribers (1:many)
- Project → Campaigns (1:many)
- Campaign → Campaign Events (1:many)
- Subscriber → Subscriber Tokens (1:many)

## 🔧 Configuration

### Environment Variables

Key environment variables for different deployment modes:

#### Self-Hosted Mode
```env
DEPLOYMENT_MODE=self-hosted
ADMIN_EMAIL=admin@yourcompany.com
ADMIN_PASSWORD=your-secure-password
JWT_SECRET=your-jwt-secret
DB_PASSWORD=your-db-password
```

#### SaaS Mode
```env
DEPLOYMENT_MODE=saas
STRIPE_SECRET_KEY=sk_live_...
STRIPE_WEBHOOK_SECRET=whsec_...
JWT_SECRET=your-jwt-secret
```

#### Firebase Configuration
```env
FIREBASE_PROJECT_ID=your-project-id
FIREBASE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\n...\n-----END PRIVATE KEY-----\n"
FIREBASE_CLIENT_EMAIL=firebase-adminsdk@your-project.iam.gserviceaccount.com
```

For complete configuration options, see [ENV_VARIABLES.md](ENV_VARIABLES.md).

## 📱 JavaScript SDK Integration

### Basic Integration
```html
<!-- Include the SDK -->
<script src="https://your-domain.com/notifysuite-client-v2.js"></script>

<!-- Initialize -->
<script>
  NotifySuite.init({
    projectId: 'your-project-id',
    environment: 'production'
  });
</script>
```

### Advanced Configuration
```javascript
NotifySuite.init({
  projectId: 'your-project-id',
  environment: 'production',
  backendApi: 'https://api.your-domain.com',
  deliveryMethod: 'fcm', // or 'web_push'
  firebaseConfig: {
    apiKey: 'your-api-key',
    projectId: 'your-project-id',
    // ... other Firebase config
  }
});
```

## 🔌 API Integration

### Authentication
```bash
# Get API key from dashboard
curl -H "Authorization: Bearer YOUR_API_KEY" \
     https://api.your-domain.com/projects
```

### Send Notification
```bash
curl -X POST https://api.your-domain.com/notifications \
  -H "Authorization: Bearer YOUR_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "title": "Hello World",
    "message": "This is a test notification",
    "channel": "web_push"
  }'
```

### Subscribe User
```bash
curl -X POST https://api.your-domain.com/subscribers \
  -H "Authorization: Bearer YOUR_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "identifier": "user@example.com",
    "type": "email",
    "preferences": {
      "push": true,
      "email": true
    }
  }'
```

## 📈 Monitoring & Analytics

### Built-in Analytics
- Delivery rates and timing
- Open and click tracking
- Subscriber engagement metrics
- Campaign performance analysis
- API usage monitoring

### Health Monitoring
- Service health checks at `/api/health`
- Database connection monitoring
- Redis cache status
- Queue processing metrics

## 🔒 Security Features

- JWT-based authentication
- Role-based access control (RBAC)
- API key management with scopes
- Rate limiting and throttling
- CORS configuration
- Input validation and sanitization
- SQL injection prevention
- XSS protection

## 🚀 Deployment Options

### Docker Compose (Recommended)
- Self-hosted: `docker-compose.self-hosted.yml`
- SaaS: `docker-compose.saas.yml`
- Development: `docker-compose.dev.yml`

### Manual Deployment
- Backend: NestJS application with PM2
- Frontend: Static files with Nginx
- Database: PostgreSQL with proper configuration
- Cache: Redis with persistence

### Cloud Deployment
- AWS: RDS + ElastiCache + ECS/EC2
- Google Cloud: Cloud SQL + Memorystore + Cloud Run
- Azure: Azure Database + Redis Cache + App Service

## 📚 Documentation

- [Deployment Guide](DEPLOYMENT_GUIDE.md) - Complete deployment instructions
- [Environment Variables](ENV_VARIABLES.md) - Configuration reference
- [Docker Setup](DOCKER_SETUP.md) - Docker configuration guide
- [Google OAuth Setup](GOOGLE_OAUTH_SETUP.md) - OAuth integration guide