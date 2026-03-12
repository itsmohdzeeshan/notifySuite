import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Delete,
  Put,
  Query,
  Request,
  UseGuards,
} from '@nestjs/common';
import { TagService } from './tag.service';
import { CreateTagDto } from './dto/create-tag.dto';
import { UpdateTagDto } from './dto/update-tag.dto';
import { Tag } from './entities/tag.entity';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { ApiTags } from '@nestjs/swagger';

@ApiTags('tags')
@Controller('projects/:projectId/tags')
@UseGuards(JwtAuthGuard)
export class TagController {
  constructor(private readonly tagService: TagService) {}

  @Post()
  async create(
    @Request() req,
    @Param('projectId') projectId: string,
    @Body() createTagDto: CreateTagDto,
  ): Promise<Tag> {
    const user = req.user;
    const environment = req.environment;
    return this.tagService.create(user.tenant_id, {
      ...createTagDto,
      environment,
      projectId,
    });
  }

  @Get()
  async findAll(
    @Request() req,
    @Param('projectId') projectId: string,
    @Query('tenantId') tenantId: string,
    @Query('page') page = '1',
    @Query('limit') limit = '10',
  ): Promise<{ data: Tag[]; total: number }> {
    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.max(1, parseInt(limit, 10) || 10);
    const skip = (pageNum - 1) * limitNum;
    return this.tagService.findAll(
      projectId,
      tenantId,
      req.environment,
      skip,
      limitNum,
    );
  }

  @Get('subscriber-counts')
  async getSubscriberCounts(
    @Request() req,
    @Param('projectId') projectId: string,
    @Query('tenantId') tenantId: string,
    @Query('tags') tags: string,
  ): Promise<Record<string, number>> {
    const tagNames = tags ? tags.split(',') : [];
    return this.tagService.getSubscriberCountsForTags(
      tagNames,
      projectId,
      tenantId,
      req.environment,
    );
  }



  @Get(':id')
  async findOne(
    @Param('projectId') projectId: string,
    @Param('id') id: string,
    @Query('tenantId') tenantId: string,
  ): Promise<Tag> {
    return this.tagService.findOne(id, projectId, tenantId);
  }

  @Put(':id')
  async update(
    @Param('projectId') projectId: string,
    @Param('id') id: string,
    @Body() updateTagDto: UpdateTagDto,
    @Query('tenantId') tenantId: string,
  ): Promise<Tag> {
    return this.tagService.update(id, updateTagDto, projectId, tenantId);
  }

  @Delete(':id')
  async remove(
    @Param('projectId') projectId: string,
    @Param('id') id: string,
    @Query('tenantId') tenantId: string,
  ): Promise<void> {
    return this.tagService.remove(id, projectId, tenantId);
  }
}
