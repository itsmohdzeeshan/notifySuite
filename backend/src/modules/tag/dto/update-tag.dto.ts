import { IsString, IsOptional, IsBoolean, IsObject } from 'class-validator';

export class UpdateTagDto {
  @IsString()
  id: string;

  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsString()
  colorCode?: string;

  @IsOptional()
  @IsBoolean()
  isSystem?: boolean;

  @IsOptional()
  @IsObject()
  metadata?: Record<string, any>;
}
