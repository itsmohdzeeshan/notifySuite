import {
  Injectable,
  UnauthorizedException,
  BadRequestException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource } from 'typeorm';
import * as bcrypt from 'bcrypt';
import { v4 as uuidv4 } from 'uuid';
import { addHours } from 'date-fns';
import { TokenResponseDto, MessageResponseDto } from './dto/auth.dto';
import { User } from '../users/entities/user.entity';
import { TenantService } from '../tenant/tenant.service';
import { TenantStatus, TenantPlan } from '../tenant/entities/tenant.entity';
import { TenantNotificationService } from '../tenant-notification/tenant-notification.service';
import { EmailService } from '../third-party/services/email.service';
import { SmsService } from '../third-party/services/sms.service';
import { Msg91Service } from '../third-party/services/msg91.service';

@Injectable()
export class AuthService {
  constructor(
    @InjectRepository(User)
    private userRepository: Repository<User>,
    private jwtService: JwtService,
    private tenantService: TenantService,
    private dataSource: DataSource,
    private tenantNotificationService: TenantNotificationService,
    private emailService: EmailService,
    private smsService: SmsService,
    private msg91Service: Msg91Service,
  ) {}

  async validateUser(email: string, password: string): Promise<any> {
    const user = await this.userRepository.findOne({
      where: { email },
      select: ['id', 'email', 'password', 'role', 'status', 'isEmailVerified'],
    });
    if (user && (await bcrypt.compare(password, user.password))) {
      const { password, ...result } = user;
      return result;
    }
    return null;
  }

  async login(user: any): Promise<TokenResponseDto | { requiresVerification: boolean; message: string }> {
    // Debug logging
    console.log('=== LOGIN DEBUG ===');
    console.log('User object:', JSON.stringify(user, null, 2));
    console.log('isEmailVerified value:', user.isEmailVerified);
    console.log('isEmailVerified type:', typeof user.isEmailVerified);
    console.log('!user.isEmailVerified:', !user.isEmailVerified);
    console.log('user.isEmailVerified === false:', user.isEmailVerified === false);
    console.log('user.isEmailVerified === true:', user.isEmailVerified === true);
    console.log('Boolean(user.isEmailVerified):', Boolean(user.isEmailVerified));
    console.log('==================');

    // Check if email is verified
    if (!user.isEmailVerified) {
      console.log('User email not verified, sending verification email...');
      // Resend verification email
      await this.resendVerificationEmail(user.email);
      
      return {
        requiresVerification: true,
        message: 'Please verify your email address. A new verification email has been sent.',
      };
    }

    console.log('User email verified, proceeding with normal login...');

    // Only include essential data in JWT payload
    const payload = {
      sub: user.id,
      email: user.email,
      role: user.role,
    };

    const [accessToken, refreshToken] = await Promise.all([
      this.jwtService.sign(payload),
      this.jwtService.sign(payload, { expiresIn: '7d' }),
    ]);

    // Store refresh token in database
    await this.userRepository.update(user.id, {
      refreshToken: refreshToken,
      lastLoginAt: new Date(),
    });

    return {
      access_token: accessToken,
      refreshToken: refreshToken,
    };
  }

  async register(
    email: string,
    password: string,
    firstName?: string,
    lastName?: string,
  ): Promise<User> {
    const existingUser = await this.userRepository.findOne({
      where: { email },
    });
    if (existingUser) {
      throw new BadRequestException('Email already exists');
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const emailVerificationToken = uuidv4(); // UUID token for email verification

    // Start a transaction
    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      // Create tenant first
      const tenant = await this.tenantService.create({
        name: `${firstName || 'User'}'s Workspace`,
        plan: TenantPlan.FREE,
      });

      // Create user with tenant info
      const user = this.userRepository.create({
        email,
        password: hashedPassword,
        firstName,
        lastName,
        verificationToken: emailVerificationToken,
        verificationTokenExpiresAt: addHours(new Date(), 24),
        isEmailVerified: false,
        tenant_id: tenant.id,
        owner_tenant_id: tenant.id,
      });

      const savedUser = await this.userRepository.save(user);

      // Commit transaction
      await queryRunner.commitTransaction();

      // Send email verification
      await this.sendVerificationEmail(email, emailVerificationToken);

      // Send welcome email
      await this.sendWelcomeEmail(email, firstName);

      return savedUser;
    } catch (error) {
      // Rollback transaction on error
      await queryRunner.rollbackTransaction();
      throw error;
    } finally {
      // Release query runner
      await queryRunner.release();
    }
  }

