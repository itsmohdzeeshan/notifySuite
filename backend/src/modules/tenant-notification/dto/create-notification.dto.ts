import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsString,
  IsEnum,
  IsOptional,
  IsNumber,
  Min,
  IsBoolean,
  IsObject,
  IsDate,
} from 'class-validator';
import { Type, Transform } from 'class-transformer';
import {
  TenantNotificationPriority,
  TenantNotificationType,
  TenantNotificationCategory,
} from '../entities/tenant-notification.entity';

export class CreateSystemAlertDto {
  @ApiProperty({ description: 'Tenant ID' })
  @IsString()
  tenantId: string;

  @ApiProperty({ description: 'Notification title' })
  @IsString()
  title: string;

  @ApiProperty({ description: 'Notification message' })
  @IsString()
  message: string;

  @ApiPropertyOptional({
    enum: TenantNotificationPriority,
    default: TenantNotificationPriority.MEDIUM,
  })
  @IsEnum(TenantNotificationPriority)
  @IsOptional()
  priority?: TenantNotificationPriority;

  @ApiPropertyOptional({ description: 'Additional metadata' })
  @IsObject()
  @IsOptional()
  metadata?: Record<string, any>;
}

export class GetNotificationsQueryDto {
  @ApiPropertyOptional({ description: 'Number of records to skip', default: 0 })
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @IsOptional()
  skip?: number;

  @ApiPropertyOptional({
    description: 'Number of records to take',
    default: 10,
  })
  @Type(() => Number)
  @IsNumber()
  @Min(1)
  @IsOptional()
  take?: number;

  @ApiPropertyOptional({ description: 'Filter by read status' })
  @Type(() => Boolean)
  @IsBoolean()
  @IsOptional()
  @Transform(({ value }) => {
    if (typeof value === 'string') {
      return value === 'true';
    }
    return value;
  })
  isRead?: boolean;

  @ApiPropertyOptional({ description: 'Filter by archived status' })
  @Type(() => Boolean)
  @IsBoolean()
  @IsOptional()
  @Transform(({ value }) => {
    if (typeof value === 'string') {
      return value === 'true';
    }
    return value;
  })
  isArchived?: boolean;

  @ApiPropertyOptional({
    enum: TenantNotificationType,
    description: 'Filter by notification type',
  })
  @IsEnum(TenantNotificationType)
  @IsOptional()
  type?: TenantNotificationType;

  @ApiPropertyOptional({
    enum: TenantNotificationCategory,
    description: 'Filter by notification category',
  })
  @IsEnum(TenantNotificationCategory)
  @IsOptional()
  category?: TenantNotificationCategory;

  @ApiPropertyOptional({
    enum: TenantNotificationPriority,
    description: 'Filter by notification priority',
  })
  @IsEnum(TenantNotificationPriority)
  @IsOptional()
  priority?: TenantNotificationPriority;

  @ApiPropertyOptional({ description: 'Filter by start date' })
  @Type(() => Date)
  @IsDate()
  @IsOptional()
  startDate?: Date;

  @ApiPropertyOptional({ description: 'Filter by end date' })
  @Type(() => Date)
  @IsDate()
  @IsOptional()
  endDate?: Date;
}
