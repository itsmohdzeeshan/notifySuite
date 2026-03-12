#!/bin/bash

# Start nginx and test deployment
echo "🔧 Starting nginx..."

# Start nginx service
sudo systemctl start nginx
sudo systemctl enable nginx

# Check nginx status
echo "📊 Nginx status:"
sudo systemctl status nginx --no-pager

# Test nginx configuration
echo "🔍 Testing nginx configuration:"
sudo nginx -t

# Check if nginx is listening on port 80
echo "🌐 Checking if nginx is listening on port 80:"
sudo netstat -tlnp | grep :80 || echo "⚠️ Nginx not listening on port 80"

# Test backend connectivity
echo "🔗 Testing backend connectivity:"
curl -f http://localhost:3001/api/health/liveness && echo "✅ Backend is healthy" || echo "⚠️ Backend health check failed"

echo "✅ Nginx startup completed!"
