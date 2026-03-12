import { IsString, IsOptional, IsEnum, IsObject } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { TenantPlan, TenantStatus } from '../entities/tenant.entity';

export class UpdateTenantDto {
  @ApiProperty({ description: 'Name of the tenant', required: false })
  @IsOptional()
  @IsString()
  name?: string;

  @ApiProperty({ description: 'Slug of the tenant', required: false })
  @IsOptional()
  @IsString()
  slug?: string;

  @ApiProperty({ description: 'Description of the tenant', required: false })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiProperty({
    description: 'Status of the tenant',
    enum: TenantStatus,
    required: false,
  })
  @IsOptional()
  @IsEnum(TenantStatus)
  status?: TenantStatus;

  @ApiProperty({ description: 'Plan type', enum: TenantPlan, required: false })
  @IsOptional()
  @IsEnum(TenantPlan)
  plan?: TenantPlan;

  @ApiProperty({ description: 'Tenant settings', required: false })
  @IsOptional()
  @IsObject()
  settings?: {
    branding?: {
      logo?: string;
      colors?: {
        primary?: string;
        secondary?: string;
      };
      customDomain?: string;
    };
    features?: {
      maxUsers?: number;
      maxProjects?: number;
      maxApiKeys?: number;
      customIntegrations?: boolean;
      advancedAnalytics?: boolean;
    };
    notifications?: {
      emailNotifications?: boolean;
      slackIntegration?: boolean;
      webhookUrl?: string;
    };
  };
}
