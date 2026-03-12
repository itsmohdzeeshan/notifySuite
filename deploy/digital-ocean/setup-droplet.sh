#!/bin/bash

# =============================================================================
# Digital Ocean Droplet Setup Script for NotifySuite
# =============================================================================
# This script sets up a Digital Ocean droplet for NotifySuite deployment
# Run this script as root on a fresh Ubuntu 22.04 LTS droplet
# =============================================================================

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Logging function
log() {
    echo -e "${GREEN}[$(date +'%Y-%m-%d %H:%M:%S')] $1${NC}"
}

warn() {
    echo -e "${YELLOW}[$(date +'%Y-%m-%d %H:%M:%S')] WARNING: $1${NC}"
}

error() {
    echo -e "${RED}[$(date +'%Y-%m-%d %H:%M:%S')] ERROR: $1${NC}"
    exit 1
}

# Check if running as root
if [ "$EUID" -ne 0 ]; then
    error "Please run as root (use sudo)"
fi

log "Starting Digital Ocean droplet setup for NotifySuite..."

# =============================================================================
# System Updates and Basic Packages
# =============================================================================
log "Updating system packages..."
apt update && apt upgrade -y

log "Installing essential packages..."
apt install -y \
    curl \
    wget \
    git \
    unzip \
    htop \
    vim \
    ufw \
    fail2ban \
    logrotate \
    cron \
    ca-certificates \
    gnupg \
    lsb-release

# =============================================================================
# Docker Installation
# =============================================================================
log "Installing Docker..."
if ! command -v docker &> /dev/null; then
    # Remove old Docker packages
    apt remove -y docker docker-engine docker.io containerd runc || true
    
    # Add Docker's official GPG key
    curl -fsSL https://download.docker.com/linux/ubuntu/gpg | gpg --dearmor -o /usr/share/keyrings/docker-archive-keyring.gpg
    
    # Set up stable repository
    echo "deb [arch=$(dpkg --print-architecture) signed-by=/usr/share/keyrings/docker-archive-keyring.gpg] https://download.docker.com/linux/ubuntu $(lsb_release -cs) stable" | tee /etc/apt/sources.list.d/docker.list > /dev/null
    
    # Install Docker
    apt update
    apt install -y docker-ce docker-ce-cli containerd.io docker-compose-plugin
    
    # Start and enable Docker
    systemctl start docker
    systemctl enable docker
    
    log "Docker installed successfully"
else
    log "Docker already installed"
fi

# =============================================================================
# Docker Compose Installation
# =============================================================================
log "Installing Docker Compose..."
if ! command -v docker-compose &> /dev/null; then
    # Install Docker Compose
    curl -L "https://github.com/docker/compose/releases/latest/download/docker-compose-$(uname -s)-$(uname -m)" -o /usr/local/bin/docker-compose
    chmod +x /usr/local/bin/docker-compose
    ln -sf /usr/local/bin/docker-compose /usr/bin/docker-compose
    
    log "Docker Compose installed successfully"
else
    log "Docker Compose already installed"
fi

# =============================================================================
# Create Application User
# =============================================================================
log "Creating application user..."
if ! id "notifysuite" &>/dev/null; then
    useradd -m -s /bin/bash notifysuite
    usermod -aG docker notifysuite
    log "User 'notifysuite' created and added to docker group"
else
    log "User 'notifysuite' already exists"
fi

# =============================================================================
# Create Application Directory
# =============================================================================
log "Setting up application directory..."
APP_DIR="/opt/notifysuite"
mkdir -p $APP_DIR
chown notifysuite:notifysuite $APP_DIR

# Create subdirectories
mkdir -p $APP_DIR/{logs,uploads,backups,nginx/{conf.d,ssl}}
chown -R notifysuite:notifysuite $APP_DIR

# =============================================================================
# Install Nginx
# =============================================================================
log "Installing Nginx..."
apt update
apt install -y nginx

# Create nginx configuration directory
mkdir -p /etc/nginx/sites-available
mkdir -p /etc/nginx/sites-enabled

# Copy nginx configuration
if [ -f "$APP_DIR/deploy/digital-ocean/nginx/nginx.conf" ]; then
    cp $APP_DIR/deploy/digital-ocean/nginx/nginx.conf /etc/nginx/nginx.conf
    log "✅ Nginx configuration copied"
