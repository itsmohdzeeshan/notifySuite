import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, Like, FindManyOptions, Between } from 'typeorm';
import { Blog, BlogStatus } from './entities/blog.entity';
import { CreateBlogDto } from './dto/create-blog.dto';
import { UpdateBlogDto } from './dto/update-blog.dto';
import { BlogQueryDto } from './dto/blog-query.dto';

@Injectable()
export class BlogService {
  constructor(
    @InjectRepository(Blog)
    private blogRepository: Repository<Blog>,
  ) {}

  async create(createBlogDto: CreateBlogDto, userId: string, tenantId?: string): Promise<Blog> {
    // Generate slug if not provided
    if (!createBlogDto.slug) {
      createBlogDto.slug = this.generateSlug(createBlogDto.title);
    }

    // Check if slug already exists
    const existingBlog = await this.blogRepository.findOne({
      where: { slug: createBlogDto.slug },
    });

    if (existingBlog) {
      createBlogDto.slug = `${createBlogDto.slug}-${Date.now()}`;
    }

    // Calculate reading time (average 200 words per minute)
    const wordCount = createBlogDto.content.replace(/<[^>]*>/g, '').split(/\s+/).length;
    const readingTime = Math.ceil(wordCount / 200);

    const blog = this.blogRepository.create({
      ...createBlogDto,
      createdById: userId,
      tenantId,
      readingTime,
      publishedAt: createBlogDto.status === BlogStatus.PUBLISHED ? new Date() : undefined,
    });

    return await this.blogRepository.save(blog);
  }

