import { IsEnum, IsInt, IsOptional, Min, Max } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { SubscriptionPlan } from '../tenant-subscription.entity';

export class StartTrialDto {
  @ApiProperty({
    description: 'Trial subscription plan',
    enum: SubscriptionPlan,
    example: SubscriptionPlan.PROFESSIONAL,
  })
  @IsEnum(SubscriptionPlan)
  plan: SubscriptionPlan;

  @ApiProperty({
    description: 'Number of trial days',
    minimum: 1,
    maximum: 30,
    default: 14,
    required: false,
  })
  @IsInt()
  @Min(1)
  @Max(30)
  @IsOptional()
  trialDays?: number;
}
