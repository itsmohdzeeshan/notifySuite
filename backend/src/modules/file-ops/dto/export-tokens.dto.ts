import {
  IsOptional,
  IsEnum,
  IsString,
  IsBoolean,
  IsDateString,
} from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { SubscriberTokenType } from '../../subscriber/entities/subscriber-token.entity';
import { SubscriberStatus } from '../../subscriber/entities/subscriber.entity';

export class ExportTokensDto {
  @ApiProperty({
    description: 'Export format',
    enum: ['csv', 'json'],
    default: 'csv',
  })
  @IsOptional()
  @IsEnum(['csv', 'json'])
  format?: 'csv' | 'json' = 'csv';

  @ApiProperty({
    description: 'Filter by token type',
    enum: SubscriberTokenType,
    required: false,
  })
  @IsOptional()
  @IsEnum(SubscriberTokenType)
  tokenType?: SubscriberTokenType;

  @ApiProperty({
    description: 'Filter by subscriber status',
    enum: SubscriberStatus,
    required: false,
  })
  @IsOptional()
  @IsEnum(SubscriberStatus)
  subscriberStatus?: SubscriberStatus;

  @ApiProperty({ description: 'Filter by country', required: false })
  @IsOptional()
  @IsString()
  country?: string;

  @ApiProperty({ description: 'Filter by platform', required: false })
  @IsOptional()
  @IsString()
  platform?: string;

  @ApiProperty({ description: 'Filter by browser', required: false })
  @IsOptional()
  @IsString()
  browser?: string;

  @ApiProperty({ description: 'Filter by operating system', required: false })
  @IsOptional()
  @IsString()
  os?: string;

  @ApiProperty({ description: 'Filter by active status', required: false })
  @IsOptional()
  @IsBoolean()
  @Transform(({ value }) => {
    if (value === 'true') return true;
    if (value === 'false') return false;
    return value;
  })
  active?: boolean;

  @ApiProperty({ description: 'Start date for filtering', required: false })
  @IsOptional()
  @IsDateString()
  startDate?: string;

  @ApiProperty({ description: 'End date for filtering', required: false })
  @IsOptional()
  @IsDateString()
  endDate?: string;

  @ApiProperty({
    description: 'Include device info in export',
    required: false,
    default: true,
  })
  @IsOptional()
  @IsBoolean()
  @Transform(({ value }) => {
    if (value === 'true') return true;
    if (value === 'false') return false;
    return value;
  })
  includeDeviceInfo?: boolean = true;

  @ApiProperty({
    description: 'Include usage history in export',
    required: false,
    default: false,
  })
  @IsOptional()
  @IsBoolean()
  @Transform(({ value }) => {
    if (value === 'true') return true;
    if (value === 'false') return false;
    return value;
  })
  includeUsageHistory?: boolean = false;
}
