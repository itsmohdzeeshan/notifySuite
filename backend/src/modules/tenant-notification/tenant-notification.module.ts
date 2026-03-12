import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { TenantNotification } from './entities/tenant-notification.entity';
import { TenantNotificationController } from './tenant-notification.controller';
import { TenantNotificationService } from './tenant-notification.service';

@Module({
  imports: [TypeOrmModule.forFeature([TenantNotification])],
  controllers: [TenantNotificationController],
  providers: [TenantNotificationService],
  exports: [TenantNotificationService],
})
export class TenantNotificationModule {}
