import { IsString, IsOptional, IsEnum } from 'class-validator';
import { SubscriberTokenType } from '../entities/subscriber-token.entity';

export class AddTokenDto {
  @IsEnum(SubscriberTokenType)
  type: SubscriberTokenType;

  @IsString()
  token: string;

  @IsOptional()
  deviceInfo?: any;

  @IsOptional()
  @IsString()
  appVersion?: string;
}
