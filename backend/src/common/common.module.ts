import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Project } from '../modules/project/entities/project.entity';
import { CorsOriginService } from './services/cors-origin.service';
import { CacheService } from './services/cache.service';
import { CacheWarmingService } from './services/cache-warming.service';
import { BatchConfigService } from './services/batch-config.service';
import { QueryCacheService } from './services/query-cache.service';
import { MemoryManagerService } from './services/memory-manager.service';
import { CacheController } from './controllers/cache.controller';
import { RedisModule } from '../modules/redis/redis.module';

@Module({
  imports: [TypeOrmModule.forFeature([Project]), RedisModule],
  controllers: [CacheController],
  providers: [
    CorsOriginService, 
    CacheService, 
    CacheWarmingService,
    BatchConfigService,
    QueryCacheService,
    MemoryManagerService,
  ],
  exports: [
    CorsOriginService, 
    CacheService, 
    CacheWarmingService,
    BatchConfigService,
    QueryCacheService,
    MemoryManagerService,
  ],
})
export class CommonModule {}
