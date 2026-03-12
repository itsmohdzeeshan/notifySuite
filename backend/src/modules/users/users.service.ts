import {
  Injectable,
  NotFoundException,
  UnauthorizedException,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { UpdateProfileDto } from './dto/update-profile.dto';
import * as bcrypt from 'bcrypt';
import { TenantService } from '../tenant/tenant.service';
import { User, UserRole } from './entities/user.entity';

export interface UserProfile {
  id: string;
  email: string;
  firstName?: string;
  lastName?: string;
  isEmailVerified: boolean;
  role: string;
  createdAt: string;
  updatedAt: string;
}

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
    private tenantService: TenantService,
  ) {}

  private transformToUserProfile(user: User): UserProfile {
    return {
      id: user.id,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      isEmailVerified: user.isEmailVerified,
      role: user.role,
      createdAt: user.createdAt.toISOString(),
      updatedAt: user.updatedAt.toISOString(),
    };
  }

  async findById(
    id: string,
    selectFields: (keyof User)[],
  ): Promise<User | null> {
    return this.userRepository.findOne({
      where: { id },
      select: selectFields,
    });
  }

  async findByEmail(
    email: string,
    selectFields: (keyof User)[],
  ): Promise<User | null> {
    return this.userRepository.findOne({
      where: { email },
      select: selectFields,
    });
  }

  async getProfile(
    userId: string,
    selectFields: (keyof User)[],
  ): Promise<UserProfile> {
    const user = await this.findById(userId, selectFields);
    if (!user) {
      throw new NotFoundException('User not found');
    }
    return this.transformToUserProfile(user);
  }

  async updateProfile(
    userId: string,
    updateProfileDto: UpdateProfileDto,
    selectFields: (keyof User)[],
  ): Promise<UserProfile> {
    const user = await this.findById(userId, selectFields);
    if (!user) {
      throw new NotFoundException('User not found');
    }

    await this.userRepository.update(userId, updateProfileDto);
    const updatedUser = await this.findById(userId, selectFields);
    if (!updatedUser) {
      throw new NotFoundException('Failed to update profile');
    }

    return this.transformToUserProfile(updatedUser);
  }

  async changePassword(
    userId: string,
    currentPassword: string,
    newPassword: string,
  ): Promise<void> {
    // For password verification, we need the password field
    const user = await this.userRepository.findOne({
      where: { id: userId },
      select: ['id', 'password'],
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    const isPasswordValid = await bcrypt.compare(
      currentPassword,
      user.password,
    );
    if (!isPasswordValid) {
      throw new UnauthorizedException('Current password is incorrect');
    }

    const hashedPassword = await bcrypt.hash(newPassword, 10);
    await this.userRepository.update(userId, { password: hashedPassword });
  }

  async setTenantOwnership(
    userId: string,
    tenantId: string | null,
    currentUser: User,
  ): Promise<User> {
    // Check if the current user has permission
    if (currentUser.role !== UserRole.SUPER_ADMIN) {
      throw new ForbiddenException(
        'Only super admins can manage tenant ownership',
      );
    }

    const user = await this.userRepository.findOne({
      where: { id: userId },
      relations: ['tenant', 'ownerTenant'],
    });

    if (!user) {
      throw new NotFoundException(`User with ID ${userId} not found`);
    }

    // If setting a new owner tenant
    if (tenantId) {
      // Verify the tenant exists
      const tenant = await this.tenantService.findOne(tenantId);
      if (!tenant) {
        throw new NotFoundException(`Tenant with ID ${tenantId} not found`);
      }

      // Check if the tenant already has an owner
      const existingOwner = await this.userRepository.findOne({
        where: { owner_tenant_id: tenantId },
      });

      if (existingOwner && existingOwner.id !== userId) {
        throw new BadRequestException(
          `Tenant ${tenantId} already has an owner`,
        );
      }
    }

    user.owner_tenant_id = tenantId;
    const savedUser = await this.userRepository.save(user);
    if (!savedUser) {
      throw new NotFoundException('Failed to update user');
    }
    return savedUser;
  }

  async removeTenantOwnership(
    userId: string,
    currentUser: User,
  ): Promise<User> {
    return this.setTenantOwnership(userId, null, currentUser);
  }

  async getTenantOwners(tenantId: string, currentUser: User): Promise<User[]> {
    // Check if the current user has permission
    if (
      currentUser.role !== UserRole.SUPER_ADMIN &&
      currentUser.tenant_id !== tenantId
    ) {
      throw new ForbiddenException(
        'You do not have permission to view tenant owners',
      );
    }

    return this.userRepository.find({
      where: { owner_tenant_id: tenantId },
      relations: ['tenant'],
    });
  }

  async getOwnedTenants(userId: string, currentUser: User): Promise<any[]> {
    // Users can only view their own owned tenants unless they're super admin
    if (
      currentUser.id !== userId &&
      currentUser.role !== UserRole.SUPER_ADMIN
    ) {
      throw new ForbiddenException(
        "You do not have permission to view this user's owned tenants",
      );
    }

    const user = await this.userRepository.findOne({
      where: { id: userId },
      relations: ['ownerTenant'],
    });

    if (!user) {
      throw new NotFoundException(`User with ID ${userId} not found`);
    }

    if (!user.owner_tenant_id) {
      return [];
    }

    return [user.ownerTenant];
  }

  async validateTenantOwnership(
    userId: string,
    tenantId: string,
  ): Promise<boolean> {
    const user = await this.userRepository.findOne({
      where: { id: userId, owner_tenant_id: tenantId },
    });

    return !!user;
  }

  async transferTenantOwnership(
    fromUserId: string,
    toUserId: string,
    tenantId: string,
    currentUser: User,
  ): Promise<{ fromUser: User; toUser: User }> {
    // Only super admins can transfer ownership
    if (currentUser.role !== UserRole.SUPER_ADMIN) {
      throw new ForbiddenException(
        'Only super admins can transfer tenant ownership',
      );
    }

    const fromUser = await this.userRepository.findOne({
      where: { id: fromUserId, owner_tenant_id: tenantId },
    });

    if (!fromUser) {
      throw new NotFoundException(
        `User ${fromUserId} is not the owner of tenant ${tenantId}`,
      );
    }

    const toUser = await this.userRepository.findOne({
      where: { id: toUserId },
    });

    if (!toUser) {
      throw new NotFoundException(`User with ID ${toUserId} not found`);
    }

    // Check if the target user already owns a tenant
    if (toUser.owner_tenant_id) {
      throw new BadRequestException(`User ${toUserId} already owns a tenant`);
    }

    // Transfer ownership
    fromUser.owner_tenant_id = null;
    toUser.owner_tenant_id = tenantId;

    await this.userRepository.save([fromUser, toUser]);

    return { fromUser, toUser };
  }
}