else
    log "⚠️ Nginx configuration not found, using default"
fi

# Enable and start nginx
systemctl enable nginx
systemctl start nginx
systemctl status nginx --no-pager

log "✅ Nginx installed and configured"

# =============================================================================
# Firewall Configuration
# =============================================================================
log "Configuring firewall..."
ufw --force reset
ufw default deny incoming
ufw default allow outgoing

# Allow SSH
ufw allow ssh

# Allow HTTP and HTTPS
ufw allow 80/tcp
ufw allow 443/tcp

# Allow backend port (if needed for direct access)
ufw allow 3000/tcp

# Enable firewall
ufw --force enable

log "Firewall configured successfully"

# =============================================================================
# Fail2Ban Configuration
# =============================================================================
log "Configuring Fail2Ban..."
cat > /etc/fail2ban/jail.local << EOF
[DEFAULT]
bantime = 3600
findtime = 600
maxretry = 3

[sshd]
enabled = true
port = ssh
logpath = /var/log/auth.log
maxretry = 3

[nginx-http-auth]
enabled = true
filter = nginx-http-auth
port = http,https
logpath = /var/log/nginx/error.log

[nginx-limit-req]
enabled = true
filter = nginx-limit-req
port = http,https
logpath = /var/log/nginx/error.log
maxretry = 10
EOF

systemctl restart fail2ban
systemctl enable fail2ban

log "Fail2Ban configured successfully"

# =============================================================================
# Log Rotation Configuration
# =============================================================================
log "Configuring log rotation..."
cat > /etc/logrotate.d/notifysuite << EOF
$APP_DIR/logs/*.log {
    daily
    missingok
    rotate 30
    compress
    delaycompress
    notifempty
    create 644 notifysuite notifysuite
    postrotate
        docker-compose -f $APP_DIR/docker-compose.yml restart nginx > /dev/null 2>&1 || true
    endscript
}
EOF

# =============================================================================
# System Optimization
# =============================================================================
log "Applying system optimizations..."

# Increase file descriptor limits
cat >> /etc/security/limits.conf << EOF
* soft nofile 65536
* hard nofile 65536
root soft nofile 65536
root hard nofile 65536
EOF

# Optimize kernel parameters
cat >> /etc/sysctl.conf << EOF
# Network optimizations
net.core.somaxconn = 65535
net.core.netdev_max_backlog = 5000
net.ipv4.tcp_max_syn_backlog = 65535
net.ipv4.tcp_keepalive_time = 600
net.ipv4.tcp_keepalive_intvl = 60
net.ipv4.tcp_keepalive_probes = 10

# Memory optimizations
vm.swappiness = 10
vm.dirty_ratio = 15
vm.dirty_background_ratio = 5

# File system optimizations
fs.file-max = 2097152
EOF

sysctl -p

# =============================================================================
# Docker Optimizations
# =============================================================================
log "Configuring Docker optimizations..."
mkdir -p /etc/docker
cat > /etc/docker/daemon.json << EOF
{
    "log-driver": "json-file",
    "log-opts": {
        "max-size": "10m",
        "max-file": "3"
    },
    "storage-driver": "overlay2",
    "live-restore": true,
    "userland-proxy": false,
    "experimental": false,
    "metrics-addr": "127.0.0.1:9323",
    "default-address-pools": [
        {
            "base": "172.17.0.0/12",
            "size": 24
        }
    ]
}
EOF

systemctl restart docker

# =============================================================================
# Create Systemd Service for NotifySuite
# =============================================================================
log "Creating systemd service..."
cat > /etc/systemd/system/notifysuite.service << EOF
[Unit]
Description=NotifySuite Application
Requires=docker.service
After=docker.service

[Service]
Type=oneshot
RemainAfterExit=yes
WorkingDirectory=$APP_DIR
ExecStart=/usr/bin/docker-compose up -d
ExecStop=/usr/bin/docker-compose down
TimeoutStartSec=0
User=notifysuite
Group=notifysuite

[Install]
WantedBy=multi-user.target
EOF

systemctl daemon-reload
systemctl enable notifysuite

# =============================================================================
# Create Backup Script
# =============================================================================
log "Creating backup script..."
cat > $APP_DIR/backup.sh << 'EOF'
#!/bin/bash
# NotifySuite Backup Script

APP_DIR="/opt/notifysuite"
BACKUP_DIR="$APP_DIR/backups"
DATE=$(date +%Y%m%d_%H%M%S)

# Create backup directory
mkdir -p $BACKUP_DIR

# Note: Database backups are handled by Digital Ocean managed database
# This script only backs up application files

# Backup uploads
tar -czf $BACKUP_DIR/uploads_backup_$DATE.tar.gz -C $APP_DIR uploads/

# Backup configuration
cp $APP_DIR/.env.production $BACKUP_DIR/env_backup_$DATE

# Clean old backups (keep last 7 days)
find $BACKUP_DIR -name "*.tar.gz" -mtime +7 -delete
find $BACKUP_DIR -name "env_backup_*" -mtime +7 -delete

echo "Backup completed: $DATE"
echo "Note: Database backups are managed by Digital Ocean"
EOF

chmod +x $APP_DIR/backup.sh
chown notifysuite:notifysuite $APP_DIR/backup.sh

# Add backup to crontab
(crontab -u notifysuite -l 2>/dev/null; echo "0 2 * * * $APP_DIR/backup.sh") | crontab -u notifysuite -

# =============================================================================
# Create Health Check Script
# =============================================================================
log "Creating health check script..."
cat > $APP_DIR/health-check.sh << 'EOF'
#!/bin/bash
# NotifySuite Health Check Script

APP_DIR="/opt/notifysuite"
LOG_FILE="$APP_DIR/logs/health-check.log"

# Function to log with timestamp
log() {
    echo "[$(date +'%Y-%m-%d %H:%M:%S')] $1" >> $LOG_FILE
}

# Check if containers are running
if ! docker-compose -f $APP_DIR/docker-compose.yml ps | grep -q "Up"; then
    log "ERROR: Some containers are not running"
    exit 1
fi

# Check backend health
if ! curl -f http://localhost:3000/api/health/liveness > /dev/null 2>&1; then
    log "ERROR: Backend health check failed"
    exit 1
fi

# Note: Database and Redis are managed services
# Health checks for these services are handled by Digital Ocean

log "All health checks passed"
exit 0
EOF

chmod +x $APP_DIR/health-check.sh
chown notifysuite:notifysuite $APP_DIR/health-check.sh

# Add health check to crontab (every 5 minutes)
(crontab -u notifysuite -l 2>/dev/null; echo "*/5 * * * * $APP_DIR/health-check.sh") | crontab -u notifysuite -

