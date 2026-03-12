import {
  IsString,
  IsOptional,
  IsEnum,
  IsDateString,
  IsObject,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty } from '@nestjs/swagger';
import { ApiKeyEnvironment } from '../entities/api-key.entity';

class ApiKeyPermissions {
  @ApiProperty({ description: 'Read permission', required: false })
  @IsOptional()
  read?: boolean;

  @ApiProperty({ description: 'Write permission', required: false })
  @IsOptional()
  write?: boolean;

  @ApiProperty({ description: 'Delete permission', required: false })
  @IsOptional()
  delete?: boolean;

  @ApiProperty({ description: 'Admin permission', required: false })
  @IsOptional()
  admin?: boolean;
}

export class CreateApiKeyDto {
  @ApiProperty({ description: 'Name of the API key' })
  @IsString()
  name: string;

  @ApiProperty({
    description: 'Environment (production/sandbox)',
    enum: ApiKeyEnvironment,
    default: ApiKeyEnvironment.SANDBOX,
  })
  @IsEnum(ApiKeyEnvironment)
  environment: ApiKeyEnvironment;

  @ApiProperty({ description: 'Expiration date', required: false })
  @IsDateString()
  @IsOptional()
  expires_at?: Date;

  @ApiProperty({
    description: 'API key permissions',
    type: ApiKeyPermissions,
    required: false,
  })
  @IsObject()
  @ValidateNested()
  @Type(() => ApiKeyPermissions)
  @IsOptional()
  permissions?: ApiKeyPermissions;

  @ApiProperty({ description: 'Additional metadata', required: false })
  @IsObject()
  @IsOptional()
  metadata?: Record<string, any>;
}
