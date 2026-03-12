import { DataSource } from 'typeorm';
import { config } from 'dotenv';

config(); // Load environment variables

const dataSourceConfig: any = {
  type: 'postgres',
  host: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT || '5432'),
  username: process.env.DB_USERNAME || 'postgres',
  password: process.env.DB_PASSWORD || 'postgres',
  database: process.env.DB_NAME || 'notifysuite',
  entities: ['dist/**/*.entity.js'],
  migrations: ['dist/migrations/*.js'],
  synchronize: false,
  schema: process.env.DB_SCHEMA || 'public',
  // Connection pool settings for better performance
  extra: {
    connectionLimit: 20,
    acquireTimeout: 60000,
    timeout: 60000,
    reconnect: true,
  },
  // Query timeout settings
  maxQueryExecutionTime: 300000, // 5 minutes
  // Logging for debugging
  logging:
    process.env.NODE_ENV === 'development' ? ['query', 'error'] : ['error'],
};

// Add SSL configuration for Digital Ocean Managed Database
// if (process.env.DB_SSL === 'true') {
//   dataSourceConfig.ssl = {
//     rejectUnauthorized: false,
//     sslmode: process.env.DB_SSL_MODE || 'require',
//   };
// } else {
//   // Force SSL for Digital Ocean Managed Database
//   dataSourceConfig.ssl = {
//     rejectUnauthorized: false,
//     sslmode: 'require',
//   };
// }

if (process.env.DB_SSL === 'true') {
  dataSourceConfig.ssl = {
    rejectUnauthorized: false,
  };
} else {
  dataSourceConfig.ssl = false;
}


export default new DataSource(dataSourceConfig);