# =============================================================================
# Create Management Scripts
# =============================================================================
log "Creating management scripts..."

# Blue-Green deployment script
log "Setting up blue-green deployment script..."
cat > $APP_DIR/blue-green-deploy.sh << 'EOF'
#!/bin/bash

# =============================================================================
# NotifySuite Blue-Green Deployment Script
# =============================================================================
# This script handles zero-downtime deployments using blue-green strategy
# =============================================================================

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Configuration
APP_DIR="/opt/notifysuite"
BACKUP_DIR="$APP_DIR/backups"
LOG_FILE="$APP_DIR/logs/blue-green-deploy.log"

# Logging function
log() {
    echo -e "${GREEN}[$(date +'%Y-%m-%d %H:%M:%S')] $1${NC}" | tee -a $LOG_FILE
}

warn() {
    echo -e "${YELLOW}[$(date +'%Y-%m-%d %H:%M:%S')] WARNING: $1${NC}" | tee -a $LOG_FILE
}

error() {
    echo -e "${RED}[$(date +'%Y-%m-%d %H:%M:%S')] ERROR: $1${NC}" | tee -a $LOG_FILE
    exit 1
}

# Function to check if a service is healthy
check_health() {
    local port=$1
    local color=$2
    local max_attempts=30
    local attempt=1

    log "Checking health of $color environment on port $port..."
    
    while [ $attempt -le $max_attempts ]; do
        if curl -f -s "http://localhost:$port/api/health/liveness" > /dev/null 2>&1; then
            log "✅ $color environment is healthy"
            return 0
        fi
        
        log "Attempt $attempt/$max_attempts: $color environment not ready yet..."
        sleep 10
        ((attempt++))
    done
    
    error "❌ $color environment failed health check after $max_attempts attempts"
}

