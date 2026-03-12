import {
  Injectable,
  CanActivate,
  ExecutionContext,
  UnauthorizedException,
} from '@nestjs/common';
import { TenantService } from '../tenant.service';

@Injectable()
export class TenantGuard implements CanActivate {
  constructor(private tenantService: TenantService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const user = request.user;

    if (!user || !user.tenant_id) {
      throw new UnauthorizedException('No tenant context found');
    }

    try {
      // Verify tenant exists and is active
      await this.tenantService.findOne(user.tenant_id);
      return true;
    } catch (error) {
      throw new UnauthorizedException('Invalid tenant context');
    }
  }
}
