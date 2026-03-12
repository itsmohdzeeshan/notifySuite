import { NestFactory } from '@nestjs/core';
import { AppModule } from '../app.module';
import { LoggerService } from '../common/logger/logger.service';
import { exec } from 'child_process';
import { promisify } from 'util';

const execAsync = promisify(exec);

async function main() {
  const app = await NestFactory.createApplicationContext(AppModule);
  const logger = app.get<LoggerService>(LoggerService);
  
  try {
    console.log('🧹 Starting log cleanup...');
    
    const logDir = '/app/logs';
    
    // Clean up old log files (older than 7 days)
    console.log('🗑️  Removing log files older than 7 days...');
    const { stdout: oldFiles } = await execAsync(`find ${logDir} -name "*.log*" -mtime +7 -type f`);
    const oldFilesList = oldFiles.trim().split('\n').filter(f => f);
    
    if (oldFilesList.length > 0) {
      console.log(`Found ${oldFilesList.length} old log files to remove:`);
      oldFilesList.forEach(file => console.log(`  - ${file}`));
      
      await execAsync(`find ${logDir} -name "*.log*" -mtime +7 -type f -delete`);
      console.log(`✅ Removed ${oldFilesList.length} old log files`);
    } else {
      console.log('✅ No old log files found');
    }
    
    // Compress large log files
    console.log('📦 Compressing large log files...');
    const { stdout: largeFiles } = await execAsync(`find ${logDir} -name "*.log" -size +5M -type f`);
    const largeFilesList = largeFiles.trim().split('\n').filter(f => f);
    
    if (largeFilesList.length > 0) {
      console.log(`Found ${largeFilesList.length} large log files to compress:`);
      largeFilesList.forEach(file => console.log(`  - ${file}`));
      
      for (const file of largeFilesList) {
        await execAsync(`gzip "${file}"`);
        console.log(`✅ Compressed ${file}`);
      }
    } else {
      console.log('✅ No large log files found');
    }
    
    // Get final log directory size
    const { stdout: finalSize } = await execAsync(`du -sh ${logDir}`);
    console.log(`📊 Final log directory size: ${finalSize.trim()}`);
    
    // Get log file count
    const { stdout: fileCount } = await execAsync(`find ${logDir} -name "*.log*" -type f | wc -l`);
    console.log(`📁 Total log files remaining: ${fileCount.trim()}`);
    
    console.log('🎉 Log cleanup completed successfully!');
    
  } catch (error) {
    console.error('❌ Error during log cleanup:', error);
  } finally {
    await app.close();
  }
}

main().catch(console.error);
