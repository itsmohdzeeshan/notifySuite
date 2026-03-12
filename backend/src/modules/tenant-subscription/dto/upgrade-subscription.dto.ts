import { IsEnum } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { SubscriptionPlan, BillingCycle } from '../tenant-subscription.entity';

export class UpgradeSubscriptionDto {
  @ApiProperty({
    enum: SubscriptionPlan,
    description: 'The new subscription plan to upgrade to',
    example: SubscriptionPlan.PROFESSIONAL,
  })
  @IsEnum(SubscriptionPlan)
  plan: SubscriptionPlan;

  @ApiProperty({
    enum: BillingCycle,
    description: 'The billing cycle for the new plan',
    example: BillingCycle.MONTHLY,
  })
  @IsEnum(BillingCycle)
  billingCycle: BillingCycle;
}
