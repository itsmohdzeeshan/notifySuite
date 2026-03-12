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
    console.log('🧪 Testing Password Reset Token Invalidation');
    console.log('===========================================');

    // Get the first user from the database
    const users = await userRepo.find({ take: 1 });
    if (users.length === 0) {
      console.log('❌ No users found in database. Please create a user first.');
      return;
    }

    const testUser = users[0];
    console.log(`📧 Testing with user: ${testUser.email} (${testUser.firstName} ${testUser.lastName})`);

    // Step 1: Request password reset
    console.log('\n1️⃣ Requesting password reset...');
    const resetResult = await authService.requestPasswordReset(testUser.email);
    console.log(`✅ Result: ${resetResult.message}`);

    // Step 2: Get the user with reset token
    const userWithToken = await userRepo.findOne({ where: { id: testUser.id } });
    if (!userWithToken?.passwordResetToken) {
      console.log('❌ No reset token found after request');
      return;
    }

    console.log(`🔑 Reset token: ${userWithToken.passwordResetToken}`);
    console.log(`⏰ Token expires at: ${userWithToken.passwordResetTokenExpiresAt?.toISOString()}`);

    // Step 3: Use the token to reset password
    console.log('\n2️⃣ Using token to reset password...');
    const newPassword = 'NewPassword123!';
    const resetPasswordResult = await authService.resetPassword(
      userWithToken.passwordResetToken,
      newPassword
    );
    console.log(`✅ Result: ${resetPasswordResult.message}`);

    // Step 4: Verify token is invalidated
    console.log('\n3️⃣ Verifying token invalidation...');
    const userAfterReset = await userRepo.findOne({ where: { id: testUser.id } });
    
    console.log(`🔍 Token after reset: ${userAfterReset?.passwordResetToken || 'null'}`);
    console.log(`🔍 Expiry after reset: ${userAfterReset?.passwordResetTokenExpiresAt || 'null'}`);
    
    // Check using the service method
    const isTokenStillValid = await authService.isPasswordResetTokenValid(userWithToken.passwordResetToken);
    console.log(`🔍 Token validity check: ${isTokenStillValid ? 'VALID' : 'INVALID'}`);
    
    if (!userAfterReset?.passwordResetToken && !userAfterReset?.passwordResetTokenExpiresAt && !isTokenStillValid) {
      console.log('✅ Token successfully invalidated!');
    } else {
      console.log('❌ Token was NOT invalidated properly!');
    }

    // Step 5: Try to use the same token again (should fail)
    console.log('\n4️⃣ Testing token reuse (should fail)...');
    try {
      await authService.resetPassword(userWithToken.passwordResetToken, 'AnotherPassword123!');
      console.log('❌ ERROR: Token reuse should have failed but succeeded!');
    } catch (error) {
      console.log(`✅ Token reuse correctly failed: ${error.message}`);
    }

    // Step 6: Test with invalid token (should fail)
    console.log('\n5️⃣ Testing with invalid token (should fail)...');
    try {
      await authService.resetPassword('invalid-token-123', 'AnotherPassword123!');
      console.log('❌ ERROR: Invalid token should have failed but succeeded!');
    } catch (error) {
      console.log(`✅ Invalid token correctly failed: ${error.message}`);
    }

    console.log('\n🎉 Token invalidation test completed!');

  } catch (error) {
    console.error('❌ Test failed:', error.message);
  } finally {
    await app.close();
  }
}

main().catch(console.error);
