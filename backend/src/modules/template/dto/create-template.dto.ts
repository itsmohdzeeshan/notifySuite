import { IsString, IsOptional, IsEnum, IsArray } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { TemplateType, TemplateStatus } from '../entities/template.entity';

export class CreateTemplateDto {
  @ApiProperty({ description: 'Name of the template' })
  @IsString()
  name: string;

  @ApiProperty({ description: 'Description of the template', required: false })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiProperty({
    description: 'Status of the template',
    enum: TemplateStatus,
    required: false,
  })
  @IsOptional()
  @IsEnum(TemplateStatus)
  status?: TemplateStatus;

  @ApiProperty({ description: 'Subject of the template' })
  @IsString()
  title: string;

  @ApiProperty({ description: 'Content of the template' })
  @IsString()
  message: string;

  @ApiProperty({
    description: 'Variables used in the template',
    required: false,
  })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  variables?: string[];

  @ApiProperty({
    description: 'Additional metadata for the template',
    required: false,
  })
  @IsOptional()
  metadata?: Record<string, any>;
}
