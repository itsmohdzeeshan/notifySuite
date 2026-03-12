#!/bin/bash

# Create .env.production template file
# This creates a template that can be filled in manually or by CI/CD

cat > .env.production << 'ENVEOF'
# =============================================================================
# NOTIFYSUITE PRODUCTION ENVIRONMENT
# =============================================================================
# Generated automatically by GitHub Actions
# =============================================================================

# Application Configuration
NODE_ENV=production
PORT=3000
BACKEND_PORT=3000

# Database Configuration (Digital Ocean Managed Database)
DB_HOST=your_db_host_here
DB_PORT=5432
DB_USERNAME=your_db_username_here
DB_PASSWORD=your_db_password_here
DB_NAME=notifysuite_prod
DB_SSL=true
DB_SSL_MODE=require
DB_LOGGING=false

# Redis Configuration (Digital Ocean Managed Redis)
REDIS_HOST=your_redis_host_here
REDIS_PORT=6379
REDIS_PASSWORD=your_redis_password_here
REDIS_DB=0
REDIS_SSL=true
REDIS_TLS=true
REDIS_RETRY_DELAY=100
REDIS_MAX_RETRIES=3
REDIS_ENABLE_READY_CHECK=true

# JWT Configuration
JWT_SECRET=your_jwt_secret_here_change_in_production
JWT_EXPIRES_IN=7d

# CORS Configuration
CORS_ORIGIN=https://yourdomain.com
CORS_ORIGINS=https://yourdomain.com,https://app.yourdomain.com

# Firebase Configuration
FIREBASE_API_KEY=your_firebase_api_key_here
FIREBASE_AUTH_DOMAIN=your_project.firebaseapp.com
FIREBASE_PROJECT_ID=your_project_id_here
FIREBASE_STORAGE_BUCKET=your_project.appspot.com
FIREBASE_MESSAGING_SENDER_ID=your_sender_id_here
FIREBASE_APP_ID=your_app_id_here
FIREBASE_VAPID_KEY=your_vapid_key_here
FIREBASE_CLIENT_EMAIL=your_service_account_email_here
FIREBASE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\nyour_private_key_here\n-----END PRIVATE KEY-----\n"
FIREBASE_DATABASE_URL=https://your_project.firebaseio.com

# External Services
MIXPANEL_TOKEN=your_mixpanel_token_here
CLIENT_JS_CDN=https://your_cdn_url_here
SITE_URL=https://yourdomain.com
FRONTEND_URL=https://app.yourdomain.com
API_URL=https://api.yourdomain.com

# Email Configuration (Gmail SMTP)
GMAIL_SMTP_ENABLED=true
GMAIL_SMTP_EMAIL=your_email@gmail.com
GMAIL_SMTP_APP_PASSWORD=your_gmail_app_password_here
GMAIL_SMTP_DISPLAY_NAME=NotifySuite
GMAIL_SMTP_PORT=587
GMAIL_FROM_EMAIL=noreply@yourdomain.com
GMAIL_FROM_NAME=NotifySuite

# Web-Push Configuration
WEB_PUSH_PUBLIC_KEY=your_web_push_public_key_here
WEB_PUSH_PRIVATE_KEY=your_web_push_private_key_here
WEB_PUSH_ENABLED=true
WEB_PUSH_FALLBACK_ENABLED=true
WEB_PUSH_TTL=86400
WEB_PUSH_URGENCY=normal

# Google OAuth
GOOGLE_CLIENT_ID=your_google_client_id_here
GOOGLE_CLIENT_SECRET=your_google_client_secret_here
GOOGLE_CALLBACK_URL=https://yourdomain.com/auth/google/callback

# Security Settings
SECURITY_HEADERS=true
HELMET_ENABLED=true
RATE_LIMIT_WINDOW=15m
RATE_LIMIT_MAX=100

# Logging Configuration
LOG_LEVEL=info
LOG_FILE=./logs/app.log

# File Upload Configuration
UPLOAD_MAX_SIZE=10MB
UPLOAD_PATH=./uploads
ALLOWED_FILE_TYPES=image/jpeg,image/png,image/gif,application/pdf

# Health Check Settings
HEALTH_CHECK_ENABLED=true
HEALTH_CHECK_INTERVAL=30s

# Production Optimizations
COMPRESSION_ENABLED=true
CACHE_ENABLED=true
MINIFY_ASSETS=true

# Docker Configuration
BACKEND_VERSION=latest
FRONTEND_VERSION=latest

# Backup Configuration
BACKUP_ENABLED=true
BACKUP_RETENTION_DAYS=30
BACKUP_PATH=./backups
ENVEOF

echo "✅ .env.production template file created successfully!"
echo "📝 Please update the placeholder values with your actual production values"
