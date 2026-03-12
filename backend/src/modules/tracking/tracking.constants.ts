export const TRACKING_EVENTS = {
  // Authentication Events
  AUTH: {
    SIGNUP: 'auth_signup',
    LOGIN: 'auth_login',
    LOGOUT: 'auth_logout',
    PASSWORD_RESET_REQUEST: 'auth_password_reset_request',
    PASSWORD_RESET_COMPLETE: 'auth_password_reset_complete',
    EMAIL_VERIFICATION_SENT: 'auth_email_verification_sent',
    EMAIL_VERIFIED: 'auth_email_verified',
    LOGIN_FAILED: 'auth_login_failed',
    SESSION_EXPIRED: 'auth_session_expired',
    MULTI_FACTOR_ENABLED: 'auth_mfa_enabled',
    MULTI_FACTOR_DISABLED: 'auth_mfa_disabled',
  },

  // User Profile Events
  USER: {
    PROFILE_UPDATE: 'user_profile_update',
    PREFERENCES_UPDATE: 'user_preferences_update',
    AVATAR_UPDATE: 'user_avatar_update',
    PASSWORD_CHANGE: 'user_password_change',
    ROLE_CHANGE: 'user_role_change',
    PERMISSIONS_UPDATE: 'user_permissions_update',
    LAST_ACTIVE: 'user_last_active',
    SESSION_START: 'user_session_start',
    SESSION_END: 'user_session_end',
  },

  // Project Events
  PROJECT: {
    CREATE: 'project_create',
    UPDATE: 'project_update',
    DELETE: 'project_delete',
    ARCHIVE: 'project_archive',
    RESTORE: 'project_restore',
    MEMBER_ADD: 'project_member_add',
    MEMBER_REMOVE: 'project_member_remove',
    MEMBER_ROLE_UPDATE: 'project_member_role_update',
    SETTINGS_UPDATE: 'project_settings_update',
    INTEGRATION_ADD: 'project_integration_add',
    INTEGRATION_REMOVE: 'project_integration_remove',
    INTEGRATION_UPDATE: 'project_integration_update',
  },

  // Template Events
  TEMPLATE: {
    CREATE: 'template_create',
    UPDATE: 'template_update',
    DELETE: 'template_delete',
    DUPLICATE: 'template_duplicate',
    PREVIEW: 'template_preview',
    TEST: 'template_test',
    CATEGORY_CHANGE: 'template_category_change',
    VARIABLE_ADD: 'template_variable_add',
    VARIABLE_REMOVE: 'template_variable_remove',
  },

  // Notification Events
  NOTIFICATION: {
    CREATE: 'notification_create',
    UPDATE: 'notification_update',
    DELETE: 'notification_delete',
    SEND: 'notification_send',
    SCHEDULE: 'notification_schedule',
    CANCEL: 'notification_cancel',
    FAIL: 'notification_fail',
    DELIVERY_STATUS: 'notification_delivery_status',
    OPEN: 'notification_open',
    CLICK: 'notification_click',
    UNSUBSCRIBE: 'notification_unsubscribe',
    BOUNCE: 'notification_bounce',
    COMPLAINT: 'notification_complaint',
  },

  // Subscriber Events
  SUBSCRIBER: {
    ADD: 'subscriber_add',
    UPDATE: 'subscriber_update',
    DELETE: 'subscriber_delete',
    IMPORT: 'subscriber_import',
    EXPORT: 'subscriber_export',
    TAG_ADD: 'subscriber_tag_add',
    TAG_REMOVE: 'subscriber_tag_remove',
    SEGMENT_ADD: 'subscriber_segment_add',
    SEGMENT_REMOVE: 'subscriber_segment_remove',
    STATUS_CHANGE: 'subscriber_status_change',
    CHANNEL_PREFERENCE_UPDATE: 'subscriber_channel_preference_update',
  },

  // Tag Events
  TAG: {
    CREATE: 'tag_create',
    UPDATE: 'tag_update',
    DELETE: 'tag_delete',
    MERGE: 'tag_merge',
    BULK_ADD: 'tag_bulk_add',
    BULK_REMOVE: 'tag_bulk_remove',
  },

  // API Events
  API: {
    KEY_CREATE: 'api_key_create',
    KEY_UPDATE: 'api_key_update',
    KEY_DELETE: 'api_key_delete',
    KEY_ROTATE: 'api_key_rotate',
    REQUEST: 'api_request',
    ERROR: 'api_error',
    RATE_LIMIT_EXCEEDED: 'api_rate_limit_exceeded',
    QUOTA_EXCEEDED: 'api_quota_exceeded',
    ENDPOINT_ACCESS: 'api_endpoint_access',
  },

  // Tenant Events
  TENANT: {
    CREATE: 'tenant_create',
    UPDATE: 'tenant_update',
    DELETE: 'tenant_delete',
    SETTINGS_UPDATE: 'tenant_settings_update',
    BILLING_UPDATE: 'tenant_billing_update',
    SUBSCRIPTION_CHANGE: 'tenant_subscription_change',
    PLAN_UPGRADE: 'tenant_plan_upgrade',
    PLAN_DOWNGRADE: 'tenant_plan_downgrade',
    PAYMENT_SUCCESS: 'tenant_payment_success',
    PAYMENT_FAILED: 'tenant_payment_failed',
    REFUND_PROCESSED: 'tenant_refund_processed',
    INVOICE_GENERATED: 'tenant_invoice_generated',
    CREDIT_ADDED: 'tenant_credit_added',
    CREDIT_USED: 'tenant_credit_used',
    FEATURE_ENABLED: 'tenant_feature_enabled',
    FEATURE_DISABLED: 'tenant_feature_disabled',
    DOMAIN_ADDED: 'tenant_domain_added',
    DOMAIN_REMOVED: 'tenant_domain_removed',
    DOMAIN_VERIFIED: 'tenant_domain_verified',
    USAGE_UPDATE: 'tenant_usage_update',
  },

  // Feature Usage Events
  FEATURE: {
    TEMPLATE_USE: 'feature_template_use',
    NOTIFICATION_SEND: 'feature_notification_send',
    SUBSCRIBER_IMPORT: 'feature_subscriber_import',
    API_CALL: 'feature_api_call',
    AUTOMATION_CREATE: 'feature_automation_create',
    AUTOMATION_UPDATE: 'feature_automation_update',
    AUTOMATION_DELETE: 'feature_automation_delete',
    AUTOMATION_TRIGGER: 'feature_automation_trigger',
    CAMPAIGN_CREATE: 'feature_campaign_create',
    CAMPAIGN_UPDATE: 'feature_campaign_update',
    CAMPAIGN_DELETE: 'feature_campaign_delete',
    CAMPAIGN_SEND: 'feature_campaign_send',
    REPORT_GENERATE: 'feature_report_generate',
    REPORT_EXPORT: 'feature_report_export',
  },

  // Error Events
  ERROR: {
    VALIDATION: 'error_validation',
    PERMISSION: 'error_permission',
    NOT_FOUND: 'error_not_found',
    SERVER: 'error_server',
    RATE_LIMIT: 'error_rate_limit',
    QUOTA_EXCEEDED: 'error_quota_exceeded',
    INTEGRATION_ERROR: 'error_integration',
    PAYMENT_ERROR: 'error_payment',
    DELIVERY_ERROR: 'error_delivery',
  },

  // Analytics Events
  ANALYTICS: {
    DASHBOARD_VIEW: 'analytics_dashboard_view',
    REPORT_VIEW: 'analytics_report_view',
    METRIC_TRACK: 'analytics_metric_track',
    EXPORT_DATA: 'analytics_export_data',
    CUSTOM_REPORT_CREATE: 'analytics_custom_report_create',
    CUSTOM_REPORT_UPDATE: 'analytics_custom_report_update',
    CUSTOM_REPORT_DELETE: 'analytics_custom_report_delete',
  },
} as const;

