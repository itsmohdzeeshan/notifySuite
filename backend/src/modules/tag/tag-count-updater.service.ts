import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Tag } from './entities/tag.entity';
import { Subscriber } from '../subscriber/entities/subscriber.entity';
import { Cron, CronExpression } from '@nestjs/schedule';

@Injectable()
export class TagCountUpdaterService {
  private readonly logger = new Logger(TagCountUpdaterService.name);

  constructor(
    @InjectRepository(Tag)
    private tagRepository: Repository<Tag>,
    @InjectRepository(Subscriber)
    private subscriberRepository: Repository<Subscriber>,
  ) {}

  /**
   * Update subscriber counts for all tags
   * This method can be called manually or via cron
   */
  async updateAllTagCounts(): Promise<void> {
    this.logger.log('Starting tag subscriber count update...');
    
    try {
      // Get all tags that need updating (older than 24 hours or never updated)
      const tagsToUpdate = await this.tagRepository
        .createQueryBuilder('tag')
        .where('tag.lastCountUpdate IS NULL OR tag.lastCountUpdate < :cutoff', {
          cutoff: new Date(Date.now() - 24 * 60 * 60 * 1000), // 24 hours ago
        })
        .getMany();

      this.logger.log(`Found ${tagsToUpdate.length} tags to update`);

      // Process tags in batches to avoid memory issues
      const batchSize = 50;
      for (let i = 0; i < tagsToUpdate.length; i += batchSize) {
        const batch = tagsToUpdate.slice(i, i + batchSize);
        await this.updateTagCountsBatch(batch);
        
        this.logger.log(`Processed batch ${Math.floor(i / batchSize) + 1}/${Math.ceil(tagsToUpdate.length / batchSize)}`);
      }

      this.logger.log('Tag subscriber count update completed successfully');
    } catch (error) {
      this.logger.error('Error updating tag subscriber counts:', error);
      throw error;
    }
  }

  /**
   * Update subscriber counts for a specific tag
   */
  async updateTagCount(tag: Tag): Promise<void> {
    try {
      const count = await this.getSubscriberCountForTag(
        tag.name,
        tag.projectId,
        tag.tenantId,
        tag.environment,
      );

      await this.tagRepository.update(tag.id, {
        subscriberCount: count,
        lastCountUpdate: new Date(),
      });

      this.logger.debug(`Updated tag "${tag.name}" count to ${count}`);
    } catch (error) {
      this.logger.error(`Error updating count for tag "${tag.name}":`, error);
      throw error;
    }
  }

  /**
   * Update subscriber counts for a batch of tags
   */
  private async updateTagCountsBatch(tags: Tag[]): Promise<void> {
    const updatePromises = tags.map(tag => this.updateTagCount(tag));
    await Promise.all(updatePromises);
  }

  /**
   * Get subscriber count for a specific tag
   */
  private async getSubscriberCountForTag(
    tagName: string,
    projectId: string,
    tenantId: string,
    environment: string,
  ): Promise<number> {
    try {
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

      return result;
    } catch (error) {
      this.logger.error(`Error counting subscribers for tag "${tagName}":`, error);
      return 0;
    }
  }

  /**
   * Update counts for tags in a specific project
   */
  async updateProjectTagCounts(projectId: string, tenantId: string, environment: string): Promise<void> {
    this.logger.log(`Updating tag counts for project ${projectId}`);
    
    const tags = await this.tagRepository.find({
      where: { projectId, tenantId, environment },
    });

    await this.updateTagCountsBatch(tags);
  }

  /**
   * Force update all tag counts (ignores lastCountUpdate)
   */
  async forceUpdateAllTagCounts(): Promise<void> {
    this.logger.log('Force updating all tag subscriber counts...');
    
    const allTags = await this.tagRepository.find();
    await this.updateTagCountsBatch(allTags);
    
    this.logger.log('Force update completed');
  }

  /**
   * Cron job to update tag counts daily at 2 AM
   */
  @Cron(CronExpression.EVERY_DAY_AT_2AM)
  async handleDailyTagCountUpdate() {
    this.logger.log('Running daily tag count update cron job');
    await this.updateAllTagCounts();
  }

  /**
   * Cron job to update tag counts every 6 hours
   */
  @Cron('0 */6 * * *') // Every 6 hours
  async handlePeriodicTagCountUpdate() {
    this.logger.log('Running periodic tag count update cron job');
    await this.updateAllTagCounts();
  }
} 