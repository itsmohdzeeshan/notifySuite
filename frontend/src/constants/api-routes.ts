// Use relative path for API calls - they'll be proxied through Vite in dev
// The proxy will handle adding  prefix automatically
export const API_BASE_URL = 'http://localhost:3001/api';


export const AUTH_ROUTES = {
  LOGIN: `/auth/login`,
  REGISTER: `/auth/register`,
  LOGOUT: `/auth/logout`,
  refreshToken: `/auth/refresh-token`,
  FORGOT_PASSWORD: `/auth/request-password-reset`,
  RESET_PASSWORD: `/auth/reset-password`,
  VERIFY_EMAIL: `/auth/verify-email`,
  RESEND_VERIFICATION: `/auth/resend-verification`,
  VERIFY_PHONE: `/auth/verify-phone`,
  VERIFY_OTP: `/auth/verify-otp`,
  RESEND_PHONE_VERIFICATION: `/auth/resend-phone-verification`,
} as const;

export const USER_ROUTES = {
  PROFILE: `/users/profile`,
  UPDATE_PROFILE: `/users/profile`,
  CHANGE_PASSWORD: `/users/change-password`,
  CURRENT_USER: '/users/profile',
};

export const PROJECT_ROUTES = {
  LIST: `/projects`,
  CREATE: `/projects`,
  DETAIL: (id: string) => `/projects/${id}`,
  UPDATE: (id: string) => `/projects/${id}`,
  DELETE: (id: string) => `/projects/${id}`,
};

export const API_ROUTES = {
  ...AUTH_ROUTES,
  ...USER_ROUTES,
}; 