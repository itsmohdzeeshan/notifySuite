import { IsString, IsOptional, IsBoolean } from 'class-validator';

export class ProjectSettingsDto {
  @IsString()
  backgroundColor: string;

  @IsString()
  textColor: string;

  @IsString()
  borderColor: string;

  @IsString()
  placement: string;

  @IsString()
  @IsOptional()
  defaultIconUrl?: string;

  @IsString()
  @IsOptional()
  defaultClickAction?: string;

  @IsString()
  @IsOptional()
  defaultPriority?: string;

  @IsBoolean()
  @IsOptional()
  enableBadgeCount?: boolean;

  @IsBoolean()
  @IsOptional()
  enableSound?: boolean;
  

  @IsString()
  @IsOptional()
  projectName?: string;

  @IsString()
  @IsOptional()
  description?: string;
}
