// Simple UUID generation - would use 'uuid' package in production
const generateUuid = (): string => {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
    const r = Math.random() * 16 | 0;
    const v = c === 'x' ? r : (r & 0x3 | 0x8);
    return v.toString(16);
  });
};

export interface LogContext {
  requestId?: string;
  userId?: string;
  operation?: string;
  entityId?: string;
  spanId?: string;
  [key: string]: any;
}

export interface LogMessage {
  level: 'debug' | 'info' | 'warn' | 'error';
  message: string;
  context?: LogContext;
  error?: Error;
  duration?: number;
  timestamp: string;
}

export class Logger {
  private context: LogContext = {};

  constructor(private readonly service: string = 'bizzy-assistant-service') {}

  public setContext(context: LogContext): Logger {
    const newLogger = new Logger(this.service);
    newLogger.context = { ...this.context, ...context };
    return newLogger;
  }

  public debug(message: string, context?: LogContext): void {
    this.log('debug', message, context);
  }

  public info(message: string, context?: LogContext): void {
    this.log('info', message, context);
  }

  public warn(message: string, context?: LogContext): void {
    this.log('warn', message, context);
  }

  public error(message: string, error?: Error, context?: LogContext): void {
    this.log('error', message, { ...context, error });
  }

  public logOperation<T>(
    operation: string,
    fn: () => Promise<T>,
    context?: LogContext
  ): Promise<T> {
    return this.logOperationSync(operation, fn, context);
  }

  public async logOperationSync<T>(
    operation: string,
    fn: () => Promise<T>,
    context?: LogContext
  ): Promise<T> {
    const startTime = Date.now();
    const operationId = generateUuid();
    const logContext = {
      ...this.context,
      ...context,
      operation,
      operationId,
    };

    this.info(`Starting ${operation}`, logContext);

    try {
      const result = await fn();
      const duration = Date.now() - startTime;
      this.info(`Completed ${operation}`, { ...logContext, duration, success: true });
      return result;
    } catch (error) {
      const duration = Date.now() - startTime;
      this.error(
        `Failed ${operation}`,
        error as Error,
        { ...logContext, duration, success: false }
      );
      throw error;
    }
  }

  private log(level: LogMessage['level'], message: string, context?: LogContext): void {
    const logMessage: LogMessage = {
      level,
      message,
      context: { ...this.context, ...context },
      timestamp: new Date().toISOString(),
    };

    // Simple console logging - in production would use Pino
    const emoji = this.getLevelEmoji(level);
    const formattedContext = this.formatContext({ ...this.context, ...context });
    console.log(`${emoji} [${level.toUpperCase()}] ${message} ${formattedContext}`);
  }

  private getLevelEmoji(level: LogMessage['level']): string {
    switch (level) {
      case 'debug': return '🔍';
      case 'info': return 'ℹ️';
      case 'warn': return '⚠️';
      case 'error': return '❌';
      default: return '📝';
    }
  }

  private formatContext(context?: LogContext): string {
    if (!context || Object.keys(context).length === 0) {
      return '';
    }

    const filteredContext = Object.entries(context)
      .filter(([, value]) => value !== undefined)
      .reduce((acc, [key, value]) => {
        if (value instanceof Error) {
          acc[key] = {
            name: value.name,
            message: value.message,
            stack: value.stack,
          };
        } else {
          acc[key] = value;
        }
        return acc;
      }, {} as Record<string, any>);

    return Object.keys(filteredContext).length > 0 
      ? JSON.stringify(filteredContext, null, 0)
      : '';
  }
}

// Global logger instance
export const logger = new Logger();

// Request correlation middleware helper
export const generateRequestId = (): string => generateUuid();

export const createRequestLogger = (requestId: string, userId?: string): Logger => {
  return logger.setContext({ requestId, userId });
};