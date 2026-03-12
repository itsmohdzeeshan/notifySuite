import {
  Injectable,
  NotFoundException,
  BadRequestException,
  forwardRef,
  Inject,
  Logger,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { FindOptionsWhere, Repository, Between } from 'typeorm';
import { Subscriber, SubscriberStatus } from './entities/subscriber.entity';
import { CreateSubscriberDto } from './dto/create-subscriber.dto';
import { TenantService } from '../tenant/tenant.service';
import { UsageService } from '../usage/services/usage.service';
import {
  SubscriberToken,
  SubscriberTokenType,
} from './entities/subscriber-token.entity';
import { In } from 'typeorm';
import { LessThan } from 'typeorm';
import { FirebaseService } from '../firebase/firebase.service';
import { WebPushService } from '../web-push/web-push.service';
import { Project } from '../project/entities/project.entity';

// Helper to get date range
function getSinceDate(range: string): Date {
  const now = new Date();
  let days = 30;
  if (range === '7d') days = 7;
  if (range === '90d') days = 90;
  if (range === '1y') days = 365;
  now.setDate(now.getDate() - days);
  return now;
}

@Injectable()
export class SubscriberService {
  private readonly logger = new Logger(SubscriberService.name);

  constructor(
    @InjectRepository(Subscriber)
    private subscriberRepository: Repository<Subscriber>,
    @InjectRepository(SubscriberToken)
    private subscriberTokenRepository: Repository<SubscriberToken>,
    private tenantService: TenantService,
    private usageService: UsageService,
    private firebaseService: FirebaseService,
    @Inject(forwardRef(() => WebPushService))
    private webPushService: WebPushService,
    @InjectRepository(Project)
    private projectRepository: Repository<Project>,
  ) {}

  async create(
    tenantId: string,
    projectId: string,
    createSubscriberDto: CreateSubscriberDto,
    environment: 'sandbox' | 'production',
  ): Promise<Subscriber> {
    // Check if subscriber with same identifier already exists
    const existingSubscriber = await this.subscriberRepository.findOne({
      where: {
        identifier: createSubscriberDto.identifier,
        projectId,
        environment,
      },
    });

    if (existingSubscriber) {
      throw new BadRequestException(
        'Subscriber with this identifier already exists',
      );
    }

    const subscriber = this.subscriberRepository.create({
      ...createSubscriberDto,
      projectId,
      tenantId,
      environment,
      status: SubscriberStatus.ACTIVE,
      preferences: {
        push: true,
        inapp: false,
        web: true,
        mobile: false,
        ...createSubscriberDto.preferences,
      },
      subscribedAt: new Date(),
    });

    await this.subscriberRepository.save(subscriber);
    
    await this.usageService.incrementSubscriberCount(tenantId, environment);

    if (createSubscriberDto.token) {
      const tokenType = await this.getTokenType(createSubscriberDto.token);
      await this.addToken(
        subscriber.id,
        tokenType ?? SubscriberTokenType.FCM, // or determine type from DTO if available
        createSubscriberDto.token,
        // deviceInfo, appVersion if available
      );
    }
    return subscriber;
  }

  async findAll(
    tenantId: string,
    projectId: string,
    environment: 'sandbox' | 'production',
    skip = 0,
    take = 10,
  ): Promise<{ data: Subscriber[]; total: number }> {
    const [data, total] = await this.subscriberRepository.findAndCount({
      where: {
        tenantId,
        projectId,
        environment,
      },
      relations: ['tokens'],
      order: {
        createdAt: 'DESC',
      },
      skip,
      take,
    });

    // Transform the data to include device and geolocation information
    const transformedData = data.map((subscriber) => {
      const latestToken = subscriber.tokens?.[0]; // Get the most recent token
      const deviceInfo =
        subscriber.metadata?.deviceInfo || latestToken?.deviceInfo;

      return {
        ...subscriber,
        deviceInfo: deviceInfo
          ? {
              browser: deviceInfo.browser?.name,
              os: deviceInfo.os?.name,
              platform: deviceInfo.browser?.platform,
              userAgent: deviceInfo.browser?.userAgent,
              ip: deviceInfo.geo?.ip,
            }
          : undefined,
        lastActive: latestToken?.lastUsedAt || subscriber.updatedAt,
        tokenCount: subscriber.tokens?.length || 0,
        // Include full device info in metadata for expandable rows
        metadata: {
          ...subscriber.metadata,
        },
      };
    });

    return { data: transformedData, total };
  }

  async findAllKeyset(
    tenantId: string,
    projectId: string,
    environment: 'sandbox' | 'production',
    pageSize = 10,
    cursor?: { createdAt: Date; id: string },
  ): Promise<{
    data: Subscriber[];
    nextCursor?: { createdAt: Date; id: string };
  }> {
    // OPTIMIZATION: Only select fields that are actually used in the frontend
    // This reduces memory usage and improves query performance
    const qb = this.subscriberRepository
      .createQueryBuilder('subscriber')
      .select([
        'subscriber.id',
        'subscriber.identifier',
        'subscriber.name',
        'subscriber.type',
        'subscriber.status',
        'subscriber.preferences',
        'subscriber.tags',
        'subscriber.metadata',
        'subscriber.createdAt',
        'subscriber.updatedAt',
        'subscriber.lastActive',
        'subscriber.tenantId',
        'subscriber.projectId',
        'subscriber.environment',
      ])
      .where('subscriber.tenantId = :tenantId', { tenantId })
      .andWhere('subscriber.projectId = :projectId', { projectId })
      .andWhere('subscriber.environment = :environment', { environment })
      .orderBy('subscriber.createdAt', 'DESC')
      .addOrderBy('subscriber.id', 'DESC')
      .limit(pageSize + 1);

    if (cursor) {
      qb.andWhere(
        '(subscriber.createdAt < :createdAt OR (subscriber.createdAt = :createdAt AND subscriber.id < :id))',
        { createdAt: cursor.createdAt, id: cursor.id },
      );
    }

    const data = await qb.getMany();
    let nextCursor;
    if (data.length > pageSize) {
      const last = data[pageSize - 1];
      nextCursor = { createdAt: last.createdAt, id: last.id };
      data.length = pageSize;
    }
    return { data, nextCursor };
  }

  async findOne(
    tenantId: string,
    projectId: string,
    id: string,
  ): Promise<Subscriber> {
    // OPTIMIZATION: Only select fields needed for subscriber details
    // Tokens are fetched separately when needed to reduce memory usage
    const subscriber = await this.subscriberRepository
      .createQueryBuilder('subscriber')
      .select([
        'subscriber.id',
        'subscriber.identifier',
        'subscriber.name',
        'subscriber.type',
        'subscriber.status',
        'subscriber.preferences',
        'subscriber.tags',
        'subscriber.metadata',
        'subscriber.deviceInfo',
        'subscriber.subscribedAt',
        'subscriber.unsubscribedAt',
        'subscriber.lastActive',
        'subscriber.createdAt',
        'subscriber.updatedAt',
        'subscriber.tenantId',
        'subscriber.projectId',
        'subscriber.environment',
      ])
      .where('subscriber.id = :id', { id })
      .andWhere('subscriber.tenantId = :tenantId', { tenantId })
      .andWhere('subscriber.projectId = :projectId', { projectId })
      .getOne();

    if (!subscriber) {
      throw new NotFoundException('Subscriber not found');
    }

    return subscriber;
  }

  async findByFilter(
    filter: FindOptionsWhere<Subscriber>,
  ): Promise<Subscriber[]> {
    return this.subscriberRepository.find({
      where: filter,
      relations: ['tokens'],
    });
  }

  async findByFilterWithPagination(
    filter: FindOptionsWhere<Subscriber>,
    skip: number,
    take: number,
  ): Promise<Subscriber[]> {
    return this.subscriberRepository.find({
      where: filter,
      relations: ['tokens'],
      skip,
      take,
      order: { createdAt: 'ASC' },
    });
  }

  async countByFilter(filter: FindOptionsWhere<Subscriber>): Promise<number> {
    return this.subscriberRepository.count({ where: filter });
  }

  async findByIds(ids: string[]): Promise<Subscriber[]> {
    if (!ids.length) {
      return [];
    }

    // OPTIMIZATION: Only select fields needed for bulk operations
    // Tokens are fetched separately when needed to reduce memory usage
    return this.subscriberRepository
      .createQueryBuilder('subscriber')
      .select([
        'subscriber.id',
        'subscriber.identifier',
        'subscriber.name',
        'subscriber.type',
        'subscriber.status',
        'subscriber.tags',
        'subscriber.metadata',
        'subscriber.createdAt',
        'subscriber.updatedAt',
        'subscriber.tenantId',
        'subscriber.projectId',
        'subscriber.environment',
      ])
      .where('subscriber.id IN (:...ids)', { ids })
      .getMany();
  }

  async update(
    tenantId: string,
    projectId: string,
    id: string,
    updateData: Partial<CreateSubscriberDto>,
  ): Promise<Subscriber> {
    const subscriber = await this.findOne(tenantId, projectId, id);

    Object.assign(subscriber, updateData);
    return this.subscriberRepository.save(subscriber);
  }

  async updateStatus(
    tenantId: string,
    projectId: string,
    id: string,
    status: SubscriberStatus,
  ): Promise<Subscriber> {
    const subscriber = await this.findOne(tenantId, projectId, id);

    subscriber.status = status;
    return this.subscriberRepository.save(subscriber);
  }

  async remove(tenantId: string, projectId: string, id: string): Promise<void> {
    const subscriber = await this.findOne(tenantId, projectId, id);
    await this.subscriberRepository.remove(subscriber);
    await this.usageService.decrementSubscriberCount(
      tenantId,
      subscriber.environment,
    );
  }

  async addTags(
    tenantId: string,
    projectId: string,
    id: string,
    tags: string[],
  ): Promise<Subscriber> {
    const subscriber = await this.findOne(tenantId, projectId, id);

    const uniqueTags = [...new Set([...(subscriber.tags || []), ...tags])];
    subscriber.tags = uniqueTags;

    return this.subscriberRepository.save(subscriber);
  }

  async removeTags(
    tenantId: string,
    projectId: string,
    id: string,
    tags: string[],
  ): Promise<Subscriber> {
    const subscriber = await this.findOne(tenantId, projectId, id);

    subscriber.tags = (subscriber.tags || []).filter(
      (tag) => !tags.includes(tag),
    );
    return this.subscriberRepository.save(subscriber);
  }

  async updatePreferences(
    tenantId: string,
    projectId: string,
    id: string,
    preferences: Partial<Subscriber['preferences']>,
  ): Promise<Subscriber> {
    const subscriber = await this.findOne(tenantId, projectId, id);

    subscriber.preferences = {
      ...subscriber.preferences,
      ...preferences,
    };

    return this.subscriberRepository.save(subscriber);
  }

  // Subscriber Token Methods
  async addToken(
    subscriberId: string,
    type: SubscriberTokenType,
    token: string,
    deviceInfo?: any,
    appVersion?: string,
    webPushData?: any,
  ): Promise<SubscriberToken> {
    // Validate token format based on type
    if (!this.isValidTokenFormat(token, type)) {
      throw new BadRequestException(`Invalid token format for type ${type}`);
    }

    // Geo-IP lookup (stub)
    if (deviceInfo?.geo?.ip && !deviceInfo.geo.country) {
      deviceInfo.geo.country = await this.lookupCountryFromIP(
        deviceInfo.geo.ip,
      );
    }

    // Ensure no duplicate token
    const existing = await this.findExistingToken(type, token, webPushData);

    if (existing) {
      // Update lastUsedAt and deviceInfo if token exists
      existing.lastUsedAt = new Date();
      if (deviceInfo) existing.deviceInfo = deviceInfo;
      if (appVersion) existing.appVersion = appVersion;

      // Update web-push data if it's a web-push token
      if (
        type === SubscriberTokenType.WEB_PUSH &&
        this.webPushService.isValidWebPushToken(token)
      ) {
        const subscription = this.webPushService.parseSubscription(token);
        if (subscription) {
          existing.webPushData = {
            endpoint: subscription.endpoint,
            keys: subscription.keys,
            pushSubscription: subscription,
            mailto: 'mailto:ashish.uniyal320@gmail.com', // Use consistent mailto
            ...(webPushData?.vapidPublicKey && {
              vapidPublicKey: webPushData.vapidPublicKey,
            }),
            ...(webPushData?.vapidPrivateKey && {
              vapidPrivateKey: webPushData.vapidPrivateKey,
            }),
          };
        }
      }

      // Geo-IP lookup for update
      if (existing.deviceInfo?.geo?.ip && !existing.deviceInfo.geo.country) {
        existing.deviceInfo.geo.country = await this.lookupCountryFromIP(
          existing.deviceInfo.geo.ip,
        );
      }
      return this.subscriberTokenRepository.save(existing);
    }

    // Prepare web-push data for new tokens
    let webPushData_: any = null;
    if (
      type === SubscriberTokenType.WEB_PUSH &&
      this.webPushService.isValidWebPushToken(token)
    ) {
      const subscription = this.webPushService.parseSubscription(token);
      if (subscription) {
        webPushData_ = {
          endpoint: subscription.endpoint,
          keys: subscription.keys,
          pushSubscription: subscription,
          mailto: 'mailto:ashish.uniyal320@gmail.com', // Use consistent mailto
          ...(webPushData?.vapidPublicKey && {
            vapidPublicKey: webPushData.vapidPublicKey,
          }),
          ...(webPushData?.vapidPrivateKey && {
            vapidPrivateKey: webPushData.vapidPrivateKey,
          }),
        };
      }
    }

    const newToken = this.subscriberTokenRepository.create({
      subscriberId,
      type,
      token:
        type === SubscriberTokenType.WEB_PUSH
          ? webPushData?.endpoint || this.extractEndpointFromToken(token)
          : token,
      deviceInfo,
      webPushData: webPushData_,
      appVersion,
      lastUsedAt: new Date(),
      validationAttempts: 0,
      lastValidationStatus: 'pending',
      subscriber: { id: subscriberId },
    });

    const savedToken = await this.subscriberTokenRepository.save(newToken);

    // Check if this subscriber was inactive and reactivate them since they now have a token
    const subscriber = await this.subscriberRepository.findOne({
      where: { id: subscriberId },
    });

    if (subscriber && subscriber.status === SubscriberStatus.INACTIVE) {
      await this.subscriberRepository.update(
        { id: subscriberId },
        {
          status: SubscriberStatus.ACTIVE,
          updatedAt: new Date(),
        },
      );
      console.log(`Reactivated subscriber ${subscriberId} due to new token`);
    }

    return savedToken;
  }

  private findExistingToken(
    type: SubscriberTokenType,
    token: string,
    webPushData?: any,
  ): Promise<SubscriberToken | null> {
    if (type === SubscriberTokenType.WEB_PUSH) {
      const endpoint =
        webPushData?.endpoint || this.extractEndpointFromToken(token);
      return this.subscriberTokenRepository.findOne({
        where: [{ token: endpoint }, { webPushData: { endpoint } }],
      });
    }
    return this.subscriberTokenRepository.findOne({ where: { token } });
  }

  private extractEndpointFromToken(token: string): string {
    try {
      const subscription = JSON.parse(token);
      return subscription.endpoint || token;
    } catch {
      return token;
    }
  }
  /**
   * Real geo-IP lookup using geoip-lite. Install with: npm install geoip-lite
   */
  private async lookupCountryFromIP(ip: string): Promise<string> {
    try {
      const geoip = require('geoip-lite');
      const geo = geoip.lookup(ip);
      return geo?.country || 'unknown';
    } catch (e) {
      return 'unknown';
    }
  }

  // Token Validation Retry Logic
  async retryTokenValidation(
    token: string,
    type: SubscriberTokenType,
    maxAttempts: number = 3,
  ): Promise<boolean> {
    let attempts = 0;
    let valid = false;
    while (attempts < maxAttempts && !valid) {
      valid = await this.validateTokenWithServer(token, type);
      attempts++;
      // Update validationAttempts and lastValidationStatus
      await this.subscriberTokenRepository.increment(
        { token },
        'validationAttempts',
        1,
      );
      await this.subscriberTokenRepository.update(
        { token },
        { lastValidationStatus: valid ? 'valid' : 'invalid' },
      );
      await this.trackTokenUsage(token, {
        event: 'validation_attempt',
        metadata: { attempt: attempts, valid },
      });
      if (!valid)
        await new Promise((res) => setTimeout(res, 2 ** attempts * 1000)); // Exponential backoff
    }
    return valid;
  }

  async validateTokenWithServer(
    token: string,
    type: SubscriberTokenType,
  ): Promise<boolean> {
    try {
      let valid = false;
      switch (type) {
        case SubscriberTokenType.FCM:
          return true;
          // valid = await this.firebaseService.validateToken(token);
          break;
        case SubscriberTokenType.APNS:
          valid = true;
          break;
        case SubscriberTokenType.WEB_PUSH:
          // Use WebPushService to validate web-push subscriptions
          if (this.webPushService.isValidWebPushToken(token)) {
            const subscription = this.webPushService.parseSubscription(token);

            if (subscription) {
              valid = true;
              valid =
                await this.webPushService.validateSubscription(subscription);
            }
          } else if (
            token.startsWith('http') &&
            (token.includes('fcm.googleapis.com') ||
              token.includes('endpoint') ||
              token.includes('mozilla'))
          ) {
            // For web-push endpoints, just validate that it's a proper URL
            try {
              new URL(token);
              valid = true;
            } catch {
              valid = false;
            }
          }
          break;
        default:
          valid = false;
      }
      // Update validation status
      await this.subscriberTokenRepository.update(
        { token },
        {
          lastValidationStatus: valid ? 'valid' : 'invalid',
          validationAttempts: () => 'validationAttempts + 1',
        },
      );
      return valid;
    } catch (error) {
      await this.subscriberTokenRepository.update(
        { token },
        {
          lastValidationStatus: 'error',
          validationAttempts: () => 'validationAttempts + 1',
        },
      );
      return false;
    }
  }

  /**
   * OPTIMIZED: Batch fetch tokens for multiple subscribers
   * This reduces N+1 query problem in campaign processing
   */
  async getTokensBatch(subscriberIds: string[]): Promise<Map<string, SubscriberToken[]>> {
    if (subscriberIds.length === 0) {
      return new Map();
    }

    const tokens = await this.subscriberTokenRepository
      .createQueryBuilder('token')
      .where('token.subscriberId IN (:...subscriberIds)', { subscriberIds })
      .andWhere('token.lastValidationStatus != :status', { status: 'invalid' })
      .orderBy('token.lastUsedAt', 'DESC')
      .getMany();

    // Group by subscriber ID
    const tokenMap = new Map<string, SubscriberToken[]>();
    tokens.forEach(token => {
      const existing = tokenMap.get(token.subscriberId) || [];
      existing.push(token);
      tokenMap.set(token.subscriberId, existing);
    });
    
    return tokenMap;
  }

  /**
   * Get tokens for a specific subscriber with only required fields
   * This method is optimized for memory usage and performance
   */
  async getTokensOptimized(subscriberId: string): Promise<SubscriberToken[]> {
    // Use direct query instead of function to avoid parameter binding issues
    const result = await this.subscriberTokenRepository.query(
      `SELECT 
        st.id,
        st."subscriberId" as subscriber_id,
        st.type,
        st.token,
        st."webPushData" as web_push_data,
        st."lastUsedAt" as last_used_at,
        st."lastValidationStatus" as last_validation_status,
        st."createdAt" as created_at,
        st."updatedAt" as updated_at
      FROM subscriber_tokens st
      WHERE st."subscriberId" = $1
        AND st."lastValidationStatus" != 'invalid'
      ORDER BY st."lastUsedAt" DESC`,
      [subscriberId],
    );

    // Convert raw result to SubscriberToken entities
    return result.map(
      (row: any) =>
        ({
          id: row.id,
          subscriberId: row.subscriber_id,
          type: row.type,
          token: row.token,
          webPushData: row.web_push_data,
          lastUsedAt: row.last_used_at,
          lastValidationStatus: row.last_validation_status,
          createdAt: row.created_at,
          updatedAt: row.updated_at,
        }) as SubscriberToken,
    );
  }

  async getTokens(subscriberId: string): Promise<SubscriberToken[]> {
    return this.subscriberTokenRepository.find({
      where: { subscriberId },
      order: { lastUsedAt: 'DESC' },
    });
  }

  /**
   * Gets tokens for multiple subscribers in a single query for bulk operations
   * @param subscriberIds - Array of subscriber IDs
   * @returns Promise<SubscriberToken[]> - Array of tokens for all subscribers
   */
  async getTokensForMultipleSubscribers(
    subscriberIds: string[],
  ): Promise<SubscriberToken[]> {
    if (!subscriberIds.length) {
      return [];
    }

    // OPTIMIZATION: Only select fields needed for notification sending
    // This reduces memory usage significantly for large token datasets
    return this.subscriberTokenRepository
      .createQueryBuilder('token')
      .select([
        'token.id',
        'token.subscriberId',
        'token.type',
        'token.token',
        'token.webPushData',
        'token.lastUsedAt',
        'token.lastValidationStatus',
      ])
      .where('token.subscriberId IN (:...subscriberIds)', { subscriberIds })
      .andWhere('token.lastValidationStatus != :invalidStatus', {
        invalidStatus: 'invalid',
      })
      .orderBy('token.lastUsedAt', 'DESC')
      .getMany();
  }

  /**
   * Gets tokens for a specific subscriber.
   *
   * @param subscriberId - The ID of the subscriber
   * @returns Promise<SubscriberToken[]> - Array of tokens for the subscriber
   */
  async getAllTokensForProject(
    projectId: string,
    environment: 'sandbox' | 'production',
  ): Promise<SubscriberToken[]> {
    // OPTIMIZATION: Only select fields needed for project-wide token operations
    return this.subscriberTokenRepository
      .createQueryBuilder('token')
      .select([
        'token.id',
        'token.subscriberId',
        'token.type',
        'token.token',
        'token.webPushData',
        'token.lastUsedAt',
        'token.lastValidationStatus',
        'token.deviceInfo',
      ])
      .leftJoin('token.subscriber', 'subscriber')
      .addSelect(['subscriber.id', 'subscriber.status'])
      .where('subscriber.projectId = :projectId', { projectId })
      .andWhere('subscriber.environment = :environment', { environment })
      .andWhere('subscriber.status = :status', {
        status: SubscriberStatus.ACTIVE,
      })
      .orderBy('token.lastUsedAt', 'DESC')
      .getMany();
  }

  async removeToken(token: string): Promise<void> {
    // Handle JSON string format for web-push tokens
    let searchToken = token;
    if (
      token.startsWith('{') &&
      token.includes('"endpoint"') &&
      token.includes('"keys"')
    ) {
      try {
        const subscriptionData = JSON.parse(token);
        if (subscriptionData.endpoint) {
          searchToken = subscriptionData.endpoint;
        }
      } catch (parseError) {
        console.warn(
          `Failed to parse token as JSON in removeToken: ${parseError.message}`,
        );
      }
    }

    // Remove token by both token field and webPushData endpoint
    const tokenRecord = await this.subscriberTokenRepository.findOne({
      where: [
        { token: searchToken },
        { webPushData: { endpoint: searchToken } },
      ],
    });

    if (tokenRecord) {
      const subscriberId = tokenRecord.subscriberId;
      await this.subscriberTokenRepository.delete({ id: tokenRecord.id });

      // Check if this subscriber now has no tokens and mark as inactive if needed
      await this.markSubscriberInactiveIfNoTokens(subscriberId);
    }
  }

  async removeTokens(tokens: string[]): Promise<void> {
    // Handle JSON string format for web-push tokens
    const processedTokens = tokens.map((token) => {
      if (
        token.startsWith('{') &&
        token.includes('"endpoint"') &&
        token.includes('"keys"')
      ) {
        try {
          const subscriptionData = JSON.parse(token);
          if (subscriptionData.endpoint) {
            return subscriptionData.endpoint;
          }
        } catch (parseError) {
          console.warn(
            `Failed to parse token as JSON in removeTokens: ${parseError.message}`,
          );
        }
      }
      return token;
    });

    // Remove tokens by both token field and webPushData endpoint
    const tokenRecords = await this.subscriberTokenRepository.find({
      where: [
        { token: In(processedTokens) },
        { webPushData: { endpoint: In(processedTokens) } },
      ],
      relations: ['subscriber'],
    });

    if (tokenRecords.length > 0) {
      const tokenIds = tokenRecords.map((record) => record.id);
      await this.subscriberTokenRepository.delete({ id: In(tokenIds) });

      // Check which subscribers now have no tokens and mark them as inactive
      const affectedSubscriberIds = [
        ...new Set(tokenRecords.map((record) => record.subscriberId)),
      ];
      await this.markSubscribersInactiveIfNoTokens(affectedSubscriberIds);
    }
  }

  /**
   * Marks subscribers as inactive if they have no tokens
   * @param subscriberIds - Array of subscriber IDs to check
   */
  async markSubscribersInactiveIfNoTokens(
    subscriberIds: string[],
  ): Promise<void> {
    if (!subscriberIds.length) return;

    // Get current token counts for these subscribers
    const tokenCounts = await this.subscriberTokenRepository
      .createQueryBuilder('token')
      .select('token.subscriberId', 'subscriberId')
      .addSelect('COUNT(*)', 'tokenCount')
      .where('token.subscriberId IN (:...subscriberIds)', { subscriberIds })
      .groupBy('token.subscriberId')
      .getRawMany();

    // Create a map of subscriber ID to token count
    const tokenCountMap = new Map(
      tokenCounts.map((item) => [item.subscriberId, parseInt(item.tokenCount)]),
    );

    // Find subscribers with no tokens
    const subscribersWithNoTokens = subscriberIds.filter((id) => {
      const count = tokenCountMap.get(id) || 0;
      return count === 0;
    });

    if (subscribersWithNoTokens.length > 0) {
      // Mark these subscribers as inactive
      await this.subscriberRepository.update(
        { id: In(subscribersWithNoTokens) },
        {
          status: SubscriberStatus.INACTIVE,
          updatedAt: new Date(),
        },
      );

      console.log(
        `Marked ${subscribersWithNoTokens.length} subscribers as inactive due to no tokens:`,
        subscribersWithNoTokens,
      );
    }
  }

  /**
   * Marks a specific subscriber as inactive if they have no tokens
   * @param subscriberId - The subscriber ID to check
   */
  async markSubscriberInactiveIfNoTokens(subscriberId: string): Promise<void> {
    const tokenCount = await this.subscriberTokenRepository.count({
      where: { subscriberId },
    });

    if (tokenCount === 0) {
      await this.subscriberRepository.update(
        { id: subscriberId },
        {
          status: SubscriberStatus.INACTIVE,
          updatedAt: new Date(),
        },
      );
      console.log(
        `Marked subscriber ${subscriberId} as inactive due to no tokens`,
      );
    }
  }

  async validateAndCleanupTokens(
    tokens: string[],
  ): Promise<{ valid: string[]; invalid: string[] }> {
    const uniqueTokens = Array.from(new Set(tokens));
    const valid: string[] = [];
    const invalid: string[] = [];

    for (const token of uniqueTokens) {
      try {
        // Basic format validation
        const tokenType = await this.getTokenType(token);
        if (!tokenType || !this.isValidTokenFormat(token, tokenType)) {
          invalid.push(token);
          continue;
        }

        // Check if token exists in our database
        const exists = await this.subscriberTokenRepository.findOne({
          where: { token },
        });
        if (!exists) {
          invalid.push(token);
          continue;
        }

        valid.push(token);
      } catch (error) {
        invalid.push(token);
      }
    }

    // Remove invalid tokens from database
    if (invalid.length > 0) {
      await this.removeTokens(invalid);
    }

    return { valid, invalid };
  }

  isValidTokenFormat(token: string, type: SubscriberTokenType): boolean {
    if (!token || typeof token !== 'string') return false;
    console.log('Hi here i am 2', token);
    switch (type) {
      case SubscriberTokenType.FCM:
        // FCM tokens are typically 140-160 characters and contain specific characters
        return (
          token.length >= 140 &&
          token.length <= 160 &&
          /^[A-Za-z0-9\-_=:.]+$/.test(token)
        );

      case SubscriberTokenType.APNS:
        // APNS tokens are 64 characters and contain only hex characters
        return token.length === 64 && /^[0-9A-Fa-f]{64}$/.test(token);

      case SubscriberTokenType.WEB_PUSH:
        // Use WebPushService to validate web-push subscription format

        console.log('Hi here i am 1', token);
        if (this.webPushService.isValidWebPushToken(token)) {
          return true;
        }
        // Also validate web-push endpoints (URLs)
        console.log('Hi here i am', token);
        if (
          token.startsWith('http') &&
          (token.includes('fcm.googleapis.com') ||
            token.includes('endpoint') ||
            token.includes('mozilla'))
        ) {
          return true;
        }
        return false;

      default:
        return false;
    }
  }

  async getTokenType(token: string): Promise<SubscriberTokenType | null> {
    // Try to determine token type based on format
    if (token.length === 64) return SubscriberTokenType.APNS;
    if (token.length >= 140 && token.length <= 160)
      return SubscriberTokenType.FCM;
    if (this.webPushService.isValidWebPushToken(token))
      return SubscriberTokenType.WEB_PUSH;

    // Check if it's a web-push endpoint (URL)
    if (
      token.startsWith('http') &&
      (token.includes('fcm.googleapis.com') ||
        token.includes('endpoint') ||
        token.includes('mozilla'))
    ) {
      return SubscriberTokenType.WEB_PUSH;
    }

    return null;
  }

  async getActiveTokens(subscriberId: string): Promise<string[]> {
    const tokens = await this.subscriberTokenRepository.find({
      where: { subscriberId },
      select: ['token'],
    });
    return tokens.map((t) => t.token);
  }

  async updateTokenLastUsed(token: string): Promise<void> {
    await this.subscriberTokenRepository.update(
      { token },
      { lastUsedAt: new Date() },
    );
  }

  // Token Analytics Methods
  async getTokenStats(subscriberId: string): Promise<{
    total: number;
    byType: Record<SubscriberTokenType, number>;
    activeLast30Days: number;
    inactiveTokens: number;
  }> {
    const tokens = await this.subscriberTokenRepository.find({
      where: { subscriberId },
    });

    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const byType = tokens.reduce(
      (acc, token) => {
        acc[token.type] = (acc[token.type] || 0) + 1;
        return acc;
      },
      {} as Record<SubscriberTokenType, number>,
    );

    const activeLast30Days = tokens.filter(
      (t) => t.lastUsedAt && t.lastUsedAt > thirtyDaysAgo,
    ).length;
    const inactiveTokens = tokens.filter(
      (t) => !t.lastUsedAt || t.lastUsedAt < thirtyDaysAgo,
    ).length;

    return {
      total: tokens.length,
      byType,
      activeLast30Days,
      inactiveTokens,
    };
  }

  async bulkRemoveInactiveTokens(daysInactive: number = 30): Promise<number> {
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - daysInactive);

    const result = await this.subscriberTokenRepository.delete({
      lastUsedAt: LessThan(cutoffDate),
    });

    return result.affected || 0;
  }

  // Token Migration Utilities
  async migrateTokens(
    fromSubscriberId: string,
    toSubscriberId: string,
    options: {
      mergeExisting?: boolean;
      updateLastUsed?: boolean;
    } = {},
  ): Promise<{ migrated: number; skipped: number }> {
    const tokens = await this.subscriberTokenRepository.find({
      where: { subscriberId: fromSubscriberId },
    });

    let migrated = 0;
    let skipped = 0;

    for (const token of tokens) {
      try {
        const existing = await this.subscriberTokenRepository.findOne({
          where: { token: token.token },
        });

        if (existing && !options.mergeExisting) {
          skipped++;
          continue;
        }

        if (existing && options.mergeExisting) {
          await this.subscriberTokenRepository.update(
            { token: token.token },
            {
              subscriberId: toSubscriberId,
              lastUsedAt: options.updateLastUsed
                ? new Date()
                : token.lastUsedAt,
            },
          );
        } else {
          await this.subscriberTokenRepository.save({
            ...token,
            id: undefined, // Let TypeORM generate new ID
            subscriberId: toSubscriberId,
            lastUsedAt: options.updateLastUsed ? new Date() : token.lastUsedAt,
          });
        }
        migrated++;
      } catch (error) {
        skipped++;
      }
    }

    return { migrated, skipped };
  }

  // Token Health Check
  async checkTokenHealth(subscriberId: string): Promise<{
    total: number;
    valid: number;
    invalid: number;
    inactive: number;
    byType: Record<
      SubscriberTokenType,
      {
        total: number;
        valid: number;
        invalid: number;
      }
    >;
  }> {
    const tokens = await this.subscriberTokenRepository.find({
      where: { subscriberId },
    });

    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const byType = tokens.reduce(
      (acc, token) => {
        if (!acc[token.type]) {
          acc[token.type] = { total: 0, valid: 0, invalid: 0 };
        }
        acc[token.type].total++;

        const isValid = this.isValidTokenFormat(token.token, token.type);
        if (isValid) {
          acc[token.type].valid++;
        } else {
          acc[token.type].invalid++;
        }

        return acc;
      },
      {} as Record<
        SubscriberTokenType,
        { total: number; valid: number; invalid: number }
      >,
    );

    const valid = tokens.filter((t) =>
      this.isValidTokenFormat(t.token, t.type),
    ).length;
    const invalid = tokens.filter(
      (t) => !this.isValidTokenFormat(t.token, t.type),
    ).length;
    const inactive = tokens.filter(
      (t) => !t.lastUsedAt || t.lastUsedAt < thirtyDaysAgo,
    ).length;

    return {
      total: tokens.length,
      valid,
      invalid,
      inactive,
      byType,
    };
  }

  async getStats(
    tenantId: string,
    projectId: string,
    environment: 'sandbox' | 'production',
  ) {
    // compute your date boundaries in JS so you don't wrap the column in a function
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);

    const startOfTomorrow = new Date(startOfToday);
    startOfTomorrow.setDate(startOfToday.getDate() + 1);

    const startOfThisMonth = new Date(
      startOfToday.getFullYear(),
      startOfToday.getMonth(),
      1,
    );
    const startOfNextMonth = new Date(
      startOfThisMonth.getFullYear(),
      startOfThisMonth.getMonth() + 1,
      1,
    );

    const base = this.subscriberRepository
      .createQueryBuilder('s')
      .where('s.tenantId = :tenantId', { tenantId })
      .andWhere('s.projectId = :projectId', { projectId })
      .andWhere('s.environment = :environment', { environment });

    const [total, month, today] = await Promise.all([
      base.clone().select('COUNT(*)', 'cnt').getRawOne(),
      base
        .clone()
        .andWhere(
          's."createdAt" >= :startOfThisMonth AND s."createdAt" < :startOfNextMonth',
          { startOfThisMonth, startOfNextMonth },
        )
        .select('COUNT(*)', 'cnt')
        .getRawOne(),
      base
        .clone()
        .andWhere(
          's."createdAt" >= :startOfToday AND s."createdAt" < :startOfTomorrow',
          { startOfToday, startOfTomorrow },
        )
        .select('COUNT(*)', 'cnt')
        .getRawOne(),
    ]);

    return {
      total: Number(total),
      month: Number(month),
      today: Number(today),
    };
  }

  /**
   * Get count of active subscribers for analytics
   */
  async getActiveSubscribersCount(
    tenantId: string,
    projectId: string,
    environment: 'sandbox' | 'production',
  ): Promise<number> {
    return this.subscriberRepository.count({
      where: {
        tenantId,
        projectId,
        environment,
        status: SubscriberStatus.ACTIVE,
      },
    });
  }

  /**
   * Get count of inactive subscribers for analytics
   */
  async getInactiveSubscribersCount(
    tenantId: string,
    projectId: string,
    environment: 'sandbox' | 'production',
  ): Promise<number> {
    return this.subscriberRepository.count({
      where: {
        tenantId,
        projectId,
        environment,
        status: SubscriberStatus.INACTIVE,
      },
    });
  }

  // Token Usage Tracking
  async trackTokenUsage(
    token: string,
    usage: {
      event:
        | 'notification_sent'
        | 'notification_delivered'
        | 'notification_opened'
        | 'token_refreshed'
        | 'validation_attempt'
        | 'token_rotation_scheduled';
      metadata?: Record<string, any>;
    },
  ): Promise<void> {
    // Handle JSON string format for web-push tokens
    let searchToken = token;
    if (
      token.startsWith('{') &&
      token.includes('"endpoint"') &&
      token.includes('"keys"')
    ) {
      try {
        const subscriptionData = JSON.parse(token);
        if (subscriptionData.endpoint) {
          searchToken = subscriptionData.endpoint;
        }
      } catch (parseError) {
        console.warn(
          `Failed to parse token as JSON in trackTokenUsage: ${parseError.message}`,
        );
      }
    }

    const tokenRecord = await this.subscriberTokenRepository.findOne({
      where: [
        { token: searchToken },
        { webPushData: { endpoint: searchToken } },
      ],
    });

    if (!tokenRecord) {
      console.warn(
        `Token not found for tracking usage: ${searchToken.substring(0, 50)}...`,
      );
      return; // Don't throw error, just log and return
    }

    const usageHistory = tokenRecord.usageHistory || [];
    usageHistory.push({
      timestamp: new Date(),
      event: usage.event,
      metadata: usage.metadata,
    });

    await this.subscriberTokenRepository.update(
      { id: tokenRecord.id },
      {
        lastUsedAt: new Date(),
        usageHistory,
      },
    );
  }

  async getTokenUsageHistory(
    token: string,
    limit: number = 10,
  ): Promise<
    Array<{
      timestamp: Date;
      event: string;
      metadata?: Record<string, any>;
    }>
  > {
    // Handle JSON string format for web-push tokens
    let searchToken = token;
    if (
      token.startsWith('{') &&
      token.includes('"endpoint"') &&
      token.includes('"keys"')
    ) {
      try {
        const subscriptionData = JSON.parse(token);
        if (subscriptionData.endpoint) {
          searchToken = subscriptionData.endpoint;
        }
      } catch (parseError) {
        console.warn(
          `Failed to parse token as JSON in getTokenUsageHistory: ${parseError.message}`,
        );
      }
    }

    const tokenRecord = await this.subscriberTokenRepository.findOne({
      where: [
        { token: searchToken },
        { webPushData: { endpoint: searchToken } },
      ],
    });

    if (!tokenRecord?.usageHistory) return [];
    return tokenRecord.usageHistory.slice(-limit);
  }

  // Token Rotation/Refresh
  async rotateToken(
    oldToken: string,
    newToken: string,
    type: SubscriberTokenType,
    deviceInfo?: any,
    appVersion?: string,
  ): Promise<SubscriberToken> {
    // Handle JSON string format for web-push tokens
    let searchOldToken = oldToken;
    if (
      oldToken.startsWith('{') &&
      oldToken.includes('"endpoint"') &&
      oldToken.includes('"keys"')
    ) {
      try {
        const subscriptionData = JSON.parse(oldToken);
        if (subscriptionData.endpoint) {
          searchOldToken = subscriptionData.endpoint;
        }
      } catch (parseError) {
        console.warn(
          `Failed to parse oldToken as JSON in rotateToken: ${parseError.message}`,
        );
      }
    }

    const existing = await this.subscriberTokenRepository.findOne({
      where: [
        { token: searchOldToken },
        { webPushData: { endpoint: searchOldToken } },
      ],
    });

    if (!existing) {
      throw new NotFoundException('Old token not found');
    }

    // Validate new token
    if (!this.isValidTokenFormat(newToken, type)) {
      throw new BadRequestException('Invalid new token format');
    }

    // Create new token record
    const newTokenRecord = await this.addToken(
      existing.subscriberId,
      type,
      newToken,
      deviceInfo || existing.deviceInfo,
      appVersion || existing.appVersion,
      existing.webPushData,
    );

    // Track token rotation
    await this.trackTokenUsage(newToken, {
      event: 'token_refreshed',
      metadata: { oldToken },
    });

    // Remove old token
    await this.removeToken(oldToken);

    return newTokenRecord;
  }

  // Enhanced Analytics
  async getEnhancedTokenStats(subscriberId: string): Promise<{
    total: number;
    byType: Record<
      SubscriberTokenType,
      {
        total: number;
        active: number;
        inactive: number;
        lastUsed: Date | null;
        usageCount: number;
      }
    >;
    usageTrends: {
      daily: Record<string, number>;
      weekly: Record<string, number>;
      monthly: Record<string, number>;
    };
    deliveryStats: {
      sent: number;
      delivered: number;
      opened: number;
      failed: number;
    };
    // New metrics
    engagementMetrics: {
      deliveryRate: number;
      openRate: number;
      averageDeliveryTime: number;
      averageOpenTime: number;
      retentionRate: number;
    };
    timeBasedMetrics: {
      byHour: Record<number, number>;
      byDayOfWeek: Record<number, number>;
      peakHours: Array<{ hour: number; count: number }>;
    };
  }> {
    const tokens = await this.subscriberTokenRepository.find({
      where: { subscriberId },
    });

    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    // Initialize stats
    const byType = {} as Record<
      SubscriberTokenType,
      {
        total: number;
        active: number;
        inactive: number;
        lastUsed: Date | null;
        usageCount: number;
      }
    >;

    const usageTrends = {
      daily: {},
      weekly: {},
      monthly: {},
    };

    const deliveryStats = {
      sent: 0,
      delivered: 0,
      opened: 0,
      failed: 0,
    };

    // New metrics initialization
    const timeBasedMetrics = {
      byHour: {} as Record<number, number>,
      byDayOfWeek: {} as Record<number, number>,
      peakHours: [] as Array<{ hour: number; count: number }>,
    };

    let totalDeliveryTime = 0;
    let totalOpenTime = 0;
    let deliveryCount = 0;
    let openCount = 0;

    // Process each token
    for (const token of tokens) {
      // Initialize type stats if not exists
      if (!byType[token.type]) {
        byType[token.type] = {
          total: 0,
          active: 0,
          inactive: 0,
          lastUsed: null,
          usageCount: 0,
        };
      }

      // Update type stats
      byType[token.type].total++;
      if (token.lastUsedAt && token.lastUsedAt > thirtyDaysAgo) {
        byType[token.type].active++;
      } else {
        byType[token.type].inactive++;
      }
      byType[token.type].lastUsed = token.lastUsedAt;
      byType[token.type].usageCount = token.usageHistory?.length || 0;

      // Process usage history
      if (token.usageHistory) {
        const sentEvents = new Map<
          string,
          { timestamp: Date; metadata?: any }
        >();

        for (const usage of token.usageHistory) {
          const date = new Date(usage.timestamp);

          // Time-based metrics
          const hour = date.getHours();
          const dayOfWeek = date.getDay();

          timeBasedMetrics.byHour[hour] =
            (timeBasedMetrics.byHour[hour] || 0) + 1;
          timeBasedMetrics.byDayOfWeek[dayOfWeek] =
            (timeBasedMetrics.byDayOfWeek[dayOfWeek] || 0) + 1;

          // Track delivery and open times
          if (usage.event === 'notification_sent') {
            sentEvents.set(usage.metadata?.messageId, {
              timestamp: date,
              metadata: usage.metadata,
            });
          } else if (
            usage.event === 'notification_delivered' &&
            usage.metadata?.messageId
          ) {
            const sentEvent = sentEvents.get(usage.metadata.messageId);
            if (sentEvent) {
              totalDeliveryTime +=
                date.getTime() - sentEvent.timestamp.getTime();
              deliveryCount++;
            }
          } else if (
            usage.event === 'notification_opened' &&
            usage.metadata?.messageId
          ) {
            const sentEvent = sentEvents.get(usage.metadata.messageId);
            if (sentEvent) {
              totalOpenTime += date.getTime() - sentEvent.timestamp.getTime();
              openCount++;
            }
          }
        }
      }
    }

    // Calculate peak hours
    timeBasedMetrics.peakHours = Object.entries(timeBasedMetrics.byHour)
      .map(([hour, count]) => ({ hour: parseInt(hour), count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);

    // Calculate engagement metrics
    const engagementMetrics = {
      deliveryRate: deliveryStats.sent
        ? (deliveryStats.delivered / deliveryStats.sent) * 100
        : 0,
      openRate: deliveryStats.delivered
        ? (deliveryStats.opened / deliveryStats.delivered) * 100
        : 0,
      averageDeliveryTime: deliveryCount
        ? totalDeliveryTime / deliveryCount
        : 0,
      averageOpenTime: openCount ? totalOpenTime / openCount : 0,
      retentionRate: tokens.length
        ? (tokens.filter((t) => t.lastUsedAt && t.lastUsedAt > thirtyDaysAgo)
            .length /
            tokens.length) *
          100
        : 0,
    };

    return {
      total: tokens.length,
      byType,
      usageTrends,
      deliveryStats,
      engagementMetrics,
      timeBasedMetrics,
    };
  }

  // Bulk Migration Utilities
  async bulkMigrateTokens(
    fromSubscriberIds: string[],
    toSubscriberId: string,
    options: {
      mergeExisting?: boolean;
      updateLastUsed?: boolean;
      validateBeforeMigrate?: boolean;
    } = {},
  ): Promise<{
    total: number;
    migrated: number;
    skipped: number;
    failed: number;
    details: Record<
      string,
      { migrated: number; skipped: number; failed: number }
    >;
  }> {
    const result = {
      total: 0,
      migrated: 0,
      skipped: 0,
      failed: 0,
      details: {} as Record<
        string,
        { migrated: number; skipped: number; failed: number }
      >,
    };

    for (const fromId of fromSubscriberIds) {
      result.details[fromId] = { migrated: 0, skipped: 0, failed: 0 };

      try {
        const migrationResult = await this.migrateTokens(
          fromId,
          toSubscriberId,
          {
            mergeExisting: options.mergeExisting,
            updateLastUsed: options.updateLastUsed,
          },
        );

        result.total += migrationResult.migrated + migrationResult.skipped;
        result.migrated += migrationResult.migrated;
        result.skipped += migrationResult.skipped;

        result.details[fromId].migrated = migrationResult.migrated;
        result.details[fromId].skipped = migrationResult.skipped;
      } catch (error) {
        result.failed++;
        result.details[fromId].failed++;
      }
    }

    return result;
  }

  // Token Validation Webhooks
  async registerValidationWebhook(
    type: SubscriberTokenType,
    url: string,
    secret: string,
  ): Promise<void> {
    // Store webhook configuration in your database
    const webhookConfig = {
      type,
      url,
      secret,
      createdAt: new Date(),
    };

    // TODO: Store webhookConfig in your database
  }

  async handleValidationWebhook(
    type: SubscriberTokenType,
    payload: any,
    signature: string,
  ): Promise<void> {
    // Verify webhook signature
    switch (type) {
      case SubscriberTokenType.FCM:
        // Handle Firebase validation response
        if (payload.error === 'NotRegistered') {
          await this.removeToken(payload.token);
        }
        break;

      case SubscriberTokenType.APNS:
        // Handle APNS validation response
        if (payload.status === 'invalid') {
          await this.removeToken(payload.token);
        }
        break;

      case SubscriberTokenType.WEB_PUSH:
        // Handle Web Push validation response
        if (payload.status === 'expired') {
          await this.removeToken(payload.token);
        }
        break;
    }
  }

  // Token Usage Export
  async exportTokenUsage(
    subscriberId: string,
    format: 'csv' | 'json' = 'json',
    options: {
      startDate?: Date;
      endDate?: Date;
      includeMetadata?: boolean;
    } = {},
  ): Promise<string> {
    const tokens = await this.subscriberTokenRepository.find({
      where: { subscriberId },
    });

    const usageData = tokens.map((token) => {
      const filteredHistory =
        token.usageHistory?.filter((usage) => {
          const usageDate = new Date(usage.timestamp);
          return (
            (!options.startDate || usageDate >= options.startDate) &&
            (!options.endDate || usageDate <= options.endDate)
          );
        }) || [];

      return {
        token: token.token,
        type: token.type,
        deviceInfo: options.includeMetadata ? token.deviceInfo : undefined,
        lastUsedAt: token.lastUsedAt,
        usageCount: filteredHistory.length,
        usageHistory: options.includeMetadata ? filteredHistory : undefined,
      };
    });

    if (format === 'csv') {
      return this.convertToCSV(usageData);
    }

    return JSON.stringify(usageData, null, 2);
  }

  private convertToCSV(data: any[]): string {
    if (data.length === 0) return '';

    const headers = Object.keys(data[0]);
    const rows = data.map((item) =>
      headers.map((header) => {
        const value = item[header];
        return typeof value === 'object' ? JSON.stringify(value) : value;
      }),
    );

    return [headers.join(','), ...rows.map((row) => row.join(','))].join('\n');
  }

  /**
   * Rotates (removes) tokens not used in the last X days. Marks them for rotation before removal.
   */
  async rotateInactiveTokens(days: number = 90): Promise<number> {
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - days);
    const tokens = await this.subscriberTokenRepository.find({
      where: { lastUsedAt: LessThan(cutoff) },
    });
    let rotated = 0;
    for (const token of tokens) {
      await this.trackTokenUsage(token.token, {
        event: 'token_rotation_scheduled',
        metadata: { scheduledAt: new Date() },
      });
      await this.removeToken(token.token);
      rotated++;
    }
    return rotated;
  }

  async findByIdentifier(
    projectId: string,
    identifier: string,
    environment: 'production' | 'sandbox',
  ): Promise<Subscriber | null> {
    return this.subscriberRepository.findOne({
      where: {
        projectId,
        identifier,
        environment,
        status: SubscriberStatus.ACTIVE,
      },
    });
  }

  /**
   * Get subscribers for batch notification processing using keyset pagination
   * This method is optimized for large datasets and avoids OFFSET performance issues
   */
  async getSubscribersForBatchProcessing(
    tenantId: string,
    projectId: string,
    environment: 'sandbox' | 'production',
    batchSize: number = 500,
    cursor?: { createdAt: Date; id: string },
  ): Promise<{
    subscribers: Subscriber[];
    nextCursor?: { createdAt: Date; id: string };
  }> {
    // OPTIMIZATION: Only select fields needed for batch processing
    // We don't need tokens here as they're fetched separately for better performance
    const qb = this.subscriberRepository
      .createQueryBuilder('subscriber')
      .select([
        'subscriber.id',
        'subscriber.identifier',
        'subscriber.name',
        'subscriber.type',
        'subscriber.status',
        'subscriber.preferences',
        'subscriber.tags',
        'subscriber.metadata',
        'subscriber.createdAt',
        'subscriber.updatedAt',
        'subscriber.tenantId',
        'subscriber.projectId',
        'subscriber.environment',
      ])
      .where('subscriber.tenantId = :tenantId', { tenantId })
      .andWhere('subscriber.projectId = :projectId', { projectId })
      .andWhere('subscriber.environment = :environment', { environment })
      .andWhere('subscriber.status = :status', {
        status: SubscriberStatus.ACTIVE,
      })
      .orderBy('subscriber.createdAt', 'ASC')
      .addOrderBy('subscriber.id', 'ASC')
      .limit(batchSize + 1);

    if (cursor) {
      qb.andWhere(
        '(subscriber.createdAt > :createdAt OR (subscriber.createdAt = :createdAt AND subscriber.id > :id))',
        { createdAt: cursor.createdAt, id: cursor.id },
      );
    }

    const subscribers = await qb.getMany();
    let nextCursor;

    if (subscribers.length > batchSize) {
      const last = subscribers[batchSize - 1];
      nextCursor = { createdAt: last.createdAt, id: last.id };
      subscribers.length = batchSize; // Remove the extra item
    }

    return { subscribers, nextCursor };
  }

  /**
   * Utility method to clean up inactive subscribers (optional - can be run periodically)
   * @param daysInactive - Number of days a subscriber should be inactive before cleanup
   * @returns Promise<number> - Number of subscribers cleaned up
   */
  async cleanupInactiveSubscribers(daysInactive: number = 30): Promise<number> {
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - daysInactive);

    const result = await this.subscriberRepository.delete({
      status: SubscriberStatus.INACTIVE,
      updatedAt: LessThan(cutoffDate),
    });

    const cleanedUp = result.affected || 0;
    console.log(
      `Cleaned up ${cleanedUp} inactive subscribers older than ${daysInactive} days`,
    );
    return cleanedUp;
  }

  async getGrowthAnalytics(
    tenantId: string,
    projectId: string,
    environment: 'sandbox' | 'production',
    range: string,
  ) {
    // Convert range to days
    const daysMap: Record<string, number> = {
      '7d': 7,
      '30d': 30,
      '90d': 90,
      '1y': 365,
    };
    const days = daysMap[range] || 30;

    try {
      // Use optimized materialized view function
      const result = await this.subscriberRepository.query(
        'SELECT * FROM get_subscriber_growth_analytics($1, $2, $3, $4)',
        [tenantId, projectId, environment, days],
      );

      // Transform to match existing format
      return result.map((row: any) => ({
        date: row.date,
        count: Number(row.new_subscribers) || 0,
        cumulative: Number(row.total_subscribers) || 0,
        growth_rate: Number(row.growth_rate) || 0,
        active_subscribers: Number(row.active_subscribers) || 0,
      }));
    } catch (error) {
      // Fallback to original query if materialized view fails
      console.warn('Materialized view query failed, falling back to raw query:', error.message);
      
      const since = getSinceDate(range);
      const qb = this.subscriberRepository
        .createQueryBuilder('s')
        .select('DATE(s.createdAt)', 'date')
        .addSelect('COUNT(*)', 'count')
        .where('s.tenantId = :tenantId', { tenantId })
        .andWhere('s.projectId = :projectId', { projectId })
        .andWhere('s.environment = :environment', { environment })
        .andWhere('s.createdAt >= :since', { since })
        .groupBy('DATE(s.createdAt)')
        .orderBy('date', 'ASC');

      const rows = await qb.getRawMany();
      let cumulative = 0;
      return rows.map((row: any) => {
        const count = Number(row.count);
        cumulative += count;
        return { date: row.date, count, cumulative };
      });
    }
  }

  async getCountryAnalytics(
    tenantId: string,
    projectId: string,
    environment: 'sandbox' | 'production',
    range: string,
  ) {
    // Convert range to days
    const daysMap: Record<string, number> = {
      '7d': 7,
      '30d': 30,
      '90d': 90,
      '1y': 365,
    };
    const days = daysMap[range] || 30;

    try {
      // Use optimized function
      const result = await this.subscriberRepository.query(
        'SELECT * FROM get_subscriber_country_analytics($1, $2, $3, $4)',
        [tenantId, projectId, environment, days],
      );

      return result.map((row: any) => ({
        country: row.country,
        count: Number(row.count) || 0,
        percentage: Number(row.percentage) || 0,
      }));
    } catch (error) {
      // Fallback to original query if optimized function fails
      console.warn('Optimized country analytics query failed, falling back to raw query:', error.message);
      
      const since = getSinceDate(range);
      const qb = this.subscriberRepository
        .createQueryBuilder('subscriber')
        .select(
          `COALESCE(subscriber.metadata->'deviceInfo'->'geo'->>'country', 'Unknown')`,
          'country',
        )
        .addSelect('COUNT(*)', 'count')
        .where('subscriber.tenantId = :tenantId', { tenantId })
        .andWhere('subscriber.projectId = :projectId', { projectId })
        .andWhere('subscriber.environment = :environment', { environment })
        .andWhere('subscriber.createdAt >= :since', { since })
        .groupBy('country')
        .orderBy('count', 'DESC');
      const rows = await qb.getRawMany();
      const total = rows.reduce((sum, r) => sum + Number(r.count), 0);
      return rows.map((r: any) => ({
        country: r.country,
        count: Number(r.count),
        percentage: total ? Math.round((r.count / total) * 100) : 0,
      }));
    }
  }

  async getPlatformAnalytics(
    tenantId: string,
    projectId: string,
    environment: 'sandbox' | 'production',
    range: string,
  ) {
    // Convert range to days
    const daysMap: Record<string, number> = {
      '7d': 7,
      '30d': 30,
      '90d': 90,
      '1y': 365,
    };
    const days = daysMap[range] || 30;

    try {
      // Use optimized function
      const result = await this.subscriberRepository.query(
        'SELECT * FROM get_subscriber_platform_analytics($1, $2, $3, $4)',
        [tenantId, projectId, environment, days],
      );

      return result.map((row: any) => ({
        platform: row.platform,
        count: Number(row.count) || 0,
        percentage: Number(row.percentage) || 0,
      }));
    } catch (error) {
      // Fallback to original query if optimized function fails
      console.warn('Optimized platform analytics query failed, falling back to raw query:', error.message);
      
      const since = getSinceDate(range);
      const qb = this.subscriberRepository
        .createQueryBuilder('subscriber')
        .select(
          `COALESCE(subscriber.metadata->'deviceInfo'->'browser'->>'name', 'Unknown')`,
          'platform',
        )
        .addSelect('COUNT(*)', 'count')
        .where('subscriber.tenantId = :tenantId', { tenantId })
        .andWhere('subscriber.projectId = :projectId', { projectId })
        .andWhere('subscriber.environment = :environment', { environment })
        .andWhere('subscriber.createdAt >= :since', { since })
        .groupBy('platform')
        .orderBy('count', 'DESC');
      const rows = await qb.getRawMany();
      const total = rows.reduce((sum, r) => sum + Number(r.count), 0);
      return rows.map((r: any) => ({
        platform: r.platform,
        count: Number(r.count),
        percentage: total ? Math.round((r.count / total) * 100) : 0,
      }));
    }
  }

  async getSummaryAnalytics(
    tenantId: string,
    projectId: string,
    environment: 'sandbox' | 'production',
  ) {
    const startOverall = Date.now();
    this.logger.log(`[getSummaryAnalytics] Called for tenant=${tenantId}, project=${projectId}, env=${environment}`);
    try {
      const startOptimized = Date.now();
      // Use optimized function
      const result = await this.subscriberRepository.query(
        'SELECT * FROM get_subscriber_summary_analytics($1, $2, $3)',
        [tenantId, projectId, environment],
      );
      const durationOptimized = Date.now() - startOptimized;
      this.logger.log(`[getSummaryAnalytics] Optimized function succeeded in ${durationOptimized}ms`);
      if (result && result.length > 0) {
        const summary = {
          total: Number(result[0].total) || 0,
          month: Number(result[0].month) || 0,
          today: Number(result[0].today) || 0,
        };
        this.logger.log(`[getSummaryAnalytics] Returning result: ${JSON.stringify(summary)} (total time: ${Date.now() - startOverall}ms)`);
        return summary;
      }
      this.logger.warn(`[getSummaryAnalytics] Optimized function returned no result (total time: ${Date.now() - startOverall}ms)`);
      return { total: 0, month: 0, today: 0 };
    } catch (error) {
      const durationOptimized = Date.now() - startOverall;
      this.logger.error(`[getSummaryAnalytics] Optimized summary analytics query failed after ${durationOptimized}ms, falling back to raw query: ${error.message}`);
      // Calculate date boundaries
      const startOfToday = new Date();
      startOfToday.setHours(0, 0, 0, 0);
      const startOfTomorrow = new Date(startOfToday);
      startOfTomorrow.setDate(startOfToday.getDate() + 1);
      const startOfThisMonth = new Date(
        startOfToday.getFullYear(),
        startOfToday.getMonth(),
        1,
      );
      const startOfNextMonth = new Date(
        startOfThisMonth.getFullYear(),
        startOfThisMonth.getMonth() + 1,
        1,
      );
      const base = this.subscriberRepository
        .createQueryBuilder('s')
        .where('s.tenantId = :tenantId', { tenantId })
        .andWhere('s.projectId = :projectId', { projectId })
        .andWhere('s.environment = :environment', { environment });
      const startFallback = Date.now();
      const [total, month, today] = await Promise.all([
        base.clone().select('COUNT(*)', 'count').getRawOne(),
        base
          .clone()
          .andWhere(
            's."createdAt" >= :startOfThisMonth AND s."createdAt" < :startOfNextMonth',
            { startOfThisMonth, startOfNextMonth },
          )
          .select('COUNT(*)', 'count')
          .getRawOne(),
        base
          .clone()
          .andWhere(
            's."createdAt" >= :startOfToday AND s."createdAt" < :startOfTomorrow',
            { startOfToday, startOfTomorrow },
          )
          .select('COUNT(*)', 'count')
          .getRawOne(),
      ]);
      const durationFallback = Date.now() - startFallback;
      const summary = {
        total: Number(total.count),
        month: Number(month.count),
        today: Number(today.count),
      };
      this.logger.log(`[getSummaryAnalytics] Fallback query succeeded in ${durationFallback}ms, returning result: ${JSON.stringify(summary)} (total time: ${Date.now() - startOverall}ms)`);
      return summary;
    }
  }

  /**
   * Validate token by sending a test notification (simplified version for import)
   * This method takes basic token info instead of requiring a full SubscriberToken object
   */
  async validateTokenBasic(
    token: string,
    type: SubscriberTokenType,
    projectConfig: any,
    webPushData?: any,
  ): Promise<boolean> {
    try {
      this.logger.log(
        `Validating token ${token.substring(0, 20)}... with type ${type}`,
      );

      // Create a silent test notification payload
      const testPayload = {
        title: 'Test Notification',
        body: 'This is a test notification to validate your token',
        data: {
          test: 'true',
          timestamp: Date.now().toString(),
          validation: 'true',
        },
      };

      let isValid = false;

      if (type === SubscriberTokenType.FCM) {
        // Test FCM token
        if (
          projectConfig.firebaseConfig?.clientEmail &&
          projectConfig.firebaseConfig?.privateKey
        ) {
          try {
            const fcmResult =
              await this.firebaseService.sendMulticastWithProjectConfig(
                projectConfig.id,
                projectConfig.firebaseConfig,
                [token],
                {
                  notification: testPayload,
                  data: testPayload.data,
                },
              );
            isValid = fcmResult.successCount > 0;
            this.logger.log(
              `FCM validation result: ${isValid ? 'valid' : 'invalid'} (successCount: ${fcmResult.successCount})`,
            );
          } catch (error) {
            this.logger.warn(
              `FCM test notification failed for token: ${error.message}`,
            );
            // Don't fallback to format validation - if FCM validation fails, token is invalid
            isValid = false;
          }
        } else {
          // No Firebase config available - can't validate FCM tokens
          this.logger.warn(
            `No Firebase config available, cannot validate FCM token`,
          );
          isValid = false;
        }
      } else if (
        type === SubscriberTokenType.WEB_PUSH &&
        webPushData?.endpoint
      ) {
        // Test Web-Push token
        try {
          const subscription = {
            endpoint: webPushData.endpoint,
            keys: {
              p256dh: webPushData.keys?.p256dh || '',
              auth: webPushData.keys?.auth || '',
            },
            vapidPublicKey: webPushData.vapidPublicKey,
            vapidPrivateKey: webPushData.vapidPrivateKey,
            mailto: webPushData.mailto,
          };

          // Only proceed if we have the required VAPID keys
          if (subscription.vapidPublicKey && subscription.vapidPrivateKey) {
            const vapidOptions = {
              vapidDetails: {
                subject: 'mailto:notifications@notifysuite.com',
                publicKey: subscription.vapidPublicKey,
                privateKey: subscription.vapidPrivateKey,
              },
            };

            const response = await this.webPushService.sendNotification(
              subscription,
              testPayload,
              vapidOptions,
            );
            console.log('Web-push validation result:', response);
            isValid = true; // If no error, consider it valid
            this.logger.log(`Web-push validation result: valid`);
          } else {
            this.logger.warn(
              `Missing VAPID keys for web-push token, cannot validate`,
            );
            // Don't fallback to format validation - if no VAPID keys, can't validate
            isValid = false;
          }
        } catch (error) {
          this.logger.warn(
            `Web-push test notification failed: ${error.message}`,
          );
          // Don't fallback to format validation - if web-push validation fails, token is invalid
          isValid = false;
        }
      } else if (type === SubscriberTokenType.APNS) {
        // For APNS, we'll consider it valid if format is correct
        // In production, you might want to implement actual APNS validation
        isValid = this.isValidTokenFormat(token, SubscriberTokenType.APNS);
        this.logger.log(
          `APNS validation result: ${isValid ? 'valid' : 'invalid'} (format check only)`,
        );
      } else {
        // Unknown type, use basic format validation
        this.logger.warn(
          `Unknown token type: ${type}, using basic format validation`,
        );
        isValid = !!(token && token.length > 0);
      }

      this.logger.log(
        `Token validation result: ${isValid ? 'valid' : 'invalid'}`,
      );
      return isValid;
    } catch (error) {
      this.logger.error(`Token validation failed: ${error.message}`);
      // Don't accept tokens if validation completely fails
      this.logger.warn(`Validation failed, marking token as invalid`);
      return false;
    }
  }

  /**
   * Re-validate existing tokens that are marked as valid but might be failing
   * This method helps clean up tokens that were incorrectly validated during import
   */
  async revalidateExistingTokens(
    projectId: string,
    environment: 'sandbox' | 'production',
    batchSize: number = 10,
  ): Promise<{
    total: number;
    valid: number;
    invalid: number;
    errors: number;
    results: Array<{ tokenId: string; valid: boolean; error?: string }>;
  }> {
    this.logger.log(
      `Starting re-validation of existing tokens for project ${projectId}`,
    );

    // Get project configuration
    const project = await this.projectRepository.findOne({
      where: { id: projectId },
      relations: ['tenant'],
    });

    if (!project) {
      throw new NotFoundException('Project not found');
    }

    // Get project configuration for validation
    const projectConfig = {
      id: project.id,
      firebaseConfig: project.domainConfig?.[environment]?.firebaseConfig || {},
      vapidKey:
        project.domainConfig?.[environment]?.webPushConfig?.vapidPublicKey,
    };

    // Get all tokens marked as valid for this project
    const validTokens = await this.subscriberTokenRepository.find({
      where: {
        lastValidationStatus: 'valid',
        subscriber: {
          projectId: project.id,
          environment,
        },
      },
      relations: ['subscriber'],
      order: { createdAt: 'ASC' },
    });

    this.logger.log(
      `Found ${validTokens.length} tokens marked as valid to re-validate`,
    );

    if (validTokens.length === 0) {
      return {
        total: 0,
        valid: 0,
        invalid: 0,
        errors: 0,
        results: [],
      };
    }

    const results = {
      total: validTokens.length,
      valid: 0,
      invalid: 0,
      errors: 0,
      results: [] as Array<{ tokenId: string; valid: boolean; error?: string }>,
    };

    // Process tokens in batches
    for (let i = 0; i < validTokens.length; i += batchSize) {
      const batch = validTokens.slice(i, i + batchSize);

      // Process batch with concurrency control
      const batchPromises = batch.map(async (token) => {
        try {
          const isValid = await this.validateTokenBasic(
            token.token,
            token.type,
            projectConfig,
            token.webPushData,
          );

          // Update token validation status in database
          await this.subscriberTokenRepository.update(
            { id: token.id },
            {
              lastValidationStatus: isValid ? 'valid' : 'invalid',
              validationAttempts: () => 'validationAttempts + 1',
            },
          );

          if (isValid) {
            results.valid++;
          } else {
            results.invalid++;
            this.logger.warn(`Token ${token.id} re-validated as invalid`);
          }

          results.results.push({
            tokenId: token.id,
            valid: isValid,
          });

          return { tokenId: token.id, valid: isValid };
        } catch (error) {
          results.errors++;
          results.results.push({
            tokenId: token.id,
            valid: false,
            error: error.message,
          });

          this.logger.error(
            `Error re-validating token ${token.id}: ${error.message}`,
          );
          return { tokenId: token.id, valid: false, error: error.message };
        }
      });

      // Wait for batch to complete
      await Promise.allSettled(batchPromises);

      // Add delay between batches to avoid rate limiting
      if (i + batchSize < validTokens.length) {
        await new Promise((resolve) => setTimeout(resolve, 1000)); // 1 second delay
      }
    }

    this.logger.log(
      `Re-validation completed: ${results.valid} still valid, ${results.invalid} now invalid, ${results.errors} errors`,
    );
    return results;
  }

  /**
   * Bulk validate tokens after import
   * This method validates multiple tokens in batches to avoid overwhelming the notification services
   */
  async bulkValidateImportedTokens(
    tokens: SubscriberToken[],
    projectConfig: any,
    batchSize: number = 10,
  ): Promise<{
    total: number;
    valid: number;
    invalid: number;
    errors: number;
    results: Array<{ tokenId: string; valid: boolean; error?: string }>;
  }> {
    const results = {
      total: tokens.length,
      valid: 0,
      invalid: 0,
      errors: 0,
      results: [] as Array<{ tokenId: string; valid: boolean; error?: string }>,
    };

    this.logger.log(`Starting bulk validation of ${tokens.length} tokens`);

    // Process tokens in batches to avoid overwhelming the services
    for (let i = 0; i < tokens.length; i += batchSize) {
      const batch = tokens.slice(i, i + batchSize);

      // Process batch with concurrency control
      const batchPromises = batch.map(async (token) => {
        try {
          const isValid = await this.validateTokenBasic(
            token.token,
            token.type,
            projectConfig,
            token.webPushData,
          );

          if (isValid) {
            results.valid++;
          } else {
            results.invalid++;
          }

          results.results.push({
            tokenId: token.id,
            valid: isValid,
          });

          return { tokenId: token.id, valid: isValid };
        } catch (error) {
          results.errors++;
          results.results.push({
            tokenId: token.id,
            valid: false,
            error: error.message,
          });

          this.logger.error(
            `Error validating token ${token.id}: ${error.message}`,
          );
          return { tokenId: token.id, valid: false, error: error.message };
        }
      });

      // Wait for batch to complete
      await Promise.allSettled(batchPromises);

      // Add delay between batches to avoid rate limiting
      if (i + batchSize < tokens.length) {
        await new Promise((resolve) => setTimeout(resolve, 1000)); // 1 second delay
      }
    }

    this.logger.log(
      `Bulk validation completed: ${results.valid} valid, ${results.invalid} invalid, ${results.errors} errors`,
    );
    return results;
  }
}
