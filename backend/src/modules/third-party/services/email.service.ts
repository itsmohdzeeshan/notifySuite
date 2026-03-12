import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Msg91Service } from './msg91.service';
import { GmailSmtpService } from './gmail-smtp.service';

export interface EmailAttachment {
  filename: string;
  content: Buffer | string;
  contentType?: string;
}

export interface EmailOptions {
  to: string | string[];
  subject: string;
  from?: string;
  text?: string;
  html?: string;
  templateId?: string;
  variables?: Record<string, any>;
  attachments?: EmailAttachment[];
  cc?: string | string[];
  bcc?: string | string[];
  replyTo?: string;
}

@Injectable()
export class EmailService {
  private readonly logger = new Logger(EmailService.name);

  constructor(
    private readonly configService: ConfigService,
    private readonly msg91Service: Msg91Service,
    private readonly gmailSmtpService: GmailSmtpService,
  ) {}

  /**
   * Send an email using raw content or template
   * @param options Email options including recipient, subject, content, etc.
   * @returns Promise resolving to the message ID or error
   */
  async sendEmail(options: EmailOptions): Promise<{ messageId: string }> {
    try {
      this.logger.debug(`Sending email to ${options.to}`);

      if (options.templateId) {
        return this.sendTemplateEmail(options);
      }

      // Try MSG91 first, fallback to Gmail SMTP
      try {
        // Use MSG91 service for email sending
        return await this.msg91Service.sendEmail({
          to: options.to,
          subject: options.subject,
          html: options.html,
          text: options.text,
          templateId: options.templateId,
          variables: options.variables,
          from: options.from,
        });
      } catch (msg91Error) {
        this.logger.warn(`MSG91 email failed, trying Gmail SMTP: ${msg91Error.message}`);
        
        // Fallback to Gmail SMTP
        return await this.gmailSmtpService.sendEmail({
          to: options.to,
          subject: options.subject,
          html: options.html,
          text: options.text,
          from: options.from,
          cc: options.cc,
          bcc: options.bcc,
          attachments: options.attachments,
        });
      }
    } catch (error) {
      this.logger.error(`Failed to send email via both providers: ${error.message}`, error.stack);
      throw error;
    }
  }

  /**
   * Send an email using a template
   * @param options Email options including template ID and variables
   * @returns Promise resolving to the message ID or error
   */
  private async sendTemplateEmail(
    options: EmailOptions,
  ): Promise<{ messageId: string }> {
    try {
      this.logger.debug(
        `Sending template email (${options.templateId}) to ${options.to}`,
      );

      // Try MSG91 first, fallback to Gmail SMTP
      try {
        // Use MSG91 service for template email sending
        return await this.msg91Service.sendEmail({
          to: options.to,
          subject: options.subject,
          html: options.html,
          text: options.text,
          templateId: options.templateId,
          variables: options.variables,
          from: options.from,
        });
      } catch (msg91Error) {
        this.logger.warn(`MSG91 template email failed, trying Gmail SMTP: ${msg91Error.message}`);
        
        // Fallback to Gmail SMTP (template variables will be in HTML/text)
        return await this.gmailSmtpService.sendEmail({
          to: options.to,
          subject: options.subject,
          html: options.html,
          text: options.text,
          from: options.from,
          cc: options.cc,
          bcc: options.bcc,
          attachments: options.attachments,
        });
      }
    } catch (error) {
      this.logger.error(
        `Failed to send template email via both providers: ${error.message}`,
        error.stack,
      );
      throw error;
    }
  }

  /**
   * Send bulk emails
   * @param options Array of email options for multiple recipients
   * @returns Promise resolving to array of message IDs or errors
   */
  async sendBulkEmail(
    options: EmailOptions[],
  ): Promise<{ messageId: string }[]> {
    try {
      this.logger.debug(`Sending bulk email to ${options.length} recipients`);

      const results = await Promise.all(
        options.map((opt) => this.sendEmail(opt)),
      );

      return results;
    } catch (error) {
      this.logger.error(
        `Failed to send bulk email: ${error.message}`,
        error.stack,
      );
      throw error;
    }
  }
}
