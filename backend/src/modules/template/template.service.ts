import {
  Injectable,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Template } from './entities/template.entity';
import { CreateTemplateDto } from './dto/create-template.dto';
import { UpdateTemplateDto } from './dto/update-template.dto';
import { TenantService } from '../tenant/tenant.service';
import { User } from '../users/entities/user.entity';

@Injectable()
export class TemplateService {
  constructor(
    @InjectRepository(Template)
    private templateRepository: Repository<Template>,
    private tenantService: TenantService,
  ) {}

  async create(
    projectId: string,
    createTemplateDto: CreateTemplateDto,
    user: User,
  ): Promise<Template> {
    // Validate against plan limits
    await this.tenantService.validateTemplateCreation(user.tenant_id);

    const template = this.templateRepository.create({
      ...createTemplateDto,
      project: { id: projectId },
    });
    return this.templateRepository.save(template);
  }

  async findAll(projectId: string, user: User): Promise<Template[]> {
    return this.templateRepository.find({
      where: { project: { id: projectId, tenant: { id: user.tenant_id } } },
    });
  }

  async findOne(projectId: string, id: string, user: User): Promise<Template> {
    const template = await this.templateRepository.findOne({
      where: { id, project: { id: projectId, tenant: { id: user.tenant_id } } },
    });
    if (!template) {
      throw new NotFoundException(`Template with ID ${id} not found`);
    }
    return template;
  }

  async update(
    projectId: string,
    id: string,
    updateTemplateDto: UpdateTemplateDto,
    user: User,
  ): Promise<Template> {
    const template = await this.findOne(projectId, id, user);
    Object.assign(template, updateTemplateDto);
    return this.templateRepository.save(template);
  }

  async remove(projectId: string, id: string, user: User): Promise<void> {
    const result = await this.templateRepository.delete({
      id,
      project: { id: projectId, tenant: { id: user.tenant_id } },
    });
    if (result.affected === 0) {
      throw new NotFoundException(`Template with ID ${id} not found`);
    }
  }

  async clone(projectId: string, id: string, user: User): Promise<Template> {
    // Validate against plan limits
    await this.tenantService.validateTemplateCreation(user.tenant_id);

    const template = await this.findOne(projectId, id, user);
    const clonedTemplate = this.templateRepository.create({
      ...template,
      id: undefined, // Let TypeORM generate a new ID
      name: `${template.name} (Copy)`,
      createdAt: undefined,
      updatedAt: undefined,
    });
    return this.templateRepository.save(clonedTemplate);
  }
}
