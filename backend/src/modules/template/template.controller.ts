import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Param,
  Body,
  Request,
  UseGuards,
} from '@nestjs/common';
import { TemplateService } from './template.service';
import { CreateTemplateDto } from './dto/create-template.dto';
import { UpdateTemplateDto } from './dto/update-template.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { ApiBearerAuth } from '@nestjs/swagger';

@Controller('projects/:projectId/templates')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
export class TemplateController {
  constructor(private readonly templateService: TemplateService) {}

  @Get()
  findAll(@Param('projectId') projectId: string, @Request() req) {
    return this.templateService.findAll(projectId, req.user);
  }

  @Get(':id')
  findOne(
    @Param('projectId') projectId: string,
    @Param('id') id: string,
    @Request() req,
  ) {
    return this.templateService.findOne(projectId, id, req.user);
  }

  @Post()
  create(
    @Param('projectId') projectId: string,
    @Body() dto: CreateTemplateDto,
    @Request() req,
  ) {
    return this.templateService.create(projectId, dto, req.user);
  }

  @Put(':id')
  update(
    @Param('projectId') projectId: string,
    @Param('id') id: string,
    @Body() dto: UpdateTemplateDto,
    @Request() req,
  ) {
    return this.templateService.update(projectId, id, dto, req.user);
  }

  @Delete(':id')
  remove(
    @Param('projectId') projectId: string,
    @Param('id') id: string,
    @Request() req,
  ) {
    return this.templateService.remove(projectId, id, req.user);
  }

  @Post(':id/clone')
  clone(
    @Param('projectId') projectId: string,
    @Param('id') id: string,
    @Request() req,
  ) {
    return this.templateService.clone(projectId, id, req.user);
  }
}
