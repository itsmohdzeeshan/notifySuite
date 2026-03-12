# NotifySuite Deployment Makefile
# Usage: make <target>

.PHONY: help setup deploy rollback status clean

# Default target
help:
	@echo "NotifySuite Deployment Commands:"
	@echo ""
	@echo "Quick Commands:"
	@echo "  setup                 - Setup server and deploy (one command)"
	@echo "  deploy                - Deploy to production"
	@echo "  rollback              - Rollback to previous version"
	@echo "  status                - Check deployment status"
	@echo "  ssl-setup             - Setup SSL certificate"
	@echo ""
	@echo "Maintenance:"
	@echo "  clean                 - Clean up old images"
	@echo "  logs                  - View application logs"
	@echo "  health                - Check health status"
	@echo ""
	@echo "Development:"
	@echo "  dev-setup             - Setup development environment"
	@echo "  test                  - Run tests"
	@echo "  build                 - Build Docker image locally"

# Quick Setup (Server + Deploy)
setup:
	@echo "🚀 Setting up server and deploying..."
	@if [ -z "$(SERVER_IP)" ]; then \
		echo "❌ SERVER_IP is required. Usage: make setup SERVER_IP=your-ip"; \
		exit 1; \
	fi
	@if [ -z "$(SERVER_USER)" ]; then \
		SERVER_USER=root; \
	fi
	@echo "📡 Setting up server..."
	@ssh -o StrictHostKeyChecking=no $(SERVER_USER)@$(SERVER_IP) << 'EOF' || true
		set -e
		echo "📥 Downloading and running setup script..."
		curl -sSL https://raw.githubusercontent.com/$(GITHUB_REPOSITORY)/main/deploy/digital-ocean/setup-droplet.sh | bash
		echo "✅ Server setup completed!"
	EOF
	@echo "🚀 Deploying application..."
	@ssh -o StrictHostKeyChecking=no $(SERVER_USER)@$(SERVER_IP) << 'EOF'
		cd /opt/notifysuite
		echo "📥 Pulling latest code..."
		git pull origin main
		echo "🏗️ Building Docker image..."
		docker build -t notifysuite-backend:latest ./backend
		echo "🔄 Deploying using blue-green strategy..."
		./blue-green-deploy.sh deploy latest
		echo "✅ Setup and deployment completed!"
	EOF

# Server Setup Commands
setup-server:
	@echo "🚀 Setting up Digital Ocean server..."
	@if [ -z "$(SERVER_IP)" ]; then \
		echo "❌ SERVER_IP is required. Usage: make setup-server SERVER_IP=your-ip"; \
		exit 1; \
	fi
	@if [ -z "$(SERVER_USER)" ]; then \
		SERVER_USER=root; \
	fi
	@echo "📡 Connecting to $(SERVER_USER)@$(SERVER_IP)..."
	@ssh -o StrictHostKeyChecking=no $(SERVER_USER)@$(SERVER_IP) << 'EOF' || true
		set -e
		echo "📥 Downloading and running setup script..."
		curl -sSL https://raw.githubusercontent.com/$(GITHUB_REPOSITORY)/main/deploy/digital-ocean/setup-droplet.sh | bash
		echo "✅ Server setup completed!"
	EOF

verify-server:
	@echo "🔍 Verifying server setup..."
	@if [ -z "$(SERVER_IP)" ]; then \
		echo "❌ SERVER_IP is required. Usage: make verify-server SERVER_IP=your-ip"; \
		exit 1; \
	fi
	@if [ -z "$(SERVER_USER)" ]; then \
		SERVER_USER=root; \
	fi
	@ssh -o StrictHostKeyChecking=no $(SERVER_USER)@$(SERVER_IP) << 'EOF'
		echo "🔍 Checking Docker installation..."
		docker --version
		docker-compose --version
		echo ""
		echo "🔍 Checking application directory..."
		ls -la /opt/notifysuite/
		echo ""
		echo "🔍 Checking deployment script..."
		cd /opt/notifysuite
		./blue-green-deploy.sh status
		echo "✅ Server verification completed!"
	EOF

update-server:
	@echo "🔄 Updating server configuration..."
	@if [ -z "$(SERVER_IP)" ]; then \
		echo "❌ SERVER_IP is required. Usage: make update-server SERVER_IP=your-ip"; \
		exit 1; \
	fi
	@if [ -z "$(SERVER_USER)" ]; then \
		SERVER_USER=root; \
	fi
	@ssh -o StrictHostKeyChecking=no $(SERVER_USER)@$(SERVER_IP) << 'EOF'
		cd /opt/notifysuite
		echo "📥 Pulling latest code..."
		git pull origin main
		echo "🔧 Updating deployment scripts..."
		chmod +x blue-green-deploy.sh
		echo "✅ Server updated!"
	EOF

# Deployment Commands
deploy:
	@echo "🚀 Deploying to production..."
	@if [ -z "$(SERVER_IP)" ]; then \
		echo "❌ SERVER_IP is required. Usage: make deploy SERVER_IP=your-ip"; \
		exit 1; \
	fi
	@if [ -z "$(SERVER_USER)" ]; then \
		SERVER_USER=root; \
	fi
	@if [ -z "$(VERSION)" ]; then \
		VERSION=latest; \
	fi
	@ssh -o StrictHostKeyChecking=no $(SERVER_USER)@$(SERVER_IP) << 'EOF'
		cd /opt/notifysuite
		echo "📥 Pulling latest code..."
		git pull origin main
		echo "🏗️ Building Docker image..."
		docker build -t notifysuite-backend:$(VERSION) ./backend
		echo "🔄 Deploying using blue-green strategy..."
		./blue-green-deploy.sh deploy $(VERSION)
		echo "✅ Deployment completed!"
	EOF

