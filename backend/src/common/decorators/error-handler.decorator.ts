import { ErrorContextService, ErrorContext } from '../services/error-context.service';

/**
 * Decorator to automatically handle errors with proper context
 */
export function HandleError(context: Partial<ErrorContext> = {}) {
  return function (target: any, propertyName: string, descriptor: PropertyDescriptor) {
    const method = descriptor.value;
    const errorContextService = new ErrorContextService();

    descriptor.value = async function (...args: any[]) {
      try {
        return await method.apply(this, args);
      } catch (error) {
        const errorContext = errorContextService.createContext({
          ...context,
          operation: propertyName,
        });

        errorContextService.logError(
          error as Error,
          errorContext,
          `Error in ${target.constructor.name}.${propertyName}`,
          {
            arguments: args.length,
            className: target.constructor.name,
            methodName: propertyName,
          }
        );

        throw error;
      }
    };
  };
}

/**
 * Decorator for async methods that need error handling with retry
 */
export function HandleErrorWithRetry(
  context: Partial<ErrorContext> = {},
  maxRetries: number = 3,
  retryDelay: number = 1000
) {
  return function (target: any, propertyName: string, descriptor: PropertyDescriptor) {
    const method = descriptor.value;
    const errorContextService = new ErrorContextService();

    descriptor.value = async function (...args: any[]) {
      let lastError: Error;
      const errorContext = errorContextService.createContext({
        ...context,
        operation: propertyName,
      });

      for (let attempt = 1; attempt <= maxRetries; attempt++) {
        try {
          return await method.apply(this, args);
        } catch (error) {
          lastError = error as Error;

          if (attempt < maxRetries) {
            errorContextService.logWarning(
              `Attempt ${attempt} failed, retrying in ${retryDelay}ms`,
              errorContext,
              {
                attempt,
                maxRetries,
                error: error.message,
              }
            );

            await new Promise(resolve => setTimeout(resolve, retryDelay * attempt));
          } else {
            errorContextService.logError(
              lastError,
              errorContext,
              `All ${maxRetries} attempts failed in ${target.constructor.name}.${propertyName}`,
              {
                attempts: maxRetries,
                className: target.constructor.name,
                methodName: propertyName,
              }
            );
          }
        }
      }

      throw lastError!;
    };
  };
}

/**
 * Decorator for methods that should not throw errors (graceful degradation)
 */
export function HandleErrorGracefully(context: Partial<ErrorContext> = {}) {
  return function (target: any, propertyName: string, descriptor: PropertyDescriptor) {
    const method = descriptor.value;
    const errorContextService = new ErrorContextService();

    descriptor.value = async function (...args: any[]) {
      try {
        return await method.apply(this, args);
      } catch (error) {
        const errorContext = errorContextService.createContext({
          ...context,
          operation: propertyName,
        });

        errorContextService.logError(
          error as Error,
          errorContext,
          `Graceful error handling in ${target.constructor.name}.${propertyName}`,
          {
            className: target.constructor.name,
            methodName: propertyName,
            graceful: true,
          }
        );

        // Return null or default value instead of throwing
        return null;
      }
    };
  };
}
