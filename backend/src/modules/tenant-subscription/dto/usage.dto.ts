import { IsEnum, IsInt, IsOptional, Min } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export enum ResourceType {
  PROJECTS = 'projects',
  USERS = 'users',
  SUBSCRIBERS = 'subscribers',
  NOTIFICATIONS = 'notifications',
}

export class UsageCountDto {
  @ApiProperty({
    description: 'Number of resources to increment/decrement',
    minimum: 1,
    default: 1,
    required: false,
  })
  @IsInt()
  @Min(1)
  @IsOptional()
  count?: number;
}

export class ValidateUsageDto extends UsageCountDto {
  @ApiProperty({
    description: 'Type of resource to validate',
    enum: ResourceType,
    example: ResourceType.PROJECTS,
  })
  @IsEnum(ResourceType)
  resourceType: ResourceType;
}