  async verifyEmail(token: string): Promise<MessageResponseDto> {
    console.log('=== BACKEND VERIFY EMAIL ENDPOINT ===');
    console.log('Received token:', token);
    console.log('Token length:', token?.length);
    console.log('Token type:', typeof token);
    
    const user = await this.userRepository.findOne({
      where: { verificationToken: token },
    });

    console.log('User found:', !!user);
    if (user) {
      console.log('User ID:', user.id);
      console.log('User email:', user.email);
      console.log('User isEmailVerified:', user.isEmailVerified);
      console.log('Token expires at:', user.verificationTokenExpiresAt);
      console.log('Current time:', new Date());
      console.log('Token expired?', user.verificationTokenExpiresAt < new Date());
    }

    if (!user) {
      console.log('No user found with this token');
      throw new BadRequestException('Invalid verification link');
    }

    if (user.verificationTokenExpiresAt < new Date()) {
      console.log('Token has expired');
      throw new BadRequestException('Verification link has expired');
    }

    console.log('Updating user email verification status...');
    await this.userRepository.update(user.id, {
      isEmailVerified: true,
      verificationToken: undefined,
      verificationTokenExpiresAt: undefined,
    });

    // Welcome notification is already created during registration
    // No need to create another one here

    console.log('Email verification completed successfully');
    console.log('========================================');
    return { message: 'Email verified successfully' };
  }

  async requestPasswordReset(email: string): Promise<MessageResponseDto> {
    console.log('=== PASSWORD RESET REQUEST ===');
    console.log(`Requesting password reset for email: ${email}`);
    
    const user = await this.userRepository.findOne({ where: { email } });
    if (!user) {
      console.log(`❌ User not found for email: ${email}`);
      throw new BadRequestException('User not found');
    }

    console.log(`✅ User found: ${user.firstName} ${user.lastName} (${user.id})`);

    const resetToken = uuidv4();
    console.log(`🔑 Generated reset token: ${resetToken}`);
    
    await this.userRepository.update(user.id, {
      passwordResetToken: resetToken,
      passwordResetTokenExpiresAt: addHours(new Date(), 24),
    });

    console.log(`⏰ Token expires at: ${addHours(new Date(), 24).toISOString()}`);

    // Generate the reset link
    const resetLink = `${process.env.FRONTEND_URL || 'http://localhost:5173'}/reset-password/${resetToken}`;
    console.log(`🔗 Password reset link: ${resetLink}`);

    await this.sendPasswordResetEmail(email, resetToken);
    console.log(`📧 Password reset email sent to: ${email}`);
    console.log('===============================');
    
    return { message: 'Password reset instructions sent to email' };
  }

  async resetPassword(
    token: string,
    newPassword: string,
  ): Promise<MessageResponseDto> {
    console.log('=== PASSWORD RESET EXECUTION ===');
    console.log(`Attempting to reset password with token: ${token}`);
    
    // First check if token is already used (has no expiry date)
    const user = await this.userRepository.findOne({
      where: { passwordResetToken: token },
      select: ['id', 'email', 'firstName', 'lastName', 'passwordResetToken', 'passwordResetTokenExpiresAt']
    });

    if (!user) {
      console.log(`❌ Invalid reset token: ${token}`);
      throw new BadRequestException('Invalid reset token');
    }

    // Check if token was already used (no expiry date means it was cleared)
    if (!user.passwordResetTokenExpiresAt) {
      console.log(`❌ Token already used: ${token}`);
      throw new BadRequestException('This password reset link has already been used');
    }

    console.log(`✅ User found for token: ${user.firstName} ${user.lastName} (${user.id})`);

    if (user.passwordResetTokenExpiresAt < new Date()) {
      console.log(`❌ Token expired at: ${user.passwordResetTokenExpiresAt.toISOString()}`);
      throw new BadRequestException('Reset token has expired');
    }

    console.log(`✅ Token is valid, expires at: ${user.passwordResetTokenExpiresAt.toISOString()}`);

    const hashedPassword = await bcrypt.hash(newPassword, 10);
    
    console.log(`🔧 Updating user ${user.id} with new password and clearing reset token...`);
    
    // Use raw SQL to ensure fields are properly cleared
    await this.userRepository.query(
      `UPDATE users 
       SET password = $1, 
           "passwordResetToken" = NULL, 
           "passwordResetTokenExpiresAt" = NULL,
           "updatedAt" = NOW()
       WHERE id = $2`,
      [hashedPassword, user.id]
    );
    
    console.log(`📊 Update completed using raw SQL`);
    
    // Verify the update worked
    const updatedUser = await this.userRepository.findOne({ 
      where: { id: user.id },
      select: ['id', 'passwordResetToken', 'passwordResetTokenExpiresAt']
    });
    
    console.log(`🔍 User after update - Token: ${updatedUser?.passwordResetToken || 'null'}, Expiry: ${updatedUser?.passwordResetTokenExpiresAt || 'null'}`);

    console.log(`✅ Password successfully reset for user: ${user.email}`);
    console.log('===================================');

    return { message: 'Password reset successfully' };
  }

