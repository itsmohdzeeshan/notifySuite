import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { CampaignService } from './campaign.service';
import { Campaign } from './entities/campaign.entity';
import { CampaignEvent, CampaignEventType } from './entities/campaign-event.entity';
import { Repository } from 'typeorm';
import { RedisService } from '../redis/redis.service';

describe('CampaignService - recordEventsBatch', () => {
  let service: CampaignService;
  let campaignEventRepository: Repository<CampaignEvent>;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CampaignService,
        {
          provide: getRepositoryToken(Campaign),
          useValue: {
            findOne: jest.fn(),
            save: jest.fn(),
          },
        },
        {
          provide: getRepositoryToken(CampaignEvent),
          useValue: {
            create: jest.fn(),
            save: jest.fn(),
            findOne: jest.fn(),
          },
        },
        {
          provide: RedisService,
          useValue: {
            getClient: jest.fn().mockReturnValue({
              multi: jest.fn().mockReturnValue({
                incrby: jest.fn(),
                expire: jest.fn(),
                del: jest.fn(),
                exec: jest.fn().mockResolvedValue([]),
              }),
            }),
          },
        },
      ],
    }).compile();

    service = module.get<CampaignService>(CampaignService);
    campaignEventRepository = module.get<Repository<CampaignEvent>>(
      getRepositoryToken(CampaignEvent),
    );
  });

  it('should create events with correct field names and boolean flags', async () => {
    const mockEvents = [
      {
        campaignId: 'campaign-1',
        eventType: CampaignEventType.SENT,
        subscriberId: 'subscriber-1',
        tokenId: 'token-1',
        tenantId: 'tenant-1',
        projectId: 'project-1',
        environment: 'production' as const,
        metadata: { test: 'data' },
      },
      {
        campaignId: 'campaign-1',
        eventType: CampaignEventType.DELIVERED,
        subscriberId: 'subscriber-2',
        tokenId: 'token-2',
        tenantId: 'tenant-1',
        projectId: 'project-1',
        environment: 'production' as const,
        metadata: { test: 'data2' },
      },
    ];

    const mockCreatedEvents = [
      { id: 'event-1', ...mockEvents[0] },
      { id: 'event-2', ...mockEvents[1] },
    ];

    jest.spyOn(campaignEventRepository, 'create').mockReturnValue(mockCreatedEvents as any);
    jest.spyOn(campaignEventRepository, 'save').mockResolvedValue(mockCreatedEvents as any);

    await service.recordEventsBatch(mockEvents);

    // Verify that create was called with correct field names
    expect(campaignEventRepository.create).toHaveBeenCalledTimes(2);
    
    // Check first event (SENT)
    expect(campaignEventRepository.create).toHaveBeenNthCalledWith(1, {
      campaignId: 'campaign-1',
      eventType: CampaignEventType.SENT,
      subscriberId: 'subscriber-1',
      tokenId: 'token-1',
      tenantId: 'tenant-1',
      projectId: 'project-1',
      environment: 'production',
      metadata: { test: 'data' },
      isSent: true,
      sentAt: expect.any(Date),
    });

    // Check second event (DELIVERED)
    expect(campaignEventRepository.create).toHaveBeenNthCalledWith(2, {
      campaignId: 'campaign-1',
      eventType: CampaignEventType.DELIVERED,
      subscriberId: 'subscriber-2',
      tokenId: 'token-2',
      tenantId: 'tenant-1',
      projectId: 'project-1',
      environment: 'production',
      metadata: { test: 'data2' },
      isDelivered: true,
      deliveredAt: expect.any(Date),
    });

    // Verify that save was called
    expect(campaignEventRepository.save).toHaveBeenCalledWith(mockCreatedEvents);
  });

  it('should handle empty events array', async () => {
    await service.recordEventsBatch([]);
    
    expect(campaignEventRepository.create).not.toHaveBeenCalled();
    expect(campaignEventRepository.save).not.toHaveBeenCalled();
  });
});
