import { apiService } from './api.service';
import { API_ROUTES } from '../constants/api-routes';

export interface User {
  id: string;
  email: string;
  firstName?: string;
  lastName?: string;
  isEmailVerified: boolean;
  role: string;
  createdAt: string;
  updatedAt: string;
}

export class UserService {
  static async getCurrentUser(): Promise<User> {
    const response = await apiService.get<{ data: User }>(API_ROUTES.CURRENT_USER);
    return response.data.data;
  }
}
