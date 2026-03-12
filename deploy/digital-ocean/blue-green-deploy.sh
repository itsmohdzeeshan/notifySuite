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
        # Check both liveness and readiness endpoints
        local liveness_ok=false
        local readiness_ok=false
        
        if curl -f -s "http://localhost:$port/api/health/liveness" > /dev/null 2>&1; then
            liveness_ok=true
        fi
        
        if curl -f -s "http://localhost:$port/api/health/readiness" > /dev/null 2>&1; then
            readiness_ok=true
        fi
        
        if [ "$liveness_ok" = true ] && [ "$readiness_ok" = true ]; then
            log "✅ $color environment is healthy (both liveness and readiness)"
            return 0
        elif [ "$liveness_ok" = true ]; then
            log "Attempt $attempt/$max_attempts: $color environment is alive but not ready..."
        else
            log "Attempt $attempt/$max_attempts: $color environment not ready yet..."
        fi
        
        sleep 10
        ((attempt++))
    done
    
    error "❌ $color environment failed health check after $max_attempts attempts"
}

# Function to get current active environment
get_active_environment() {
    local nginx_config_file="/etc/nginx/nginx.conf"
    
    # Check nginx configuration to see which backend is active
    if [ -f "$nginx_config_file" ]; then
        if grep -q "proxy_pass http://backend_blue;" "$nginx_config_file"; then
            echo "blue"
        elif grep -q "proxy_pass http://backend_green;" "$nginx_config_file"; then
            echo "green"
        else
            echo "unknown"
        fi
    else
        # Fallback to container status if nginx config not found
        if docker-compose -f $APP_DIR/docker-compose.blue.yml ps | grep -q "Up"; then
            echo "blue"
        elif docker-compose -f $APP_DIR/docker-compose.green.yml ps | grep -q "Up"; then
            echo "green"
        else
            echo "none"
        fi
    fi
}

# Function to get healthy environment (checks actual health, not just routing)
get_healthy_environment() {
    local blue_healthy=false
    local green_healthy=false
    
    # Check if blue is healthy
    if docker-compose -f $APP_DIR/docker-compose.blue.yml ps | grep -q "Up"; then
        if curl -f -s "http://localhost:3001/api/health/liveness" > /dev/null 2>&1; then
            blue_healthy=true
        fi
    fi
    
    # Check if green is healthy
    if docker-compose -f $APP_DIR/docker-compose.green.yml ps | grep -q "Up"; then
        if curl -f -s "http://localhost:3002/api/health/liveness" > /dev/null 2>&1; then
            green_healthy=true
        fi
    fi
    
    # Return healthy environment
    if [ "$blue_healthy" = true ] && [ "$green_healthy" = true ]; then
        echo "both"
    elif [ "$blue_healthy" = true ]; then
        echo "blue"
    elif [ "$green_healthy" = true ]; then
        echo "green"
    else
        echo "none"
    fi
}

# Function to auto-fix routing if pointing to unhealthy environment
auto_fix_routing() {
    local current_active=$(get_active_environment)
    
    if [ "$current_active" = "blue" ]; then
        # Check if blue is actually healthy
        if ! curl -f -s "http://localhost:3001/api/health/liveness" > /dev/null 2>&1; then
            log "⚠️ BLUE environment is unhealthy, checking GREEN..."
            if curl -f -s "http://localhost:3002/api/health/liveness" > /dev/null 2>&1; then
                log "🔄 Auto-fixing: Switching to healthy GREEN environment..."
                switch_traffic "green"
                return 0
            else
                log "❌ Both environments are unhealthy!"
                return 1
            fi
        fi
    elif [ "$current_active" = "green" ]; then
        # Check if green is actually healthy
        if ! curl -f -s "http://localhost:3002/api/health/liveness" > /dev/null 2>&1; then
            log "⚠️ GREEN environment is unhealthy, checking BLUE..."
            if curl -f -s "http://localhost:3001/api/health/liveness" > /dev/null 2>&1; then
                log "🔄 Auto-fixing: Switching to healthy BLUE environment..."
                switch_traffic "blue"
                return 0
            else
                log "❌ Both environments are unhealthy!"
                return 1
            fi
        fi
    fi
    
    return 0
}

