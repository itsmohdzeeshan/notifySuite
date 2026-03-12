#!/bin/bash

# Create .env.production file from GitHub secrets with proper escaping
# This script handles special characters and multi-line values properly

# Function to escape environment variable values
escape_value() {
    local value="$1"
    # If value contains spaces, newlines, or special characters, wrap in quotes
    if [[ "$value" =~ [[:space:]] ]] || [[ "$value" =~ [\"\'\\] ]] || [[ "$value" =~ \$ ]]; then
        # Escape quotes and backslashes, then wrap in double quotes
        value=$(echo "$value" | sed 's/\\/\\\\/g' | sed 's/"/\\"/g')
        echo "\"$value\""
    else
        echo "$value"
    fi
}

# Function to get environment variable with default
get_env_var() {
    local var_name="$1"
    local default_value="${2:-}"
    local value="${!var_name:-$default_value}"
    escape_value "$value"
}

echo "Creating .env.production file..."

cat > .env.production << ENVEOF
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
DB_HOST=$(get_env_var "DB_HOST")
DB_PORT=$(get_env_var "DB_PORT")
DB_USERNAME=$(get_env_var "DB_USERNAME")
DB_PASSWORD=$(get_env_var "DB_PASSWORD")
DB_NAME=$(get_env_var "DB_NAME")
DB_SSL=$(get_env_var "DB_SSL" "true")
DB_SSL_MODE=$(get_env_var "DB_SSL_MODE" "require")
DB_LOGGING=$(get_env_var "DB_LOGGING")

# Redis Configuration (Digital Ocean Managed Redis)
REDIS_HOST=$(get_env_var "REDIS_HOST")
REDIS_PORT=$(get_env_var "REDIS_PORT")
REDIS_PASSWORD=$(get_env_var "REDIS_PASSWORD")
REDIS_DB=$(get_env_var "REDIS_DB" "0")
REDIS_SSL=$(get_env_var "REDIS_SSL" "true")
REDIS_TLS=$(get_env_var "REDIS_TLS" "true")
REDIS_RETRY_DELAY=$(get_env_var "REDIS_RETRY_DELAY")
REDIS_MAX_RETRIES=$(get_env_var "REDIS_MAX_RETRIES")
REDIS_ENABLE_READY_CHECK=$(get_env_var "REDIS_ENABLE_READY_CHECK")

# JWT Configuration
JWT_SECRET=$(get_env_var "JWT_SECRET")
JWT_EXPIRES_IN=$(get_env_var "JWT_EXPIRES_IN")

# CORS Configuration
CORS_ORIGIN=$(get_env_var "CORS_ORIGIN")
CORS_ORIGINS=$(get_env_var "CORS_ORIGINS")

# Firebase Configuration
FIREBASE_API_KEY=$(get_env_var "FIREBASE_API_KEY")
FIREBASE_AUTH_DOMAIN=$(get_env_var "FIREBASE_AUTH_DOMAIN")
FIREBASE_PROJECT_ID=$(get_env_var "FIREBASE_PROJECT_ID")
FIREBASE_STORAGE_BUCKET=$(get_env_var "FIREBASE_STORAGE_BUCKET")
FIREBASE_MESSAGING_SENDER_ID=$(get_env_var "FIREBASE_MESSAGING_SENDER_ID")
FIREBASE_APP_ID=$(get_env_var "FIREBASE_APP_ID")
FIREBASE_VAPID_KEY=$(get_env_var "FIREBASE_VAPID_KEY")
FIREBASE_CLIENT_EMAIL=$(get_env_var "FIREBASE_CLIENT_EMAIL")
FIREBASE_PRIVATE_KEY=$(get_env_var "FIREBASE_PRIVATE_KEY")
FIREBASE_DATABASE_URL=$(get_env_var "FIREBASE_DATABASE_URL")

# External Services
MIXPANEL_TOKEN=$(get_env_var "MIXPANEL_TOKEN")
CLIENT_JS_CDN=$(get_env_var "CLIENT_JS_CDN")
SITE_URL=$(get_env_var "SITE_URL")
FRONTEND_URL=$(get_env_var "FRONTEND_URL")
API_URL=$(get_env_var "API_URL")

# Email Configuration (Gmail SMTP)
GMAIL_SMTP_ENABLED=$(get_env_var "GMAIL_SMTP_ENABLED")
GMAIL_SMTP_EMAIL=$(get_env_var "GMAIL_SMTP_EMAIL")
GMAIL_SMTP_APP_PASSWORD=$(get_env_var "GMAIL_SMTP_APP_PASSWORD")
GMAIL_SMTP_DISPLAY_NAME=$(get_env_var "GMAIL_SMTP_DISPLAY_NAME")
GMAIL_SMTP_PORT=$(get_env_var "GMAIL_SMTP_PORT")
GMAIL_FROM_EMAIL=$(get_env_var "GMAIL_FROM_EMAIL")
GMAIL_FROM_NAME=$(get_env_var "GMAIL_FROM_NAME")

# Web-Push Configuration
WEB_PUSH_PUBLIC_KEY=$(get_env_var "WEB_PUSH_PUBLIC_KEY")
WEB_PUSH_PRIVATE_KEY=$(get_env_var "WEB_PUSH_PRIVATE_KEY")
WEB_PUSH_ENABLED=$(get_env_var "WEB_PUSH_ENABLED")
WEB_PUSH_FALLBACK_ENABLED=$(get_env_var "WEB_PUSH_FALLBACK_ENABLED")
WEB_PUSH_TTL=$(get_env_var "WEB_PUSH_TTL")
WEB_PUSH_URGENCY=$(get_env_var "WEB_PUSH_URGENCY")

# Google OAuth
GOOGLE_CLIENT_ID=$(get_env_var "GOOGLE_CLIENT_ID")
GOOGLE_CLIENT_SECRET=$(get_env_var "GOOGLE_CLIENT_SECRET")
GOOGLE_CALLBACK_URL=$(get_env_var "GOOGLE_CALLBACK_URL" "https://prod-api.notifysuite.com/auth/google/callback")

# Frontend and Site URLs
FRONTEND_URL=$(get_env_var "FRONTEND_URL")
SITE_URL=$(get_env_var "SITE_URL")
API_URL=$(get_env_var "API_URL")

# Security Settings
SECURITY_HEADERS=$(get_env_var "SECURITY_HEADERS")
HELMET_ENABLED=$(get_env_var "HELMET_ENABLED")
RATE_LIMIT_WINDOW=$(get_env_var "RATE_LIMIT_WINDOW")
RATE_LIMIT_MAX=$(get_env_var "RATE_LIMIT_MAX")

# Logging Configuration
LOG_LEVEL=$(get_env_var "LOG_LEVEL")
LOG_FILE=$(get_env_var "LOG_FILE")

# File Upload Configuration
UPLOAD_MAX_SIZE=$(get_env_var "UPLOAD_MAX_SIZE")
UPLOAD_PATH=$(get_env_var "UPLOAD_PATH")
ALLOWED_FILE_TYPES=$(get_env_var "ALLOWED_FILE_TYPES")

# Health Check Settings
HEALTH_CHECK_ENABLED=$(get_env_var "HEALTH_CHECK_ENABLED")
HEALTH_CHECK_INTERVAL=$(get_env_var "HEALTH_CHECK_INTERVAL")

# Production Optimizations
COMPRESSION_ENABLED=$(get_env_var "COMPRESSION_ENABLED")
CACHE_ENABLED=$(get_env_var "CACHE_ENABLED")
MINIFY_ASSETS=$(get_env_var "MINIFY_ASSETS")

# Docker Configuration
BACKEND_VERSION=$(get_env_var "BACKEND_VERSION")
FRONTEND_VERSION=$(get_env_var "FRONTEND_VERSION")

# Backup Configuration
BACKUP_ENABLED=$(get_env_var "BACKUP_ENABLED")
BACKUP_RETENTION_DAYS=$(get_env_var "BACKUP_RETENTION_DAYS")
BACKUP_PATH=$(get_env_var "BACKUP_PATH")
ENVEOF

echo "✅ .env.production file created successfully!"
echo "📋 Environment variables processed:"
echo "   - Database: $(if [ -n "$DB_HOST" ]; then echo "✅"; else echo "❌"; fi)"
echo "   - Redis: $(if [ -n "$REDIS_HOST" ]; then echo "✅"; else echo "❌"; fi)"
echo "   - Firebase: $(if [ -n "$FIREBASE_API_KEY" ]; then echo "✅"; else echo "❌"; fi)"
echo "   - Google OAuth: $(if [ -n "$GOOGLE_CLIENT_ID" ]; then echo "✅"; else echo "❌"; fi)"
echo "   - JWT Secret: $(if [ -n "$JWT_SECRET" ]; then echo "✅"; else echo "❌"; fi)"
