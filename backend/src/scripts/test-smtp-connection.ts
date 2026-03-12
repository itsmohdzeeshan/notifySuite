#!/usr/bin/env ts-node

/**
 * SMTP Connection Test Script
 * 
 * This script tests the Gmail SMTP connection and helps diagnose timeout issues.
 * Run with: npx ts-node src/scripts/test-smtp-connection.ts
 */

import { NestFactory } from '@nestjs/core';
import { AppModule } from '../app.module';
import { GmailSmtpService } from '../modules/third-party/services/gmail-smtp.service';
import { ConfigService } from '../config/config.service';

async function testSmtpConnection() {
  console.log('🔧 Testing Gmail SMTP Connection...\n');

  try {
    // Create NestJS application context
    const app = await NestFactory.createApplicationContext(AppModule);
    const gmailService = app.get(GmailSmtpService);
    const configService = app.get(ConfigService);

    // Get configuration status
    const configStatus = gmailService.getConfigStatus();
    console.log('📋 Configuration Status:');
    console.log(`   Enabled: ${configStatus.enabled}`);
    console.log(`   Email: ${configStatus.email}`);
    console.log(`   Has App Password: ${configStatus.hasAppPassword}`);
    console.log('');

    // Check environment variables
    console.log('🌍 Environment Variables:');
    console.log(`   GMAIL_SMTP_CONNECTION_TIMEOUT: ${process.env.GMAIL_SMTP_CONNECTION_TIMEOUT || '60000'}`);
    console.log(`   GMAIL_SMTP_SOCKET_TIMEOUT: ${process.env.GMAIL_SMTP_SOCKET_TIMEOUT || '60000'}`);
    console.log(`   GMAIL_SMTP_RETRY_ATTEMPTS: ${process.env.GMAIL_SMTP_RETRY_ATTEMPTS || '3'}`);
    console.log('');

    if (!configStatus.enabled) {
      console.log('❌ Gmail SMTP is not enabled. Please check your configuration.');
      return;
    }

    if (!configStatus.hasAppPassword) {
      console.log('❌ Gmail App Password is not configured.');
      return;
    }

    // Test connection
    console.log('🔌 Testing SMTP Connection...');
    const connectionTest = await gmailService.testConnection();
    
    if (connectionTest) {
      console.log('✅ SMTP Connection successful!');
      
      // Test sending a simple email
      console.log('\n📧 Testing Email Send...');
      try {
        const testEmail = {
          to: configStatus.email, // Send to self for testing
          subject: 'SMTP Test Email',
          text: 'This is a test email to verify SMTP configuration.',
          html: '<p>This is a test email to verify SMTP configuration.</p>'
        };

        const result = await gmailService.sendEmail(testEmail);
        console.log(`✅ Test email sent successfully! Message ID: ${result.messageId}`);
      } catch (emailError) {
        console.log(`❌ Test email failed: ${emailError.message}`);
        console.log('Stack trace:', emailError.stack);
      }
    } else {
      console.log('❌ SMTP Connection failed!');
    }

    // Close the application
    await app.close();

  } catch (error) {
    console.error('❌ Error during SMTP test:', error.message);
    console.error('Stack trace:', error.stack);
  }
}

// Run the test
testSmtpConnection().catch(console.error);
