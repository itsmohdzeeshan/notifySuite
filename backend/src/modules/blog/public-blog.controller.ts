import {
  Controller,
  Get,
  Param,
  Query,
  UseGuards,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import { BlogService } from './blog.service';
import { BlogQueryDto } from './dto/blog-query.dto';
import { PublicApiAuthGuard } from '../auth/guards/public-api-auth.guard';
import { BlogStatus } from './entities/blog.entity';

@Controller('public/blogs')
@UseGuards(PublicApiAuthGuard)
export class PublicBlogController {
  constructor(private readonly blogService: BlogService) {}

  @Get()
  async findAll(@Query() query: BlogQueryDto) {
    try {
      // Only return published blogs for public API
      const publicQuery = {
        ...query,
        status: BlogStatus.PUBLISHED,
        isActive: true,
      };

      const result = await this.blogService.findAll(publicQuery);
      
      // Transform the response to be more public-friendly
      return {
        success: true,
        data: result.data.map(blog => ({
          id: blog.id,
          title: blog.title,
          slug: blog.slug,
          excerpt: blog.excerpt,
          content: blog.content,
          category: blog.category,
          tags: blog.tags,
          featuredImage: blog.featuredImage,
          author: blog.author,
          publishedAt: blog.publishedAt,
          views: blog.views,
          likes: blog.likes,
          readingTime: blog.readingTime,
          metaTitle: blog.metaTitle,
          metaDescription: blog.metaDescription,
          metaKeywords: blog.metaKeywords,
          isFeatured: blog.isFeatured,
        })),
        pagination: {
          page: result.page,
          limit: result.limit,
          total: result.total,
          totalPages: result.totalPages,
        },
      };
    } catch (error) {
      throw new HttpException(
        'Failed to fetch blogs',
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  @Get('featured')
  async getFeaturedBlogs(@Query() query: { limit?: number }) {
    try {
      const limit = Math.min(query.limit || 5, 20); // Max 20 featured blogs
      
      const result = await this.blogService.findAll({
        status: BlogStatus.PUBLISHED,
        isActive: true,
        isFeatured: true,
        limit,
        page: 1,
        sortBy: 'publishedAt',
        sortOrder: 'desc',
      });

      return {
        success: true,
        data: result.data.map(blog => ({
          id: blog.id,
          title: blog.title,
          slug: blog.slug,
          excerpt: blog.excerpt,
          featuredImage: blog.featuredImage,
          author: blog.author,
          publishedAt: blog.publishedAt,
          views: blog.views,
          likes: blog.likes,
          readingTime: blog.readingTime,
        })),
      };
    } catch (error) {
      throw new HttpException(
        'Failed to fetch featured blogs',
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  @Get('categories')
  async getCategories() {
    try {
      const result = await this.blogService.findAll({
        status: BlogStatus.PUBLISHED,
        isActive: true,
        limit: 1000, // Get all to extract categories
        page: 1,
      });

      // Extract unique categories
      const categories = [...new Set(result.data.map(blog => blog.category))];
      
      return {
        success: true,
        data: categories,
      };
    } catch (error) {
      throw new HttpException(
        'Failed to fetch categories',
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  @Get('tags')
  async getTags() {
    try {
      const result = await this.blogService.findAll({
        status: BlogStatus.PUBLISHED,
        isActive: true,
        limit: 1000, // Get all to extract tags
        page: 1,
      });

      // Extract and flatten all tags
      const allTags = result.data.flatMap(blog => blog.tags || []);
      const uniqueTags = [...new Set(allTags)];
      
      return {
        success: true,
        data: uniqueTags,
      };
    } catch (error) {
      throw new HttpException(
        'Failed to fetch tags',
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  @Get('stats')
  async getStats() {
    try {
      const result = await this.blogService.findAll({
        status: BlogStatus.PUBLISHED,   
        isActive: true,
        limit: 1000,
        page: 1,
      });

      const totalBlogs = result.total;
      const totalViews = result.data.reduce((sum, blog) => sum + (blog.views || 0), 0);
      const totalLikes = result.data.reduce((sum, blog) => sum + (blog.likes || 0), 0);
      const categories = [...new Set(result.data.map(blog => blog.category))];
      const allTags = result.data.flatMap(blog => blog.tags || []);
      const uniqueTags = [...new Set(allTags)];

      return {
        success: true,
        data: {
          totalBlogs,
          totalViews,
          totalLikes,
          totalCategories: categories.length,
          totalTags: uniqueTags.length,
        },
      };
    } catch (error) {
      throw new HttpException(
        'Failed to fetch blog stats',
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  @Get(':slug')
  async findBySlug(@Param('slug') slug: string) {
    try {
      const blog = await this.blogService.findBySlug(slug);
      
      if (!blog || blog.status !== BlogStatus.PUBLISHED || !blog.isActive) {
        throw new HttpException('Blog not found', HttpStatus.NOT_FOUND);
      }

      // Increment view count
      await this.blogService.incrementViews(blog.id);

      return {
        success: true,
        data: {
          id: blog.id,
          title: blog.title,
          slug: blog.slug,
          excerpt: blog.excerpt,
          content: blog.content,
          category: blog.category,
          tags: blog.tags,
          featuredImage: blog.featuredImage,
          author: blog.author,
          publishedAt: blog.publishedAt,
          views: blog.views + 1, // Include the incremented view count
          likes: blog.likes,
          readingTime: blog.readingTime,
          metaTitle: blog.metaTitle,
          metaDescription: blog.metaDescription,
          metaKeywords: blog.metaKeywords,
          isFeatured: blog.isFeatured,
        },
      };
    } catch (error) {
      if (error instanceof HttpException) {
        throw error;
      }
      throw new HttpException(
        'Failed to fetch blog',
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  @Get(':id/like')
  async likeBlog(@Param('id') id: string) {
    try {
      await this.blogService.incrementLikes(id);
      
      return {
        success: true,
        message: 'Blog liked successfully',
      };
    } catch (error) {
      throw new HttpException(
        'Failed to like blog',
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }
}
