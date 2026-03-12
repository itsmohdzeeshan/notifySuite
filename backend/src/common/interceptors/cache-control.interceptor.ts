import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import { tap } from 'rxjs/operators';
import { ConfigService } from '../../config/config.service';

@Injectable()
export class CacheControlInterceptor implements NestInterceptor {
  constructor(private readonly configService: ConfigService) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    return next.handle().pipe(
      tap(() => {
        const response = context.switchToHttp().getResponse();

        // Set default cache headers
        response.setHeader(
          'Cache-Control',
          'no-cache, no-store, must-revalidate',
        );
        response.setHeader('Pragma', 'no-cache');
        response.setHeader('Expires', '0');

        // For GET requests, allow caching in production
        const request = context.switchToHttp().getRequest();
        if (request.method === 'GET' && this.configService.isProduction) {
          response.setHeader('Cache-Control', 'public, max-age=3600'); // 1 hour cache
        }

        // Add ETag header for conditional requests
        const etag = `"${Date.now()}"`;
        response.setHeader('ETag', etag);
      }),
    );
  }
}
