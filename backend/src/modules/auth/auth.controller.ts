import {
  Controller,
  Post,
  Body,
  UnauthorizedException,
  Get,
  Query,
  UseGuards,
  BadRequestException,
  Req,
  Request,
  Res,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { Response } from 'express';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { AuthService } from './auth.service';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import { RolesGuard } from './guards/roles.guard';
import { Roles } from './decorators/roles.decorator';
import { UserRole } from '../users/entities/user.entity';
import {
  LoginDto,
  RegisterDto,
  EmailDto,
  ResetPasswordDto,
  RefreshTokenDto,
  TokenResponseDto,
  MessageResponseDto,
} from './dto/auth.dto';

@ApiTags('Authentication')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('login')
  @ApiOperation({ summary: 'User login' })
  @ApiResponse({
    status: 200,
    description: 'Login successful',
    type: TokenResponseDto,
  })
  @ApiResponse({ 
    status: 200, 
    description: 'Email verification required',
    schema: {
      type: 'object',
      properties: {
        requiresVerification: { type: 'boolean' },
        message: { type: 'string' }
      }
    }
  })
  @ApiResponse({ status: 401, description: 'Invalid credentials' })
  async login(@Body() loginDto: LoginDto): Promise<TokenResponseDto | { requiresVerification: boolean; message: string }> {
    try {
      const user = await this.authService.validateUser(
        loginDto.email,
        loginDto.password,
      );
      if (!user) {
        throw new UnauthorizedException('Invalid credentials');
      }
      return this.authService.login(user);
    } catch (error) {
      if (error instanceof UnauthorizedException) {
        throw error;
      }
      throw new BadRequestException(error.message || 'Login failed');
    }
  }

  @Post('register')
  @ApiOperation({ summary: 'Register new user' })
  @ApiResponse({ status: 201, description: 'User successfully registered' })
  @ApiResponse({ status: 400, description: 'Bad request' })
  async register(@Body() registerDto: RegisterDto) {
    try {
      return await this.authService.register(
        registerDto.email,
        registerDto.password,
        registerDto.firstName,
        registerDto.lastName,
      );
    } catch (error) {
      if (error instanceof BadRequestException) {
        throw error;
      }
      throw new BadRequestException(
        error.response?.message || error.message || 'Registration failed',
      );
    }
  }

  @Get('verify-email')
  @ApiOperation({ summary: 'Verify email address' })
  @ApiResponse({
    status: 200,
    description: 'Email verified successfully',
    type: MessageResponseDto,
  })
  @ApiResponse({ status: 400, description: 'Invalid or expired token' })
  async verifyEmail(
    @Query('token') token: string,
  ): Promise<MessageResponseDto> {
    try {
      return await this.authService.verifyEmail(token);
    } catch (error) {
      throw new BadRequestException(
        error.message || 'Email verification failed',
      );
    }
  }

  @Post('resend-verification')
  @ApiOperation({ summary: 'Resend verification email' })
  @ApiResponse({
    status: 200,
    description: 'Verification email sent',
    type: MessageResponseDto,
  })
  @ApiResponse({ status: 400, description: 'Bad request' })
  async resendVerification(
    @Body() emailDto: EmailDto,
  ): Promise<MessageResponseDto> {
    try {
      return await this.authService.resendVerification(emailDto.email);
    } catch (error) {
      throw new BadRequestException(
        error.message || 'Failed to resend verification email',
      );
    }
  }

  @Post('request-password-reset')
  @ApiOperation({ summary: 'Request password reset' })
  @ApiResponse({
    status: 200,
    description: 'Password reset email sent',
    type: MessageResponseDto,
  })
  async requestPasswordReset(
    @Body() emailDto: EmailDto,
  ): Promise<MessageResponseDto> {
    console.log('🔐 PASSWORD RESET REQUEST ENDPOINT HIT');
    console.log(`Email: ${emailDto.email}`);
    console.log('=====================================');
    
    try {
      return await this.authService.requestPasswordReset(emailDto.email);
    } catch (error) {
      console.log(`❌ Password reset request failed: ${error.message}`);
      throw new BadRequestException(
        error.message || 'Failed to request password reset',
      );
    }
  }

  @Post('reset-password')
  @ApiOperation({ summary: 'Reset password using token' })
  @ApiResponse({
    status: 200,
    description: 'Password reset successful',
    type: MessageResponseDto,
  })
  @ApiResponse({ status: 400, description: 'Invalid or expired token' })
  async resetPassword(
    @Body() resetPasswordDto: ResetPasswordDto,
  ): Promise<MessageResponseDto> {
    console.log('🔑 PASSWORD RESET EXECUTION ENDPOINT HIT');
    console.log(`Token: ${resetPasswordDto.token}`);
    console.log('========================================');
    
    try {
      return await this.authService.resetPassword(
        resetPasswordDto.token,
        resetPasswordDto.newPassword,
      );
    } catch (error) {
      console.log(`❌ Password reset execution failed: ${error.message}`);
      throw new BadRequestException(
        error.message || 'Failed to reset password',
      );
    }
  }

  @Post('refresh-token')
  @ApiOperation({ summary: 'Get new access token using refresh token' })
  @ApiResponse({
    status: 200,
    description: 'Token refreshed successfully',
    type: TokenResponseDto,
  })
  @ApiResponse({ status: 401, description: 'Invalid refresh token' })
  async refreshToken(
    @Body() refreshTokenDto: RefreshTokenDto,
  ): Promise<TokenResponseDto> {
    try {
      return await this.authService.refreshToken(refreshTokenDto.refreshToken);
    } catch (error) {
      if (error instanceof UnauthorizedException) {
        throw error;
      }
      throw new BadRequestException(error.message || 'Failed to refresh token');
    }
  }

  @Get('admin-only')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Admin only test endpoint' })
  @ApiResponse({
    status: 200,
    description: 'Access granted',
    type: MessageResponseDto,
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden - Requires admin role' })
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  async adminOnly(): Promise<MessageResponseDto> {
    return { message: 'This is only accessible to admin users' };
  }

  @Post('logout')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Logout user' })
  @ApiResponse({
    status: 200,
    description: 'Logged out successfully',
    type: MessageResponseDto,
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @UseGuards(JwtAuthGuard)
  async logout(@Req() req: any): Promise<MessageResponseDto> {
    return this.authService.logout(req.user.id);
  }







  @Get('google')
  @UseGuards(AuthGuard('google'))
  @ApiOperation({ summary: 'Initiate Google OAuth login' })
  async googleAuth(@Req() req) {
    console.log('=== GOOGLE OAUTH INITIATED ===');
    console.log('Request URL:', req.url);
    console.log('Request headers:', req.headers);
    console.log('Google OAuth endpoint called');
    // This endpoint will redirect to Google OAuth
  }

  @Get('google/callback')
  @UseGuards(AuthGuard('google'))
  @ApiOperation({ summary: 'Google OAuth callback' })
  async googleAuthRedirect(@Req() req, @Res() res: Response) {
    console.log('=== GOOGLE OAUTH CALLBACK ===');
    console.log('Request user:', req.user);
    console.log('Request body:', req.body);
    console.log('Request query:', req.query);
    
    try {
      const result = await this.authService.googleLogin(req.user);
      
      // Simple redirect to frontend with tokens
      const redirectUrl = `${process.env.FRONTEND_URL || 'https://app.notifysuite.com'}/auth/callback?access_token=${result.access_token}&refresh_token=${result.refreshToken}`;
      
      console.log('Google OAuth success, redirecting to:', redirectUrl);
      res.redirect(redirectUrl);
    } catch (error) {
      console.error('Google OAuth error:', error);
      
      // Redirect to frontend with error
      const redirectUrl = `${process.env.FRONTEND_URL || 'https://app.notifysuite.com'}/auth/callback?error=${encodeURIComponent(error.message)}`;
      res.redirect(redirectUrl);
    }
  }

  @Get('google/test')
  @ApiOperation({ summary: 'Test Google OAuth configuration' })
  async testGoogleAuth(@Res() res: Response) {
    console.log('=== GOOGLE OAUTH TEST ===');
    
    const config = {
      clientId: process.env.GOOGLE_CLIENT_ID,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET ? 'Set' : 'Missing',
      callbackUrl: process.env.GOOGLE_CALLBACK_URL,
      frontendUrl: process.env.FRONTEND_URL,
    };
    
    console.log('Google OAuth Config:', config);
    
    res.json({
      message: 'Google OAuth configuration test',
      config: {
        clientId: config.clientId ? 'Set' : 'Missing',
        clientSecret: config.clientSecret,
        callbackUrl: config.callbackUrl,
        frontendUrl: config.frontendUrl,
      },
      endpoints: {
        auth: '/auth/google',
        callback: '/auth/google/callback',
        test: '/auth/google/test'
      }
    });
  }
}
