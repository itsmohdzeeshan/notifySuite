// Deployment configuration
export interface DeploymentConfig {
  mode: 'saas' | 'self-hosted';
  isSelfHosted: boolean;
  isSaaS: boolean;
  adminEmail?: string;
  adminPassword?: string;
  features: {
    userRegistration: boolean;
    userManagement: boolean;
    tenantIsolation: boolean;
    multiUser: boolean;
    billing: boolean;
    upgradePrompt: boolean;
  };
}

// Get deployment mode from environment
const DEPLOYMENT_MODE = (import.meta.env.VITE_DEPLOYMENT_MODE || 'saas') as 'saas' | 'self-hosted';

export const deploymentConfig: DeploymentConfig = {
  mode: DEPLOYMENT_MODE,
  isSelfHosted: DEPLOYMENT_MODE === 'self-hosted',
  isSaaS: DEPLOYMENT_MODE === 'saas',
  adminEmail: import.meta.env.VITE_ADMIN_EMAIL,
  adminPassword: import.meta.env.VITE_ADMIN_PASSWORD,
  features: {
    userRegistration: DEPLOYMENT_MODE === 'saas',
    userManagement: DEPLOYMENT_MODE === 'saas',
    tenantIsolation: DEPLOYMENT_MODE === 'saas',
    multiUser: DEPLOYMENT_MODE === 'saas',
    billing: DEPLOYMENT_MODE === 'saas',
    upgradePrompt: DEPLOYMENT_MODE === 'saas',
  },
};

// Helper functions
export const isFeatureEnabled = (feature: keyof DeploymentConfig['features']): boolean => {
  return deploymentConfig.features[feature];
};

export const isSelfHosted = (): boolean => deploymentConfig.isSelfHosted;
export const isSaaS = (): boolean => deploymentConfig.isSaaS;
