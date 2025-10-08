// Simple logger for shared kernel - no NestJS dependencies
export class Logger {
  private readonly logger: any; // Using any to avoid pino dependency in shared kernel

  constructor(options?: { level?: string; pretty?: boolean }) {
    const logLevel = options?.level || 'info';
    const isPretty = options?.pretty || false;

    // Simple console-based logger for now
    this.logger = {
      debug: (context: Record<string, unknown>, message: string) => {
        if (logLevel === 'debug') {
          console.debug(`[DEBUG] ${message}`, context);
        }
      },
      info: (context: Record<string, unknown>, message: string) => {
        console.info(`[INFO] ${message}`, context);
      },
      warn: (context: Record<string, unknown>, message: string) => {
        console.warn(`[WARN] ${message}`, context);
      },
      error: (context: Record<string, unknown>, message: string) => {
        console.error(`[ERROR] ${message}`, context);
      },
      fatal: (context: Record<string, unknown>, message: string) => {
        console.error(`[FATAL] ${message}`, context);
      },
      child: (bindings: Record<string, unknown>) => {
        return {
          debug: (context: Record<string, unknown>, message: string) => {
            console.debug(`[DEBUG] ${message}`, { ...bindings, ...context });
          },
          info: (context: Record<string, unknown>, message: string) => {
            console.info(`[INFO] ${message}`, { ...bindings, ...context });
          },
          warn: (context: Record<string, unknown>, message: string) => {
            console.warn(`[WARN] ${message}`, { ...bindings, ...context });
          },
          error: (context: Record<string, unknown>, message: string) => {
            console.error(`[ERROR] ${message}`, { ...bindings, ...context });
          },
          fatal: (context: Record<string, unknown>, message: string) => {
            console.error(`[FATAL] ${message}`, { ...bindings, ...context });
          },
        };
      },
    };
  }

  debug(message: string, context?: Record<string, unknown>): void {
    this.logger.debug(context || {}, message);
  }

  info(message: string, context?: Record<string, unknown>): void {
    this.logger.info(context || {}, message);
  }

  warn(message: string, context?: Record<string, unknown>): void {
    this.logger.warn(context || {}, message);
  }

  error(message: string, context?: Record<string, unknown>): void {
    this.logger.error(context || {}, message);
  }

  fatal(message: string, context?: Record<string, unknown>): void {
    this.logger.fatal(context || {}, message);
  }

  child(bindings: Record<string, unknown>): any {
    return this.logger.child(bindings);
  }
}