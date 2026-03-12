import { IsUUID, IsOptional } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class UpdateTenantOwnershipDto {
  @ApiProperty({
    description: 'ID of the tenant to set as owned',
    required: false,
  })
  @IsOptional()
  @IsUUID()
  owner_tenant_id?: string;
}
