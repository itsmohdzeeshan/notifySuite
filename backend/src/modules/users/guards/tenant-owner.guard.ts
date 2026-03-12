import {
  Injectable,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
} from '@nestjs/common';
import { UsersService } from '../users.service';

@Injectable()
export class TenantOwnerGuard implements CanActivate {
  constructor(private usersService: UsersService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const user = request.user;
    const tenantId = request.params.tenantId || request.body.tenantId;

    if (!tenantId) {
      throw new ForbiddenException('Tenant ID is required');
    }

    // Super admins can always access
    if (user.role === 'super_admin') {
      return true;
    }

    // Check if the user owns the tenant
    const isOwner = await this.usersService.validateTenantOwnership(
      user.id,
      tenantId,
    );
    if (!isOwner) {
      throw new ForbiddenException(
        'You do not have permission to access this tenant',
      );
    }

    return true;
  }
}
