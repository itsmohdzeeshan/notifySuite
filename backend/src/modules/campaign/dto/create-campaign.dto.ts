import { ApiProperty } from '@nestjs/swagger';
import {
  IsString,
  IsOptional,
  IsEnum,
  IsObject,
  IsArray,
  IsDateString,
  IsUUID,
} from 'class-validator';
import {
  CampaignPriority,
  CampaignChannel,
  CampaignStatus,
} from '../entities/campaign.entity';

export class CreateCampaignDto {
  @ApiProperty({ description: 'Campaign title' })
  @IsString()
  title: string;

  @ApiProperty({ description: 'Campaign message' })
  @IsString()
  message: string;

  @ApiProperty({ description: 'Campaign description', required: false })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiProperty({
    description: 'Campaign priority',
    enum: CampaignPriority,
    required: false,
  })
  @IsOptional()
  @IsEnum(CampaignPriority)
  priority?: CampaignPriority;

  @ApiProperty({
    description: 'Campaign channel',
    enum: CampaignChannel,
    required: false,
  })
  @IsOptional()
  @IsEnum(CampaignChannel)
  channel?: CampaignChannel;

  @ApiProperty({
    description: 'Additional data for the campaign',
    required: false,
  })
  @IsOptional()
  @IsObject()
  data?: Record<string, any>;

  @ApiProperty({
    description: 'Filter definition for targeting subscribers',
    required: false,
  })
  @IsOptional()
  @IsObject()
  filterDefinition?: {
    tags?: string[];
    status?: string;
    platform?: string;
    customFilters?: Record<string, any>;
  };

  @ApiProperty({
    description: 'When to schedule the campaign for',
    required: false,
  })
  @IsOptional()
  @IsDateString()
  scheduledAt?: Date;

  @ApiProperty({
    description: 'Cron expression for recurring campaigns',
    required: false,
  })
  @IsOptional()
  @IsString()
  cronExpression?: string;

  @ApiProperty({ description: 'ID of the template to use', required: false })
  @IsOptional()
  @IsUUID()
  templateId?: string;

  @ApiProperty({
    description: 'Campaign status',
    enum: CampaignStatus,
    required: false,
  })
  @IsOptional()
  @IsEnum(CampaignStatus)
  status?: CampaignStatus;

  @ApiProperty({ description: 'Image URL for the campaign', required: false })
  @IsOptional()
  @IsString()
  imageUrl?: string;

  @ApiProperty({ description: 'Logo URL for the campaign', required: false })
  @IsOptional()
  @IsString()
  logoUrl?: string;

  @ApiProperty({ description: 'Deep link for the campaign', required: false })
  @IsOptional()
  @IsString()
  deepLink?: string;
}

export class UpdateCampaignDto {
  @ApiProperty({ description: 'Campaign title', required: false })
  @IsOptional()
  @IsString()
  title?: string;

  @ApiProperty({ description: 'Campaign message', required: false })
  @IsOptional()
  @IsString()
  message?: string;

  @ApiProperty({ description: 'Campaign description', required: false })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiProperty({
    description: 'Campaign priority',
    enum: CampaignPriority,
    required: false,
  })
  @IsOptional()
  @IsEnum(CampaignPriority)
  priority?: CampaignPriority;

  @ApiProperty({
    description: 'Campaign channel',
    enum: CampaignChannel,
    required: false,
  })
  @IsOptional()
  @IsEnum(CampaignChannel)
  channel?: CampaignChannel;

  @ApiProperty({
    description: 'Additional data for the campaign',
    required: false,
  })
  @IsOptional()
  @IsObject()
  data?: Record<string, any>;

  @ApiProperty({
    description: 'Filter definition for targeting subscribers',
    required: false,
  })
  @IsOptional()
  @IsObject()
  filterDefinition?: {
    tags?: string[];
    status?: string;
    platform?: string;
    customFilters?: Record<string, any>;
  };

  @ApiProperty({
    description: 'When to schedule the campaign for',
    required: false,
  })
  @IsOptional()
  @IsDateString()
  scheduledAt?: Date;

  @ApiProperty({
    description: 'Cron expression for recurring campaigns',
    required: false,
  })
  @IsOptional()
  @IsString()
  cronExpression?: string;

  @ApiProperty({ description: 'ID of the template to use', required: false })
  @IsOptional()
  @IsUUID()
  templateId?: string;

  @ApiProperty({
    description: 'Campaign status',
    enum: CampaignStatus,
    required: false,
  })
  @IsOptional()
  @IsEnum(CampaignStatus)
  status?: CampaignStatus;

  @ApiProperty({ description: 'Image URL for the campaign', required: false })
  @IsOptional()
  @IsString()
  imageUrl?: string;

  @ApiProperty({ description: 'Logo URL for the campaign', required: false })
  @IsOptional()
  @IsString()
  logoUrl?: string;

  @ApiProperty({ description: 'Deep link for the campaign', required: false })
  @IsOptional()
  @IsString()
  deepLink?: string;
}

export class CampaignQueryDto {
  @ApiProperty({ description: 'Page number', required: false })
  @IsOptional()
  page?: number;

  @ApiProperty({ description: 'Items per page', required: false })
  @IsOptional()
  limit?: number;

  @ApiProperty({
    description: 'Campaign status filter',
    enum: CampaignStatus,
    required: false,
  })
  @IsOptional()
  @IsEnum(CampaignStatus)
  status?: CampaignStatus;

  @ApiProperty({
    description: 'Campaign channel filter',
    enum: CampaignChannel,
    required: false,
  })
  @IsOptional()
  @IsEnum(CampaignChannel)
  channel?: CampaignChannel;

  @ApiProperty({
    description: 'Search term for title or description',
    required: false,
  })
  @IsOptional()
  @IsString()
  search?: string;
}
