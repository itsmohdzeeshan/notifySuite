#!/bin/bash

# NotifySuite Deployment Script
# Usage: ./deploy.sh [saas|self-hosted] [environment]

set -e

# Function to get user input with default value
get_input() {
    local prompt="$1"
    local default="$2"
    local var_name="$3"
    
    if [ -n "$default" ]; then
        read -p "$prompt [$default]: " input
        eval "$var_name=\${input:-$default}"
    else
        read -p "$prompt: " input
        eval "$var_name=\"$input\""
    fi
}

# Function to get password input (hidden)
get_password() {
    local prompt="$1"
    local var_name="$2"
    
    read -s -p "$prompt: " password
    echo
    eval "$var_name=\"$password\""
}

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

# Get user inputs based on deployment mode
if [[ "$DEPLOYMENT_MODE" == "self-hosted" ]]; then
    echo ""
    echo "📝 Self-hosted configuration:"
    get_input "Admin email" "admin@yourcompany.com" "ADMIN_EMAIL"
    get_password "Admin password" "ADMIN_PASSWORD"
    get_input "JWT Secret (leave empty for auto-generation)" "" "JWT_SECRET"
    get_input "Database password" "notifysuite123" "DB_PASSWORD"
    get_input "API URL" "http://localhost:3001/api" "API_URL"
    
    # Generate JWT secret if not provided
    if [ -z "$JWT_SECRET" ]; then
        JWT_SECRET=$(openssl rand -base64 32)
        echo "✅ Generated JWT secret: $JWT_SECRET"
    fi
    
    echo ""
    echo "🔧 Self-hosted configuration summary:"
    echo "   Admin Email: $ADMIN_EMAIL"
    echo "   Admin Password: [HIDDEN]"
    echo "   JWT Secret: $JWT_SECRET"
    echo "   Database Password: $DB_PASSWORD"
    echo "   API URL: $API_URL"
    echo ""
    
    # Create environment file
    echo "📝 Creating self-hosted environment configuration..."
    cat > .env.self-hosted << EOF
DEPLOYMENT_MODE=self-hosted
NODE_ENV=$ENVIRONMENT
DB_USERNAME=postgres
DB_PASSWORD=$DB_PASSWORD
DB_NAME=notifysuite_self_hosted
ADMIN_EMAIL=$ADMIN_EMAIL
ADMIN_PASSWORD=$ADMIN_PASSWORD
JWT_SECRET=$JWT_SECRET
REDIS_HOST=redis
REDIS_PORT=6379
FRONTEND_PORT=3000
BACKEND_PORT=3001
FRONTEND_VERSION=latest
BACKEND_VERSION=latest
EOF
    
    # Create frontend .env file
    cat > frontend/.env << EOF
VITE_DEPLOYMENT_MODE=self-hosted
VITE_API_URL=$API_URL
VITE_ADMIN_EMAIL=$ADMIN_EMAIL
NODE_ENV=$ENVIRONMENT
EOF
    
    echo "✅ Self-hosted environment files created"
    
elif [[ "$DEPLOYMENT_MODE" == "saas" ]]; then
    echo ""
    echo "📝 SaaS configuration:"
    get_input "Database password" "notifysuite123" "DB_PASSWORD"
    get_input "JWT Secret (leave empty for auto-generation)" "" "JWT_SECRET"
    get_input "API URL" "http://localhost:3001/api" "API_URL"
    get_input "Stripe Secret Key (optional)" "" "STRIPE_SECRET_KEY"
    get_input "Stripe Webhook Secret (optional)" "" "STRIPE_WEBHOOK_SECRET"
    
    # Generate JWT secret if not provided
    if [ -z "$JWT_SECRET" ]; then
        JWT_SECRET=$(openssl rand -base64 32)
        echo "✅ Generated JWT secret: $JWT_SECRET"
    fi
    
    echo ""
    echo "🔧 SaaS configuration summary:"
    echo "   Database Password: $DB_PASSWORD"
    echo "   JWT Secret: $JWT_SECRET"
    echo "   API URL: $API_URL"
    echo "   Stripe Secret Key: ${STRIPE_SECRET_KEY:-[NOT SET]}"
    echo "   Stripe Webhook Secret: ${STRIPE_WEBHOOK_SECRET:-[NOT SET]}"
    echo ""
    
    # Create environment file
    echo "📝 Creating SaaS environment configuration..."
    cat > .env.saas << EOF