  /**
   * Check if a password reset token is still valid
   */
  async isPasswordResetTokenValid(token: string): Promise<boolean> {
    try {
      const user = await this.userRepository.findOne({
        where: { passwordResetToken: token },
        select: ['id', 'passwordResetToken', 'passwordResetTokenExpiresAt']
      });

      if (!user) {
        return false;
      }

      if (!user.passwordResetTokenExpiresAt) {
        return false;
      }

      return user.passwordResetTokenExpiresAt > new Date();
    } catch (error) {
      console.error(`Error checking token validity: ${error.message}`);
      return false;
    }
  }

  async refreshToken(token: string): Promise<TokenResponseDto> {
    const user = await this.userRepository.findOne({
      where: { refreshToken: token },
    });

    if (!user) {
      throw new UnauthorizedException('Invalid refresh token');
    }

    const payload = { email: user.email, sub: user.id, role: user.role };
    const [accessToken, refreshToken] = await Promise.all([
      this.jwtService.sign(payload),
      this.jwtService.sign(payload, { expiresIn: '7d' }),
    ]);

    // Update refresh token in database
    await this.userRepository.update(user.id, { refreshToken: refreshToken });

    return {
      access_token: accessToken,
      refreshToken: refreshToken,
    };
  }

  async resendVerification(email: string): Promise<MessageResponseDto> {
    const user = await this.userRepository.findOne({ where: { email } });

    if (!user) {
      throw new BadRequestException('User not found');
    }

    if (user.isEmailVerified) {
      throw new BadRequestException('Email is already verified');
    }

    // Generate new verification OTP
    const verificationOtp = Math.floor(100000 + Math.random() * 900000).toString();
    await this.userRepository.update(user.id, {
      verificationToken: verificationOtp,
      verificationTokenExpiresAt: addHours(new Date(), 24),
    });

    // Send verification email
    await this.sendVerificationEmail(email, verificationOtp);

    return { message: 'Verification email sent successfully' };
  }

  private async sendVerificationEmail(email: string, token: string) {
    const verificationLink = `${process.env.FRONTEND_URL}/verify-email?token=${token}`;
    
    // Console log the verification link for debugging
    console.log('=== EMAIL VERIFICATION LINK DEBUG ===');
    console.log('Email:', email);
    console.log('Token:', token);
    console.log('Frontend URL:', process.env.FRONTEND_URL);
    console.log('Full verification link:', verificationLink);
    console.log('=====================================');
    
    try {
      await this.emailService.sendEmail({
        to: email,
        subject: 'Verify Your Email Address - NotifySuite',
        html: `
          <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
            <h2 style="color: #333;">Welcome to NotifySuite!</h2>
            <p>Please verify your email address by clicking the button below:</p>
            <div style="text-align: center; margin: 30px 0;">
              <a href="${verificationLink}" 
                 style="background-color: #007bff; color: white; padding: 15px 30px; text-decoration: none; border-radius: 8px; font-size: 16px; font-weight: bold; display: inline-block;">
                Verify Email Address
              </a>
            </div>
            <p style="color: #666; font-size: 14px;">This verification link will expire in 24 hours.</p>
            <p style="color: #666; font-size: 14px;">If the button doesn't work, you can copy and paste this link into your browser:</p>
            <p style="color: #007bff; font-size: 12px; word-break: break-all;">${verificationLink}</p>
            <p style="color: #666; font-size: 14px;">If you didn't create an account, you can safely ignore this email.</p>
          </div>
        `,
        text: `
          Welcome to NotifySuite!
          
          Please verify your email address by clicking this link:
          ${verificationLink}
          
          This verification link will expire in 24 hours.
          
          If you didn't create an account, you can safely ignore this email.
        `,
      });
    } catch (error) {
      console.error('Failed to send verification email:', error);
      // Don't throw error to avoid breaking the registration flow
    }
  }

  async resendVerificationEmail(email: string): Promise<void> {
    const user = await this.userRepository.findOne({
      where: { email },
    });

    if (!user) {
      throw new BadRequestException('User not found');
    }

    if (user.isEmailVerified) {
      throw new BadRequestException('Email is already verified');
    }

    // Generate new verification token
    const emailVerificationToken = uuidv4();

    // Update user with new verification token
    await this.userRepository.update(user.id, {
      verificationToken: emailVerificationToken,
      verificationTokenExpiresAt: addHours(new Date(), 24),
    });

    // Send verification email
    await this.sendVerificationEmail(email, emailVerificationToken);
  }

