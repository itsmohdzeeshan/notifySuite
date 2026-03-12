import { ApiProperty } from '@nestjs/swagger';
import {
  TenantNotificationType,
  TenantNotificationCategory,
  TenantNotificationPriority,
} from '../entities/tenant-notification.entity';

export class NotificationResponseDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  tenantId: string;

  @ApiProperty({ enum: TenantNotificationType })
  type: TenantNotificationType;

  @ApiProperty({ enum: TenantNotificationCategory })
  category: TenantNotificationCategory;

  @ApiProperty({ enum: TenantNotificationPriority })
  priority: TenantNotificationPriority;

  @ApiProperty()
  title: string;

  @ApiProperty()
  message: string;

  @ApiProperty({ required: false })
  metadata?: Record<string, any>;

  @ApiProperty()
  isRead: boolean;

  @ApiProperty()
  isArchived: boolean;

  @ApiProperty({ required: false })
  expiresAt?: string;

  @ApiProperty({ required: false })
  actionRequiredBy?: string;

  @ApiProperty({ required: false })
  actionData?: {
    type: string;
    url?: string;
    buttonText?: string;
    confirmText?: string;
  };

  @ApiProperty()
  createdAt: string;

  @ApiProperty()
  updatedAt: string;
}
