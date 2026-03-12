import { NestFactory } from '@nestjs/core';
import { AppModule } from '../app.module';
import { RedisService } from '../modules/redis/redis.service';

async function main() {
  const app = await NestFactory.createApplicationContext(AppModule);
  const redisService = app.get<RedisService>(RedisService);
  
  try {
    console.log('🧹 Starting Redis job cleanup...');
    
    const redisClient = redisService.getClient();
    
    // Get all BullMQ job keys
    const jobKeys = await redisClient.keys('bull:notifications-*');
    console.log(`Found ${jobKeys.length} job keys to clean up`);
    
    if (jobKeys.length > 0) {
      // Delete all job keys
      const pipeline = redisClient.pipeline();
      jobKeys.forEach(key => pipeline.del(key));
      await pipeline.exec();
      
      console.log(`✅ Deleted ${jobKeys.length} job keys`);
    }
    
    // Clean up campaign counter keys that might be stale
    const campaignKeys = await redisClient.keys('campaign:*');
    console.log(`Found ${campaignKeys.length} campaign counter keys`);
    
    if (campaignKeys.length > 0) {
      const pipeline = redisClient.pipeline();
      campaignKeys.forEach(key => pipeline.del(key));
      await pipeline.exec();
      
      console.log(`✅ Deleted ${campaignKeys.length} campaign counter keys`);
    }
    
    // Get final Redis info
    const info = await redisClient.info('keyspace');
    console.log('📊 Final Redis keyspace info:');
    console.log(info);
    
    console.log('🎉 Redis cleanup completed successfully!');
    
  } catch (error) {
    console.error('❌ Error during Redis cleanup:', error);
  } finally {
    await app.close();
  }
}

main().catch(console.error);