  private async sendPasswordResetEmail(email: string, token: string) {
    const resetLink = `${process.env.FRONTEND_URL}/reset-password?token=${token}`;
    
    try {
      await this.emailService.sendEmail({
        to: email,
        subject: 'Reset Your Password',
        html: `
          <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
            <h2 style="color: #333;">Password Reset Request</h2>
            <p>You requested to reset your password. Click the button below to create a new password:</p>
            <a href="${resetLink}" 
               style="display: inline-block; background-color: #dc3545; color: white; padding: 12px 24px; text-decoration: none; border-radius: 4px; margin: 20px 0;">
              Reset Password
            </a>
            <p>If the button doesn't work, copy and paste this link into your browser:</p>
            <p style="word-break: break-all; color: #666;">${resetLink}</p>
            <p>This link will expire in 1 hour.</p>
            <p>If you didn't request a password reset, you can safely ignore this email.</p>
          </div>
        `,
        text: `
          Password Reset Request
          
          You requested to reset your password. Visit this link to create a new password:
          ${resetLink}
          
          This link will expire in 1 hour.
          
          If you didn't request a password reset, you can safely ignore this email.
        `,
      });
    } catch (error) {
      console.error('Failed to send password reset email:', error);
      // Don't throw error to avoid breaking the flow
    }
  }

  async logout(userId: string): Promise<MessageResponseDto> {
    await this.userRepository.update(userId, { refreshToken: undefined });
    return { message: 'Logged out successfully' };
  }







  async sendWelcomeEmail(email: string, firstName?: string) {
    try {
      await this.emailService.sendEmail({
        to: email,
        subject: 'Welcome to NotifySuite! 🎉',
        html: `
          <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
            <h2 style="color: #333;">Welcome to NotifySuite, ${firstName || 'there'}! 🎉</h2>
            <p>Thank you for joining NotifySuite! We're excited to help you build amazing notification experiences for your users.</p>
            
            <h3 style="color: #007bff;">What you can do now:</h3>
            <ul>
              <li>Create your first project</li>
              <li>Add subscribers to your audience</li>
              <li>Send your first notification</li>
              <li>Explore our powerful features</li>
            </ul>
            
            <p>If you have any questions, feel free to reach out to our support team.</p>
            
            <p>Happy notifying!</p>
            <p>The NotifySuite Team</p>
          </div>
        `,
        text: `
          Welcome to NotifySuite, ${firstName || 'there'}! 🎉
          
          Thank you for joining NotifySuite! We're excited to help you build amazing notification experiences for your users.
          
          What you can do now:
          - Create your first project
          - Add subscribers to your audience
          - Send your first notification
          - Explore our powerful features
          
          If you have any questions, feel free to reach out to our support team.
          
          Happy notifying!
          The NotifySuite Team
        `,
      });
    } catch (error) {
      console.error('Failed to send welcome email:', error);
      // Don't throw error to avoid breaking the flow
    }
  }



  async googleLogin(googleUser: any): Promise<TokenResponseDto> {
    const { email, firstName, lastName, picture } = googleUser;

    // Check if user exists
    let user = await this.userRepository.findOne({
      where: { email },
    });

    if (!user) {
      // Create new user
      const queryRunner = this.dataSource.createQueryRunner();
      await queryRunner.connect();
      await queryRunner.startTransaction();

      try {
        // Create tenant first
        const tenant = await this.tenantService.create({
          name: `${firstName || 'User'}'s Workspace`,
          plan: TenantPlan.FREE,
        });

        // Create user
        user = this.userRepository.create({
          email,
          firstName,
          lastName,
          isEmailVerified: true, // Google users are pre-verified
          tenant_id: tenant.id,
          owner_tenant_id: tenant.id,
          // Generate a random password for Google users (they won't use it)
          password: await bcrypt.hash(uuidv4(), 10),
        });

        user = await this.userRepository.save(user);

        // Commit transaction
        await queryRunner.commitTransaction();

        // Create welcome notification
        await this.tenantNotificationService.createWelcomeNotification(tenant.id);

        // Send welcome email
        await this.sendWelcomeEmail(email, firstName);
      } catch (error) {
        await queryRunner.rollbackTransaction();
        throw error;
      } finally {
        await queryRunner.release();
      }
    }

    // Check if existing user's email is verified
    if (!user.isEmailVerified) {
      // For Google users, we can trust their email is verified
      // Update the user's verification status
      await this.userRepository.update(user.id, {
        isEmailVerified: true,
      });
    }

    // Generate tokens
    const payload = {
      sub: user.id,
      email: user.email,
      role: user.role,
    };

    const [accessToken, refreshToken] = await Promise.all([
      this.jwtService.sign(payload),
      this.jwtService.sign(payload, { expiresIn: '7d' }),
    ]);

    // Update last login
    await this.userRepository.update(user.id, {
      refreshToken: refreshToken,
      lastLoginAt: new Date(),
    });

    return {
      access_token: accessToken,
      refreshToken: refreshToken,
    };
  }
}