  async findAll(queryDto: BlogQueryDto): Promise<{
    data: Blog[];
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  }> {
    const {
      page = 1,
      limit = 10,
      search,
      status,
      category,
      tag,
      author,
      isFeatured,
      isActive,
      sortBy = 'createdAt',
      sortOrder = 'desc',
      tenantId,
    } = queryDto;

    const whereConditions: any = {};

    if (status) {
      whereConditions.status = status;
    }

    if (category) {
      whereConditions.category = category;
    }

    if (author) {
      whereConditions.author = Like(`%${author}%`);
    }

    if (isFeatured !== undefined) {
      whereConditions.isFeatured = isFeatured;
    }

    if (isActive !== undefined) {
      whereConditions.isActive = isActive;
    }

    if (tenantId) {
      whereConditions.tenantId = tenantId;
    }

    if (search) {
      whereConditions.title = Like(`%${search}%`);
    }

    if (tag) {
      whereConditions.tags = Like(`%${tag}%`);
    }

    const findOptions: FindManyOptions<Blog> = {
      where: whereConditions,
      order: { [sortBy]: sortOrder.toUpperCase() as 'ASC' | 'DESC' },
      skip: (page - 1) * limit,
      take: limit,
      relations: ['createdBy', 'tenant'],
    };

    const [data, total] = await this.blogRepository.findAndCount(findOptions);

    return {
      data,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  async findOne(id: string): Promise<Blog> {
    const blog = await this.blogRepository.findOne({
      where: { id },
      relations: ['createdBy', 'tenant'],
    });

    if (!blog) {
      throw new NotFoundException('Blog not found');
    }

    return blog;
  }


  async update(id: string, updateBlogDto: UpdateBlogDto, userId: string): Promise<Blog> {
    const blog = await this.findOne(id);

    // Check if user has permission to update (created by same user or admin)
    if (blog.createdById !== userId) {
      throw new BadRequestException('You do not have permission to update this blog');
    }

    // Generate slug if title is being updated and slug is not provided
    if (updateBlogDto.title && !updateBlogDto.slug) {
      updateBlogDto.slug = this.generateSlug(updateBlogDto.title);
    }

    // Check if new slug already exists (excluding current blog)
    if (updateBlogDto.slug && updateBlogDto.slug !== blog.slug) {
      const existingBlog = await this.blogRepository.findOne({
        where: { slug: updateBlogDto.slug },
      });

      if (existingBlog) {
        updateBlogDto.slug = `${updateBlogDto.slug}-${Date.now()}`;
      }
    }

    // Calculate reading time if content is being updated
    if (updateBlogDto.content) {
      const wordCount = updateBlogDto.content.replace(/<[^>]*>/g, '').split(/\s+/).length;
      updateBlogDto.readingTime = Math.ceil(wordCount / 200);
    }

    // Set publishedAt if status is being changed to published
    if (updateBlogDto.status === BlogStatus.PUBLISHED && blog.status !== BlogStatus.PUBLISHED) {
      (updateBlogDto as any).publishedAt = new Date();
    }

    // Filter out invalid dates
    const cleanUpdateData = { ...updateBlogDto };
    if (cleanUpdateData.publishedAt && (cleanUpdateData.publishedAt  || isNaN(new Date(cleanUpdateData.publishedAt).getTime()))) {
      delete cleanUpdateData.publishedAt;
    }

    Object.assign(blog, cleanUpdateData);
    return this.blogRepository.save(blog);
  }

  async remove(id: string, userId: string): Promise<void> {
    const blog = await this.findOne(id);

    // Check if user has permission to delete (created by same user or admin)
    if (blog.createdById !== userId) {
      throw new BadRequestException('You do not have permission to delete this blog');
    }

    await this.blogRepository.remove(blog);
  }

  async updateStatus(id: string, status: BlogStatus, userId: string): Promise<Blog> {
    const blog = await this.findOne(id);

    // Check if user has permission to update
    if (blog.createdById !== userId) {
      throw new BadRequestException('You do not have permission to update this blog');
    }

    blog.status = status;
    
    if (status === BlogStatus.PUBLISHED && !blog.publishedAt) {
      blog.publishedAt = new Date();
    }

    return this.blogRepository.save(blog);
  }

  async incrementViews(id: string): Promise<void> {
    await this.blogRepository.increment({ id }, 'views', 1);
  }

  async incrementLikes(id: string): Promise<void> {
    await this.blogRepository.increment({ id }, 'likes', 1);
  }

  async decrementLikes(id: string): Promise<void> {
    await this.blogRepository.decrement({ id }, 'likes', 1);
  }

  async getStats(tenantId?: string): Promise<{
    total: number;
    published: number;
    draft: number;
    archived: number;
    totalViews: number;
    totalLikes: number;
    totalComments: number;
  }> {
    const whereConditions: any = {};
    if (tenantId) {
      whereConditions.tenantId = tenantId;
    }

    const [total, published, draft, archived] = await Promise.all([
      this.blogRepository.count({ where: whereConditions }),
      this.blogRepository.count({ where: { ...whereConditions, status: BlogStatus.PUBLISHED } }),
      this.blogRepository.count({ where: { ...whereConditions, status: BlogStatus.DRAFT } }),
      this.blogRepository.count({ where: { ...whereConditions, status: BlogStatus.ARCHIVED } }),
    ]);

    const stats = await this.blogRepository
      .createQueryBuilder('blog')
      .select('SUM(blog.views)', 'totalViews')
      .addSelect('SUM(blog.likes)', 'totalLikes')
      .addSelect('SUM(blog.comments)', 'totalComments')
      .where(tenantId ? 'blog.tenantId = :tenantId' : '1=1', { tenantId })
      .getRawOne();

    return {
      total,
      published,
      draft,
      archived,
      totalViews: parseInt(stats.totalViews) || 0,
      totalLikes: parseInt(stats.totalLikes) || 0,
      totalComments: parseInt(stats.totalComments) || 0,
    };
  }

  async findBySlug(slug: string): Promise<Blog> {
    const blog = await this.blogRepository.findOne({
      where: { slug },
      relations: ['tenant'],
    });

    if (!blog) {
      throw new NotFoundException('Blog not found');
    }

    return blog;
  }

  private generateSlug(title: string): string {
    return title
      .toLowerCase()
      .replace(/[^a-z0-9 -]/g, '')
      .replace(/\s+/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-+|-+$/g, '');
  }
}
