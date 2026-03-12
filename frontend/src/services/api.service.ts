import axios, { AxiosInstance, AxiosRequestConfig, AxiosResponse, AxiosError, InternalAxiosRequestConfig } from 'axios';
import { API_BASE_URL } from '../constants/api-routes';

interface TokenResponse {
  access_token: string;
  refreshToken: string;
}

interface ApiError {
  message: string;
  statusCode?: number;
  errors?: Record<string, string[]>;
}

interface CustomInternalAxiosRequestConfig extends InternalAxiosRequestConfig {
  _retry?: boolean;
}

class ApiService {
  private static instance: ApiService;
  private axiosInstance: AxiosInstance;

  private constructor() {
    this.axiosInstance = axios.create({
      baseURL: API_BASE_URL,
      withCredentials: true,
      headers: {
        'Content-Type': 'application/json',
        // 'X-Requested-With': 'XMLHttpRequest',
      },
    });

    // Add request interceptor for auth token
    this.axiosInstance.interceptors.request.use(
      (config) => {
        const token = localStorage.getItem('access_token');
        if (token) {
          config.headers.Authorization = `Bearer ${token}`;
        }
        // Extract projectId from URL and set x-environment header
        let environment = 'sandbox';
        const match = config.url?.match(/projects\/([a-zA-Z0-9-]+)\//);
        const projectId = match ? match[1] : null;
        if (projectId) {
          environment = localStorage.getItem(`project_${projectId}_environment`) || 'sandbox';
        }
        config.headers['x-environment'] = environment;
        return config;
      },
      (error) => Promise.reject(error)
    );

    // Add response interceptor for token refresh and error handling
    this.axiosInstance.interceptors.response.use(
      (response) => response,
      async (error: AxiosError<ApiError>) => {
        const originalRequest = error.config as CustomInternalAxiosRequestConfig;
        
        // Handle network errors
        if (!error.response) {
          throw new Error('Network error. Please check your internet connection.');
        }

        // If error is 401 and we haven't tried to refresh token yet
        if (
          error.response.status === 401 &&
          originalRequest &&
          !originalRequest._retry &&
          // Do NOT try refresh for login or public auth endpoints
          !originalRequest.url?.includes('/auth/login') &&
          !originalRequest.url?.includes('/auth/register')
        ) {
          originalRequest._retry = true;
          
          try {
            const refreshToken = localStorage.getItem('refreshToken');
            if (!refreshToken) {
              if (window.location.pathname === '/login') {
                throw error;
              }
              throw new Error('No refresh token available');
            }

            // Use direct axios call to avoid infinite loop through interceptor
            const response = await axios.post<TokenResponse>(
              `/api/auth/refresh-token`, 
              { refreshToken },
              {
                headers: {
                  'Content-Type': 'application/json',
                },
              }
            );
            const { access_token, refreshToken: newRefreshToken } = response.data;
            
            localStorage.setItem('access_token', access_token);
            localStorage.setItem('refreshToken', newRefreshToken);
            
            if (originalRequest.headers) {
              originalRequest.headers.Authorization = `Bearer ${access_token}`;
            }
            return this.axiosInstance(originalRequest);
          } catch (refreshError) {
            // If refresh token fails, clear tokens and redirect to login only if not already on login page
            localStorage.removeItem('access_token');
            localStorage.removeItem('refreshToken');
            if (window.location.pathname !== '/login') {
              window.location.href = '/login';
            }
            return Promise.reject(refreshError);
          }
        }

        // Handle validation errors
        if (error.response.status === 400 && error.response.data?.errors) {
          const errorMessages = Object.values(error.response.data.errors).flat();
          throw new Error(errorMessages.join(', '));
        }

        // Handle other errors
        const errorMessage = error.response.data?.message || 'An unexpected error occurred';
        console.error('API Error Response:', {
          status: error.response.status,
          data: error.response.data,
          message: errorMessage
        });
        throw new Error(errorMessage);
      }
    );
  }

  public static getInstance(): ApiService {
    if (!ApiService.instance) {
      ApiService.instance = new ApiService();
    }
    return ApiService.instance;
  }

  public async get<T>(url: string, config?: AxiosRequestConfig): Promise<AxiosResponse<T>> {
    return this.axiosInstance.get<T>(url, config);
  }

  public async post<T>(url: string, data?: any, config?: AxiosRequestConfig): Promise<AxiosResponse<T>> {
    return this.axiosInstance.post<T>(url, data, config);
  }

  public async put<T>(url: string, data?: any, config?: AxiosRequestConfig): Promise<AxiosResponse<T>> {
    return this.axiosInstance.put<T>(url, data, config);
  }

  public async delete<T>(url: string, config?: AxiosRequestConfig): Promise<AxiosResponse<T>> {
    return this.axiosInstance.delete<T>(url, config);
  }

  public async patch<T>(url: string, data?: any, config?: AxiosRequestConfig): Promise<AxiosResponse<T>> {
    return this.axiosInstance.patch<T>(url, data, config);
  }
}

export const apiService = ApiService.getInstance(); 