import { IsString, IsOptional, IsEnum } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { TenantPlan } from '../entities/tenant.entity';

export class CreateTenantDto {
  @ApiProperty({ description: 'Name of the tenant' })
  @IsString()
  name: string;

  @ApiProperty({ description: 'Description of the tenant', required: false })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiProperty({
    description: 'Plan type',
    enum: TenantPlan,
    default: TenantPlan.FREE,
  })
  @IsOptional()
  @IsEnum(TenantPlan)
  plan?: TenantPlan;
}
