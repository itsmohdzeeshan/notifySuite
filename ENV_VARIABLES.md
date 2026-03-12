# Environment Variables Reference

This document contains all required environment variables for different environments. Copy the relevant section to your `.env.{environment}` file.

## 📋 Development Environment (.env.development)

```env
# Application Configuration
NODE_ENV=development
PORT=3000
HOST=0.0.0.0

# Database Configuration
DB_HOST=db
DB_PORT=5432
DB_USERNAME=postgres
DB_PASSWORD=postgres
DB_NAME=notifysuite
DB_SCHEMA=public

# Redis Configuration
REDIS_HOST=redis
REDIS_PORT=6379
REDIS_PASSWORD=

# JWT Configuration
JWT_SECRET=your-development-jwt-secret-key-change-in-production
JWT_EXPIRES_IN=7d

# CORS Configuration
CORS_ORIGINS=http://localhost:5173,http://localhost:3000

# Firebase Web SDK Configuration
FIREBASE_API_KEY=your-firebase-api-key
FIREBASE_AUTH_DOMAIN=your-project.firebaseapp.com
FIREBASE_PROJECT_ID=your-firebase-project-id
FIREBASE_STORAGE_BUCKET=your-project.appspot.com
FIREBASE_MESSAGING_SENDER_ID=your-sender-id
FIREBASE_APP_ID=your-firebase-app-id
FIREBASE_VAPID_KEY=your-vapid-key

# Firebase Admin SDK Configuration
FIREBASE_CLIENT_EMAIL=firebase-adminsdk@your-project.iam.gserviceaccount.com
FIREBASE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\nYOUR_PRIVATE_KEY_HERE\n-----END PRIVATE KEY-----\n"
FIREBASE_DATABASE_URL=https://your-project-default-rtdb.firebaseio.com/

# External Services
MIXPANEL_TOKEN=your-mixpanel-token
CLIENT_JS_CDN=http://localhost:3000/static
SITE_URL=http://localhost:5173
FRONTEND_URL=http://localhost:5173

# Frontend Environment Variables
VITE_API_URL=http://localhost:3000/api
VITE_ENVIRONMENT=development
VITE_SITE_URL=http://localhost:5173
VITE_HELP_CENTER_URL=https://docs.notifysuite.com
VITE_SUPPORT_EMAIL=support@notifysuite.com

# Docker Compose Port Overrides
BACKEND_PORT=3000
FRONTEND_DEV_PORT=5173
DB_PORT=5432
REDIS_PORT=6379

# Version Tags
BACKEND_VERSION=dev
FRONTEND_VERSION=dev
```

## 🧪 Local Testing Environment (.env.local)

```env
# Application Configuration
NODE_ENV=testing
PORT=3000
HOST=0.0.0.0

# Database Configuration
DB_HOST=db
DB_PORT=5432
DB_USERNAME=testuser
DB_PASSWORD=testpass123
DB_NAME=notifysuite_test
DB_SCHEMA=public

# Redis Configuration
REDIS_HOST=redis
REDIS_PORT=6379
REDIS_PASSWORD=

# JWT Configuration
JWT_SECRET=test-jwt-secret-for-local-testing-only
JWT_EXPIRES_IN=24h

# CORS Configuration
CORS_ORIGINS=http://localhost:8080

# Firebase Configuration (Test Project)
FIREBASE_API_KEY=test-firebase-api-key
FIREBASE_AUTH_DOMAIN=test-project.firebaseapp.com
FIREBASE_PROJECT_ID=test-firebase-project-id
FIREBASE_STORAGE_BUCKET=test-project.appspot.com
FIREBASE_MESSAGING_SENDER_ID=123456789
FIREBASE_APP_ID=test-firebase-app-id
FIREBASE_VAPID_KEY=test-vapid-key

# Firebase Admin SDK (Test)
FIREBASE_CLIENT_EMAIL=firebase-adminsdk@test-project.iam.gserviceaccount.com
FIREBASE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\nTEST_PRIVATE_KEY_HERE\n-----END PRIVATE KEY-----\n"
FIREBASE_DATABASE_URL=https://test-project-default-rtdb.firebaseio.com/

# External Services (Test)
MIXPANEL_TOKEN=test-mixpanel-token
CLIENT_JS_CDN=http://localhost:3000/static
SITE_URL=http://localhost:8080
FRONTEND_URL=http://localhost:8080

# Frontend Environment Variables
VITE_API_URL=http://localhost:3000/api
VITE_ENVIRONMENT=testing
VITE_SITE_URL=http://localhost:8080
VITE_HELP_CENTER_URL=https://docs.notifysuite.com
VITE_SUPPORT_EMAIL=support@notifysuite.com

# Docker Compose Port Overrides
FRONTEND_TEST_PORT=8080

# Version Tags
BACKEND_VERSION=test
FRONTEND_VERSION=test
```

## 🚀 Production Environment (.env.production)

