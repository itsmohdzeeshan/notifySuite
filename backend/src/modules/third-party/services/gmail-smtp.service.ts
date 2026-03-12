import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '../../../config/config.service';
import nodemailer from 'nodemailer';

export interface GmailEmailOptions {
  to: string | string[];
  subject: string;
  html?: string;
  text?: string;
  from?: string;
  cc?: string | string[];
  bcc?: string | string[];
  attachments?: Array<{
    filename: string;
    content: Buffer | string;
    contentType?: string;
  }>;
}

@Injectable()
export class GmailSmtpService {
  private readonly logger = new Logger(GmailSmtpService.name);
  private transporter: nodemailer.Transporter;

  constructor(private readonly configService: ConfigService) {
    this.initializeTransporter();
  }

  private initializeTransporter() {
    const config = this.configService.gmailSmtp;

    if (!config.enabled) {
      this.logger.warn('Gmail SMTP is not enabled. Check your configuration.');
      return;
    }

    // Get timeout settings from environment variables
    const connectionTimeout = parseInt(process.env.GMAIL_SMTP_CONNECTION_TIMEOUT || '60000', 10);
    const socketTimeout = parseInt(process.env.GMAIL_SMTP_SOCKET_TIMEOUT || '60000', 10);
    const retryAttempts = parseInt(process.env.GMAIL_SMTP_RETRY_ATTEMPTS || '3', 10);

    this.transporter = nodemailer.createTransport({
      host: 'smtp.gmail.com',
      port: 465,
      secure: true,
      auth: {
        user: config.email,
        pass: config.appPassword, // Use App Password, not regular password
      },
      // Add timeout and connection settings for production stability
      connectionTimeout: connectionTimeout,
      greetingTimeout: 30000, // 30 seconds
      socketTimeout: socketTimeout,
      // Pool settings for better connection management
      pool: true,
      maxConnections: 5,
      maxMessages: 100,
      rateLimit: 10, // 10 emails per second max
      // Retry settings
      retryDelay: 5000, // 5 seconds between retries
      retryAttempts: retryAttempts,
    } as any);

    // Verify connection configuration
    this.transporter.verify((error, success) => {
      if (error) {
        this.logger.error('Gmail SMTP connection failed:', error);
      } else {
        this.logger.log('Gmail SMTP server is ready to send emails');
      }
    });
  }

  /**
   * Send email using Gmail SMTP with retry logic
   */
  async sendEmail(options: GmailEmailOptions, retryCount = 0): Promise<{ messageId: string }> {
    const maxRetries = parseInt(process.env.GMAIL_SMTP_RETRY_ATTEMPTS || '3', 10);
    
    try {
      if (!this.transporter) {
        throw new Error('Gmail SMTP transporter not initialized');
      }

      const config = this.configService.gmailSmtp;

      const mailOptions = {
        from: options.from || config.email,
        to: Array.isArray(options.to) ? options.to.join(', ') : options.to,
        cc: options.cc
          ? Array.isArray(options.cc)
            ? options.cc.join(', ')
            : options.cc
          : undefined,
        bcc: options.bcc
          ? Array.isArray(options.bcc)
            ? options.bcc.join(', ')
            : options.bcc
          : undefined,
        subject: options.subject,
        text: options.text,
        html: options.html,
        attachments: options.attachments,
      };

      this.logger.debug(
        `Sending email via Gmail SMTP to ${options.to} with subject: ${options.subject} (attempt ${retryCount + 1}/${maxRetries + 1})`,
      );

      // Add timeout wrapper for the sendMail operation
      const sendMailWithTimeout = (mailOptions: any, timeout = 30000) => {
        return Promise.race([
          this.transporter.sendMail(mailOptions),
          new Promise((_, reject) => 
            setTimeout(() => reject(new Error('SMTP send timeout')), timeout)
          )
        ]);
      };

      const info = await sendMailWithTimeout(mailOptions);

      this.logger.log(
        `Email sent successfully via Gmail SMTP to ${options.to}, messageId: ${info.messageId}`,
      );

      return {
        messageId: info.messageId || `gmail_${Date.now()}`,
      };
    } catch (error) {
      this.logger.error(
        `Failed to send email via Gmail SMTP (attempt ${retryCount + 1}): ${error.message}`,
        error.stack,
      );

      // Retry logic for specific error types
      if (retryCount < maxRetries && this.shouldRetry(error)) {
        this.logger.warn(`Retrying Gmail SMTP send in 5 seconds... (attempt ${retryCount + 2}/${maxRetries + 1})`);
        await new Promise(resolve => setTimeout(resolve, 5000));
        return this.sendEmail(options, retryCount + 1);
      }

      throw error;
    }
  }

  /**
   * Determine if an error should trigger a retry
   */
  private shouldRetry(error: any): boolean {
    const retryableErrors = [
      'ETIMEDOUT',
      'ECONNRESET',
      'ENOTFOUND',
      'ECONNREFUSED',
      'SMTP send timeout',
      'Connection timeout',
      'Greeting timeout',
      'Socket timeout'
    ];

    return retryableErrors.some(errorType => 
      error.message?.includes(errorType) || error.code === errorType
    );
  }

  /**
   * Send bulk emails
   */
  async sendBulkEmail(
    options: GmailEmailOptions[],
  ): Promise<{ messageId: string }[]> {
    try {
      this.logger.debug(
        `Sending bulk email via Gmail SMTP to ${options.length} recipients`,
      );

      const results = await Promise.all(
        options.map((opt) => this.sendEmail(opt)),
      );

      return results;
    } catch (error) {
      this.logger.error(
        `Failed to send bulk email via Gmail SMTP: ${error.message}`,
        error.stack,
      );
      throw error;
    }
  }

  /**
   * Test Gmail SMTP connection
   */
  async testConnection(): Promise<boolean> {
    try {
      if (!this.transporter) {
        return false;
      }

      await this.transporter.verify();
      return true;
    } catch (error) {
      this.logger.error('Gmail SMTP connection test failed:', error);
      return false;
    }
  }

  /**
   * Get Gmail SMTP configuration status
   */
  getConfigStatus(): {
    enabled: boolean;
    email: string;
    hasAppPassword: boolean;
  } {
    const config = this.configService.gmailSmtp;
    return {
      enabled: config.enabled,
      email: config.email,
      hasAppPassword: !!config.appPassword,
    };
  }
} 