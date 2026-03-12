import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  UseGuards,
  Request,
  Put,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiParam,
} from '@nestjs/swagger';
import { TenantService } from './tenant.service';
import { CreateTenantDto } from './dto/create-tenant.dto';
import { UpdateTenantDto } from './dto/update-tenant.dto';
import { Tenant } from './entities/tenant.entity';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { UniversalSettingsDto } from './dto/universal-settings.dto';

@ApiTags('Tenants')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('tenants')
export class TenantController {
  constructor(private readonly tenantService: TenantService) {}

  @Post()
  @ApiOperation({
    summary: 'Create a new tenant',
    description:
      'Creates a new tenant with the provided details. The tenant will be created with an active status by default.',
  })
  @ApiResponse({
    status: 201,
    description: 'Tenant created successfully',
    type: Tenant,
  })
  @ApiResponse({
    status: 400,
    description:
      'Bad request - Invalid input data or tenant name already exists',
  })
  create(@Body() createTenantDto: CreateTenantDto, @Request() req) {
    return this.tenantService.create(createTenantDto, req.user);
  }

  @Get()
  @ApiOperation({
    summary: 'Get all tenants',
    description:
      'Retrieves a list of all tenants in the system, ordered by creation date.',
  })
  @ApiResponse({
    status: 200,
    description: 'List of all tenants',
    type: [Tenant],
  })
  findAll() {
    return this.tenantService.findAll();
  }

  @Get('settings')
  @ApiOperation({
    summary: 'Get universal settings for the current tenant',
    description:
      'Retrieves the universal/global settings for the tenant of the logged-in user.',
  })
  @ApiResponse({
    status: 200,
    description: 'Universal settings retrieved successfully',
    type: Object,
  })
  async getUniversalSettings(@Request() req) {
    const tenantId = req.user.tenant_id;
    const tenant = await this.tenantService.findOne(tenantId);
    return tenant.settings || {};
  }

  @Get('slug/:slug')
  @ApiOperation({
    summary: 'Get a tenant by slug',
    description:
      'Retrieves detailed information about a specific tenant using their slug.',
  })
  @ApiParam({
    name: 'slug',
    description: 'The slug of the tenant to retrieve',
  })
  @ApiResponse({
    status: 200,
    description: 'Tenant details retrieved successfully',
    type: Tenant,
  })
  @ApiResponse({
    status: 404,
    description: 'Tenant not found',
  })
  findBySlug(@Param('slug') slug: string) {
    return this.tenantService.findBySlug(slug);
  }

  @Get(':id')
  @ApiOperation({
    summary: 'Get a tenant by ID',
    description:
      'Retrieves detailed information about a specific tenant using their ID.',
  })
  @ApiParam({
    name: 'id',
    description: 'The UUID of the tenant to retrieve',
  })
  @ApiResponse({
    status: 200,
    description: 'Tenant details retrieved successfully',
    type: Tenant,
  })
  @ApiResponse({
    status: 404,
    description: 'Tenant not found',
  })
  findOne(@Param('id') id: string) {
    return this.tenantService.findOne(id);
  }

  @Patch(':id')
  @ApiOperation({
    summary: 'Update a tenant',
    description:
      'Updates the details of an existing tenant. Only provided fields will be updated.',
  })
  @ApiParam({
    name: 'id',
    description: 'The UUID of the tenant to update',
  })
  @ApiResponse({
    status: 200,
    description: 'Tenant updated successfully',
    type: Tenant,
  })
  @ApiResponse({
    status: 404,
    description: 'Tenant not found',
  })
  @ApiResponse({
    status: 400,
    description: 'Bad request - Invalid input data',
  })
  update(@Param('id') id: string, @Body() updateTenantDto: UpdateTenantDto) {
    return this.tenantService.update(id, updateTenantDto);
  }

  @Delete(':id')
  @ApiOperation({
    summary: 'Delete a tenant',
    description: 'Permanently deletes a tenant and all associated data.',
  })
  @ApiParam({
    name: 'id',
    description: 'The UUID of the tenant to delete',
  })
  @ApiResponse({
    status: 200,
    description: 'Tenant deleted successfully',
  })
  @ApiResponse({
    status: 404,
    description: 'Tenant not found',
  })
  remove(@Param('id') id: string) {
    return this.tenantService.remove(id);
  }

  @Get(':id/usage')
  @ApiOperation({
    summary: 'Get tenant usage statistics',
    description:
      'Retrieves usage statistics for a tenant including user count, project count, and API key count.',
  })
  @ApiParam({
    name: 'id',
    description: 'The UUID of the tenant to get usage statistics for',
  })
  @ApiResponse({
    status: 200,
    description: 'Usage statistics retrieved successfully',
    schema: {
      type: 'object',
      properties: {
        userCount: {
          type: 'number',
          description: 'Number of users in the tenant',
        },
        projectCount: {
          type: 'number',
          description: 'Number of projects in the tenant',
        },
        apiKeyCount: {
          type: 'number',
          description: 'Total number of API keys across all projects',
        },
      },
    },
  })
  @ApiResponse({
    status: 404,
    description: 'Tenant not found',
  })
  getUsageStats(@Param('id') id: string) {
    return this.tenantService.getUsageStats(id);
  }

  @Put('settings')
  @ApiOperation({
    summary: 'Update universal settings for the current tenant',
    description:
      'Updates the universal/global settings for the tenant of the logged-in user.',
  })
  @ApiResponse({
    status: 200,
    description: 'Universal settings updated successfully',
    type: Object,
  })
  async updateUniversalSettings(
    @Request() req,
    @Body() settingsDto: UniversalSettingsDto,
  ) {
    const tenantId = req.user.tenant_id;
    const tenant = await this.tenantService.updateSettings(
      tenantId,
      settingsDto,
    );
    return tenant.settings;
  }
}
