# NotifySuite Digital Ocean Deployment

This directory contains all the necessary files for deploying NotifySuite backend to Digital Ocean using Docker.

## 🚀 Quick Start

### 1. Create Digital Ocean Services

1. **Create Managed Database**: PostgreSQL cluster in Digital Ocean
2. **Create Managed Redis**: Redis cluster in Digital Ocean  
3. **Create Droplet**: Ubuntu 22.04 LTS droplet (minimum 2GB RAM, 2 vCPUs)
4. SSH into your droplet as root
5. Run the setup script:

```bash
curl -sSL https://raw.githubusercontent.com/your-username/notifysuite/main/deploy/digital-ocean/setup-droplet.sh | bash
```

Or manually:

```bash
wget https://raw.githubusercontent.com/your-username/notifysuite/main/deploy/digital-ocean/setup-droplet.sh
chmod +x setup-droplet.sh
./setup-droplet.sh
```

### 2. Configure Environment

1. Copy the environment template:
```bash
cp env.production.example .env.production
```

2. Edit `.env.production` with your actual values:
   - **Database**: Use your Digital Ocean managed database connection details
   - **Redis**: Use your Digital Ocean managed Redis connection details
   - **Other services**: Configure Firebase, email, etc.

```bash
nano .env.production
```

### 3. Deploy Application

1. Copy your application files to `/opt/notifysuite/`
2. Start the application:
```bash
cd /opt/notifysuite
docker-compose up -d
```

### 4. Verify Deployment

Check if everything is running:
```bash
docker-compose ps
docker-compose logs -f backend
```

## 📁 File Structure

```
deploy/digital-ocean/
├── docker-compose.yml          # Main Docker Compose configuration
├── env.production.example      # Environment variables template
├── setup-droplet.sh           # Droplet setup script
├── nginx/
│   ├── nginx.conf             # Main Nginx configuration
│   └── conf.d/
│       └── default.conf       # Default server configuration
├── redis.conf                 # Redis configuration
└── README.md                  # This file
```

## 🔧 Configuration

### Environment Variables

Key environment variables you need to configure:

- `DB_PASSWORD`: Database password
- `JWT_SECRET`: JWT signing secret
- `FIREBASE_*`: Firebase configuration
- `CORS_ORIGIN`: Allowed origins for CORS
- `SMTP_*`: Email configuration

### SSL/TLS Setup

1. Obtain SSL certificates (Let's Encrypt recommended)
2. Place certificates in `nginx/ssl/`:
   - `cert.pem` - Certificate file
   - `key.pem` - Private key file

### Domain Configuration

Update the following files with your domain:
- `nginx/nginx.conf` - Replace `your-domain.com`
- `env.production` - Update CORS origins and URLs

## 🚀 GitHub Actions Deployment

### Required Secrets

Add these secrets to your GitHub repository:

- `DO_HOST`: Digital Ocean droplet IP address
- `DO_USERNAME`: SSH username (usually `root` or `notifysuite`)
- `DO_SSH_KEY`: Private SSH key for authentication
- `DO_PORT`: SSH port (default: 22)
- `DO_BACKEND_URL`: Backend URL for health checks
- `SLACK_WEBHOOK`: (Optional) Slack webhook for notifications

### Deployment Process

1. Push to `main` or `production` branch
2. GitHub Actions will:
   - Build Docker image
   - Push to GitHub Container Registry
   - Deploy to Digital Ocean
   - Run health checks

## 📊 Monitoring

### Health Checks

- **Backend**: `http://your-domain.com/health`
- **Database**: Managed by Digital Ocean (automatic monitoring)
- **Redis**: Managed by Digital Ocean (automatic monitoring)

### Logs

View logs:
```bash
# All services
docker-compose logs -f

# Specific service
docker-compose logs -f backend
docker-compose logs -f nginx
```

### Backup

Automatic daily backups are configured:
- **Database**: Managed by Digital Ocean (automatic backups)
- **Uploads**: Compressed tar archive to `/opt/notifysuite/backups/`
- **Configuration**: Environment file backup

## 🔒 Security Features

- **Firewall**: UFW configured with minimal open ports
- **Fail2Ban**: Protection against brute force attacks
- **Rate Limiting**: API rate limiting via Nginx
- **Security Headers**: Comprehensive security headers
- **SSL/TLS**: Modern SSL configuration
- **Container Security**: Non-root containers, read-only filesystems

## 🛠️ Management Commands

### Start/Stop Services

```bash
# Start all services
docker-compose up -d

# Stop all services
docker-compose down

# Restart specific service
docker-compose restart backend
```

### Update Application

```bash
# Pull latest images and restart
./deploy.sh
```

### Backup

```bash
# Manual backup
./backup.sh
```

### Health Check

```bash
# Run health check
./health-check.sh
```

## 📈 Performance Optimizations

### Docker Optimizations

- Multi-stage builds for smaller images
- Layer caching for faster builds
- Resource limits and reservations
- Health checks for all services

### Nginx Optimizations

- Gzip compression
- HTTP/2 support
- Connection pooling
- Rate limiting
- Caching headers

### Redis Optimizations

- Memory management with LRU eviction
- Persistence configuration
- Connection pooling
- Monitoring and slow query logging

### Database Optimizations

- Connection pooling
- Query optimization
- Index optimization
- Regular maintenance

## 🚨 Troubleshooting

### Common Issues

1. **Port conflicts**: Check if ports 80, 443, 3000 are available
2. **Permission issues**: Ensure `notifysuite` user has proper permissions
3. **Database connection**: Verify database credentials and connectivity
4. **SSL issues**: Check certificate paths and permissions

### Debug Commands

```bash
# Check container status
docker-compose ps

# Check logs
docker-compose logs backend

# Check resource usage
docker stats

# Check disk space
df -h

# Check memory usage
free -h
```

### Log Locations

- **Application logs**: `/opt/notifysuite/logs/`
- **Nginx logs**: `/var/log/nginx/`
- **Docker logs**: `docker-compose logs`

## 📞 Support

For issues and support:
1. Check the logs first
2. Review this documentation
3. Check GitHub issues
4. Contact the development team

## 🔄 Updates

To update the deployment:

1. Pull latest changes
2. Update environment variables if needed
3. Run `./deploy.sh`
4. Verify deployment with health checks

## 📝 Notes

- The setup script configures automatic updates via Watchtower
- Daily backups are automatically created and cleaned up
- Health checks run every 5 minutes
- All services are configured to restart automatically
- Log rotation is configured for all log files
