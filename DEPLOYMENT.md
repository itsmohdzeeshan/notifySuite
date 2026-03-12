# NotifySuite Deployment Guide

Complete guide for deploying NotifySuite in various environments, from development to production.

## Table of Contents

- [Overview](#overview)
- [Prerequisites](#prerequisites)
- [Deployment Options](#deployment-options)
- [Environment Setup](#environment-setup)
- [Self-Hosted Deployment](#self-hosted-deployment)
- [SaaS Deployment](#saas-deployment)
- [Production Deployment](#production-deployment)
- [Database Setup](#database-setup)
- [Redis Configuration](#redis-configuration)
- [Nginx Configuration](#nginx-configuration)
- [SSL/TLS Setup](#ssltls-setup)
- [Monitoring & Health Checks](#monitoring--health-checks)
- [Backup & Recovery](#backup--recovery)
- [Scaling Considerations](#scaling-considerations)
- [Troubleshooting](#troubleshooting)
- [Rollback Procedures](#rollback-procedures)

## Overview

NotifySuite can be deployed in multiple ways:

1. **Self-Hosted**: Single-user deployment with full feature access
2. **SaaS**: Multi-tenant cloud deployment with billing integration
3. **Development**: Local development environment

This guide covers all deployment scenarios with step-by-step instructions.

## Prerequisites

### Required Software

- **Docker**: 20.10 or higher
- **Docker Compose**: 2.0 or higher
- **Node.js**: 16+ (for manual deployment)
- **PostgreSQL**: 12+ (or use Docker)
- **Redis**: 6+ (or use Docker)
- **Nginx**: 1.18+ (for production)
- **SSL Certificate**: Let's Encrypt or commercial certificate

### System Requirements

**Minimum (Self-Hosted)**:
- CPU: 2 cores
- RAM: 4GB
- Storage: 20GB
- Network: 10 Mbps

**Recommended (Production)**:
- CPU: 4+ cores
- RAM: 8GB+
- Storage: 100GB+ SSD
- Network: 100 Mbps+

### Required Services

- PostgreSQL database
- Redis cache
- SMTP server (for emails)
- Firebase project (for FCM)
- Domain name (for production)

## Deployment Options

### Option 1: Docker Compose (Recommended)

Easiest deployment method using Docker Compose:

- **Self-Hosted**: `docker-compose.self-hosted.yml`
- **SaaS**: `docker-compose.saas.yml` (if available)
- **Development**: `deploy/dev/docker-compose.dev.yml`

### Option 2: Manual Deployment

Deploy services individually without Docker:

- Backend: NestJS application with PM2
- Frontend: Static files with Nginx
- Database: PostgreSQL on separate server
- Cache: Redis on separate server

### Option 3: Cloud Deployment

Deploy to cloud platforms:

- **AWS**: ECS/EC2 + RDS + ElastiCache
- **Google Cloud**: Cloud Run + Cloud SQL + Memorystore
- **Azure**: App Service + Azure Database + Redis Cache
- **Digital Ocean**: Droplets + Managed Database + Managed Redis

## Environment Setup

### 1. Clone Repository

```bash
git clone <repository-url>
cd notifysuite
```

### 2. Create Environment File

Copy the appropriate example file:

```bash
# For self-hosted
cp example.env.development .env.self-hosted

# For SaaS
cp example.env.development .env.saas

# For production
cp example.env.development .env.production
```

### 3. Configure Environment Variables

Edit the `.env` file with your configuration. Key variables:

```env
# Application
NODE_ENV=production
DEPLOYMENT_MODE=self-hosted  # or 'saas'
PORT=3000

# Database
DB_HOST=localhost
DB_PORT=5432
DB_USERNAME=postgres
DB_PASSWORD=your-secure-password
DB_NAME=notifysuite

# Redis
REDIS_HOST=localhost
REDIS_PORT=6379
REDIS_PASSWORD=your-redis-password

# JWT
JWT_SECRET=your-strong-jwt-secret-min-32-chars

# Firebase
FIREBASE_PROJECT_ID=your-project-id
FIREBASE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\n...\n-----END PRIVATE KEY-----\n"
FIREBASE_CLIENT_EMAIL=firebase-adminsdk@your-project.iam.gserviceaccount.com

# Frontend
VITE_API_URL=https://api.yourdomain.com/api
VITE_SITE_URL=https://yourdomain.com
VITE_DEPLOYMENT_MODE=self-hosted

# CORS
CORS_ORIGINS=https://yourdomain.com,https://www.yourdomain.com
```

See [ENV_VARIABLES.md](./ENV_VARIABLES.md) for complete variable reference.

### 4. Generate Secrets

Generate secure secrets:

```bash
# JWT Secret (512 bits)
openssl rand -base64 64

# Database Password
openssl rand -base64 32

# Redis Password
openssl rand -base64 24
```

## Self-Hosted Deployment

### Docker Compose Deployment

1. **Start services**:
   ```bash
   docker-compose -f docker-compose.self-hosted.yml up -d
   ```

2. **Run migrations**:
   ```bash
   docker-compose -f docker-compose.self-hosted.yml exec backend npm run migration:run
   ```

3. **Seed initial data** (optional):
   ```bash
   docker-compose -f docker-compose.self-hosted.yml exec backend npm run seed-data
   ```

4. **Verify deployment**:
   ```bash
   # Check services
   docker-compose -f docker-compose.self-hosted.yml ps
   
   # Check logs
   docker-compose -f docker-compose.self-hosted.yml logs -f
   
   # Health check
   curl http://localhost:3001/api/health
   ```

5. **Access application**:
   - Frontend: http://localhost:3000
   - Backend API: http://localhost:3001/api
   - Swagger Docs: http://localhost:3001/api/docs

### Manual Deployment

1. **Set up PostgreSQL**:
   ```bash
   # Install PostgreSQL
   sudo apt-get install postgresql-15
   
   # Create database
   sudo -u postgres psql
   CREATE DATABASE notifysuite;
   CREATE USER notifysuite WITH PASSWORD 'your-password';
   GRANT ALL PRIVILEGES ON DATABASE notifysuite TO notifysuite;
   ```

2. **Set up Redis**:
   ```bash
   # Install Redis
   sudo apt-get install redis-server
   
   # Configure Redis
   sudo nano /etc/redis/redis.conf
   # Set: requirepass your-redis-password
   # Set: maxmemory 256mb
   # Set: maxmemory-policy allkeys-lru
   
   # Restart Redis
   sudo systemctl restart redis
   ```

3. **Deploy Backend**:
   ```bash
   cd backend
   npm install
   npm run build
   
   # Run migrations
   npm run migration:run
   
   # Start with PM2
   pm2 start dist/main.js --name notifysuite-backend
   pm2 save
   ```

4. **Deploy Frontend**:
   ```bash
   cd frontend
   npm install
   npm run build
   
   # Serve with Nginx (see Nginx Configuration section)
   ```

## SaaS Deployment

SaaS deployment requires additional configuration for multi-tenancy and billing.

### Additional Environment Variables

```env
# Billing
STRIPE_SECRET_KEY=sk_live_...
STRIPE_WEBHOOK_SECRET=whsec_...
STRIPE_PUBLISHABLE_KEY=pk_live_...

# Multi-tenancy
TENANT_ISOLATION_ENABLED=true
MULTI_USER_ENABLED=true
```

### Deployment Steps

1. **Configure billing provider** (Stripe, Razorpay, etc.)
2. **Set up webhook endpoints** for payment events
3. **Configure tenant isolation** in database
4. **Deploy with SaaS mode**:
   ```bash
   docker-compose -f docker-compose.saas.yml up -d
   ```

## Production Deployment

### Production Checklist

- [ ] Use strong passwords and secrets
- [ ] Enable SSL/TLS
- [ ] Configure firewall rules
- [ ] Set up monitoring and alerts
- [ ] Configure backups
- [ ] Enable rate limiting
- [ ] Set up log rotation
- [ ] Configure CORS properly
- [ ] Use production database
- [ ] Enable Redis persistence
- [ ] Set resource limits
- [ ] Configure health checks

### Security Hardening

1. **Change default passwords**
2. **Use environment-specific secrets**
3. **Enable firewall**:
   ```bash
   sudo ufw allow 22/tcp
   sudo ufw allow 80/tcp
   sudo ufw allow 443/tcp
   sudo ufw enable
   ```

4. **Disable unnecessary services**
5. **Keep software updated**
6. **Use non-root user for services**
7. **Enable audit logging**

### Resource Limits

Configure resource limits in Docker Compose:

```yaml
deploy:
  resources:
    limits:
      memory: 2G
      cpus: '1.0'
    reservations:
      memory: 1G
      cpus: '0.5'
```

## Database Setup

### Initial Setup

1. **Create database**:
   ```sql
   CREATE DATABASE notifysuite;
   ```

2. **Run migrations**:
   ```bash
   cd backend
   npm run migration:run
   ```

3. **Seed data** (optional):
   ```bash
   npm run seed-data
   ```

### Database Configuration

**PostgreSQL Settings** (for production):

```conf
# postgresql.conf
max_connections = 200
shared_buffers = 256MB
effective_cache_size = 1GB
maintenance_work_mem = 64MB
checkpoint_completion_target = 0.9
wal_buffers = 16MB
default_statistics_target = 100
random_page_cost = 1.1
effective_io_concurrency = 200
work_mem = 4MB
min_wal_size = 1GB
max_wal_size = 4GB
```

### Backup Strategy

1. **Automated backups**:
   ```bash
   # Daily backup script
   pg_dump -U postgres notifysuite > backup_$(date +%Y%m%d).sql
   ```

2. **Backup retention**: Keep 30 days of daily backups
3. **Test restore**: Regularly test backup restoration
4. **Off-site backup**: Store backups in separate location

## Redis Configuration

### Production Configuration

```conf
# redis.conf
maxmemory 512mb
maxmemory-policy allkeys-lru
appendonly yes
appendfsync everysec
save 900 1
save 300 10
save 60 10000
```

### Redis Persistence

- **AOF (Append Only File)**: Recommended for durability
- **RDB snapshots**: For point-in-time recovery
- **Both**: Maximum data safety

## Nginx Configuration

### Basic Configuration

```nginx
# /etc/nginx/sites-available/notifysuite
server {
    listen 80;
    server_name yourdomain.com www.yourdomain.com;
    
    # Redirect to HTTPS
    return 301 https://$server_name$request_uri;
}

server {
    listen 443 ssl http2;
    server_name yourdomain.com www.yourdomain.com;
    
    ssl_certificate /etc/letsencrypt/live/yourdomain.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/yourdomain.com/privkey.pem;
    
    # Frontend
    location / {
        root /var/www/notifysuite/frontend/dist;
        try_files $uri $uri/ /index.html;
    }
    
    # Backend API
    location /api {
        proxy_pass http://localhost:3001;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
    }
    
    # Static files
    location /static {
        alias /var/www/notifysuite/frontend/public;
        expires 1y;
        add_header Cache-Control "public, immutable";
    }
}
```

### Enable Configuration

```bash
sudo ln -s /etc/nginx/sites-available/notifysuite /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl reload nginx
```

## SSL/TLS Setup

### Let's Encrypt (Free)

1. **Install Certbot**:
   ```bash
   sudo apt-get install certbot python3-certbot-nginx
   ```

2. **Obtain certificate**:
   ```bash
   sudo certbot --nginx -d yourdomain.com -d www.yourdomain.com
   ```

3. **Auto-renewal**:
   ```bash
   sudo certbot renew --dry-run
   ```

### Commercial Certificate

1. **Purchase certificate** from CA
2. **Install certificate**:
   ```bash
   sudo cp certificate.crt /etc/ssl/certs/
   sudo cp private.key /etc/ssl/private/
   ```

3. **Update Nginx configuration** with certificate paths

## Monitoring & Health Checks

### Health Check Endpoints

- **Backend**: `GET /api/health`
- **Liveness**: `GET /api/health/liveness`
- **Readiness**: `GET /api/health/readiness`

### Monitoring Tools

1. **Application Monitoring**:
   - Winston logs: `backend/logs/`
   - Health check endpoints
   - Queue monitoring: `npm run test:monitor`

2. **System Monitoring**:
   - **Prometheus**: Metrics collection
   - **Grafana**: Visualization
   - **Uptime monitoring**: Pingdom, UptimeRobot

3. **Log Management**:
   - **ELK Stack**: Elasticsearch, Logstash, Kibana
   - **Loki**: Log aggregation
   - **CloudWatch**: AWS logging

### Alerting

Set up alerts for:
- Service downtime
- High error rates
- Database connection issues
- Redis connection issues
- Disk space usage
- Memory usage
- CPU usage

## Backup & Recovery

### Database Backups

1. **Automated daily backup**:
   ```bash
   # Backup script
   #!/bin/bash
   DATE=$(date +%Y%m%d_%H%M%S)
   pg_dump -U postgres notifysuite > /backups/notifysuite_$DATE.sql
   # Keep last 30 days
   find /backups -name "notifysuite_*.sql" -mtime +30 -delete
   ```

2. **Backup to cloud**: Upload to S3, Google Cloud Storage, etc.

### Redis Backups

Redis backups are handled via AOF and RDB files. Ensure these are backed up regularly.

### Recovery Procedures

1. **Database recovery**:
   ```bash
   # Stop application
   # Restore database
   psql -U postgres notifysuite < backup_file.sql
   # Start application
   ```

2. **Full system recovery**:
   - Restore database
   - Restore Redis data
   - Restore application files
   - Verify configuration
   - Test functionality

## Scaling Considerations

### Horizontal Scaling

1. **Load Balancer**: Use Nginx or cloud load balancer
2. **Multiple Backend Instances**: Run multiple backend containers
3. **Session Management**: Use Redis for shared sessions
4. **Database Replication**: Master-slave setup for read scaling

### Vertical Scaling

1. **Increase Resources**: More CPU, RAM, storage
2. **Database Optimization**: Tune PostgreSQL settings
3. **Redis Optimization**: Increase memory, optimize policies
4. **Application Optimization**: Code optimization, caching

### Queue Scaling

- **Multiple Queue Workers**: Scale Bull Queue workers
- **Separate Queues**: Per-tenant or per-job-type queues
- **Priority Queues**: High-priority jobs processed first

## Troubleshooting

### Common Issues

**Services won't start**:
```bash
# Check logs
docker-compose logs backend
docker-compose logs frontend

# Check service status
docker-compose ps

# Restart services
docker-compose restart
```

**Database connection errors**:
- Verify database is running
- Check connection credentials
- Verify network connectivity
- Check firewall rules

**Redis connection errors**:
- Verify Redis is running: `redis-cli ping`
- Check password configuration
- Verify network connectivity

**Port conflicts**:
```bash
# Find process using port
lsof -i :3000
lsof -i :3001

# Kill process
kill -9 <PID>
```

**Build failures**:
- Check Node.js version
- Clear node_modules: `rm -rf node_modules && npm install`
- Check environment variables
- Review build logs

### Debug Mode

Enable debug logging:

```env
NODE_ENV=development
LOG_LEVEL=debug
```

### Log Locations

- **Backend logs**: `backend/logs/`
- **Docker logs**: `docker-compose logs`
- **System logs**: `/var/log/`
- **Nginx logs**: `/var/log/nginx/`

## Rollback Procedures

### Application Rollback

1. **Stop current version**:
   ```bash
   docker-compose down
   ```

2. **Checkout previous version**:
   ```bash
   git checkout <previous-tag>
   ```

3. **Rebuild and restart**:
   ```bash
   docker-compose build
   docker-compose up -d
   ```

### Database Rollback

1. **Stop application**
2. **Restore database from backup**
3. **Run specific migration revert** (if needed):
   ```bash
   npm run migration:revert
   ```
4. **Start application**

### Quick Rollback Script

```bash
#!/bin/bash
# rollback.sh
VERSION=$1
git checkout $VERSION
docker-compose down
docker-compose build
docker-compose up -d
```

## Additional Resources

- [Backend README](./backend/README.md)
- [Frontend README](./frontend/README.md)
- [Environment Variables](./ENV_VARIABLES.md)
- [Digital Ocean Deployment](./deploy/digital-ocean/README.md)

## Support

For deployment issues:
- Check logs first
- Review troubleshooting section
- GitHub Issues: [Create an issue](https://github.com/your-org/notifysuite/issues)
- Documentation: [docs.notifysuite.com](https://docs.notifysuite.com)
- Email: support@notifysuite.com
