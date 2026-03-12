import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Msg91Service } from './msg91.service';

export interface SmsOptions {
  to: string;
  message: string;
  from?: string;
  templateId?: string;
  variables?: Record<string, string>;
}

@Injectable()
export class SmsService {
  private readonly logger = new Logger(SmsService.name);

  constructor(
    private readonly configService: ConfigService,
    private readonly msg91Service: Msg91Service,
  ) {}

  /**
   * Send an SMS message
   * @param options SMS options including recipient, message, etc.
   * @returns Promise resolving to the message ID or error
   */
  async sendSms(options: SmsOptions): Promise<{ messageId: string }> {
    try {
      this.logger.debug(`Sending SMS to ${options.to}`);

      // Use MSG91 service for SMS sending
      return await this.msg91Service.sendSms({
        to: options.to,
        message: options.message,
        templateId: options.templateId,
        variables: options.variables,
      });
    } catch (error) {
      this.logger.error(`Failed to send SMS: ${error.message}`, error.stack);
      throw error;
    }
  }

  /**
   * Send bulk SMS messages
   * @param options Array of SMS options for multiple recipients
   * @returns Promise resolving to array of message IDs or errors
   */
  async sendBulkSms(options: SmsOptions[]): Promise<{ messageId: string }[]> {
    try {
      this.logger.debug(`Sending bulk SMS to ${options.length} recipients`);

      const results = await Promise.all(
        options.map((opt) => this.sendSms(opt)),
      );

      return results;
    } catch (error) {
      this.logger.error(
        `Failed to send bulk SMS: ${error.message}`,
        error.stack,
      );
      throw error;
    }
  }
}
