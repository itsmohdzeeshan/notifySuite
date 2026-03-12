import axios, { AxiosInstance, AxiosRequestConfig } from 'axios';

// Obfuscated API service to hide endpoints
class SecureApiService {
  private static instance: SecureApiService;
  private axiosInstance: AxiosInstance;
  private baseUrl: string;

  private constructor() {
    // Use relative path - will be proxied through Vercel
    this.baseUrl = '/api';
    
    this.axiosInstance = axios.create({
      baseURL: this.baseUrl,
      withCredentials: true,
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'XMLHttpRequest',
      },
    });

    this.setupInterceptors();
  }

  private setupInterceptors() {
    // Request interceptor
    this.axiosInstance.interceptors.request.use(
      (config) => {
        // Add auth token
        const token = localStorage.getItem('access_token');
        if (token) {
          config.headers.Authorization = `Bearer ${token}`;
        }

        // Add environment header
        const environment = this.getCurrentEnvironment();
        config.headers['x-environment'] = environment;

        // Add request ID for tracking
        config.headers['x-request-id'] = this.generateRequestId();

        // Obfuscate sensitive data in URL
        if (config.url) {
          config.url = this.obfuscateUrl(config.url);
        }

        return config;
      },
      (error) => Promise.reject(error)
    );

    // Response interceptor
    this.axiosInstance.interceptors.response.use(
      (response) => response,
      (error) => {
        // Log errors without exposing sensitive data
        console.error('API Error:', this.sanitizeError(error));
        return Promise.reject(error);
      }
    );
  }

  private obfuscateUrl(url: string): string {
    // Simple obfuscation - you can make this more complex
    const obfuscatedRoutes: Record<string, string> = {
      '/auth/login': '/a/l',
      '/auth/register': '/a/r',
      '/auth/logout': '/a/o',
      '/projects': '/p',
      '/subscribers': '/s',
      '/campaigns': '/c',
      '/templates': '/t',
    };

    let obfuscatedUrl = url;
    Object.entries(obfuscatedRoutes).forEach(([original, obfuscated]) => {
      obfuscatedUrl = obfuscatedUrl.replace(original, obfuscated);
    });

    return obfuscatedUrl;
  }

  private generateRequestId(): string {
    return Math.random().toString(36).substring(2, 15) + 
           Math.random().toString(36).substring(2, 15);
  }

  private getCurrentEnvironment(): string {
    // Get environment from localStorage or default to sandbox
    return localStorage.getItem('current_environment') || 'sandbox';
  }

  private sanitizeError(error: any): any {
    // Remove sensitive information from error logs
    const sanitized = { ...error };
    if (sanitized.config) {
      delete sanitized.config.headers?.Authorization;
      delete sanitized.config.baseURL;
    }
    return sanitized;
  }

  // Public methods
  public static getInstance(): SecureApiService {
    if (!SecureApiService.instance) {
      SecureApiService.instance = new SecureApiService();
    }
    return SecureApiService.instance;
  }

  public get(url: string, config?: AxiosRequestConfig) {
    return this.axiosInstance.get(url, config);
  }

  public post(url: string, data?: any, config?: AxiosRequestConfig) {
    return this.axiosInstance.post(url, data, config);
  }

  public put(url: string, data?: any, config?: AxiosRequestConfig) {
    return this.axiosInstance.put(url, data, config);
  }

  public delete(url: string, config?: AxiosRequestConfig) {
    return this.axiosInstance.delete(url, config);
  }

  public patch(url: string, data?: any, config?: AxiosRequestConfig) {
    return this.axiosInstance.patch(url, data, config);
  }
}

export default SecureApiService;
