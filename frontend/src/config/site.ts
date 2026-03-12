// Site configuration for URLs and links
export interface SiteConfig {
  baseUrl: string;
  privacyPolicyUrl: string;
  termsOfUseUrl: string;
  helpCenterUrl: string;
  supportEmail: string;
}

// Get site URL from environment variables
const SITE_URL = import.meta.env.VITE_SITE_URL || import.meta.env.VITE_SITE_URL;

export const siteConfig: SiteConfig = {
  baseUrl: SITE_URL,
  privacyPolicyUrl: `${SITE_URL}/privacy`,
  termsOfUseUrl: `${SITE_URL}/terms`,
  helpCenterUrl: import.meta.env.VITE_HELP_CENTER_URL || 'https://docs.notifysuite.com',
  supportEmail: import.meta.env.VITE_SUPPORT_EMAIL || 'support@notifysuite.com',
};

// Helper functions
export const getSiteUrl = (): string => siteConfig.baseUrl;
export const getPrivacyPolicyUrl = (): string => siteConfig.privacyPolicyUrl;
export const getTermsOfUseUrl = (): string => siteConfig.termsOfUseUrl;
export const getHelpCenterUrl = (): string => siteConfig.helpCenterUrl;
export const getSupportEmail = (): string => siteConfig.supportEmail;
