import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  Query,
  UseGuards,
  Request,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { BlogService } from './blog.service';
import { CreateBlogDto } from './dto/create-blog.dto';
import { UpdateBlogDto } from './dto/update-blog.dto';
import { BlogQueryDto } from './dto/blog-query.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { UserRole } from '../users/entities/user.entity';
import { BlogStatus } from './entities/blog.entity';

@Controller('blogs')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN)
export class BlogController {
  constructor(private readonly blogService: BlogService) {}

  @Post()
  create(@Body() createBlogDto: CreateBlogDto, @Request() req) {
    const userId = req.user.id;
    const tenantId = req.user.tenantId;
    return this.blogService.create(createBlogDto, userId, tenantId);
  }

  @Get()
  findAll(@Query() query: BlogQueryDto) {
    return this.blogService.findAll(query);
  }

  @Get('stats')
  getStats(@Query('tenantId') tenantId?: string) {
    return this.blogService.getStats(tenantId);
  }

  @Get('slug/:slug')
  findBySlug(@Param('slug') slug: string) {
    return this.blogService.findBySlug(slug);
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.blogService.findOne(id);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() updateBlogDto: UpdateBlogDto, @Request() req) {
    const userId = req.user.id;
    return this.blogService.update(id, updateBlogDto, userId);
  }

  @Patch(':id/status')
  updateStatus(
    @Param('id') id: string,
    @Body('status') status: BlogStatus,
    @Request() req,
  ) {
    const userId = req.user.id;
    return this.blogService.updateStatus(id, status, userId);
  }

  @Post(':id/view')
  @HttpCode(HttpStatus.OK)
  incrementViews(@Param('id') id: string) {
    return this.blogService.incrementViews(id);
  }

  @Post(':id/like')
  @HttpCode(HttpStatus.OK)
  incrementLikes(@Param('id') id: string) {
    return this.blogService.incrementLikes(id);
  }

  @Delete(':id/like')
  @HttpCode(HttpStatus.OK)
  decrementLikes(@Param('id') id: string) {
    return this.blogService.decrementLikes(id);
  }

  @Delete(':id')
  remove(@Param('id') id: string, @Request() req) {
    const userId = req.user.id;
    return this.blogService.remove(id, userId);
  }
}

