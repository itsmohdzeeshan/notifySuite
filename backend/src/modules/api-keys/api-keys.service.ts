import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import {
  ApiKey,
  ApiKeyEnvironment,
  ApiKeyStatus,
} from './entities/api-key.entity';
import { CreateApiKeyDto } from './dto/create-api-key.dto';
import * as crypto from 'crypto';
import { User } from '../users/entities/user.entity';

@Injectable()
export class ApiKeysService {
  constructor(
    @InjectRepository(ApiKey)
    private apiKeyRepository: Repository<ApiKey>,
  ) {}

  private generateApiKey(environment: ApiKeyEnvironment): string {
    return `${environment === ApiKeyEnvironment.PRODUCTION ? 'lv' : 'sk'}_${crypto.randomBytes(32).toString('hex')}`;
  }

  async create(
    createApiKeyDto: CreateApiKeyDto,
    user: User,
    projectId: string,
  ): Promise<ApiKey> {
    const apiKey = this.apiKeyRepository.create({
      ...createApiKeyDto,
      key: this.generateApiKey(createApiKeyDto.environment),
      user_id: user.id,
      tenant_id: user.tenant_id,
      project_id: projectId,
      status: ApiKeyStatus.ACTIVE,
    });

    return this.apiKeyRepository.save(apiKey);
  }

  async findAll(user: User, projectId: string): Promise<ApiKey[]> {
    return this.apiKeyRepository.find({
      where: { user_id: user.id, project_id: projectId },
      order: { createdAt: 'DESC' },
    });
  }

  async findOne(id: string, user: User): Promise<ApiKey> {
    const apiKey = await this.apiKeyRepository.findOne({
      where: { id: id, user_id: user.id },
    });

    if (!apiKey) {
      throw new NotFoundException(`API key with ID ${id} not found`);
    }

    return apiKey;
  }

  async findByKey(key: string): Promise<ApiKey> {
    const apiKey = await this.apiKeyRepository.findOne({
      where: { key },
      relations: ['user', 'tenant'],
    });

    if (!apiKey) {
      throw new NotFoundException('Invalid API key');
    }

    if (apiKey.status !== ApiKeyStatus.ACTIVE) {
      throw new ForbiddenException('API key is not active');
    }

    if (apiKey.expires_at && apiKey.expires_at < new Date()) {
      throw new ForbiddenException('API key has expired');
    }

    return apiKey;
  }

  async updateLastUsed(id: string): Promise<void> {
    await this.apiKeyRepository.update(id, {
      last_used_at: new Date(),
    });
  }

  async revoke(id: string, user: User): Promise<ApiKey> {
    const apiKey = await this.findOne(id, user);
    apiKey.status = ApiKeyStatus.REVOKED;
    return this.apiKeyRepository.save(apiKey);
  }

  async delete(id: string, user: User, project_id: string): Promise<void> {
    const apiKey = await this.findOne(id, user);
    if (apiKey.project_id !== project_id) {
      throw new ForbiddenException(
        'You are not authorized to delete this API key',
      );
    }
    await this.apiKeyRepository.remove(apiKey);
  }

  async validateApiKey(
    key: string,
    requiredPermissions?: string[],
  ): Promise<ApiKey> {
    const apiKey = await this.findByKey(key);

    if (requiredPermissions && requiredPermissions.length > 0) {
      const hasRequiredPermissions = requiredPermissions.every(
        (permission) => apiKey.permissions?.[permission],
      );

      if (!hasRequiredPermissions) {
        throw new ForbiddenException('Insufficient permissions');
      }
    }

    return apiKey;
  }

  async rotateKey(id: string, user: User): Promise<ApiKey> {
    const apiKey = await this.findOne(id, user);

    // Generate new key
    apiKey.key = this.generateApiKey(apiKey.environment);

    // Update last used timestamp
    apiKey.last_used_at = new Date();

    return this.apiKeyRepository.save(apiKey);
  }

  async updatePermissions(
    id: string,
    permissions: Record<string, boolean>,
    user: User,
  ): Promise<ApiKey> {
    const apiKey = await this.findOne(id, user);
    apiKey.permissions = permissions;
    return this.apiKeyRepository.save(apiKey);
  }

  async updateExpiration(
    id: string,
    expiresAt: Date,
    user: User,
  ): Promise<ApiKey> {
    const apiKey = await this.findOne(id, user);

    if (expiresAt < new Date()) {
      throw new BadRequestException('Expiration date must be in the future');
    }

    apiKey.expires_at = expiresAt;
    return this.apiKeyRepository.save(apiKey);
  }
}