# Function to get current active environment
get_active_environment() {
    if docker-compose -f $APP_DIR/docker-compose.blue.yml ps | grep -q "Up"; then
        echo "blue"
    elif docker-compose -f $APP_DIR/docker-compose.green.yml ps | grep -q "Up"; then
        echo "green"
    else
        echo "none"
    fi
}

# Function to switch traffic to new environment
switch_traffic() {
    local target_color=$1
    local nginx_config_file="$APP_DIR/nginx/nginx.conf"
    local backup_config="$BACKUP_DIR/nginx.conf.backup.$(date +%Y%m%d_%H%M%S)"
    
    log "Switching traffic to $target_color environment..."
    
    # Backup current nginx config
    cp $nginx_config_file $backup_config
    
    # Update nginx upstream configuration
    if [ "$target_color" = "blue" ]; then
        sed -i 's/upstream backend_active {/upstream backend_active {\n        server backend-blue:3000;/' $nginx_config_file
        sed -i '/server backend-green:3000;/d' $nginx_config_file
    else
        sed -i 's/upstream backend_active {/upstream backend_active {\n        server backend-green:3000;/' $nginx_config_file
        sed -i '/server backend-blue:3000;/d' $nginx_config_file
    fi
    
    # Reload nginx configuration
    docker-compose -f $APP_DIR/docker-compose.blue.yml exec nginx nginx -s reload
    
    log "✅ Traffic switched to $target_color environment"
}

# Function to deploy to green environment
deploy_green() {
    local image_tag=$1
    
    log "🚀 Deploying to GREEN environment with image tag: $image_tag"
    
    # Set environment variables
    export GREEN_VERSION=$image_tag
    
    # Deploy green environment
    docker-compose -f $APP_DIR/docker-compose.green.yml pull backend-green
    docker-compose -f $APP_DIR/docker-compose.green.yml up -d backend-green
    
    # Wait for green to be healthy
    check_health 3002 "green"
    
    log "✅ GREEN environment deployed successfully"
}

# Function to deploy to blue environment
deploy_blue() {
    local image_tag=$1
    
    log "🚀 Deploying to BLUE environment with image tag: $image_tag"
    
    # Set environment variables
    export BLUE_VERSION=$image_tag
    
    # Deploy blue environment
    docker-compose -f $APP_DIR/docker-compose.blue.yml pull backend-blue
    docker-compose -f $APP_DIR/docker-compose.blue.yml up -d backend-blue
    
    # Wait for blue to be healthy
    check_health 3001 "blue"
    
    log "✅ BLUE environment deployed successfully"
}

# Function to rollback deployment
rollback() {
    local current_active=$(get_active_environment)
    
    if [ "$current_active" = "blue" ]; then
        log "🔄 Rolling back to GREEN environment..."
        switch_traffic "green"
    elif [ "$current_active" = "green" ]; then
        log "🔄 Rolling back to BLUE environment..."
        switch_traffic "blue"
    else
        error "No active environment found for rollback"
    fi
}

# Function to cleanup old environments
cleanup() {
    log "🧹 Cleaning up old environments..."
    
    # Remove unused images
    docker image prune -f
    
    # Clean up old logs
    find $APP_DIR/logs -name "*.log" -mtime +7 -delete
    
    log "✅ Cleanup completed"
}

# Main deployment function
deploy() {
    local image_tag=$1
    local current_active=$(get_active_environment)
    
    log "Starting blue-green deployment with image tag: $image_tag"
    log "Current active environment: $current_active"
    
    # Create backup directory
    mkdir -p $BACKUP_DIR
    
    if [ "$current_active" = "blue" ]; then
        # Deploy to green (new environment)
        deploy_green $image_tag
        
        # Switch traffic to green
        switch_traffic "green"
        
        # Stop blue environment
        log "Stopping BLUE environment..."
        docker-compose -f $APP_DIR/docker-compose.blue.yml stop backend-blue
        
    elif [ "$current_active" = "green" ]; then
        # Deploy to blue (new environment)
        deploy_blue $image_tag
        
        # Switch traffic to blue
        switch_traffic "blue"
        
        # Stop green environment
        log "Stopping GREEN environment..."
        docker-compose -f $APP_DIR/docker-compose.green.yml stop backend-green
        
    else
        # No active environment, deploy to blue
        log "No active environment found, deploying to BLUE..."
        deploy_blue $image_tag
        switch_traffic "blue"
    fi
    
    # Cleanup
    cleanup
    
    log "🎉 Blue-green deployment completed successfully!"
    log "Active environment: $(get_active_environment)"
}

