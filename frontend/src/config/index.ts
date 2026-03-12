export const API_BASE_URL = '';

export const API_TIMEOUT = 300000; // 5 minutes for large file uploads

export const API_CONFIG = {
  baseURL: API_BASE_URL,
  timeout: API_TIMEOUT,
};

export const config = {
  api: {
    baseUrl: API_BASE_URL,
    timeout: API_TIMEOUT,
  },
  auth: {
    tokenKey: 'auth_token',
    refreshTokenKey: 'refresh_token',
  },
  subscription: {
    defaultTrialDays: 14,
  },
} as const; 