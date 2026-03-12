import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, Not } from 'typeorm';
import { Tenant, TenantStatus, TenantPlan } from './entities/tenant.entity';
import { CreateTenantDto } from './dto/create-tenant.dto';
import { UpdateTenantDto } from './dto/update-tenant.dto';
import { User } from '../users/entities/user.entity';
import slugify from 'slugify';
import { PlanValidationService } from './services/plan-validation.service';

@Injectable()
export class TenantService {
  constructor(
    @InjectRepository(Tenant)
    private tenantRepository: Repository<Tenant>,
    private planValidationService: PlanValidationService,
  ) {}

  private generateSlug(name: string): string {
    return slugify(name, { lower: true, strict: true });
  }

  private async generateUniqueSlug(baseName: string): Promise<string> {
    let slug = this.generateSlug(baseName);
    let counter = 1;
    
    // Check if slug already exists and generate unique one
    while (true) {
      const existingTenant = await this.tenantRepository.findOne({
        where: { slug },
      });
      
      if (!existingTenant) {
        break;
      }
      
      slug = `${this.generateSlug(baseName)}-${counter}`;
      counter++;
    }
    
    return slug;
  }

  async create(createTenantDto: CreateTenantDto, user?: User): Promise<Tenant> {
    // Generate unique slug but allow same name
    const slug = await this.generateUniqueSlug(createTenantDto.name);

    const tenant = this.tenantRepository.create({
      ...createTenantDto,
      slug,
      status: TenantStatus.ACTIVE,
      plan: createTenantDto.plan || TenantPlan.FREE,
    });

    return this.tenantRepository.save(tenant);
  }

  async findAll(): Promise<Tenant[]> {
    return this.tenantRepository.find({
      order: { createdAt: 'DESC' },
    });
  }

  async findOne(id: string): Promise<Tenant> {
    const tenant = await this.tenantRepository.findOne({
      where: { id },
      relations: ['users', 'projects'],
    });

    if (!tenant) {
      throw new NotFoundException(`Tenant with ID ${id} not found`);
    }

    return tenant;
  }

  async findBySlug(slug: string): Promise<Tenant> {
    const tenant = await this.tenantRepository.findOne({
      where: { slug },
      relations: ['users', 'projects'],
    });

    if (!tenant) {
      throw new NotFoundException(`Tenant with slug ${slug} not found`);
    }

    return tenant;
  }

  async update(id: string, updateTenantDto: UpdateTenantDto): Promise<Tenant> {
    const tenant = await this.findOne(id);

    if (updateTenantDto.name) {
      // Generate unique slug but allow same name
      const slug = await this.generateUniqueSlug(updateTenantDto.name);
      updateTenantDto.slug = slug;
    }

    Object.assign(tenant, updateTenantDto);
    return this.tenantRepository.save(tenant);
  }

  async remove(id: string): Promise<void> {
    const tenant = await this.findOne(id);
    await this.tenantRepository.remove(tenant);
  }

  async updateStatus(id: string, status: TenantStatus): Promise<Tenant> {
    const tenant = await this.findOne(id);
    tenant.status = status;
    return this.tenantRepository.save(tenant);
  }

  async updatePlan(id: string, plan: TenantPlan): Promise<Tenant> {
    const tenant = await this.findOne(id);
    tenant.plan = plan;
    return this.tenantRepository.save(tenant);
  }

  async updateSettings(
    id: string,
    settings: Partial<Tenant['settings']>,
  ): Promise<Tenant> {
    const tenant = await this.findOne(id);
    tenant.settings = { ...tenant.settings, ...settings };
    return this.tenantRepository.save(tenant);
  }

  async getUsageStats(id: string): Promise<{
    userCount: number;
    projectCount: number;
    apiKeyCount: number;
  }> {
    const tenant = await this.findOne(id);

    return {
      userCount: tenant.users?.length || 0,
      projectCount: tenant.projects?.length || 0,
      apiKeyCount:
        tenant.projects?.reduce(
          (count, project) => count + (project.apiKeys?.length || 0),
          0,
        ) || 0,
    };
  }

  async validateProjectCreation(tenantId: string): Promise<void> {
    const tenant = await this.findOne(tenantId);
    await this.planValidationService.validateProjectCreation(
      tenantId,
      tenant.plan,
    );
  }

  async validateTemplateCreation(tenantId: string): Promise<void> {
    const tenant = await this.findOne(tenantId);
    await this.planValidationService.validateTemplateCreation(
      tenantId,
      tenant.plan,
    );
  }

  async validateNotificationLimit(
    tenantId: string,
    notificationCount: number,
  ): Promise<void> {
    const tenant = await this.findOne(tenantId);
    await this.planValidationService.validateNotificationLimit(
      tenantId,
      tenant.plan,
      notificationCount,
    );
  }

  async validateFeatureAccess(
    tenantId: string,
    feature: keyof (typeof this.planValidationService)['getPlanFeatures'],
  ): Promise<void> {
    const tenant = await this.findOne(tenantId);
    this.planValidationService.validateFeatureAccess(tenant.plan, feature);
  }
}