# Function to switch traffic to new environment
switch_traffic() {
    local target_color=$1
    local nginx_config_file="/etc/nginx/nginx.conf"
    local backup_config="$BACKUP_DIR/nginx.conf.backup.$(date +%Y%m%d_%H%M%S)"
    
    log "Switching traffic to $target_color environment..."
    
    # Backup current nginx config
    cp $nginx_config_file $backup_config
    
    # Update nginx upstream configuration
    if [ "$target_color" = "blue" ]; then
        # Switch to blue (port 3001)
        log "Configuring nginx to proxy to BLUE environment (port 3001)..."
        sed -i 's/proxy_pass http:\/\/backend_green;/proxy_pass http:\/\/backend_blue;/g' $nginx_config_file
    else
        # Switch to green (port 3002)
        log "Configuring nginx to proxy to GREEN environment (port 3002)..."
        sed -i 's/proxy_pass http:\/\/backend_blue;/proxy_pass http:\/\/backend_green;/g' $nginx_config_file
    fi
    
    # Test nginx configuration
    if nginx -t; then
        # Stop nginx completely to ensure clean reload
        log "🔄 Stopping nginx for clean reload..."
        systemctl stop nginx
        
        # Start nginx with new configuration
        log "🚀 Starting nginx with new configuration..."
        systemctl start nginx
        
        # Wait for nginx to fully start
        sleep 3
        
        # Verify nginx is running
        if systemctl is-active --quiet nginx; then
            log "✅ Traffic switched to $target_color environment"
        else
            log "❌ Nginx failed to start, reverting..."
            cp $backup_config $nginx_config_file
            systemctl start nginx
            error "Failed to start nginx with new configuration"
        fi
        
        # Wait a moment and verify the switch worked
        log "⏳ Verifying traffic switch..."
        sleep 5
        
        # Test the new environment through nginx
        if curl -f -s "http://localhost/api/health/liveness" > /dev/null 2>&1; then
            log "✅ Traffic switch verified - new environment is responding"
        else
            log "⚠️ Traffic switch verification failed - new environment not responding through nginx"
            # Show current nginx configuration for debugging
            log "🔍 Current nginx configuration:"
            grep "proxy_pass" $nginx_config_file | head -5
        fi
    else
        log "❌ Nginx configuration test failed, reverting..."
        cp $backup_config $nginx_config_file
        systemctl start nginx
        error "Failed to switch traffic due to nginx configuration error"
    fi
}

# Function to deploy to green environment
deploy_green() {
    local image_tag=$1
    
    log "🚀 Deploying to GREEN environment with image tag: $image_tag"
    
    # Set environment variables
    export GREEN_VERSION=$image_tag
    
    # Deploy green environment (using local image)
    docker-compose -f $APP_DIR/docker-compose.green.yml up -d backend-green
    
    # Wait for green to be healthy
    if ! check_health 3002 "green"; then
        log "❌ GREEN environment deployment failed - health check failed"
        docker-compose -f $APP_DIR/docker-compose.green.yml logs backend-green
        error "GREEN environment deployment failed"
    fi
    
    # Additional grace period for full initialization
    log "⏳ Waiting additional 30 seconds for full initialization..."
    sleep 30
    
    # Double-check health before proceeding
    if ! check_health 3002 "green"; then
        log "❌ GREEN environment failed final health check"
        error "GREEN environment not ready for traffic"
    fi
    
    log "✅ GREEN environment deployed successfully"
}

