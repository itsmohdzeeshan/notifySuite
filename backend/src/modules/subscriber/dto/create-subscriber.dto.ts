import {
  IsString,
  IsEmail,
  IsOptional,
  IsEnum,
  IsArray,
  IsObject,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import { SubscriberType } from '../entities/subscriber.entity';

class SubscriberPreferences {
  @IsOptional()
  push?: boolean;

  @IsOptional()
  inapp?: boolean;

  @IsOptional()
  web?: boolean;

  @IsOptional()
  mobile?: boolean;
}

export class CreateSubscriberDto {
  @IsString()
  identifier: string;

  @IsOptional()
  @IsString()
  token: string;

  @IsOptional()
  @IsString()
  name?: string;

  @IsEnum(SubscriberType)
  type: SubscriberType;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  tags?: string[];

  @IsOptional()
  @IsObject()
  @ValidateNested()
  @Type(() => SubscriberPreferences)
  preferences?: SubscriberPreferences;

  @IsOptional()
  @IsObject()
  metadata?: Record<string, any>;
}
