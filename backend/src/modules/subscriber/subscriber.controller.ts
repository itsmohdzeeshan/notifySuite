import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Delete,
  Put,
  UseGuards,
  Request,
  Query,
  BadRequestException,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { SubscriberService } from './subscriber.service';
import { CreateSubscriberDto } from './dto/create-subscriber.dto';
import { Subscriber, SubscriberStatus } from './entities/subscriber.entity';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { PaginationDto } from '../../common/dto/pagination.dto';
import { SubscriberTokenType } from './entities/subscriber-token.entity';
import { AddTokenDto } from './dto/add-token.dto';

@ApiTags('subscribers')
@Controller('projects/:projectId/subscribers')
@UseGuards(JwtAuthGuard)
export class SubscriberController {
  constructor(private readonly subscriberService: SubscriberService) {}

  @Post()
  @ApiOperation({ summary: 'Create a new subscriber' })
  @ApiResponse({
    status: 201,
    description: 'Subscriber created successfully',
    type: Subscriber,
  })
  async create(
    @Request() req,
    @Param('projectId') projectId: string,
    @Body() createSubscriberDto: CreateSubscriberDto,
  ): Promise<Subscriber> {
    const environment = req.environment;
    return this.subscriberService.create(
      req.user.tenant_id,
      projectId,
      createSubscriberDto,
      environment,
    );
  }

  @Get('stats')
  async getStats(
    @Request() req,
    @Param('projectId') projectId: string,
  ): Promise<{ total: number; month: number; today: number }> {
    const environment = req.environment;
    return this.subscriberService.getStats(
      req.user.tenant_id,
      projectId,
      environment,
    );
  }

