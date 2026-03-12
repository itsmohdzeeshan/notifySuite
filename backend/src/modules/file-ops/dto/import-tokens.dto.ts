import {
  IsString,
  IsOptional,
  IsEnum,
  IsBoolean,
  IsDateString,
  IsArray,
} from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class ImportTokenDto {
  @ApiProperty({
    description:
      'The FCM/APNS token (optional for web-push tokens which use endpoint)',
  })
  @IsOptional()
  @IsString()
  token?: string;

  @ApiProperty({ description: 'IP address of the device', required: false })
  @IsOptional()
  @IsString()
  ip?: string;

  @ApiProperty({ description: 'Country of the device', required: false })
  @IsOptional()
  @IsString()
  country?: string;

  @ApiProperty({ description: 'State/Province of the device', required: false })
  @IsOptional()
  @IsString()
  state?: string;

  @ApiProperty({ description: 'Browser name', required: false })
  @IsOptional()
  @IsString()
  browser_name?: string;

  @ApiProperty({ description: 'Operating system', required: false })
  @IsOptional()
  @IsString()
  operating_system?: string;

  @ApiProperty({ description: 'Platform (Desktop/Mobile)', required: false })
  @IsOptional()
  @IsString()
  platform?: string;

  @ApiProperty({ description: 'Creation timestamp', required: false })
  @IsOptional()
  @IsDateString()
  created_at?: string;

  @ApiProperty({ description: 'App version', required: false })
  @IsOptional()
  @IsString()
  version?: string;

  @ApiProperty({ description: 'Push endpoint URL', required: false })
  @IsOptional()
  @IsString()
  endpoint?: string;

  @ApiProperty({ description: 'P256DH key for web push', required: false })
  @IsOptional()
  @IsString()
  p256dh?: string;

  @ApiProperty({ description: 'Auth key for web push', required: false })
  @IsOptional()
  @IsString()
  auth?: string;

  @ApiProperty({ description: 'Website URL', required: false })
  @IsOptional()
  @IsString()
  url?: string;

  @ApiProperty({
    description: 'VAPID public key for web push',
    required: false,
  })
  @IsOptional()
  @IsString()
  vapidPublicKey?: string;

  @ApiProperty({
    description: 'VAPID private key for web push',
    required: false,
  })
  @IsOptional()
  @IsString()
  vapidPrivateKey?: string;

  @ApiProperty({
    description: 'Domain for web push subscription',
    required: false,
  })
  @IsOptional()
  @IsString()
  domain?: string;

  @ApiProperty({
    description: 'Email address for web push subscription',
    required: false,
  })
  @IsOptional()
  @IsString()
  email?: string;

  @ApiProperty({ description: 'Whether the token is active', required: false })
  @IsOptional()
  @IsBoolean()
  active?: boolean;

  @ApiProperty({ description: 'City of the device', required: false })
  @IsOptional()
  @IsString()
  city?: string;

  @ApiProperty({ description: 'Region of the device', required: false })
  @IsOptional()
  @IsString()
  region?: string;

  @ApiProperty({ description: 'Timezone of the device', required: false })
  @IsOptional()
  @IsString()
  timezone?: string;

  @ApiProperty({
    description: 'Tags to apply to all imported subscribers',
    required: false,
    type: [String],
  })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  tags?: string[];
}

export class ImportTokensDto {
  @ApiProperty({
    description:
      'VAPID public key for web push (applies to all tokens if not set per token)',
    required: false,
  })
  @IsOptional()
  @IsString()
  vapidPublicKey?: string;

  @ApiProperty({
    description:
      'VAPID private key for web push (applies to all tokens if not set per token)',
    required: false,
  })
  @IsOptional()
  @IsString()
  vapidPrivateKey?: string;

  @ApiProperty({ type: [ImportTokenDto] })
  tokens: ImportTokenDto[];
}

export class ImportTokensResponseDto {
  total: number;
  imported: number;
  updated: number;
  failed: number;
  subscribersCreated: number;
  errors: string[];
  duplicates: number;
  validated: number;
  invalid: number;
  validationErrors: string[];
}