# Function to show deployment status
status() {
    log "📊 Deployment Status:"
    echo ""
    
    # Check blue environment
    if docker-compose -f $APP_DIR/docker-compose.blue.yml ps | grep -q "Up"; then
        echo -e "${BLUE}BLUE Environment: ${GREEN}RUNNING${NC} (Port 3001)"
        if curl -f -s "http://localhost:3001/api/health/liveness" > /dev/null 2>&1; then
            echo -e "  Health: ${GREEN}HEALTHY${NC}"
        else
            echo -e "  Health: ${RED}UNHEALTHY${NC}"
        fi
    else
        echo -e "${BLUE}BLUE Environment: ${RED}STOPPED${NC}"
    fi
    
    echo ""
    
    # Check green environment
    if docker-compose -f $APP_DIR/docker-compose.green.yml ps | grep -q "Up"; then
        echo -e "${GREEN}GREEN Environment: ${GREEN}RUNNING${NC} (Port 3002)"
        if curl -f -s "http://localhost:3002/api/health/liveness" > /dev/null 2>&1; then
            echo -e "  Health: ${GREEN}HEALTHY${NC}"
        else
            echo -e "  Health: ${RED}UNHEALTHY${NC}"
        fi
    else
        echo -e "${GREEN}GREEN Environment: ${RED}STOPPED${NC}"
    fi
    
    echo ""
    echo -e "Active Environment: ${YELLOW}$(get_active_environment)${NC}"
}

# Main script logic
case "${1:-deploy}" in
    "deploy")
        if [ -z "$2" ]; then
            error "Image tag required. Usage: $0 deploy <image_tag>"
        fi
        deploy $2
        ;;
    "rollback")
        rollback
        ;;
    "status")
        status
        ;;
    "switch")
        if [ -z "$2" ]; then
            error "Target environment required. Usage: $0 switch <blue|green>"
        fi
        switch_traffic $2
        ;;
    "cleanup")
        cleanup
        ;;
    *)
        echo "Usage: $0 {deploy|rollback|status|switch|cleanup}"
        echo ""
        echo "Commands:"
        echo "  deploy <image_tag>  - Deploy new version using blue-green strategy"
        echo "  rollback           - Rollback to previous environment"
        echo "  status             - Show deployment status"
        echo "  switch <blue|green> - Switch traffic to specific environment"
        echo "  cleanup            - Clean up old images and logs"
        exit 1
        ;;
esac
EOF

chmod +x $APP_DIR/blue-green-deploy.sh
chown notifysuite:notifysuite $APP_DIR/blue-green-deploy.sh

# =============================================================================
# Final Setup
# =============================================================================
log "Finalizing setup..."

# Set proper permissions
chown -R notifysuite:notifysuite $APP_DIR

# Create initial log files
touch $APP_DIR/logs/{app.log,health-check.log}
chown notifysuite:notifysuite $APP_DIR/logs/*.log

log "Digital Ocean droplet setup completed successfully!"
log "Next steps:"
log "1. Copy your application files to $APP_DIR"
log "2. Configure your .env.production file"
log "3. Run: sudo -u notifysuite docker-compose up -d"
log "4. Check logs: sudo -u notifysuite docker-compose logs -f"

echo -e "${GREEN}"
echo "============================================================================="
echo "                    NOTIFYSUITE DROPLET SETUP COMPLETE"
echo "============================================================================="
echo "Application Directory: $APP_DIR"
echo "User: notifysuite"
echo "Docker: Installed and configured"
echo "Firewall: Configured (ports 22, 80, 443, 3000)"
echo "Fail2Ban: Enabled"
echo "Log Rotation: Configured"
echo "Backup: Scheduled (daily at 2 AM)"
echo "Health Checks: Every 5 minutes"
echo "============================================================================="
echo -e "${NC}"