```env
# Application Configuration
NODE_ENV=production
PORT=3000
HOST=0.0.0.0

# Database Configuration
DB_HOST=db
DB_PORT=5432
DB_USERNAME=notifysuite_user
DB_PASSWORD=CHANGE_ME_STRONG_PASSWORD_HERE
DB_NAME=notifysuite
DB_SCHEMA=public

# Redis Configuration
REDIS_HOST=redis
REDIS_PORT=6379
REDIS_PASSWORD=CHANGE_ME_REDIS_PASSWORD

# JWT Configuration
JWT_SECRET=CHANGE_ME_VERY_STRONG_JWT_SECRET_512_BITS_MIN
JWT_EXPIRES_IN=1d

# CORS Configuration
CORS_ORIGINS=https://your-domain.com,https://www.your-domain.com

# Firebase Web SDK Configuration (Production)
FIREBASE_API_KEY=prod-firebase-api-key
FIREBASE_AUTH_DOMAIN=prod-project.firebaseapp.com
FIREBASE_PROJECT_ID=prod-firebase-project-id
FIREBASE_STORAGE_BUCKET=prod-project.appspot.com
FIREBASE_MESSAGING_SENDER_ID=987654321
FIREBASE_APP_ID=prod-firebase-app-id
FIREBASE_VAPID_KEY=prod-vapid-key

# Firebase Admin SDK Configuration (Production)
FIREBASE_CLIENT_EMAIL=firebase-adminsdk@prod-project.iam.gserviceaccount.com
FIREBASE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\nPROD_PRIVATE_KEY_HERE\n-----END PRIVATE KEY-----\n"
FIREBASE_DATABASE_URL=https://prod-project-default-rtdb.firebaseio.com/

# External Services (Production)
MIXPANEL_TOKEN=prod-mixpanel-token
CLIENT_JS_CDN=https://cdn.your-domain.com
SITE_URL=https://your-domain.com
FRONTEND_URL=https://your-domain.com

# Frontend Environment Variables
VITE_API_URL=https://api.your-domain.com/api
VITE_ENVIRONMENT=production
VITE_SITE_URL=https://your-domain.com
VITE_HELP_CENTER_URL=https://docs.notifysuite.com
VITE_SUPPORT_EMAIL=support@notifysuite.com

# Docker Compose Configuration
FRONTEND_PORT=80
BACKEND_VERSION=latest
FRONTEND_VERSION=latest

# SSL Configuration (if using HTTPS)
SSL_CERT_PATH=/path/to/ssl/cert.pem
SSL_KEY_PATH=/path/to/ssl/private.key

# Monitoring & Logging
LOG_LEVEL=info
SENTRY_DSN=https://your-sentry-dsn@sentry.io/project-id

# Performance Configuration
MAX_REQUEST_SIZE=10mb
RATE_LIMIT_WINDOW=15m
RATE_LIMIT_MAX_REQUESTS=100
```

## 🔐 Security Best Practices

### Password Requirements

**Development:**
- Simple passwords are OK for local development
- Focus on functionality over security

**Testing:**
- Use predictable but secure passwords
- Include special characters for real-world testing

**Production:**
- **Minimum 32 characters** for JWT secrets
- **Minimum 16 characters** for database passwords
- Include uppercase, lowercase, numbers, and symbols
- Use different passwords for each service

### Secret Generation

```bash
# Generate strong JWT secret (512 bits)
openssl rand -base64 64

# Generate database password
openssl rand -base64 32

# Generate Redis password  
openssl rand -base64 24
```

### Environment File Security

```bash
# Set proper permissions
chmod 600 .env.*

# Never commit to git
echo ".env*" >> .gitignore

# Use Docker secrets in production
# docker secret create db_password db_password.txt
```

## 🚨 Critical Variables

These variables **MUST** be changed from defaults:

### Always Change:
- `JWT_SECRET` - Used for token signing
- `DB_PASSWORD` - Database access
- `FIREBASE_PRIVATE_KEY` - Service account key
- `MIXPANEL_TOKEN` - Analytics tracking

### Environment-Specific:
- `FIREBASE_PROJECT_ID` - Different per environment
- `CORS_ORIGINS` - Match your domains
- `VITE_API_URL` - Point to correct API
- `SITE_URL` - Your frontend URL

## 📝 Variable Descriptions

| Variable | Purpose | Required | Default |
|----------|---------|----------|---------|
| `NODE_ENV` | Application environment | Yes | development |
| `PORT` | Backend server port | Yes | 3000 |
| `DB_HOST` | Database hostname | Yes | localhost |
| `DB_PASSWORD` | Database password | Yes | None |
| `JWT_SECRET` | Token signing key | Yes | None |
| `FIREBASE_PROJECT_ID` | Firebase project | Yes | None |
| `VITE_API_URL` | Frontend API endpoint | Yes | None |
| `VITE_SITE_URL` | Base site URL for legal pages | No | VITE_FRONTEND_URL |
| `VITE_HELP_CENTER_URL` | Help center documentation URL | No | https://docs.notifysuite.com |
| `VITE_SUPPORT_EMAIL` | Support contact email | No | support@notifysuite.com |
| `MIXPANEL_TOKEN` | Analytics token | No | None |
| `REDIS_PASSWORD` | Redis password | No | None |

## 🔄 Environment Setup Script

Create this script to quickly setup environments:

```bash
#!/bin/bash
# setup-env.sh

ENVIRONMENT=${1:-development}

if [ ! -f ".env.${ENVIRONMENT}" ]; then
    echo "Creating .env.${ENVIRONMENT} from template..."
    
    case $ENVIRONMENT in
        "development")
            # Copy development template
            # ... setup development variables
            ;;
        "production")
            # Copy production template  
            # ... setup production variables
            echo "⚠️  Remember to update secrets in .env.production!"
            ;;
        "local")
            # Copy testing template
            # ... setup testing variables
            ;;
    esac
    
    echo "✅ Environment file created: .env.${ENVIRONMENT}"
    echo "📝 Please review and update the variables before starting services"
else
    echo "❌ Environment file already exists: .env.${ENVIRONMENT}"
fi
```

Usage:
```bash
chmod +x setup-env.sh
./setup-env.sh development
./setup-env.sh production
./setup-env.sh local
```

This ensures all required environment variables are properly configured for each deployment scenario. 