// Type for all possible event names
export type TrackingEventName =
  (typeof TRACKING_EVENTS)[keyof typeof TRACKING_EVENTS][keyof (typeof TRACKING_EVENTS)[keyof typeof TRACKING_EVENTS]];

// Common properties that should be included with every event
export interface BaseTrackingProperties {
  tenantId: string;
  userId?: string;
  projectId?: string;
  source: 'web' | 'api' | 'mobile';
  platform?: string;
  userAgent?: string;
  ipAddress?: string;
  timestamp?: string;
  environment?: 'development' | 'staging' | 'production';
  version?: string;
  sessionId?: string;
  deviceId?: string;
  location?: {
    country?: string;
    region?: string;
    city?: string;
  };
  browser?: {
    name?: string;
    version?: string;
  };
  os?: {
    name?: string;
    version?: string;
  };
  screen?: {
    width?: number;
    height?: number;
  };
  referrer?: string;
  utm?: {
    source?: string;
    medium?: string;
    campaign?: string;
    term?: string;
    content?: string;
  };
}

// Helper function to get all events for a specific category
export function getEventsByCategory(
  category: keyof typeof TRACKING_EVENTS,
): string[] {
  return Object.values(TRACKING_EVENTS[category]);
}

// Helper function to check if an event name is valid
export function isValidEventName(eventName: string): boolean {
  return Object.values(TRACKING_EVENTS).some((category) =>
    Object.values(category).includes(eventName as any),
  );
}

// Helper function to get all events for a tenant
export function getTenantEvents(): string[] {
  return Object.values(TRACKING_EVENTS.TENANT);
}

// Helper function to get all billing related events
export function getBillingEvents(): string[] {
  return [
    TRACKING_EVENTS.TENANT.BILLING_UPDATE,
    TRACKING_EVENTS.TENANT.SUBSCRIPTION_CHANGE,
    TRACKING_EVENTS.TENANT.PLAN_UPGRADE,
    TRACKING_EVENTS.TENANT.PLAN_DOWNGRADE,
    TRACKING_EVENTS.TENANT.PAYMENT_SUCCESS,
    TRACKING_EVENTS.TENANT.PAYMENT_FAILED,
    TRACKING_EVENTS.TENANT.INVOICE_GENERATED,
    TRACKING_EVENTS.TENANT.CREDIT_ADDED,
    TRACKING_EVENTS.TENANT.CREDIT_USED,
  ];
}

// Helper function to get all feature usage events
export function getFeatureUsageEvents(): string[] {
  return Object.values(TRACKING_EVENTS.FEATURE);
}

// Helper function to get all error events
export function getErrorEvents(): string[] {
  return Object.values(TRACKING_EVENTS.ERROR);
}
