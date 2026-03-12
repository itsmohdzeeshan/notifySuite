import { DataSource } from 'typeorm';
import { User } from '../modules/users/entities/user.entity';

async function checkUserVerification() {
  // Create a simple connection to check the database
  const dataSource = new DataSource({
    type: 'postgres',
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT || '5432'),
    username: process.env.DB_USERNAME || 'postgres',
    password: process.env.DB_PASSWORD || 'password',
    database: process.env.DB_NAME || 'notifysuite',
    entities: [User],
    synchronize: false,
  });

  try {
    await dataSource.initialize();
    console.log('Database connected successfully');

    // Check the specific user
    const user = await dataSource.getRepository(User).findOne({
      where: { email: 'ashish2@gmail.com' },
      select: ['id', 'email', 'firstName', 'lastName', 'isEmailVerified', 'createdAt', 'updatedAt']
    });

    if (user) {
      console.log('User found:');
      console.log({
        id: user.id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        isEmailVerified: user.isEmailVerified,
        createdAt: user.createdAt,
        updatedAt: user.updatedAt
      });
    } else {
      console.log('User not found');
    }

    // Check all users with unverified emails
    const unverifiedUsers = await dataSource.getRepository(User).find({
      where: { isEmailVerified: false },
      select: ['id', 'email', 'firstName', 'lastName', 'isEmailVerified', 'createdAt']
    });

    console.log(`\nFound ${unverifiedUsers.length} unverified users:`);
    unverifiedUsers.forEach(user => {
      console.log(`- ${user.email} (${user.firstName} ${user.lastName}) - Created: ${user.createdAt}`);
    });

  } catch (error) {
    console.error('Error:', error);
  } finally {
    await dataSource.destroy();
  }
}

checkUserVerification();
