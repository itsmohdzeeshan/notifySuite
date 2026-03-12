import { Injectable, Logger } from '@nestjs/common';

export interface ErrorContext {
  tenantId?: string;
  projectId?: string;
  userId?: string;
  campaignId?: string;
  subscriberId?: string;
  jobId?: string;
  operation?: string;
  correlationId?: string;
  timestamp?: string;
  userAgent?: string;
  ipAddress?: string;
  requestId?: string;
}

@Injectable()
export class ErrorContextService {
  private readonly logger = new Logger(ErrorContextService.name);

  /**
   * Create error context with correlation ID
   */
  createContext(data: Partial<ErrorContext> = {}): ErrorContext {
    return {
      correlationId: this.generateCorrelationId(),
      timestamp: new Date().toISOString(),
      ...data,
    };
  }

  /**
   * Generate unique correlation ID for request tracing
   */
  private generateCorrelationId(): string {
    return `req_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * Format error with context for logging
   */
  formatError(error: Error, context: ErrorContext, message?: string): string {
    const contextStr = this.formatContext(context);
    const baseMessage = message || error.message;
    return `${baseMessage} | Context: ${contextStr}`;
  }

  /**
   * Format context for logging
   */
  private formatContext(context: ErrorContext): string {
    const parts: string[] = [];
    
    if (context.tenantId) parts.push(`tenant:${context.tenantId}`);
    if (context.projectId) parts.push(`project:${context.projectId}`);
    if (context.userId) parts.push(`user:${context.userId}`);
    if (context.campaignId) parts.push(`campaign:${context.campaignId}`);
    if (context.subscriberId) parts.push(`subscriber:${context.subscriberId}`);
    if (context.jobId) parts.push(`job:${context.jobId}`);
    if (context.operation) parts.push(`op:${context.operation}`);
    if (context.correlationId) parts.push(`corr:${context.correlationId}`);
    
    return parts.join(', ');
  }

  /**
   * Log error with full context
   */
  logError(
    error: Error,
    context: ErrorContext,
    message?: string,
    additionalData?: Record<string, any>
  ): void {
    const formattedMessage = this.formatError(error, context, message);
    const logData = {
      error: error.message,
      stack: error.stack,
      context,
      ...additionalData,
    };

    this.logger.error(formattedMessage, error.stack, JSON.stringify(logData));
  }

  /**
   * Log warning with context
   */
  logWarning(
    message: string,
    context: ErrorContext,
    additionalData?: Record<string, any>
  ): void {
    const contextStr = this.formatContext(context);
    const logData = {
      context,
      ...additionalData,
    };

    this.logger.warn(`${message} | Context: ${contextStr}`, JSON.stringify(logData));
  }

  /**
   * Log info with context
   */
  logInfo(
    message: string,
    context: ErrorContext,
    additionalData?: Record<string, any>
  ): void {
    const contextStr = this.formatContext(context);
    const logData = {
      context,
      ...additionalData,
    };

    this.logger.log(`${message} | Context: ${contextStr}`, JSON.stringify(logData));
  }

  /**
   * Create context from request object
   */
  createContextFromRequest(req: any, additionalData: Partial<ErrorContext> = {}): ErrorContext {
    return this.createContext({
      userAgent: req.headers?.['user-agent'],
      ipAddress: req.ip || req.connection?.remoteAddress,
      requestId: req.headers?.['x-request-id'],
      ...additionalData,
    });
  }

  /**
   * Create context from job data
   */
  createContextFromJob(jobData: any, additionalData: Partial<ErrorContext> = {}): ErrorContext {
    return this.createContext({
      tenantId: jobData.tenantId,
      projectId: jobData.projectId,
      campaignId: jobData.campaignId,
      subscriberId: jobData.subscriberId,
      jobId: jobData.id,
      operation: jobData.name,
      ...additionalData,
    });
  }
}
