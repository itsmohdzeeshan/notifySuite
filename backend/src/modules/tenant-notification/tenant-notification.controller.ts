import {
  Controller,
  Get,
  Post,
  Param,
  Query,
  Body,
  UseGuards,
  Delete,
  ValidationPipe,
  Req,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiQuery,
} from '@nestjs/swagger';
import { TenantNotificationService } from './tenant-notification.service';
import {
  TenantNotification,
  TenantNotificationType,
  TenantNotificationCategory,
  TenantNotificationPriority,
} from './entities/tenant-notification.entity';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { UserRole } from '../users/entities/user.entity';
import {
  CreateSystemAlertDto,
  GetNotificationsQueryDto,
} from './dto/create-notification.dto';
import { NotificationResponseDto } from './dto/notification-response.dto';

@ApiTags('Tenant Notifications')
@Controller('tenant-notifications')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
export class TenantNotificationController {
  constructor(
    private readonly tenantNotificationService: TenantNotificationService,
  ) {}

  @Get()
  @ApiOperation({ summary: 'Get tenant notifications' })
  @ApiResponse({ status: 200, description: 'Returns list of notifications' })
  @ApiQuery({ name: 'type', enum: TenantNotificationType, required: false })
  @ApiQuery({
    name: 'category',
    enum: TenantNotificationCategory,
    required: false,
  })
  @ApiQuery({
    name: 'priority',
    enum: TenantNotificationPriority,
    required: false,
  })
  @ApiQuery({ name: 'isArchived', type: Boolean, required: false })
  async getNotifications(
    @Query() query: GetNotificationsQueryDto,
    @Req() req,
  ): Promise<{ data: TenantNotification[]; total: number }> {
    const user = req.user;
    console.log(user);
    return this.tenantNotificationService.getTenantNotifications(
      user.tenant_id,
      {
        skip: query.skip,
        take: query.take,
        isRead: query.isRead,
        isArchived: query.isArchived,
        type: query.type as TenantNotificationType,
        category: query.category as TenantNotificationCategory,
        priority: query.priority as TenantNotificationPriority,
        startDate: query.startDate,
        endDate: query.endDate,
      },
    );
  }

  @Get('unread-count')
  @ApiOperation({ summary: 'Get unread notifications count' })
  @ApiResponse({
    status: 200,
    description: 'Returns count of unread notifications',
  })
  async getUnreadCount(@Req() req): Promise<number> {
    const user = req.user;
    console.log('Getting unread count for tenant:', user.tenant_id);
    return this.tenantNotificationService.getUnreadCount(user.tenant_id);
  }

  @Get('action-required-count')
  @ApiOperation({ summary: 'Get count of notifications requiring action' })
  @ApiResponse({
    status: 200,
    description: 'Returns count of notifications requiring action',
  })
  async getActionRequiredCount(@Req() req): Promise<number> {
    const user = req.user;
    console.log('Getting action required count for tenant:', user.tenant_id);
    return this.tenantNotificationService.getActionRequiredCount(
      user.tenant_id,
    );
  }

  @Post(':id/mark-read')
  @ApiOperation({ summary: 'Mark notification as read' })
  @ApiResponse({ status: 200, description: 'Notification marked as read' })
  async markAsRead(
    @Param('id') id: string,
    @Req() req,
  ): Promise<TenantNotification> {
    const user = req.user;
    console.log('Marking notification as read:', {
      id,
      tenantId: user.tenant_id,
    });
    return this.tenantNotificationService.markAsRead(id, user.tenant_id);
  }

  @Post('mark-all-read')
  @ApiOperation({ summary: 'Mark all notifications as read' })
  @ApiResponse({ status: 200, description: 'All notifications marked as read' })
  async markAllAsRead(@Req() req): Promise<void> {
    const user = req.user;
    console.log(
      'Marking all notifications as read for tenant:',
      user.tenant_id,
    );
    return this.tenantNotificationService.markAllAsRead(user.tenant_id);
  }

  @Post(':id/archive')
  @ApiOperation({ summary: 'Archive a notification' })
  @ApiResponse({ status: 200, description: 'Notification archived' })
  async archiveNotification(
    @Param('id') id: string,
    @Req() req,
  ): Promise<TenantNotification> {
    const user = req.user;
    console.log('Archiving notification:', { id, tenantId: user.tenant_id });
    return this.tenantNotificationService.archiveNotification(
      id,
      user.tenant_id,
    );
  }

  @Post('archive-all')
  @ApiOperation({ summary: 'Archive all notifications' })
  @ApiResponse({ status: 200, description: 'All notifications archived' })
  async archiveAllNotifications(@Req() req): Promise<void> {
    const user = req.user;
    console.log('Archiving all notifications for tenant:', user.tenant_id);
    return this.tenantNotificationService.archiveAllNotifications(
      user.tenant_id,
    );
  }

  @Post('system-alert')
  @UseGuards(RolesGuard)
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Create system alert notification' })
  @ApiResponse({
    status: 201,
    description: 'System alert notification created',
  })
  async createSystemAlert(
    @Body(ValidationPipe) data: CreateSystemAlertDto,
  ): Promise<TenantNotification> {
    return this.tenantNotificationService.createSecurityAlertNotification(
      data.tenantId,
      data.title,
      data.message,
      data.metadata || {},
    );
  }

  @Post('cleanup-expired')
  @UseGuards(RolesGuard)
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Clean up expired notifications' })
  @ApiResponse({ status: 200, description: 'Expired notifications cleaned up' })
  async cleanupExpiredNotifications(): Promise<void> {
    return this.tenantNotificationService.cleanupExpiredNotifications();
  }

  @Get('debug')
  @ApiOperation({
    summary: 'Debug endpoint to check all notifications for tenant',
  })
  @ApiResponse({
    status: 200,
    description: 'Returns debug information about notifications',
  })
  async debugNotifications(
    @Req() req,
  ): Promise<{ all: TenantNotification[]; count: number }> {
    const user = req.user;
    console.log('Debug endpoint called for tenant:', user.tenant_id);
    return this.tenantNotificationService.debugTenantNotifications(
      user.tenant_id,
    );
  }

  @Get('debug-schema')
  @ApiOperation({ summary: 'Debug endpoint to check database schema' })
  @ApiResponse({
    status: 200,
    description: 'Returns database schema information',
  })
  async debugSchema(): Promise<any> {
    console.log('Debug schema endpoint called');
    return this.tenantNotificationService.debugDatabaseSchema();
  }
}
