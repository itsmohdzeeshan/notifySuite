import {
  Injectable,
  CanActivate,
  ExecutionContext,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class PublicApiAuthGuard implements CanActivate {
  constructor(private configService: ConfigService) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest();
    const authHeader = request.headers.authorization;
    const apiKey = request.headers['x-api-key'];

    // Check for Bearer token or API key
    let token = null;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      token = authHeader.substring(7);
    } else if (apiKey) {
      token = apiKey;
    }

    if (!token) {
      throw new UnauthorizedException('Authentication token required');
    }

    // Get the expected token from environment variables
    const expectedToken = this.configService.get<string>('PUBLIC_API_TOKEN');
    
    if (!expectedToken) {
      throw new UnauthorizedException('Public API not configured');
    }

    if (token !== expectedToken) {
      throw new UnauthorizedException('Invalid authentication token');
    }

    return true;
  }
}


