import {
  IsString,
  IsOptional,
  IsEnum,
  IsArray,
  ValidateNested,
  IsObject,
  IsBoolean,
  IsNumber,
  Min,
  Max,
  IsDefined,
  Matches,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty } from '@nestjs/swagger';
import { ProjectType } from '../entities/project.entity';

class NotificationDefaultsDto {
  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  icon?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  clickAction?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsBoolean()
  badgeCount?: boolean;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsBoolean()
  sound?: boolean;

  @ApiProperty({ required: false, enum: ['default', 'high', 'low'] })
  @IsOptional()
  @IsEnum(['default', 'high', 'low'])
  priority?: 'default' | 'high' | 'low';
}

class QuietHoursDto {
  @ApiProperty({ required: false })
  @IsOptional()
  @IsBoolean()
  enabled: boolean;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  start: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  end: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  timezone: string;
}

class FrequencyCappingDto {
  @ApiProperty({ required: false })
  @IsOptional()
  @IsBoolean()
  enabled: boolean;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsNumber()
  @Min(1)
  @Max(100)
  maxPerDay: number;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsNumber()
  @Min(1)
  @Max(1000)
  maxPerWeek: number;
}

class DeliveryRulesDto {
  @ApiProperty({ required: false })
  @IsOptional()
  @ValidateNested()
  @Type(() => QuietHoursDto)
  quietHours?: QuietHoursDto;

  @ApiProperty({ required: false })
  @IsOptional()
  @ValidateNested()
  @Type(() => FrequencyCappingDto)
  frequencyCapping?: FrequencyCappingDto;
}

class PlatformConfigDto {
  @ApiProperty({ required: false })
  @IsOptional()
  @IsObject()
  sandbox?: {
    android?: {
      enabled: boolean;
      fcmKey?: string;
      packageName?: string;
    };
    ios?: {
      enabled: boolean;
      certificate?: string;
      bundleId?: string;
      teamId?: string;
    };
    web?: {
      enabled: boolean;
      vapidKey?: string;
      origin?: string;
    };
  };

  @ApiProperty({ required: false })
  @IsOptional()
  @IsObject()
  production?: {
    android?: {
      enabled: boolean;
      fcmKey?: string;
      packageName?: string;
    };
    ios?: {
      enabled: boolean;
      certificate?: string;
      bundleId?: string;
      teamId?: string;
    };
    web?: {
      enabled: boolean;
      vapidKey?: string;
      origin?: string;
    };
  };
}

class FirebaseEnvConfigDto {
  @ApiProperty({ type: 'object', additionalProperties: true })
  @IsObject()
  firebaseConfig: Record<string, any>;

  @ApiProperty()
  @IsString()
  vapidKey: string;
}

class EnvironmentConfigDto {
  @ApiProperty()
  @IsString()
  @Matches(/^(?!:\/\/)([a-zA-Z0-9-_]+\.)+[a-zA-Z]{2,}$/, {
    message: 'Domain must be a valid domain (e.g. example.com)',
  })
  domain: string;

  @ApiProperty({ type: FirebaseEnvConfigDto })
  @ValidateNested()
  @Type(() => FirebaseEnvConfigDto)
  @IsDefined()
  firebaseConfig: FirebaseEnvConfigDto;
}

export class CreateProjectDto {
  @ApiProperty()
  @IsString()
  name: string;

  @ApiProperty()
  @IsBoolean()
  @IsOptional()
  useDefaultFirebaseConfig: boolean;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiProperty({ enum: ProjectType, isArray: true })
  @IsArray()
  @IsEnum(ProjectType, { each: true })
  types: ProjectType[];

  @ApiProperty({ required: false })
  @IsOptional()
  @IsObject()
  settings?: {
    sandbox?: {
      notificationDefaults?: NotificationDefaultsDto;
      deliveryRules?: DeliveryRulesDto;
    };
    production?: {
      notificationDefaults?: NotificationDefaultsDto;
      deliveryRules?: DeliveryRulesDto;
    };
  };

  @ApiProperty({ required: false })
  @IsOptional()
  @ValidateNested()
  @Type(() => PlatformConfigDto)
  platformConfig?: PlatformConfigDto;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsObject()
  metadata?: Record<string, any>;
}
