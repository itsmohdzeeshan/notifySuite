import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '../../../config/config.service';
import axios, { AxiosResponse } from 'axios';

export interface Msg91SmsOptions {
  to: string;
  message: string;
  templateId?: string;
  variables?: Record<string, string>;
}

export interface Msg91EmailOptions {
  to: string | string[];
  subject: string;
  html?: string;
  text?: string;
  templateId?: string;
  variables?: Record<string, any>;
  from?: string;
}

export interface Msg91SmsResponse {
  type: string;
  message: string;
  request_id?: string;
}

export interface Msg91EmailResponse {
  type: string;
  message: string;
  request_id?: string;
}

@Injectable()
export class Msg91Service {
  private readonly logger = new Logger(Msg91Service.name);

  constructor(private readonly configService: ConfigService) {}

  /**
   * Send SMS using MSG91 API
   */
  async sendSms(options: Msg91SmsOptions): Promise<{ messageId: string }> {
    try {
      const config = this.configService.msg91;
      
      if (!config.authKey) {
        throw new Error('MSG91 auth key not configured');
      }

      const payload = {
        flow_id: config.templateId || options.templateId,
        sender: config.senderId,
        mobiles: options.to,
        VAR1: options.variables?.code || options.message,
        VAR2: options.variables?.name || '',
        VAR3: options.variables?.company || 'NotifySuite',
      };

      this.logger.debug(`Sending SMS to ${options.to} with payload:`, payload);

      const response: AxiosResponse<Msg91SmsResponse> = await axios.post(
        `${config.baseUrl}/flow/`,
        payload,
        {
          headers: {
            'Content-Type': 'application/json',
            'Authkey': config.authKey,
          },
          timeout: 10000, // 10 seconds timeout
        }
      );

      if (response.data.type === 'success') {
        this.logger.log(`SMS sent successfully to ${options.to}, request_id: ${response.data.request_id}`);
        return {
          messageId: response.data.request_id || `msg91_${Date.now()}`,
        };
      } else {
        throw new Error(`MSG91 SMS API error: ${response.data.message}`);
      }
    } catch (error) {
      this.logger.error(`Failed to send SMS via MSG91: ${error.message}`, error.stack);
      throw error;
    }
  }

  /**
   * Send email using MSG91 Email API
   */
  async sendEmail(options: Msg91EmailOptions): Promise<{ messageId: string }> {
    try {
      const config = this.configService.msg91;
      
      if (!config.emailApiKey) {
        throw new Error('MSG91 email API key not configured');
      }

      const payload = {
        to: Array.isArray(options.to) ? options.to : [options.to],
        from: options.from || config.emailSenderId,
        subject: options.subject,
        html: options.html,
        text: options.text,
        template_id: options.templateId,
        variables: options.variables || {},
      };

      this.logger.debug(`Sending email to ${options.to} with subject: ${options.subject}`);

      const response: AxiosResponse<Msg91EmailResponse> = await axios.post(
        `${config.baseUrl}/email/send`,
        payload,
        {
          headers: {
            'Content-Type': 'application/json',
            'authkey': config.authKey,
          },
          timeout: 15000, // 15 seconds timeout
        }
      );

      if (response.data.type === 'success') {
        this.logger.log(`Email sent successfully to ${options.to}, request_id: ${response.data.request_id}`);
        return {
          messageId: response.data.request_id || `msg91_email_${Date.now()}`,
        };
      } else {
        throw new Error(`MSG91 Email API error: ${response.data.message}`);
      }
    } catch (error) {
      this.logger.error(`Failed to send email via MSG91: ${error.message}`, error.stack);
      throw error;
    }
  }

  /**
   * Send bulk SMS messages
   */
  async sendBulkSms(options: Msg91SmsOptions[]): Promise<{ messageId: string }[]> {
    try {
      this.logger.debug(`Sending bulk SMS to ${options.length} recipients`);

      const results = await Promise.all(
        options.map((opt) => this.sendSms(opt)),
      );

      return results;
    } catch (error) {
      this.logger.error(`Failed to send bulk SMS: ${error.message}`, error.stack);
      throw error;
    }
  }

  /**
   * Send bulk emails
   */
  async sendBulkEmail(options: Msg91EmailOptions[]): Promise<{ messageId: string }[]> {
    try {
      this.logger.debug(`Sending bulk email to ${options.length} recipients`);

      const results = await Promise.all(
        options.map((opt) => this.sendEmail(opt)),
      );

      return results;
    } catch (error) {
      this.logger.error(`Failed to send bulk email: ${error.message}`, error.stack);
      throw error;
    }
  }

  /**
   * Send OTP SMS using MSG91
   */
  async sendOtp(phone: string, otp: string, templateId?: string): Promise<{ messageId: string }> {
    return this.sendSms({
      to: phone,
      message: `Your verification code is: ${otp}`,
      templateId: templateId,
      variables: {
        code: otp,
        company: 'NotifySuite',
      },
    });
  }

  /**
   * Verify OTP using MSG91 API
   */
  async verifyOtp(phone: string, otp: string): Promise<boolean> {
    try {
      const config = this.configService.msg91;
      
      if (!config.authKey) {
        throw new Error('MSG91 auth key not configured');
      }

      const response: AxiosResponse<{ type: string; message: string }> = await axios.get(
        `${config.baseUrl}/otp/verify`,
        {
          params: {
            mobile: phone,
            otp: otp,
          },
          headers: {
            'Authkey': config.authKey,
          },
          timeout: 10000,
        }
      );

      return response.data.type === 'success';
    } catch (error) {
      this.logger.error(`Failed to verify OTP via MSG91: ${error.message}`, error.stack);
      return false;
    }
  }
} 