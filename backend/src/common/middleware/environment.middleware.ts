import {
  Injectable,
  NestMiddleware,
  BadRequestException,
} from '@nestjs/common';
import { Request, Response, NextFunction } from 'express';

@Injectable()
export class EnvironmentMiddleware implements NestMiddleware {
  use(req: Request, res: Response, next: NextFunction) {
    // Skip environment check for public tracking endpoints
    const isPublicTrackingEndpoint =
      req.path.includes('/redirect') ||
      req.path.includes('/track/') ||
      req.path.includes('/tracking');

    if (isPublicTrackingEndpoint) {
      // For public endpoints, we'll get the environment from the campaign later
      if (!req.headers['x-environment']) {
        (req as any).environment = 'sandbox'; // Default fallback
      }
      return next();
    }

    const env = req.headers['x-environment'];
    if (env !== 'production' && env !== 'sandbox') {
      throw new BadRequestException(
        'Invalid or missing x-environment header. Must be "production" or "sandbox".',
      );
    }
    (req as any).environment = env;
    next();
  }
}
