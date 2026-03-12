import { DataSource } from 'typeorm';
import { User } from '../modules/users/entities/user.entity';

async function testVerification() {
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
      where: { email: 'test2@example.com' },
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
        isEmailVerifiedType: typeof user.isEmailVerified,
        createdAt: user.createdAt,
        updatedAt: user.updatedAt
      });

      // Test the verification check logic
      console.log('\nTesting verification check:');
      console.log('!user.isEmailVerified =', !user.isEmailVerified);
      console.log('user.isEmailVerified === false =', user.isEmailVerified === false);
      console.log('user.isEmailVerified === true =', user.isEmailVerified === true);
      console.log('Boolean(user.isEmailVerified) =', Boolean(user.isEmailVerified));
    } else {
      console.log('User not found');
    }

  } catch (error) {
    console.error('Error:', error);
  } finally {
    await dataSource.destroy();
  }
}

testVerification();
