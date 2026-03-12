import { apiService } from './api.service';
import { AUTH_ROUTES } from '../constants/api-routes';

interface LoginCredentials {
  email: string;
  password: string;
}

interface RegisterData {
  email: string;
  password: string;
  firstName?: string;
  lastName?: string;
}

interface ResetPasswordData {
  token: string;
  newPassword: string;
}

interface TokenResponse {
  data: {
    access_token: string;
    refreshToken: string;
  };
  statusCode: number;
  timestamp: string;
  message: string;
}

interface VerificationRequiredResponse {
  requiresVerification: boolean;
  message: string;
}

interface VerifyEmailResponse extends TokenResponse {
  message: string;
}

interface RegisterResponse {
  id: string;
  email: string;
  firstName?: string;
  lastName?: string;
  isEmailVerified: boolean;
  role: string;
  createdAt: string;
  updatedAt: string;
}

export class AuthService {
  static async login(credentials: LoginCredentials): Promise<TokenResponse['data'] | VerificationRequiredResponse> {
    const response = await apiService.post<TokenResponse | VerificationRequiredResponse>(AUTH_ROUTES.LOGIN, credentials);
    
    // Check if verification is required
    if ('requiresVerification' in response.data && response.data.requiresVerification) {
      return response.data as VerificationRequiredResponse;
    }
    
    // Normal login flow
    const tokenData = response.data as TokenResponse;
    const { access_token, refreshToken } = tokenData.data;
    localStorage.setItem('access_token', access_token);
    localStorage.setItem('refreshToken', refreshToken);
    return tokenData.data;
  }

  static async register(data: RegisterData): Promise<RegisterResponse> {
    const response = await apiService.post<RegisterResponse>(AUTH_ROUTES.REGISTER, data);
    return response.data;
  }

  static async logout() {
    try {
      // Get the refresh token
      const refreshToken = localStorage.getItem('refreshToken');
      if (refreshToken) {
        // Send the refresh token in the request body
        await apiService.post(AUTH_ROUTES.LOGOUT, { refreshToken });
      }
    } catch (error) {
      console.error('Logout error:', error);
    } finally {
      // Always clear local storage
      localStorage.removeItem('access_token');
      localStorage.removeItem('refreshToken');
    }
  }

  static async forgotPassword(email: string): Promise<{ message: string }> {
    const response = await apiService.post<{ message: string }>(AUTH_ROUTES.FORGOT_PASSWORD, { email });
    return response.data;
  }

  static async resetPassword(data: ResetPasswordData): Promise<{ message: string }> {
    const response = await apiService.post<{ message: string }>(AUTH_ROUTES.RESET_PASSWORD, data);
    return response.data;
  }


  static async resendVerification(email: string): Promise<{ message: string }> {
    const response = await apiService.post<{ message: string }>(AUTH_ROUTES.RESEND_VERIFICATION, { email });
    return response.data;
  }

  static async verifyPhone(otp: string): Promise<{ message: string }> {
    const response = await apiService.post<{ message: string }>(AUTH_ROUTES.VERIFY_PHONE, { otp });
    return response.data;
  }

  static async resendPhoneVerification(): Promise<{ message: string }> {
    const response = await apiService.post<{ message: string }>(AUTH_ROUTES.RESEND_PHONE_VERIFICATION);
    return response.data;
  }

  static async resendEmailVerification(email: string): Promise<{ message: string }> {
    const response = await apiService.post<{ message: string }>(AUTH_ROUTES.RESEND_VERIFICATION, { email });
    return response.data;
  }

  static async verifyEmail(token: string): Promise<{ message: string }> {
    const apiUrl = `${AUTH_ROUTES.VERIFY_EMAIL}?token=${token}`;
    console.log('=== AUTH SERVICE VERIFY EMAIL ===');
    console.log('Token:', token);
    console.log('API URL:', apiUrl);
    console.log('Making GET request...');
    
    const response = await apiService.get<{ message: string }>(apiUrl);
    console.log('API Response:', response.data);
    console.log('===============================');
    return response.data;
  }

  static async verifyOtp(phone: string, otp: string): Promise<TokenResponse['data']> {
    const response = await apiService.post<TokenResponse>(AUTH_ROUTES.VERIFY_OTP, { phone, otp });
    const { access_token, refreshToken } = response.data.data;
    localStorage.setItem('access_token', access_token);
    localStorage.setItem('refreshToken', refreshToken);
    return response.data.data;
  }

  static isAuthenticated(): boolean {
    return !!localStorage.getItem('access_token');
  }

  static getAccessToken(): string | null {
    return localStorage.getItem('access_token');
  }
} 