  @Get()
  @ApiOperation({
    summary: 'Get all subscribers for a project (keyset pagination)',
  })
  async findAll(
    @Request() req,
    @Param('projectId') projectId: string,
    @Query('pageSize') pageSize = '10',
    @Query('cursorCreatedAt') cursorCreatedAt?: string,
    @Query('cursorId') cursorId?: string,
  ): Promise<{
    data: Subscriber[];
    nextCursor?: { createdAt: Date; id: string };
  }> {
    const environment =
      req.headers['x-environment'] === 'production' ? 'production' : 'sandbox';
    const pageSizeNum = Math.max(1, parseInt(pageSize, 10) || 10);
    let cursor;
    if (cursorCreatedAt && cursorId) {
      cursor = { createdAt: new Date(cursorCreatedAt), id: cursorId };
    }
    return this.subscriberService.findAllKeyset(
      req.user.tenant_id,
      projectId,
      environment,
      pageSizeNum,
      cursor,
    );
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a specific subscriber' })
  @ApiResponse({ status: 200, description: 'The subscriber', type: Subscriber })
  async findOne(
    @Request() req,
    @Param('projectId') projectId: string,
    @Param('id') id: string,
  ): Promise<Subscriber> {
    return this.subscriberService.findOne(req.user.tenant_id, projectId, id);
  }

  @Put(':id')
  @ApiOperation({ summary: 'Update a subscriber' })
  @ApiResponse({
    status: 200,
    description: 'Subscriber updated successfully',
    type: Subscriber,
  })
  async update(
    @Request() req,
    @Param('projectId') projectId: string,
    @Param('id') id: string,
    @Body() updateData: Partial<CreateSubscriberDto>,
  ): Promise<Subscriber> {
    return this.subscriberService.update(
      req.user.tenant_id,
      projectId,
      id,
      updateData,
    );
  }

  @Put(':id/status')
  @ApiOperation({ summary: 'Update subscriber status' })
  @ApiResponse({
    status: 200,
    description: 'Subscriber status updated successfully',
    type: Subscriber,
  })
  async updateStatus(
    @Request() req,
    @Param('projectId') projectId: string,
    @Param('id') id: string,
    @Body('status') status: SubscriberStatus,
  ): Promise<Subscriber> {
    return this.subscriberService.updateStatus(
      req.user.tenant_id,
      projectId,
      id,
      status,
    );
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete a subscriber' })
  @ApiResponse({ status: 200, description: 'Subscriber deleted successfully' })
  async remove(
    @Request() req,
    @Param('projectId') projectId: string,
    @Param('id') id: string,
  ): Promise<void> {
    return this.subscriberService.remove(req.user.tenant_id, projectId, id);
  }

  @Post(':id/tags')
  @ApiOperation({ summary: 'Add tags to a subscriber' })
  @ApiResponse({
    status: 200,
    description: 'Tags added successfully',
    type: Subscriber,
  })
  async addTags(
    @Request() req,
    @Param('projectId') projectId: string,
    @Param('id') id: string,
    @Body('tags') tags: string[],
  ): Promise<Subscriber> {
    return this.subscriberService.addTags(
      req.user.tenant_id,
      projectId,
      id,
      tags,
    );
  }

  @Delete(':id/tags')
  @ApiOperation({ summary: 'Remove tags from a subscriber' })
  @ApiResponse({
    status: 200,
    description: 'Tags removed successfully',
    type: Subscriber,
  })
  async removeTags(
    @Request() req,
    @Param('projectId') projectId: string,
    @Param('id') id: string,
    @Body('tags') tags: string[],
  ): Promise<Subscriber> {
    return this.subscriberService.removeTags(
      req.user.tenant_id,
      projectId,
      id,
      tags,
    );
  }

  @Put(':id/preferences')
  @ApiOperation({ summary: 'Update subscriber preferences' })
  @ApiResponse({
    status: 200,
    description: 'Preferences updated successfully',
    type: Subscriber,
  })
  async updatePreferences(
    @Request() req,
    @Param('projectId') projectId: string,
    @Param('id') id: string,
    @Body('preferences') preferences: Partial<Subscriber['preferences']>,
  ): Promise<Subscriber> {
    return this.subscriberService.updatePreferences(
      req.user.tenant_id,
      projectId,
      id,
      preferences,
    );
  }

  /**
   * Add a token for a subscriber
   * POST /subscribers/:subscriberId/tokens
   */
  @Post(':subscriberId/tokens')
  async addToken(
    @Param('subscriberId') subscriberId: string,
    @Body() body: AddTokenDto,
  ) {
    const { type, token, deviceInfo, appVersion } = body;
    if (!type || !token)
      throw new BadRequestException('type and token are required');
    return this.subscriberService.addToken(
      subscriberId,
      type,
      token,
      deviceInfo,
      appVersion,
    );
  }

  /**
   * Get enhanced token stats for a subscriber
   * GET /subscribers/:subscriberId/token-stats
   */
  @Get(':subscriberId/token-stats')
  async getTokenStats(@Param('subscriberId') subscriberId: string) {
    return this.subscriberService.getEnhancedTokenStats(subscriberId);
  }

  @Get('analytics/growth')
  async getGrowth(
    @Request() req,
    @Param('projectId') projectId: string,
    @Query('range') range: string = '30d',
  ) {
    const environment = req.environment;
    return this.subscriberService.getGrowthAnalytics(
      req.user.tenant_id,
      projectId,
      environment,
      range,
    );
  }

  @Get('analytics/countries')
  async getCountries(
    @Request() req,
    @Param('projectId') projectId: string,
    @Query('range') range: string = '30d',
  ) {
    const environment = req.environment;
    return this.subscriberService.getCountryAnalytics(
      req.user.tenant_id,
      projectId,
      environment,
      range,
    );
  }

  @Get('analytics/platforms')
  async getPlatforms(
    @Request() req,
    @Param('projectId') projectId: string,
    @Query('range') range: string = '30d',
  ) {
    const environment = req.environment;
    return this.subscriberService.getPlatformAnalytics(
      req.user.tenant_id,
      projectId,
      environment,
      range,
    );
  }

  @Get('analytics/summary')
  async getSummary(@Request() req, @Param('projectId') projectId: string) {
    const environment = req.environment;
    return this.subscriberService.getSummaryAnalytics(
      req.user.tenant_id,
      projectId,
      environment,
    );
  }
}
