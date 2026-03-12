import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Tag } from './entities/tag.entity';
import { CreateTagDto } from './dto/create-tag.dto';
import { UpdateTagDto } from './dto/update-tag.dto';
import { Subscriber } from '../subscriber/entities/subscriber.entity';

@Injectable()
export class TagService {
  constructor(
    @InjectRepository(Tag)
    private tagRepository: Repository<Tag>,
    @InjectRepository(Subscriber)
    private subscriberRepository: Repository<Subscriber>,
  ) {}

  async create(
    tenantId: string,
    createTagDto: CreateTagDto & { environment: string; projectId: string },
  ): Promise<Tag> {
    const exists = await this.tagRepository.findOne({
      where: {
        name: createTagDto.name,
        projectId: createTagDto.projectId,
        tenantId: tenantId,
        environment: createTagDto.environment,
      },
    });
    if (exists)
      throw new BadRequestException(
        'Tag with this name already exists for this project',
      );
    const tag = this.tagRepository.create({
      ...createTagDto,
      tenantId,
      projectId: createTagDto.projectId,
      environment: createTagDto.environment,
    });
    return this.tagRepository.save(tag);
  }

  async findAll(
    projectId: string,
    tenantId: string,
    environment: string,
    skip = 0,
    take = 10,
  ): Promise<{ data: Tag[]; total: number }> {
    const [data, total] = await this.tagRepository.findAndCount({
      where: { projectId, tenantId, environment },
      order: { createdAt: 'DESC' },
      skip,
      take,
    });

    // Return tags with cached subscriber counts
    // The counts are updated by the cron job, so we don't need to calculate them here
    return { data, total };
  }

  /**
   * Get subscriber count for a specific tag
   */
  async getSubscriberCountForTag(
    tagName: string,
    projectId: string,
    tenantId: string,
    environment: string,
  ): Promise<number> {
    try {
      // Use raw SQL to efficiently count subscribers with the specific tag
      // The tags are stored as simple-array (comma-separated string)
      const result = await this.subscriberRepository
        .createQueryBuilder('subscriber')
        .where('subscriber.projectId = :projectId', { projectId })
        .andWhere('subscriber.tenantId = :tenantId', { tenantId })
        .andWhere('subscriber.environment = :environment', { environment })
        .andWhere('subscriber.status = :status', { status: 'active' })
        .andWhere(
          '(subscriber.tags LIKE :tagStart OR subscriber.tags LIKE :tagMiddle OR subscriber.tags LIKE :tagEnd OR subscriber.tags = :tagExact)',
          {
            tagStart: `${tagName},%`,
            tagMiddle: `%,${tagName},%`,
            tagEnd: `%,${tagName}`,
            tagExact: tagName,
          },
        )
        .getCount();

      console.log(`🔍 TagService: getSubscriberCountForTag for "${tagName}": ${result}`);
      return result;
    } catch (error) {
      console.error(`🔍 TagService: Error counting subscribers for tag "${tagName}":`, error);
      return 0;
    }
  }

  /**
   * Get subscriber counts for multiple tags at once (for efficiency)
   */
  async getSubscriberCountsForTags(
    tagNames: string[],
    projectId: string,
    tenantId: string,
    environment: string,
  ): Promise<Record<string, number>> {
    if (tagNames.length === 0) {
      return {};
    }

    const counts: Record<string, number> = {};

    // Use a single query to get counts for all tags efficiently
    for (const tagName of tagNames) {
      counts[tagName] = await this.getSubscriberCountForTag(
        tagName,
        projectId,
        tenantId,
        environment,
      );
    }

    return counts;
  }



  async findOne(id: string, projectId: string, tenantId: string): Promise<Tag> {
    const tag = await this.tagRepository.findOne({
      where: { id, projectId, tenantId },
    });
    if (!tag) throw new NotFoundException('Tag not found');
    return tag;
  }

  async update(
    id: string,
    updateTagDto: UpdateTagDto,
    projectId: string,
    tenantId: string,
  ): Promise<Tag> {
    const tag = await this.findOne(id, projectId, tenantId);
    Object.assign(tag, updateTagDto);
    return this.tagRepository.save(tag);
  }

  async remove(id: string, projectId: string, tenantId: string): Promise<void> {
    const tag = await this.findOne(id, projectId, tenantId);
    await this.tagRepository.remove(tag);
  }
}
