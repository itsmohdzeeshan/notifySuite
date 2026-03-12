#!/bin/bash

# SSL Setup Script for NotifySuite
# This script sets up SSL certificates using Let's Encrypt

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Configuration
DOMAIN="${DOMAIN:-}"
EMAIL="${EMAIL:-}"
NGINX_CONFIG="/etc/nginx/nginx.conf"
SSL_DIR="/etc/letsencrypt"
WEBROOT="/var/www/html"

# Logging function
log() {
    echo -e "${BLUE}[$(date +'%Y-%m-%d %H:%M:%S')]${NC} $1"
}

error() {
    echo -e "${RED}[ERROR]${NC} $1" >&2
    exit 1
}

# Check if running as root
if [ "$EUID" -ne 0 ]; then
    error "Please run as root (use sudo)"
fi

# Check required parameters
if [ -z "$DOMAIN" ]; then
    error "DOMAIN environment variable is required"
fi

if [ -z "$EMAIL" ]; then
    error "EMAIL environment variable is required"
fi

# Clean domain name (remove https:// or http:// prefix)
DOMAIN=$(echo "$DOMAIN" | sed 's|^https\?://||' | sed 's|/$||')

log "🔐 Setting up SSL for domain: $DOMAIN"
log "📧 Email for Let's Encrypt: $EMAIL"

# Update system
log "📦 Updating system packages..."
apt update

# Install certbot and nginx plugin
log "🔧 Installing certbot and nginx plugin..."
apt install -y certbot python3-certbot-nginx

# Create webroot directory and challenge directory
log "📁 Creating webroot directory..."
mkdir -p $WEBROOT/.well-known/acme-challenge
chown -R www-data:www-data $WEBROOT
chmod -R 755 $WEBROOT

# Create a test file to verify the directory is accessible
log "🧪 Creating test file for challenge directory..."
echo "test" > $WEBROOT/.well-known/acme-challenge/test
chown www-data:www-data $WEBROOT/.well-known/acme-challenge/test

# Create nginx configuration for Let's Encrypt challenge
log "📝 Creating nginx configuration for Let's Encrypt challenge..."
cat > /etc/nginx/sites-available/letsencrypt-challenge << EOF
server {
    listen 80;
    server_name $DOMAIN;
    
    # Let's Encrypt challenge location
    location /.well-known/acme-challenge/ {
        root $WEBROOT;
        try_files \$uri =404;
    }
    
    # All other requests go to your backend
    location / {
        proxy_pass http://127.0.0.1:3002;
        proxy_http_version 1.1;
        proxy_set_header Upgrade \$http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
        proxy_cache_bypass \$http_upgrade;
    }
}
EOF

# Enable the challenge configuration
log "🔗 Enabling Let's Encrypt challenge configuration..."
ln -sf /etc/nginx/sites-available/letsencrypt-challenge /etc/nginx/sites-enabled/
rm -f /etc/nginx/sites-enabled/default

# Test nginx configuration
log "🔍 Testing nginx configuration..."
nginx -t

# Start nginx with challenge configuration
log "🚀 Starting nginx with challenge configuration..."
systemctl start nginx
systemctl enable nginx

# Wait a moment for nginx to start
sleep 3

# Test if the challenge path is accessible
log "🧪 Testing challenge path accessibility..."
if curl -f http://$DOMAIN/.well-known/acme-challenge/test; then
    log "✅ Challenge path is accessible"
else
    log "❌ Challenge path not accessible, checking nginx configuration..."
    nginx -t
    systemctl status nginx
    log "⚠️ Continuing with certificate generation..."
fi

# Generate SSL certificate
log "🔑 Generating SSL certificate..."
if certbot certonly \
    --webroot \
    --webroot-path=$WEBROOT \
    --email $EMAIL \
    --agree-tos \
    --no-eff-email \
    --domains $DOMAIN \
    --non-interactive; then
    log "✅ SSL certificate generated successfully using webroot method"
else
    log "⚠️ Webroot method failed, trying standalone method..."
    systemctl stop nginx
    if certbot certonly \
        --standalone \
        --email $EMAIL \
        --agree-tos \
        --no-eff-email \
        --domains $DOMAIN \
        --non-interactive; then
        log "✅ SSL certificate generated successfully using standalone method"
    else
        error "Failed to generate SSL certificate using both webroot and standalone methods"
    fi
    systemctl start nginx
fi

# Check if certificate was generated successfully
if [ ! -f "$SSL_DIR/live/$DOMAIN/fullchain.pem" ]; then
    error "Failed to generate SSL certificate"
fi

log "✅ SSL certificate generated successfully!"

# Create nginx SSL configuration
log "📝 Creating nginx SSL configuration..."
cat > /etc/nginx/sites-available/notifysuite-ssl << EOF
# Redirect HTTP to HTTPS
server {
    listen 80;
    server_name $DOMAIN;
    
    # Let's Encrypt challenge location
    location /.well-known/acme-challenge/ {
        root $WEBROOT;
    }
    
    # Redirect all other traffic to HTTPS
    location / {
        return 301 https://\$server_name\$request_uri;
    }
}

