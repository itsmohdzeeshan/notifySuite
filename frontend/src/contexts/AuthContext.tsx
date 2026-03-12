import { createContext, useContext, useState, useEffect, ReactNode } from 'react'
import { AuthService } from '../services/auth.service'
import { UserService, User } from '../services/user.service'

interface LoginResponse {
  data: {
    access_token: string;
    refreshToken: string;
  };
  statusCode: number;
  timestamp: string;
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

interface VerificationRequiredResponse {
  requiresVerification: boolean;
  message: string;
}

interface AuthContextType {
  currentUser: User | null;
  login: (email: string, password: string) => Promise<LoginResponse['data'] | VerificationRequiredResponse>;
  register: (email: string, password: string, firstName?: string, lastName?: string) => Promise<RegisterResponse>;
  logout: () => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  resetPasswordWithToken: (token: string, newPassword: string) => Promise<void>;
  resendVerification: (email: string) => Promise<void>;
  verifyEmail: (otp: string) => Promise<void>;
  verifyPhone: (otp: string) => Promise<void>;
  verifyOtp: (phone: string, otp: string) => Promise<LoginResponse['data']>;
  resendPhoneVerification: () => Promise<void>;
  googleLogin: () => void;
  handleGoogleCallback: (accessToken: string, refreshToken: string) => Promise<void>;
  loading: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)

export function useAuth() {
  const context = useContext(AuthContext)
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return context
}

interface AuthProviderProps {
  children: ReactNode
}

export function AuthProvider({ children }: AuthProviderProps) {
  const [currentUser, setCurrentUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)

  const fetchCurrentUser = async () => {
    try {
      const userData = await UserService.getCurrentUser();
      setCurrentUser(userData);
    } catch (error) {
      console.error('Error fetching user data:', error);
      setCurrentUser(null);
    }
  };

  useEffect(() => {
    const initializeAuth = async () => {
      try {
        // Check if user is already logged in
        const token = AuthService.getAccessToken()
        if (token) {
          await fetchCurrentUser();
        }
      } catch (error) {
        console.error('Error initializing auth:', error);
        setCurrentUser(null);
      } finally {
        setLoading(false);
      }
    };

    initializeAuth();
  }, [])

  const login = async (email: string, password: string): Promise<LoginResponse['data'] | VerificationRequiredResponse> => {
    try {
      const response = await AuthService.login({ email, password });
      
      // Check if verification is required
      if ('requiresVerification' in response && response.requiresVerification) {
        return response as VerificationRequiredResponse;
      }
      
      // Normal login flow - fetch user data
      await fetchCurrentUser();
      return response as LoginResponse['data'];
    } catch (error) {
      throw error;
    }
  }

  const register = async (email: string, password: string, firstName?: string, lastName?: string): Promise<RegisterResponse> => {
    try {
      const response = await AuthService.register({
        email,
        password,
        firstName,
        lastName
      });
      return response;
    } catch (error) {
      throw error;
    }
  }

  const logout = async () => {
    try {
      await AuthService.logout()
      setCurrentUser(null)
    } catch (error) {
      throw error
    }
  }

  const resetPassword = async (email: string) => {
    try {
      await AuthService.forgotPassword(email)
    } catch (error) {
      throw error
    }
  }

  const resetPasswordWithToken = async (token: string, newPassword: string) => {
    try {
      await AuthService.resetPassword({ token, newPassword })
    } catch (error) {
      throw error
    }
  }

  const resendVerification = async (email: string) => {
    try {
      await AuthService.resendVerification(email)
    } catch (error) {
      throw error
    }
  }

  const verifyEmail = async (otp: string) => {
    try {
      await AuthService.verifyEmail(otp)
    } catch (error) {
      throw error
    }
  }

  const verifyPhone = async (otp: string) => {
    try {
      await AuthService.verifyPhone(otp)
    } catch (error) {
      throw error
    }
  }

  const verifyOtp = async (phone: string, otp: string) => {
    try {
      const response = await AuthService.verifyOtp(phone, otp);
      await fetchCurrentUser();
      return response;
    } catch (error) {
      throw error;
    }
  }

  const resendPhoneVerification = async () => {
    try {
      await AuthService.resendPhoneVerification()
    } catch (error) {
      throw error
    }
  }

  const googleLogin = () => {
    // Simple redirect to Google OAuth (no popup)
    // Auth routes are excluded from /api prefix, so use direct backend URL
    const isProduction = window.location.hostname !== 'localhost';
    const backendUrl = isProduction 
      ? 'https://prod-api.notifysuite.com'  // Your production backend URL
      : 'http://localhost:3000';
    
    console.log('Redirecting to Google OAuth:', `${backendUrl}/auth/google`);
    window.location.href = `${backendUrl}/auth/google`;
  }

  const handleGoogleCallback = async (accessToken: string, refreshToken: string) => {
    try {
      console.log('=== GOOGLE CALLBACK HANDLER ===');
      console.log('Access token received:', accessToken ? 'Yes' : 'No');
      console.log('Refresh token received:', refreshToken ? 'Yes' : 'No');
      
      // Store tokens
      localStorage.setItem('access_token', accessToken);
      localStorage.setItem('refreshToken', refreshToken);
      console.log('Tokens stored in localStorage');
      
      // Fetch user data
      console.log('Fetching current user...');
      await fetchCurrentUser();
      console.log('User data fetched successfully');
      console.log('===============================');
    } catch (error) {
      console.error('Google callback error:', error);
      throw error;
    }
  }

  const value = {
    currentUser,
    login,
    register,
    logout,
    resetPassword,
    resetPasswordWithToken,
    resendVerification,
    verifyEmail,
    verifyPhone,
    verifyOtp,
    resendPhoneVerification,
    googleLogin,
    handleGoogleCallback,
    loading
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
} 