import { PartialType } from '@nestjs/mapped-types';
import { CreateSupportTicketDto } from './create-support-ticket.dto';
import { IsOptional, IsDateString } from 'class-validator';

export class UpdateSupportTicketDto extends PartialType(CreateSupportTicketDto) {
  @IsOptional()
  @IsDateString()
  closedAt?: Date;

  @IsOptional()
  @IsDateString()
  resolvedAt?: Date;
}