rollback:
	@echo "🔄 Rolling back deployment..."
	@if [ -z "$(SERVER_IP)" ]; then \
		echo "❌ SERVER_IP is required. Usage: make rollback SERVER_IP=your-ip"; \
		exit 1; \
	fi
	@if [ -z "$(SERVER_USER)" ]; then \
		SERVER_USER=root; \
	fi
	@ssh -o StrictHostKeyChecking=no $(SERVER_USER)@$(SERVER_IP) << 'EOF'
		cd /opt/notifysuite
		./blue-green-deploy.sh rollback
		echo "✅ Rollback completed!"
	EOF

status:
	@echo "📊 Checking deployment status..."
	@if [ -z "$(SERVER_IP)" ]; then \
		echo "❌ SERVER_IP is required. Usage: make status SERVER_IP=your-ip"; \
		exit 1; \
	fi
	@if [ -z "$(SERVER_USER)" ]; then \
		SERVER_USER=root; \
	fi
	@ssh -o StrictHostKeyChecking=no $(SERVER_USER)@$(SERVER_IP) << 'EOF'
		cd /opt/notifysuite
		./blue-green-deploy.sh status
	EOF

# Maintenance Commands
clean:
	@echo "🧹 Cleaning up old images..."
	@if [ -z "$(SERVER_IP)" ]; then \
		echo "❌ SERVER_IP is required. Usage: make clean SERVER_IP=your-ip"; \
		exit 1; \
	fi
	@if [ -z "$(SERVER_USER)" ]; then \
		SERVER_USER=root; \
	fi
	@ssh -o StrictHostKeyChecking=no $(SERVER_USER)@$(SERVER_IP) << 'EOF'
		cd /opt/notifysuite
		./blue-green-deploy.sh cleanup
		docker image prune -f
		echo "✅ Cleanup completed!"
	EOF

logs:
	@echo "📋 Viewing application logs..."
	@if [ -z "$(SERVER_IP)" ]; then \
		echo "❌ SERVER_IP is required. Usage: make logs SERVER_IP=your-ip"; \
		exit 1; \
	fi
	@if [ -z "$(SERVER_USER)" ]; then \
		SERVER_USER=root; \
	fi
	@ssh -o StrictHostKeyChecking=no $(SERVER_USER)@$(SERVER_IP) << 'EOF'
		cd /opt/notifysuite
		docker-compose -f docker-compose.blue.yml logs -f backend-blue
	EOF

health:
	@echo "🏥 Checking health status..."
	@if [ -z "$(SERVER_IP)" ]; then \
		echo "❌ SERVER_IP is required. Usage: make health SERVER_IP=your-ip"; \
		exit 1; \
	fi
	@if [ -z "$(SERVER_USER)" ]; then \
		SERVER_USER=root; \
	fi
	@ssh -o StrictHostKeyChecking=no $(SERVER_USER)@$(SERVER_IP) << 'EOF'
		cd /opt/notifysuite
		curl -f http://localhost:3000/api/health/liveness || echo "❌ Health check failed"
		curl -f http://localhost:3001/api/health/liveness || echo "❌ Blue environment health check failed"
		curl -f http://localhost:3002/api/health/liveness || echo "❌ Green environment health check failed"
	EOF

# SSL Setup
ssl-setup:
	@echo "🔐 Setting up SSL certificate..."
	@if [ -z "$(DOMAIN)" ]; then \
		echo "❌ DOMAIN is required. Usage: make ssl-setup DOMAIN=api.yourdomain.com EMAIL=your@email.com SERVER_IP=your-ip"; \
		exit 1; \
	fi
	@if [ -z "$(EMAIL)" ]; then \
		echo "❌ EMAIL is required. Usage: make ssl-setup DOMAIN=api.yourdomain.com EMAIL=your@email.com SERVER_IP=your-ip"; \
		exit 1; \
	fi
	@if [ -z "$(SERVER_IP)" ]; then \
		echo "❌ SERVER_IP is required. Usage: make ssl-setup DOMAIN=api.yourdomain.com EMAIL=your@email.com SERVER_IP=your-ip"; \
		exit 1; \
	fi
	@if [ -z "$(SERVER_USER)" ]; then \
		SERVER_USER=root; \
	fi
	@echo "📡 Setting up SSL on server..."
	@ssh -o StrictHostKeyChecking=no $(SERVER_USER)@$(SERVER_IP) << 'EOF'
		cd /opt/notifysuite
		export DOMAIN="$(DOMAIN)"
		export EMAIL="$(EMAIL)"
		sudo ./setup-ssl.sh
		echo "✅ SSL setup completed!"
	EOF

# Development Commands
dev-setup:
	@echo "🛠️ Setting up development environment..."
	@docker-compose -f deploy/dev/docker-compose.dev.yml up -d
	@echo "✅ Development environment ready!"

test:
	@echo "🧪 Running tests..."
	@cd backend && npm test
	@echo "✅ Tests completed!"

build:
	@echo "🏗️ Building Docker image locally..."
	@docker build -t notifysuite-backend:local ./backend
	@echo "✅ Build completed!"

# GitHub Actions Integration
github-setup:
	@echo "🚀 Triggering GitHub Actions setup..."
	@gh workflow run setup-server.yml --field server_ip=$(SERVER_IP) --field server_user=$(SERVER_USER) --field setup_type=full
	@echo "✅ GitHub Actions setup triggered!"

github-deploy:
	@echo "🚀 Triggering GitHub Actions deployment..."
	@gh workflow run deploy-backend.yml
	@echo "✅ GitHub Actions deployment triggered!"

# Environment Variables
GITHUB_REPOSITORY ?= your-username/notifysuite
SERVER_IP ?= 
SERVER_USER ?= root
VERSION ?= latest
