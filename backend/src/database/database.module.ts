import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { ConfigService } from '../config/config.service';
import { ConfigModule } from '../config/config.module';
import { DatabaseService } from './database.service';
import { DatabaseController } from './database.controller';

@Module({
  imports: [
    ConfigModule,
    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      useFactory: (configService: ConfigService) => {
        const dbConfig = configService.database;
        const poolConfig = {
          max: configService.isDevelopment ? 10 : 50,
          min: configService.isDevelopment ? 1 : 5,
          acquireTimeoutMillis: 30000,
          idleTimeoutMillis: 60000,
          connectionTimeoutMillis: 30000,
          reapIntervalMillis: 1000,
          createTimeoutMillis: 30000,
          destroyTimeoutMillis: 5000,
          maxQueryExecutionTime: 30000,
          statementTimeout: 30000,
          queryTimeout: 30000,
        };

        console.log('Database config:', dbConfig);
        console.log('Connection pool config:', poolConfig);

        const config: any = {
          type: 'postgres',
          host: dbConfig.host,
          port: dbConfig.port,
          username: dbConfig.username,
          password: dbConfig.password,
          database: dbConfig.database,
          schema: dbConfig.schema,
          entities: [__dirname + '/../**/*.entity{.ts,.js}'],
          synchronize: configService.isDevelopment,
          retryAttempts: 50,
          retryDelay: 2000,
          autoLoadEntities: true,
          keepConnectionAlive: true,
          connectTimeoutMS: 60000,
          // ENHANCED CONNECTION POOL SETTINGS FOR 50+ TENANTS
          extra: {
            max: poolConfig.max, // Dynamic based on environment
            min: poolConfig.min, // Dynamic based on environment
            connectionTimeoutMillis: poolConfig.connectionTimeoutMillis,
            idleTimeoutMillis: poolConfig.idleTimeoutMillis,
            query_timeout: poolConfig.queryTimeout,
            statement_timeout: poolConfig.statementTimeout,
            // Connection pool optimization
            acquireTimeoutMillis: poolConfig.acquireTimeoutMillis,
            reapIntervalMillis: poolConfig.reapIntervalMillis,
            createTimeoutMillis: poolConfig.createTimeoutMillis,
            destroyTimeoutMillis: poolConfig.destroyTimeoutMillis,
            // Query optimization
            maxQueryExecutionTime: poolConfig.maxQueryExecutionTime,
          },
          // Query logging for debugging (only in development)
          logging: configService.isDevelopment ? ['error', 'warn'] : ['error'],
        };

        // Add SSL configuration for RDS
        if (dbConfig.ssl) {
          config.ssl = {
            rejectUnauthorized: false,
            sslmode: dbConfig.sslMode,
          };
        }

        return config;
      },
      inject: [ConfigService],
    }),
  ],
  controllers: [DatabaseController],
  providers: [
    {
      provide: DatabaseService,
      useFactory: (dataSource: DataSource, configService: ConfigService) => {
        return new DatabaseService(dataSource, configService);
      },
      inject: [DataSource, ConfigService],
    },
  ],
  exports: [DatabaseService],
})
export class DatabaseModule {}
