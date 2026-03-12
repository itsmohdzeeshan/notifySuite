#!/bin/bash

# Setup log rotation for NotifySuite
# This script should be run on the server to set up automatic log cleanup

echo "🔧 Setting up log rotation for NotifySuite..."

# Create logrotate configuration
sudo tee /etc/logrotate.d/notifysuite << EOF
# NotifySuite log rotation
/app/logs/*.log {
    daily
    missingok
    rotate 7
    compress
    delaycompress
    notifempty
    create 0644 root root
    postrotate
        # Restart the application to ensure logs are properly rotated
        docker restart notifysuite-backend-dev 2>/dev/null || true
    endscript
}

# Clean up old compressed logs
/app/logs/*.log.gz {
    daily
    missingok
    rotate 7
    notifempty
    create 0644 root root
}
EOF

echo "✅ Log rotation configuration created at /etc/logrotate.d/notifysuite"

# Test the configuration
echo "🧪 Testing log rotation configuration..."
sudo logrotate -d /etc/logrotate.d/notifysuite

echo "📋 Log rotation setup complete!"
echo ""
echo "The system will now:"
echo "  - Rotate logs daily"
echo "  - Keep 7 days of logs"
echo "  - Compress old logs"
echo "  - Clean up logs older than 7 days"
echo ""
echo "To manually run log rotation: sudo logrotate -f /etc/logrotate.d/notifysuite"
