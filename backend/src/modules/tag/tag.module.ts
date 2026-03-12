import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ScheduleModule } from '@nestjs/schedule';
import { Tag } from './entities/tag.entity';
import { TagService } from './tag.service';
import { TagController } from './tag.controller';
import { TagCountUpdaterService } from './tag-count-updater.service';
import { Subscriber } from '../subscriber/entities/subscriber.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([Tag, Subscriber]),
    ScheduleModule.forRoot(),
  ],
  providers: [TagService, TagCountUpdaterService],
  controllers: [TagController],
  exports: [TagService, TagCountUpdaterService],
})
export class TagModule {}