# Function to deploy to blue environment
deploy_blue() {
    local image_tag=$1
    
    log "🚀 Deploying to BLUE environment with image tag: $image_tag"
    
    # Set environment variables
    export BLUE_VERSION=$image_tag
    
    # Deploy blue environment (using local image)
    docker-compose -f $APP_DIR/docker-compose.blue.yml up -d backend-blue
    
    # Wait for blue to be healthy
    if ! check_health 3001 "blue"; then
        log "❌ BLUE environment deployment failed - health check failed"
        docker-compose -f $APP_DIR/docker-compose.blue.yml logs backend-blue
        error "BLUE environment deployment failed"
    fi
    
    # Additional grace period for full initialization
    log "⏳ Waiting additional 30 seconds for full initialization..."
    sleep 30
    
    # Double-check health before proceeding
    if ! check_health 3001 "blue"; then
        log "❌ BLUE environment failed final health check"
        error "BLUE environment not ready for traffic"
    fi
    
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
    
    # Show detailed status before deployment
    local healthy_env=$(get_healthy_environment)
    log "📊 Pre-deployment status:"
    log "  - Nginx routing to: $current_active"
    log "  - Healthy environment: $healthy_env"
    
    if [ "$current_active" = "blue" ]; then
        log "  - BLUE is active (nginx routing to port 3001)"
    elif [ "$current_active" = "green" ]; then
        log "  - GREEN is active (nginx routing to port 3002)"
    else
        log "  - No active environment detected"
    fi
    
    if [ "$healthy_env" = "blue" ]; then
        log "  - BLUE is healthy and ready"
    elif [ "$healthy_env" = "green" ]; then
        log "  - GREEN is healthy and ready"
    elif [ "$healthy_env" = "both" ]; then
        log "  - Both BLUE and GREEN are healthy"
    else
        log "  - No healthy environments detected"
    fi
    
    # Create backup directory
    mkdir -p $BACKUP_DIR
    
    # Ensure nginx is installed and running before deployment
    log "🔧 Ensuring nginx is installed and running..."
    if ! command -v nginx &> /dev/null; then
        log "Installing nginx..."
        apt update
        apt install -y nginx
    fi
    
    # Stop nginx to avoid conflicts
    log "⏸️ Stopping nginx to avoid conflicts..."
    systemctl stop nginx || true
    
    # Copy nginx configuration only if it doesn't exist or is corrupted
    if [ ! -f "/etc/nginx/nginx.conf" ] || ! nginx -t > /dev/null 2>&1; then
        log "📋 Copying nginx configuration template..."
        cp $APP_DIR/deploy/digital-ocean/nginx/nginx.conf /etc/nginx/nginx.conf
        
        # Set initial routing to BLUE (port 3001)
        log "🔧 Setting initial nginx routing to BLUE environment..."
        sed -i 's/proxy_pass http:\/\/backend_green;/proxy_pass http:\/\/backend_blue;/g' /etc/nginx/nginx.conf
    else
        log "📋 Using existing nginx configuration..."
    fi
    
    # Start nginx
    log "🚀 Starting nginx service..."
    systemctl start nginx
    systemctl enable nginx
    sleep 3
    
    # Check nginx status
    log "🔍 Checking nginx status..."
    systemctl status nginx --no-pager
    netstat -tlnp | grep nginx || log "⚠️ Nginx not listening on any ports"
    
    # Find unhealthy environment and deploy to it
    local target_env=""
    local target_port=""
    local other_env=""
    local other_port=""
    
    # Check which environment is unhealthy
    local blue_healthy=false
    local green_healthy=false
    
    if docker-compose -f $APP_DIR/docker-compose.blue.yml ps | grep -q "Up"; then
        if curl -f -s "http://localhost:3001/api/health/liveness" > /dev/null 2>&1; then
            blue_healthy=true
        fi
    fi
    
    if docker-compose -f $APP_DIR/docker-compose.green.yml ps | grep -q "Up"; then
        if curl -f -s "http://localhost:3002/api/health/liveness" > /dev/null 2>&1; then
            green_healthy=true
        fi
    fi
    
    # Determine target environment
    if [ "$blue_healthy" = false ] && [ "$green_healthy" = true ]; then
        # BLUE is unhealthy, deploy to BLUE
        target_env="blue"
        target_port="3001"
        other_env="green"
        other_port="3002"
        log "🎯 BLUE is unhealthy, deploying to BLUE (port $target_port)"
    elif [ "$green_healthy" = false ] && [ "$blue_healthy" = true ]; then
        # GREEN is unhealthy, deploy to GREEN
        target_env="green"
        target_port="3002"
        other_env="blue"
        other_port="3001"
        log "🎯 GREEN is unhealthy, deploying to GREEN (port $target_port)"
    elif [ "$blue_healthy" = false ] && [ "$green_healthy" = false ]; then
        # Both unhealthy, deploy to BLUE by default
        target_env="blue"
        target_port="3001"
        other_env="green"
        other_port="3002"
        log "🎯 Both environments unhealthy, deploying to BLUE (port $target_port)"
    else
        # Both healthy, deploy to the inactive one
        if [ "$current_active" = "blue" ]; then
            target_env="green"
            target_port="3002"
            other_env="blue"
            other_port="3001"
            log "🎯 Both healthy, deploying to GREEN (BLUE is active)"
        else
            target_env="blue"
            target_port="3001"
            other_env="green"
            other_port="3002"
            log "🎯 Both healthy, deploying to BLUE (GREEN is active)"
        fi
    fi
    
    # Deploy to target environment
    if [ "$target_env" = "blue" ]; then
        if deploy_blue $image_tag; then
            log "✅ BLUE deployment successful"
        else
            log "❌ BLUE deployment failed"
            exit 1
        fi
    else
        if deploy_green $image_tag; then
            log "✅ GREEN deployment successful"
        else
            log "❌ GREEN deployment failed"
            exit 1
        fi
    fi
    
    # Verify target is healthy before switching
    log "🔍 Final verification of $target_env environment before traffic switch..."
    if check_health $target_port "$target_env"; then
        log "🔄 Switching traffic to $target_env environment..."
        switch_traffic "$target_env"
        
        # Stop the other environment
        log "Stopping $other_env environment..."
        if [ "$other_env" = "blue" ]; then
            docker-compose -f $APP_DIR/docker-compose.blue.yml stop backend-blue
        else
            docker-compose -f $APP_DIR/docker-compose.green.yml stop backend-green
        fi
    else
        log "❌ $target_env environment failed final health check - keeping $other_env active"
        if [ "$target_env" = "blue" ]; then
            docker-compose -f $APP_DIR/docker-compose.blue.yml stop backend-blue
        else
            docker-compose -f $APP_DIR/docker-compose.green.yml stop backend-green
        fi
        exit 1
    fi
    
    # Auto-fix routing if needed
    log "🔧 Checking for routing issues..."
    auto_fix_routing
    
    # Cleanup
    cleanup
    
    log "🎉 Blue-green deployment completed successfully!"
    
    # Show detailed status after deployment
    local final_active=$(get_active_environment)
    log "📊 Post-deployment status:"
    if [ "$final_active" = "blue" ]; then
        log "  - BLUE is now active (nginx routing to port 3001)"
    elif [ "$final_active" = "green" ]; then
        log "  - GREEN is now active (nginx routing to port 3002)"
    else
        log "  - Active environment: $final_active"
    fi
    
    log "Deployment completed: $current_active → $final_active"
}

