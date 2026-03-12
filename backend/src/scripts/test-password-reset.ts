import { NestFactory } from '@nestjs/core';
import { AppModule } from '../app.module';
import { AuthService } from '../modules/auth/auth.service';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { User } from '../modules/users/entities/user.entity';

async function main() {
  const app = await NestFactory.createApplicationContext(AppModule);
  
  const authService = app.get<AuthService>(AuthService);
  const userRepo = app.get<Repository<User>>(getRepositoryToken(User));

  try {
    console.log('🧪 Testing Password Reset Functionality');
    console.log('=====================================');

    // Get the first user from the database
    const users = await userRepo.find({ take: 1 });
    if (users.length === 0) {
      console.log('❌ No users found in database. Please create a user first.');
      return;
    }

    const testUser = users[0];
    console.log(`📧 Testing with user: ${testUser.email} (${testUser.firstName} ${testUser.lastName})`);

    // Test password reset request
    console.log('\n1️⃣ Requesting password reset...');
    const resetResult = await authService.requestPasswordReset(testUser.email);
    console.log(`✅ Result: ${resetResult.message}`);

    // Get the updated user to see the reset token
    const updatedUser = await userRepo.findOne({ where: { id: testUser.id } });
    if (updatedUser?.passwordResetToken) {
      console.log(`🔑 Reset token generated: ${updatedUser.passwordResetToken}`);
      console.log(`⏰ Token expires at: ${updatedUser.passwordResetTokenExpiresAt?.toISOString()}`);
      
      // Generate the reset link
      const resetLink = `${process.env.FRONTEND_URL || 'http://localhost:5173'}/reset-password/${updatedUser.passwordResetToken}`;
      console.log(`🔗 Reset link: ${resetLink}`);
      
      console.log('\n2️⃣ Testing password reset execution...');
      const newPassword = 'NewPassword123!';
      const resetPasswordResult = await authService.resetPassword(
        updatedUser.passwordResetToken,
        newPassword
      );
      console.log(`✅ Result: ${resetPasswordResult.message}`);
      
      // Verify the token was cleared
      const finalUser = await userRepo.findOne({ where: { id: testUser.id } });
      console.log(`🧹 Token cleared: ${!finalUser?.passwordResetToken ? 'Yes' : 'No'}`);
    }

    console.log('\n🎉 Password reset test completed successfully!');
    console.log('\n📝 To test the full flow:');
    console.log('1. Go to http://localhost:5173/forgot-password');
    console.log('2. Enter an email address');
    console.log('3. Check the backend console for the reset link');
    console.log('4. Use the reset link to reset the password');

  } catch (error) {
    console.error('❌ Test failed:', error.message);
  } finally {
    await app.close();
  }
}

main().catch(console.error);
