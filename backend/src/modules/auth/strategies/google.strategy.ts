import { Injectable } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { Strategy, VerifyCallback } from 'passport-google-oauth20';
import { ConfigService } from '../../../config/config.service';

@Injectable()
export class GoogleStrategy extends PassportStrategy(Strategy, 'google') {
  constructor(private configService: ConfigService) {
    const googleConfig = {
      clientID: configService.google.clientId,
      clientSecret: configService.google.clientSecret,
      callbackURL: configService.google.callbackUrl,
      scope: ['email', 'profile'],
    };
    
    console.log('=== GOOGLE STRATEGY INITIALIZATION ===');
    console.log('Client ID:', googleConfig.clientID ? 'Set' : 'Missing');
    console.log('Client Secret:', googleConfig.clientSecret ? 'Set' : 'Missing');
    console.log('Callback URL:', googleConfig.callbackURL);
    console.log('Scope:', googleConfig.scope);
    
    super(googleConfig);
  }

  async validate(
    accessToken: string,
    refreshToken: string,
    profile: any,
    done: VerifyCallback,
  ): Promise<any> {
    console.log('=== GOOGLE OAUTH VALIDATION ===');
    console.log('Profile received:', profile);
    console.log('Access token:', accessToken ? 'Present' : 'Missing');
    console.log('Refresh token:', refreshToken ? 'Present' : 'Missing');
    
    const { name, emails, photos } = profile;
    const user = {
      email: emails[0].value,
      firstName: name.givenName,
      lastName: name.familyName,
      picture: photos[0].value,
      accessToken,
      refreshToken,
    };
    
    console.log('User object created:', user);
    done(null, user);
  }
}
