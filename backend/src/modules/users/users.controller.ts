import {
  Controller,
  Get,
  Put,
  Body,
  UseGuards,
  Request,
  Patch,
  Param,
  Delete,
  Post,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiTags,
  ApiOperation,
  ApiResponse,
} from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { UsersService, UserProfile } from './users.service';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { ChangePasswordDto } from './dto/change-password.dto';
import { UpdateTenantOwnershipDto } from './dto/update-tenant-ownership.dto';
import { User, UserRole } from './entities/user.entity';

@ApiTags('Users')
@Controller('users')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
export class UsersController {
  private readonly defaultUserFields: (keyof User)[] = [
    'id',
    'email',
    'firstName',
    'lastName',
    'isEmailVerified',
    'role',
    'createdAt',
    'updatedAt',
  ];

  constructor(private readonly usersService: UsersService) {}

  @Get('profile')
  @ApiOperation({ summary: 'Get user profile' })
  @ApiResponse({
    status: 200,
    description: 'Returns the user profile',
    schema: {
      type: 'object',
      properties: {
        id: { type: 'string' },
        email: { type: 'string' },
        firstName: { type: 'string', nullable: true },
        lastName: { type: 'string', nullable: true },
        isEmailVerified: { type: 'boolean' },
        role: { type: 'string' },
        createdAt: { type: 'string' },
        updatedAt: { type: 'string' },
      },
    },
  })
  async getProfile(@Request() req): Promise<UserProfile> {
    return this.usersService.getProfile(req.user.id, this.defaultUserFields);
  }

  @Put('profile')
  @ApiOperation({ summary: 'Update user profile' })
  @ApiResponse({
    status: 200,
    description: 'Profile updated successfully',
    schema: {
      type: 'object',
      properties: {
        id: { type: 'string' },
        email: { type: 'string' },
        firstName: { type: 'string', nullable: true },
        lastName: { type: 'string', nullable: true },
        isEmailVerified: { type: 'boolean' },
        role: { type: 'string' },
        createdAt: { type: 'string' },
        updatedAt: { type: 'string' },
      },
    },
  })
  async updateProfile(
    @Request() req,
    @Body() updateProfileDto: UpdateProfileDto,
  ): Promise<UserProfile> {
    return this.usersService.updateProfile(
      req.user.id,
      updateProfileDto,
      this.defaultUserFields,
    );
  }

  @Put('change-password')
  @ApiOperation({ summary: 'Change user password' })
  @ApiResponse({
    status: 200,
    description: 'Password changed successfully',
    schema: {
      type: 'object',
      properties: {
        message: { type: 'string' },
      },
    },
  })
  async changePassword(
    @Request() req,
    @Body() changePasswordDto: ChangePasswordDto,
  ): Promise<{ message: string }> {
    await this.usersService.changePassword(
      req.user.id,
      changePasswordDto.currentPassword,
      changePasswordDto.newPassword,
    );
    return { message: 'Password changed successfully' };
  }

  @Patch(':id/tenant-ownership')
  @ApiOperation({ summary: 'Update tenant ownership for a user' })
  @ApiResponse({
    status: 200,
    description: 'Tenant ownership updated successfully',
    type: User,
  })
  @ApiResponse({
    status: 403,
    description: 'Forbidden - Insufficient permissions',
  })
  @ApiResponse({ status: 404, description: 'User or tenant not found' })
  updateTenantOwnership(
    @Param('id') id: string,
    @Body() updateTenantOwnershipDto: UpdateTenantOwnershipDto,
    @Request() req,
  ) {
    return this.usersService.setTenantOwnership(
      id,
      updateTenantOwnershipDto.owner_tenant_id ?? null,
      req.user,
    );
  }

  @Delete(':id/tenant-ownership')
  @ApiOperation({ summary: 'Remove tenant ownership from a user' })
  @ApiResponse({
    status: 200,
    description: 'Tenant ownership removed successfully',
    type: User,
  })
  @ApiResponse({
    status: 403,
    description: 'Forbidden - Insufficient permissions',
  })
  @ApiResponse({ status: 404, description: 'User not found' })
  removeTenantOwnership(@Param('id') id: string, @Request() req) {
    return this.usersService.removeTenantOwnership(id, req.user);
  }

  @Get('tenant/:tenantId/owners')
  @ApiOperation({ summary: 'Get all owners of a tenant' })
  @ApiResponse({
    status: 200,
    description: 'Return all tenant owners',
    type: [User],
  })
  @ApiResponse({
    status: 403,
    description: 'Forbidden - Insufficient permissions',
  })
  getTenantOwners(@Param('tenantId') tenantId: string, @Request() req) {
    return this.usersService.getTenantOwners(tenantId, req.user);
  }

  @Get(':id/owned-tenants')
  @ApiOperation({ summary: 'Get all tenants owned by a user' })
  @ApiResponse({ status: 200, description: 'Return all owned tenants' })
  @ApiResponse({
    status: 403,
    description: 'Forbidden - Insufficient permissions',
  })
  @ApiResponse({ status: 404, description: 'User not found' })
  getOwnedTenants(@Param('id') id: string, @Request() req) {
    return this.usersService.getOwnedTenants(id, req.user);
  }

  @Post('tenant-ownership/transfer')
  @ApiOperation({ summary: 'Transfer tenant ownership between users' })
  @ApiResponse({
    status: 200,
    description: 'Tenant ownership transferred successfully',
  })
  @ApiResponse({
    status: 403,
    description: 'Forbidden - Insufficient permissions',
  })
  @ApiResponse({ status: 404, description: 'User or tenant not found' })
  transferTenantOwnership(
    @Body() body: { fromUserId: string; toUserId: string; tenantId: string },
    @Request() req,
  ) {
    return this.usersService.transferTenantOwnership(
      body.fromUserId,
      body.toUserId,
      body.tenantId,
      req.user,
    );
  }
}