# Function to show deployment status
status() {
    log "📊 Deployment Status:"
    echo ""
    
    # Get active environment from nginx config
    local active_env=$(get_active_environment)
    
    # Check blue environment
    local blue_status="STOPPED"
    local blue_health="N/A"
    if docker-compose -f $APP_DIR/docker-compose.blue.yml ps | grep -q "Up"; then
        blue_status="RUNNING"
        if curl -f -s "http://localhost:3001/api/health/liveness" > /dev/null 2>&1; then
            blue_health="HEALTHY"
        else
            blue_health="UNHEALTHY"
        fi
    fi
    
    # Check green environment
    local green_status="STOPPED"
    local green_health="N/A"
    if docker-compose -f $APP_DIR/docker-compose.green.yml ps | grep -q "Up"; then
        green_status="RUNNING"
        if curl -f -s "http://localhost:3002/api/health/liveness" > /dev/null 2>&1; then
            green_health="HEALTHY"
        else
            green_health="UNHEALTHY"
        fi
    fi
    
    # Display blue environment status
    if [ "$blue_status" = "RUNNING" ]; then
        echo -e "${BLUE}BLUE Environment: ${GREEN}RUNNING${NC} (Port 3001)"
        if [ "$blue_health" = "HEALTHY" ]; then
            echo -e "  Health: ${GREEN}HEALTHY${NC}"
        else
            echo -e "  Health: ${RED}UNHEALTHY${NC}"
        fi
    else
        echo -e "${BLUE}BLUE Environment: ${RED}STOPPED${NC}"
    fi
    
    echo ""
    
    # Display green environment status
    if [ "$green_status" = "RUNNING" ]; then
        echo -e "${GREEN}GREEN Environment: ${GREEN}RUNNING${NC} (Port 3002)"
        if [ "$green_health" = "HEALTHY" ]; then
            echo -e "  Health: ${GREEN}HEALTHY${NC}"
        else
            echo -e "  Health: ${RED}UNHEALTHY${NC}"
        fi
    else
        echo -e "${GREEN}GREEN Environment: ${RED}STOPPED${NC}"
    fi
    
    echo ""
    
    # Display active environment with more context
    if [ "$active_env" = "blue" ]; then
        echo -e "Active Environment: ${BLUE}BLUE${NC} (nginx routing to port 3001)"
    elif [ "$active_env" = "green" ]; then
        echo -e "Active Environment: ${GREEN}GREEN${NC} (nginx routing to port 3002)"
    else
        echo -e "Active Environment: ${RED}$active_env${NC}"
    fi
    
    # Show nginx configuration
    local nginx_config_file="/etc/nginx/nginx.conf"
    if [ -f "$nginx_config_file" ]; then
        echo ""
        echo -e "Nginx Configuration:"
        if grep -q "proxy_pass http://backend_blue;" "$nginx_config_file"; then
            echo -e "  Routing to: ${BLUE}backend_blue (port 3001)${NC}"
        elif grep -q "proxy_pass http://backend_green;" "$nginx_config_file"; then
            echo -e "  Routing to: ${GREEN}backend_green (port 3002)${NC}"
        else
            echo -e "  Routing to: ${RED}UNKNOWN${NC}"
        fi
    fi
    
    # Show deployment strategy
    echo ""
    echo -e "Deployment Strategy:"
    echo -e "  ${YELLOW}• Find unhealthy environment${NC}"
    echo -e "  ${YELLOW}• Deploy to it (make it healthy)${NC}"
    echo -e "  ${YELLOW}• Route traffic to newly healthy environment${NC}"
    echo -e "  ${YELLOW}• Stop the other environment${NC}"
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
    "fix-routing")
        log "🔧 Auto-fixing routing issues..."
        if auto_fix_routing; then
            log "✅ Routing fixed successfully"
        else
            error "❌ Failed to fix routing"
        fi
        ;;
    "force-blue")
        log "🔧 Force switching to BLUE environment..."
        switch_traffic "blue"
        log "✅ Forced switch to BLUE completed"
        ;;
    "force-green")
        log "🔧 Force switching to GREEN environment..."
        switch_traffic "green"
        log "✅ Forced switch to GREEN completed"
        ;;
    "check-nginx")
        log "🔍 Checking nginx configuration..."
        local nginx_config_file="/etc/nginx/nginx.conf"
        if [ -f "$nginx_config_file" ]; then
            echo ""
            echo "Current nginx proxy_pass configuration:"
            grep "proxy_pass" $nginx_config_file
            echo ""
            echo "Nginx status:"
            systemctl status nginx --no-pager -l
            echo ""
            echo "Testing endpoints:"
            echo "Port 3001 (BLUE): $(curl -f -s "http://localhost:3001/api/health/liveness" > /dev/null 2>&1 && echo "HEALTHY" || echo "UNHEALTHY")"
            echo "Port 3002 (GREEN): $(curl -f -s "http://localhost:3002/api/health/liveness" > /dev/null 2>&1 && echo "HEALTHY" || echo "UNHEALTHY")"
            echo "Via nginx: $(curl -f -s "http://localhost/api/health/liveness" > /dev/null 2>&1 && echo "HEALTHY" || echo "UNHEALTHY")"
        else
            log "❌ Nginx configuration file not found"
        fi
        ;;
    *)
        echo "Usage: $0 {deploy|rollback|status|switch|cleanup|fix-routing|force-blue|force-green|check-nginx}"
        echo ""
        echo "Commands:"
        echo "  deploy <image_tag>  - Deploy new version using blue-green strategy"
        echo "  rollback           - Rollback to previous environment"
        echo "  status             - Show deployment status"
        echo "  switch <blue|green> - Switch traffic to specific environment"
        echo "  cleanup            - Clean up old images and logs"
        echo "  fix-routing        - Auto-fix routing to healthy environment"
        echo "  force-blue         - Force switch to BLUE environment"
        echo "  force-green        - Force switch to GREEN environment"
        echo "  check-nginx        - Check nginx configuration and endpoints"
        exit 1
        ;;
esac
