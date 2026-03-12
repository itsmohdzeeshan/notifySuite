import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, Like, FindManyOptions } from 'typeorm';
import { SupportTicket, TicketStatus, TicketPriority } from './entities/support-ticket.entity';
import { CreateSupportTicketDto } from './dto/create-support-ticket.dto';
import { UpdateSupportTicketDto } from './dto/update-support-ticket.dto';
import { SupportTicketQueryDto } from './dto/support-ticket-query.dto';

@Injectable()
export class SupportTicketService {
  constructor(
    @InjectRepository(SupportTicket)
    private supportTicketRepository: Repository<SupportTicket>,
  ) {}

  async create(createSupportTicketDto: CreateSupportTicketDto, userId: string, userTenantId?: string): Promise<SupportTicket> {
    // Remove tenantEmail from the DTO as it's not used in admin creation
    const { tenantEmail, ...ticketData } = createSupportTicketDto;
    
    const supportTicket = this.supportTicketRepository.create({
      ...ticketData,
      tenantId: userTenantId, // Use tenant_id from user
      createdBy: userId,
      updatedBy: userId,
    });

    return this.supportTicketRepository.save(supportTicket);
  }

  async findAll(queryDto: SupportTicketQueryDto): Promise<{
    data: SupportTicket[];
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  }> {
    const { page = 1, limit = 10, search, status, priority, tenantId, assignedTo, sortBy = 'createdAt', sortOrder = 'desc' } = queryDto;

    const whereConditions: any = {};

    if (status) {
      whereConditions.status = status;
    }

    if (priority) {
      whereConditions.priority = priority;
    }

    if (tenantId) {
      whereConditions.tenantId = tenantId;
    }

    if (assignedTo) {
      whereConditions.assignedTo = assignedTo;
    }

    if (search) {
      whereConditions.subject = Like(`%${search}%`);
    }

    const findOptions: FindManyOptions<SupportTicket> = {
      where: whereConditions,
      order: { [sortBy]: sortOrder.toUpperCase() as 'ASC' | 'DESC' },
      skip: (page - 1) * limit,
      take: limit,
      relations: ['tenant'],
    };

    const [data, total] = await this.supportTicketRepository.findAndCount(findOptions);

    return {
      data,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  async findOne(id: string): Promise<SupportTicket> {
    const supportTicket = await this.supportTicketRepository.findOne({
      where: { id },
      relations: ['tenant'],
    });

    if (!supportTicket) {
      throw new NotFoundException('Support ticket not found');
    }

    return supportTicket;
  }

  async update(id: string, updateSupportTicketDto: UpdateSupportTicketDto, userId: string): Promise<SupportTicket> {
    const supportTicket = await this.findOne(id);

    // Handle status changes
    if (updateSupportTicketDto.status) {
      if (updateSupportTicketDto.status === TicketStatus.CLOSED && !updateSupportTicketDto.closedAt) {
        updateSupportTicketDto.closedAt = new Date();
      }
      if (updateSupportTicketDto.status === TicketStatus.RESOLVED && !updateSupportTicketDto.resolvedAt) {
        updateSupportTicketDto.resolvedAt = new Date();
      }
    }

    Object.assign(supportTicket, {
      ...updateSupportTicketDto,
      updatedBy: userId,
      updatedAt: new Date(),
    });

    return this.supportTicketRepository.save(supportTicket);
  }

  async remove(id: string): Promise<void> {
    const supportTicket = await this.findOne(id);
    await this.supportTicketRepository.remove(supportTicket);
  }

  async getStats(): Promise<{
    total: number;
    open: number;
    inProgress: number;
    closed: number;
    resolved: number;
    byPriority: Record<TicketPriority, number>;
  }> {
    const [total, open, inProgress, closed, resolved] = await Promise.all([
      this.supportTicketRepository.count(),
      this.supportTicketRepository.count({ where: { status: TicketStatus.OPEN } }),
      this.supportTicketRepository.count({ where: { status: TicketStatus.IN_PROGRESS } }),
      this.supportTicketRepository.count({ where: { status: TicketStatus.CLOSED } }),
      this.supportTicketRepository.count({ where: { status: TicketStatus.RESOLVED } }),
    ]);

    const byPriority = {
      [TicketPriority.LOW]: await this.supportTicketRepository.count({ where: { priority: TicketPriority.LOW } }),
      [TicketPriority.MEDIUM]: await this.supportTicketRepository.count({ where: { priority: TicketPriority.MEDIUM } }),
      [TicketPriority.HIGH]: await this.supportTicketRepository.count({ where: { priority: TicketPriority.HIGH } }),
      [TicketPriority.URGENT]: await this.supportTicketRepository.count({ where: { priority: TicketPriority.URGENT } }),
    };

    return {
      total,
      open,
      inProgress,
      closed,
      resolved,
      byPriority,
    };
  }

  async assignTicket(id: string, assignedTo: string, userId: string): Promise<SupportTicket> {
    return this.update(id, { assignedTo }, userId);
  }

  async changeStatus(id: string, status: TicketStatus, userId: string): Promise<SupportTicket> {
    const updateData: UpdateSupportTicketDto = { status };

    if (status === TicketStatus.CLOSED) {
      updateData.closedAt = new Date();
    }
    if (status === TicketStatus.RESOLVED) {
      updateData.resolvedAt = new Date();
    }

    return this.update(id, updateData, userId);
  }

  // Tenant-specific methods
  async createTenantTicket(createSupportTicketDto: CreateSupportTicketDto, userId: string, userTenantId: string): Promise<SupportTicket> {
    const supportTicket = this.supportTicketRepository.create({
      ...createSupportTicketDto,
      tenantId: userTenantId, // Use tenant_id from user
      createdBy: userId,
      updatedBy: userId,
    });

    return this.supportTicketRepository.save(supportTicket);
  }

  async findTenantTickets(queryDto: SupportTicketQueryDto, userTenantId: string): Promise<{
    data: SupportTicket[];
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  }> {
    const { page = 1, limit = 10, search, status, priority, sortBy = 'createdAt', sortOrder = 'desc' } = queryDto;

    const whereConditions: any = {
      tenantId: userTenantId, // Only tickets for this tenant
    };

    if (status) {
      whereConditions.status = status;
    }

    if (priority) {
      whereConditions.priority = priority;
    }

    const queryBuilder = this.supportTicketRepository.createQueryBuilder('ticket')
      .where(whereConditions);

    if (search) {
      queryBuilder.andWhere(
        '(ticket.subject ILIKE :search OR ticket.description ILIKE :search)',
        { search: `%${search}%` }
      );
    }

    queryBuilder
      .orderBy(`ticket.${sortBy}`, sortOrder.toUpperCase() as 'ASC' | 'DESC')
      .skip((page - 1) * limit)
      .take(limit);

    const [data, total] = await queryBuilder.getManyAndCount();

    return {
      data,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  async findTenantTicket(id: string, userTenantId: string): Promise<SupportTicket> {
    const supportTicket = await this.supportTicketRepository.findOne({
      where: { id, tenantId: userTenantId }
    });

    if (!supportTicket) {
      throw new NotFoundException('Support ticket not found or access denied');
    }

    return supportTicket;
  }
}