DEPLOYMENT_MODE=saas
NODE_ENV=$ENVIRONMENT
DB_USERNAME=postgres
DB_PASSWORD=$DB_PASSWORD
DB_NAME=notifysuite_saas
JWT_SECRET=$JWT_SECRET
STRIPE_SECRET_KEY=${STRIPE_SECRET_KEY:-sk_test_your_stripe_key_here}
STRIPE_WEBHOOK_SECRET=${STRIPE_WEBHOOK_SECRET:-whsec_your_webhook_secret_here}
REDIS_HOST=redis
REDIS_PORT=6379
FRONTEND_PORT=3000
BACKEND_PORT=3001
FRONTEND_VERSION=latest
BACKEND_VERSION=latest
EOF
    
    # Create frontend .env file
    cat > frontend/.env << EOF
VITE_DEPLOYMENT_MODE=saas
VITE_API_URL=$API_URL
NODE_ENV=$ENVIRONMENT
EOF
    
    echo "✅ SaaS environment files created"
fi

# Confirm deployment
echo ""
if [ -t 0 ]; then
    # Interactive mode
    read -p "Continue with deployment? [y/N]: " confirm
    if [[ ! "$confirm" =~ ^[Yy]$ ]]; then
        echo "❌ Deployment cancelled."
        exit 1
    fi
else
    # Non-interactive mode (piped input)
    echo "Continue with deployment? [y/N]: y"
    confirm="y"
fi

# Load environment variables
if [[ "$DEPLOYMENT_MODE" == "self-hosted" ]]; then
    source .env.self-hosted
else
    source .env.saas
fi

# Build and deploy
echo "🔨 Building and deploying NotifySuite..."

if [[ "$DEPLOYMENT_MODE" == "self-hosted" ]]; then
    echo "📦 Building self-hosted images..."
    docker compose -f docker-compose.self-hosted.yml --env-file .env.self-hosted build
    
    echo "🚀 Starting self-hosted services..."
    docker compose -f docker-compose.self-hosted.yml --env-file .env.self-hosted up -d
    
    echo "✅ Self-hosted NotifySuite deployed successfully!"
    echo ""
    echo "🌐 Application URLs:"
    echo "   Frontend: http://localhost:3000"
    echo "   Backend API: http://localhost:3001"
    echo "   Database: localhost:5432 (postgres/$DB_PASSWORD)"
    echo "   Redis: localhost:6379"
    echo ""
    echo "👤 Admin Login:"
    echo "   Email: $ADMIN_EMAIL"
    echo "   Password: [HIDDEN]"
    
elif [[ "$DEPLOYMENT_MODE" == "saas" ]]; then
    echo "📦 Building SaaS images..."
    docker compose -f docker-compose.saas.yml --env-file .env.saas build
    
    echo "🚀 Starting SaaS services..."
    docker compose -f docker-compose.saas.yml --env-file .env.saas up -d
    
    echo "✅ SaaS NotifySuite deployed successfully!"
    echo ""
    echo "🌐 Application URLs:"
    echo "   Frontend: http://localhost:3000"
    echo "   Backend API: http://localhost:3001"
    echo "   Database: localhost:5432 (postgres/notifysuite123)"
    echo "   Redis: localhost:6379"
    echo ""
    echo "👥 Users can register and create accounts"
fi

echo ""
echo "📊 Check service status:"
if [[ "$DEPLOYMENT_MODE" == "self-hosted" ]]; then
    docker compose -f docker-compose.self-hosted.yml --env-file .env.self-hosted ps
else
    docker compose -f docker-compose.saas.yml --env-file .env.saas ps
fi

echo ""
echo "📋 View logs:"
if [[ "$DEPLOYMENT_MODE" == "self-hosted" ]]; then
    echo "docker compose -f docker-compose.self-hosted.yml --env-file .env.self-hosted logs -f"
else
    echo "docker compose -f docker-compose.saas.yml --env-file .env.saas logs -f"
fi

echo ""
echo "🛑 Stop services:"
if [[ "$DEPLOYMENT_MODE" == "self-hosted" ]]; then
    echo "docker compose -f docker-compose.self-hosted.yml --env-file .env.self-hosted down"
else
    echo "docker compose -f docker-compose.saas.yml --env-file .env.saas down"
fi
