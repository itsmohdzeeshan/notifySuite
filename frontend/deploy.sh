#!/bin/bash

# NotifySuite Deployment Script
# Usage: ./deploy.sh [saas|self-hosted] [environment]

set -e

DEPLOYMENT_MODE=${1:-saas}
ENVIRONMENT=${2:-production}

echo "🚀 Deploying NotifySuite in $DEPLOYMENT_MODE mode ($ENVIRONMENT environment)"

# Validate deployment mode
if [[ "$DEPLOYMENT_MODE" != "saas" && "$DEPLOYMENT_MODE" != "self-hosted" ]]; then
    echo "❌ Error: Deployment mode must be 'saas' or 'self-hosted'"
    echo "Usage: $0 [saas|self-hosted] [production|development]"
    exit 1
fi

# Set environment variables
export DEPLOYMENT_MODE=$DEPLOYMENT_MODE
export NODE_ENV=$ENVIRONMENT

# Create environment file based on mode
if [[ "$DEPLOYMENT_MODE" == "self-hosted" ]]; then
    echo "📝 Creating self-hosted environment configuration..."
    cat > .env.self-hosted << ENVEOF
DEPLOYMENT_MODE=self-hosted
NODE_ENV=$ENVIRONMENT
DB_USERNAME=postgres
DB_PASSWORD=notifysuite123
DB_NAME=notifysuite_self_hosted
ADMIN_EMAIL=admin@yourcompany.com
ADMIN_PASSWORD=admin123
JWT_SECRET=your-jwt-secret-change-this-in-production
REDIS_HOST=redis
REDIS_PORT=6379
FRONTEND_PORT=3000
BACKEND_PORT=3001
FRONTEND_VERSION=latest
BACKEND_VERSION=latest
ENVEOF
    echo "✅ Self-hosted environment file created: .env.self-hosted"
    echo "⚠️  Please update admin credentials and JWT secret before production use!"
    
elif [[ "$DEPLOYMENT_MODE" == "saas" ]]; then
    echo "📝 Creating SaaS environment configuration..."
    cat > .env.saas << ENVEOF
DEPLOYMENT_MODE=saas
NODE_ENV=$ENVIRONMENT
DB_USERNAME=postgres
DB_PASSWORD=notifysuite123
DB_NAME=notifysuite_saas
JWT_SECRET=your-jwt-secret-change-this-in-production
STRIPE_SECRET_KEY=sk_test_your_stripe_key_here
STRIPE_WEBHOOK_SECRET=whsec_your_webhook_secret_here
REDIS_HOST=redis
REDIS_PORT=6379
FRONTEND_PORT=3000
BACKEND_PORT=3001
FRONTEND_VERSION=latest
BACKEND_VERSION=latest
ENVEOF
    echo "✅ SaaS environment file created: .env.saas"
    echo "⚠️  Please update Stripe keys and JWT secret before production use!"
fi

# Build and deploy
echo "🔨 Building and deploying NotifySuite..."

if [[ "$DEPLOYMENT_MODE" == "self-hosted" ]]; then
    echo "📦 Building self-hosted images..."
    docker-compose -f docker-compose.self-hosted.yml build
    
    echo "🚀 Starting self-hosted services..."
    docker-compose -f docker-compose.self-hosted.yml up -d
    
    echo "✅ Self-hosted NotifySuite deployed successfully!"
    echo "🌐 Access your application at: http://localhost:3000"
    echo "👤 Admin login: admin@yourcompany.com / admin123"
    
elif [[ "$DEPLOYMENT_MODE" == "saas" ]]; then
    echo "📦 Building SaaS images..."
    docker-compose -f docker-compose.saas.yml build
    
    echo "🚀 Starting SaaS services..."
    docker-compose -f docker-compose.saas.yml up -d
    
    echo "✅ SaaS NotifySuite deployed successfully!"
    echo "🌐 Access your application at: http://localhost:3000"
    echo "👥 Users can register and create accounts"
fi

echo ""
echo "📊 Check service status:"
if [[ "$DEPLOYMENT_MODE" == "self-hosted" ]]; then
    docker-compose -f docker-compose.self-hosted.yml ps
else
    docker-compose -f docker-compose.saas.yml ps
fi

echo ""
echo "📋 View logs:"
if [[ "$DEPLOYMENT_MODE" == "self-hosted" ]]; then
    echo "docker-compose -f docker-compose.self-hosted.yml logs -f"
else
    echo "docker-compose -f docker-compose.saas.yml logs -f"
fi

echo ""
echo "🛑 Stop services:"
if [[ "$DEPLOYMENT_MODE" == "self-hosted" ]]; then
    echo "docker-compose -f docker-compose.self-hosted.yml down"
else
    echo "docker-compose -f docker-compose.saas.yml down"
fi
