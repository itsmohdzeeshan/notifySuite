# Web-Push Configuration in Frontend

## Overview

The NotifySuite frontend now includes comprehensive web-push configuration alongside Firebase configuration. This allows users to set up web-push notifications as a fallback or primary delivery method.

## Configuration Interface

### Location
The web-push configuration is available in the **Notification Onboarding Page** (`/projects/:id/onboarding`).

### Configuration Sections

#### 1. Configuration Status
A status indicator shows the current state of both Firebase and Web-Push configurations:
- **Firebase**: Shows if Firebase credentials are configured
- **Web-Push**: Shows if VAPID keys are configured
- **Delivery Method**: Shows which method will be used (Firebase primary, Web-Push fallback)

#### 2. Web-Push Configuration Section
Expandable section with the following options:

- **Enable Web-Push Notifications**: Toggle to enable/disable web-push
- **VAPID Public Key**: Public key for web-push subscriptions (auto-generated if empty)
- **VAPID Private Key**: Private key for signing notifications (auto-generated if empty)
- **Generate New Keys**: Button to generate new VAPID key pair

## Features

### Automatic Key Generation
- VAPID keys are automatically generated when a project is created
- Users can generate new keys at any time using the "Generate New Keys" button
- Keys are project-specific and environment-specific

### Hybrid Support
- **Firebase + Web-Push**: Firebase used as primary, Web-Push as fallback
- **Web-Push Only**: When Firebase is not configured
- **Firebase Only**: When Web-Push is disabled

### Security
- Private keys are hidden by default with show/hide toggle
- Keys are stored securely in the backend
- Public keys are exposed to the client for subscription creation

## API Integration

### Frontend Service Methods
```typescript
// Get current web-push configuration
await projectService.getWebPushConfig(projectId);

// Update web-push configuration
await projectService.updateWebPushConfig(projectId, {
  enabled: true,
  vapidPublicKey: '...',
  vapidPrivateKey: '...'
});

// Generate new VAPID keys
await projectService.generateWebPushKeys(projectId);
```

### Backend Endpoints
- `GET /api/projects/:id/webpush-config` - Get configuration
- `PATCH /api/projects/:id/webpush-config` - Update configuration
- `POST /api/projects/:id/webpush-config/generate-keys` - Generate new keys

## User Experience

### Configuration Flow
1. User visits onboarding page
2. Status indicator shows current configuration state
3. User can configure Firebase, Web-Push, or both
4. System automatically determines delivery method
5. Configuration is saved per project and environment

### Visual Indicators
- **Green dots**: Configuration is complete
- **Gray dots**: Configuration is missing
- **Red dots**: No delivery method available
- **Status text**: Clear explanation of current state

### Helpful Features
- Tooltips explain each field
- Links to external documentation
- Auto-generation of keys
- Environment-specific configuration
- Real-time status updates

## Best Practices

### For Users
1. **Start with Firebase**: Configure Firebase first for better reliability
2. **Add Web-Push as Fallback**: Enable web-push for broader browser support
3. **Test Both**: Use the test endpoints to verify both methods work
4. **Keep Keys Secure**: Never expose private keys in client-side code

### For Developers
1. **Environment Separation**: Sandbox and production have separate configurations
2. **Backward Compatibility**: Legacy VAPID key support maintained
3. **Error Handling**: Graceful fallback when configurations are missing
4. **Security**: Private keys never exposed to frontend

## Migration from Legacy

### Existing Projects
- Legacy `vapidKey` field is automatically migrated
- New `webPushConfig` structure is used going forward
- Backward compatibility maintained for existing tokens

### New Projects
- VAPID keys are auto-generated on project creation
- Web-push is enabled by default
- Configuration is environment-specific

## Troubleshooting

### Common Issues
1. **Keys Not Generated**: Check if web-push package is installed
2. **Configuration Not Saved**: Verify user has project owner permissions
3. **Notifications Not Delivered**: Check browser console for errors
4. **Mixed Token Types**: System handles both FCM and web-push tokens

### Debug Steps
1. Check configuration status indicator
2. Verify VAPID keys are generated
3. Test with web-push test endpoints
4. Check browser service worker registration
5. Verify notification permissions

## Future Enhancements

### Planned Features
- **Key Rotation**: Automatic VAPID key rotation
- **Usage Analytics**: Track web-push vs FCM usage
- **Advanced Settings**: TTL, urgency, and other web-push options
- **Bulk Operations**: Import/export configurations
- **Health Monitoring**: Real-time delivery status monitoring 