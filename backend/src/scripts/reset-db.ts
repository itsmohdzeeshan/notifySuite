import { DataSource } from 'typeorm';
import { config } from 'dotenv';
import { join } from 'path';

async function resetDatabase() {
  // Load environment variables
  config();

  // Create a new DataSource instance
  const dataSourceConfig: any = {
    type: 'postgres',
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT || '5432'),
    username: process.env.DB_USERNAME || 'postgres',
    password: process.env.DB_PASSWORD || 'postgres',
    database: process.env.DB_NAME || 'notifysuite',
    entities: [join(__dirname, '..', '**', '*.entity{.ts,.js}')],
    migrations: [
      join(__dirname, '..', 'migrations', '1717000000000-InitialSchema.ts'),
    ],
    synchronize: false,
  };

  // Add SSL configuration for RDS
  if (process.env.DB_SSL === 'true') {
    dataSourceConfig.ssl = {
      rejectUnauthorized: false,
      sslmode: process.env.DB_SSL_MODE || 'require',
    };
  }

  const dataSource = new DataSource(dataSourceConfig);

  try {
    // Initialize the data source
    await dataSource.initialize();
    console.log('Connected to database');

    // Drop all tables
    console.log('Dropping all tables...');
    await dataSource.query(`
      DO $$ DECLARE
        r RECORD;
      BEGIN
        FOR r IN (SELECT tablename FROM pg_tables WHERE schemaname = 'public') LOOP
          EXECUTE 'DROP TABLE IF EXISTS ' || quote_ident(r.tablename) || ' CASCADE';
        END LOOP;
      END $$;
    `);
    console.log('All tables dropped');

    // Run migrations
    console.log('Running migrations...');
    await dataSource.runMigrations();
    console.log('Migrations completed successfully');
  } catch (error) {
    console.error('Error during database reset:', error);
    throw error;
  } finally {
    // Close the connection
    if (dataSource.isInitialized) {
      await dataSource.destroy();
      console.log('Database connection closed');
    }
  }
}

// Run the reset function
resetDatabase()
  .then(() => {
    console.log('Database reset completed successfully');
    process.exit(0);
  })
  .catch((error) => {
    console.error('Database reset failed:', error);
    process.exit(1);
  });
