import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  Query,
  UseGuards,
  Request,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { SupportTicketService } from './support-ticket.service';
import { CreateSupportTicketDto } from './dto/create-support-ticket.dto';
import { UpdateSupportTicketDto } from './dto/update-support-ticket.dto';
import { SupportTicketQueryDto } from './dto/support-ticket-query.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { UserRole } from '../users/entities/user.entity';
import { TicketStatus } from './entities/support-ticket.entity';

@Controller('support-tickets')
@UseGuards(JwtAuthGuard, RolesGuard)
export class SupportTicketController {
  constructor(private readonly supportTicketService: SupportTicketService) {}

  @Post()
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.USER)
  create(@Body() createSupportTicketDto: CreateSupportTicketDto, @Request() req) {
    return this.supportTicketService.create(createSupportTicketDto, req.user.id, req.user.tenant_id);
  }

  @Get()
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN)
  findAll(@Query() query: SupportTicketQueryDto) {
    return this.supportTicketService.findAll(query);
  }

  @Get('stats')
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN)
  getStats() {
    return this.supportTicketService.getStats();
  }

  @Get(':id')
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN)
  findOne(@Param('id') id: string) {
    return this.supportTicketService.findOne(id);
  }

  @Patch(':id')
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN)
  update(
    @Param('id') id: string,
    @Body() updateSupportTicketDto: UpdateSupportTicketDto,
    @Request() req,
  ) {
    return this.supportTicketService.update(id, updateSupportTicketDto, req.user.id);
  }

  @Patch(':id/assign')
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN)
  @HttpCode(HttpStatus.OK)
  assignTicket(
    @Param('id') id: string,
    @Body() body: { assignedTo: string },
    @Request() req,
  ) {
    return this.supportTicketService.assignTicket(id, body.assignedTo, req.user.id);
  }

  @Patch(':id/status')
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN)
  @HttpCode(HttpStatus.OK)
  changeStatus(
    @Param('id') id: string,
    @Body() body: { status: TicketStatus },
    @Request() req,
  ) {
    return this.supportTicketService.changeStatus(id, body.status, req.user.id);
  }

  @Delete(':id')
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN)
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(@Param('id') id: string) {
    return this.supportTicketService.remove(id);
  }

  // Tenant-specific endpoints
  @Post('tenant')
  @Roles(UserRole.USER)
  createTenantTicket(@Body() createSupportTicketDto: CreateSupportTicketDto, @Request() req) {
    return this.supportTicketService.createTenantTicket(createSupportTicketDto, req.user.id, req.user.tenant_id);
  }

  @Get('tenant')
  @Roles(UserRole.USER)
  getTenantTickets(@Query() query: SupportTicketQueryDto, @Request() req) {
    return this.supportTicketService.findTenantTickets(query, req.user.tenant_id);
  }

  @Get('tenant/:id')
  @Roles(UserRole.USER)
  getTenantTicket(@Param('id') id: string, @Request() req) {
    return this.supportTicketService.findTenantTicket(id, req.user.tenant_id);
  }
}
