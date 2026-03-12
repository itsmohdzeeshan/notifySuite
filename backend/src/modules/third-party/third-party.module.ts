import { Module } from '@nestjs/common';
import { ConfigModule } from '../../config/config.module';
import { SmsService } from './services/sms.service';
import { AwsService } from './services/aws.service';
import { EmailService } from './services/email.service';
import { Msg91Service } from './services/msg91.service';
import { GmailSmtpService } from './services/gmail-smtp.service';
import { FetchMetaController } from './fetch-meta.controller';

@Module({
  imports: [ConfigModule],
  controllers: [FetchMetaController],
  providers: [SmsService, EmailService, AwsService, Msg91Service, GmailSmtpService],
  exports: [SmsService, EmailService, AwsService, Msg91Service, GmailSmtpService],
})
export class ThirdPartyModule {}
