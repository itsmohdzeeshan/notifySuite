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
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { ApiKeysService } from './api-keys.service';
import { CreateApiKeyDto } from './dto/create-api-key.dto';
import { ApiKey } from './entities/api-key.entity';

@ApiTags('API Keys')
@Controller('projects/:projectId/api-keys')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
export class ApiKeysController {
  constructor(private readonly apiKeysService: ApiKeysService) {}

  @Post()
  @ApiOperation({ summary: 'Create a new API key' })
  @ApiResponse({
    status: 201,
    description: 'API key created successfully',
    type: ApiKey,
  })
  create(
    @Param('projectId') projectId: string,
    @Body() createApiKeyDto: CreateApiKeyDto,
    @Request() req,
  ) {
    return this.apiKeysService.create(createApiKeyDto, req.user, projectId);
  }

  @Get()
  @ApiOperation({ summary: 'Get all API keys for the current user' })
  @ApiResponse({
    status: 200,
    description: 'Return all API keys',
    type: [ApiKey],
  })
  findAll(@Param('projectId') projectId: string, @Request() req) {
    return this.apiKeysService.findAll(req.user, projectId);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get an API key by ID' })
  @ApiResponse({ status: 200, description: 'Return the API key', type: ApiKey })
  @ApiResponse({ status: 404, description: 'API key not found' })
  findOne(
    @Param('projectId') projectId: string,
    @Param('id') id: string,
    @Request() req,
  ) {
    return this.apiKeysService.findOne(id, req.user);
  }

  @Patch(':id/revoke')
  @ApiOperation({ summary: 'Revoke an API key' })
  @ApiResponse({
    status: 200,
    description: 'API key revoked successfully',
    type: ApiKey,
  })
  @ApiResponse({ status: 404, description: 'API key not found' })
  revoke(
    @Param('projectId') projectId: string,
    @Param('id') id: string,
    @Request() req,
  ) {
    return this.apiKeysService.revoke(id, req.user);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete an API key' })
  @ApiResponse({ status: 200, description: 'API key deleted successfully' })
  @ApiResponse({ status: 404, description: 'API key not found' })
  remove(
    @Param('projectId') projectId: string,
    @Param('id') id: string,
    @Request() req,
  ) {
    try {
      return this.apiKeysService.delete(id, req.user, projectId);
    } catch (error) {
      console.log(error);
    }
  }

  @Patch(':id/rotate')
  @ApiOperation({ summary: 'Rotate an API key' })
  @ApiResponse({
    status: 200,
    description: 'API key rotated successfully',
    type: ApiKey,
  })
  @ApiResponse({ status: 404, description: 'API key not found' })
  rotateKey(
    @Param('projectId') projectId: string,
    @Param('id') id: string,
    @Request() req,
  ) {
    return this.apiKeysService.rotateKey(id, req.user);
  }

  @Patch(':id/permissions')
  @ApiOperation({ summary: 'Update API key permissions' })
  @ApiResponse({
    status: 200,
    description: 'Permissions updated successfully',
    type: ApiKey,
  })
  @ApiResponse({ status: 404, description: 'API key not found' })
  updatePermissions(
    @Param('projectId') projectId: string,
    @Param('id') id: string,
    @Body() permissions: Record<string, boolean>,
    @Request() req,
  ) {
    return this.apiKeysService.updatePermissions(id, permissions, req.user);
  }

  @Patch(':id/expiration')
  @ApiOperation({ summary: 'Update API key expiration' })
  @ApiResponse({
    status: 200,
    description: 'Expiration updated successfully',
    type: ApiKey,
  })
  @ApiResponse({ status: 404, description: 'API key not found' })
  updateExpiration(
    @Param('projectId') projectId: string,
    @Param('id') id: string,
    @Body('expires_at') expiresAt: Date,
    @Request() req,
  ) {
    return this.apiKeysService.updateExpiration(id, expiresAt, req.user);
  }
}
