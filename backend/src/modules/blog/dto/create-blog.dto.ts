import { IsString, IsOptional, IsEnum, IsArray, IsUrl, IsInt, Min, Max, IsBoolean, ValidateIf } from 'class-validator';
import { Transform } from 'class-transformer';
import { BlogStatus, BlogCategory } from '../entities/blog.entity';

export class CreateBlogDto {
  @IsString()
  title: string;

  @IsString()
  @IsOptional()
  slug?: string;

  @IsString()
  @IsOptional()
  excerpt?: string;

  @IsString()
  content: string;

  @IsString()
  @IsOptional()
  metaTitle?: string;

  @IsString()
  @IsOptional()
  metaDescription?: string;

  @IsString()
  @IsOptional()
  metaKeywords?: string;

  @IsEnum(BlogCategory)
  @IsOptional()
  category?: BlogCategory;

  @IsArray()
  @IsString({ each: true })
  @IsOptional()
  tags?: string[];

  @IsEnum(BlogStatus)
  @IsOptional()
  status?: BlogStatus;

  @IsString()
  @IsOptional()
  @Transform(({ value }) => value === '' ? undefined : value)
  featuredImage?: string;

  @IsString()
  @IsOptional()
  author?: string;

  @IsBoolean()
  @IsOptional()
  isFeatured?: boolean;

  @IsInt()
  @Min(0)
  @IsOptional()
  readingTime?: number;

  @IsOptional()
  publishedAt?: Date;
}