# HTTPS server block
server {
    listen 443 ssl http2;
    server_name $DOMAIN;

    # SSL Configuration
    ssl_certificate $SSL_DIR/live/$DOMAIN/fullchain.pem;
    ssl_certificate_key $SSL_DIR/live/$DOMAIN/privkey.pem;
    
    # SSL Security Settings
    ssl_protocols TLSv1.2 TLSv1.3;
    ssl_ciphers ECDHE-RSA-AES256-GCM-SHA512:DHE-RSA-AES256-GCM-SHA512:ECDHE-RSA-AES256-GCM-SHA384:DHE-RSA-AES256-GCM-SHA384:ECDHE-RSA-AES256-SHA384;
    ssl_prefer_server_ciphers off;
    ssl_session_cache shared:SSL:10m;
    ssl_session_timeout 10m;
    ssl_stapling on;
    ssl_stapling_verify on;
    
    # Security Headers
    add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;
    add_header X-Frame-Options "SAMEORIGIN" always;
    add_header X-Content-Type-Options "nosniff" always;
    add_header X-XSS-Protection "1; mode=block" always;
    add_header Referrer-Policy "no-referrer-when-downgrade" always;
    add_header Content-Security-Policy "default-src 'self' http: https: data: blob: 'unsafe-inline'" always;

    # Rate limiting
    limit_req_zone \$binary_remote_addr zone=api:10m rate=10r/s;
    limit_req_zone \$binary_remote_addr zone=login:10m rate=5r/m;

    # Upstream servers for blue-green deployment
    upstream backend_blue {
        server 127.0.0.1:3001;
    }

    upstream backend_green {
        server 127.0.0.1:3002;
    }

    # Health check endpoint
    location /health {
        access_log off;
        return 200 "healthy\n";
        add_header Content-Type text/plain;
    }

    # API routes with rate limiting
    location /api/ {
        limit_req zone=api burst=20 nodelay;
        
        proxy_pass http://backend_blue;
        proxy_http_version 1.1;
        proxy_set_header Upgrade \$http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
        proxy_cache_bypass \$http_upgrade;
        
        # Timeouts
        proxy_connect_timeout 60s;
        proxy_send_timeout 60s;
        proxy_read_timeout 60s;
    }

    # Auth routes with stricter rate limiting
    location /api/auth/ {
        limit_req zone=login burst=10 nodelay;
        
        proxy_pass http://backend_blue;
        proxy_http_version 1.1;
        proxy_set_header Upgrade \$http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
        proxy_cache_bypass \$http_upgrade;
    }

    # WebSocket support
    location /socket.io/ {
        proxy_pass http://backend_blue;
        proxy_http_version 1.1;
        proxy_set_header Upgrade \$http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
    }

    # Static files
    location /static/ {
        alias /opt/notifysuite/backend/public/;
        expires 1y;
        add_header Cache-Control "public, immutable";
    }

    # Default location
    location / {
        proxy_pass http://backend_blue;
        proxy_http_version 1.1;
        proxy_set_header Upgrade \$http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
        proxy_cache_bypass \$http_upgrade;
    }
}
EOF

# Enable the SSL site
log "🔗 Enabling SSL site configuration..."
ln -sf /etc/nginx/sites-available/notifysuite-ssl /etc/nginx/sites-enabled/

# Remove default nginx site
if [ -f "/etc/nginx/sites-enabled/default" ]; then
    rm /etc/nginx/sites-enabled/default
fi

# Test nginx configuration
log "🔍 Testing nginx configuration..."
nginx -t

# Start nginx
log "🚀 Starting nginx with SSL configuration..."
systemctl start nginx
systemctl enable nginx

# Wait for nginx to start
sleep 3

# Check if nginx is listening on both ports
log "🔍 Checking nginx port binding..."
if netstat -tlnp | grep -q ":80.*nginx"; then
    log "✅ Nginx listening on port 80"
else
    log "⚠️ Nginx not listening on port 80"
fi

if netstat -tlnp | grep -q ":443.*nginx"; then
    log "✅ Nginx listening on port 443"
else
    log "⚠️ Nginx not listening on port 443"
fi

# Set up automatic renewal
log "⏰ Setting up automatic SSL renewal..."
cat > /etc/cron.d/certbot-renew << EOF
# Renew Let's Encrypt certificates twice daily using webroot method
0 12 * * * root certbot renew --webroot --webroot-path=$WEBROOT --quiet --post-hook "systemctl reload nginx"
0 0 * * * root certbot renew --webroot --webroot-path=$WEBROOT --quiet --post-hook "systemctl reload nginx"
EOF

# Test certificate renewal
log "🧪 Testing certificate renewal..."
certbot renew --webroot --webroot-path=$WEBROOT --dry-run

log "✅ SSL setup completed successfully!"
log "🌐 Your site is now available at: https://$DOMAIN"
log "🔄 SSL certificates will auto-renew twice daily"

# Show certificate info
log "📋 Certificate information:"
certbot certificates

echo ""
echo -e "${GREEN}🎉 SSL Setup Complete!${NC}"
echo -e "Your NotifySuite backend is now available at: ${BLUE}https://$DOMAIN${NC}"
echo -e "SSL certificates will automatically renew every 12 hours"
