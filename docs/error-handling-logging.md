# Error Handling and Logging

This document outlines error taxonomy, exception filters, logging conventions, and correlation ID implementation for the Bizzy Assistant Service.

## Error Taxonomy

Errors are categorized into distinct types to enable appropriate handling at different architectural layers.

```mermaid
flowchart TD
    E[Application Error] --> D[Domain Error]
    E --> A[Application Error]
    E --> I[Infrastructure Error]
    
    D --> DE1[Invalid Value Object]
    D --> DE2[Business Rule Violation]
    D --> DE3[Aggregate Invariant Violation]
    
    A --> AE1[Use Case Validation Error]
    A --> AE2[Resource Not Found]
    A --> AE3[Unauthorized Access]
    A --> AE4[Conflict Error]
    
    I --> IE1[Database Connection Error]
    I --> IE2[External Service Error]
    I --> IE3[Network Timeout]
    I --> IE4[Configuration Error]
```

## Error Hierarchy

### Base Error Classes

```typescript
// src/shared/kernel/errors/base.error.ts
export abstract class BaseError extends Error {
  abstract readonly code: string;
  abstract readonly statusCode: number;
  readonly timestamp: Date;
  readonly correlationId?: string;

  constructor(
    message: string,
    correlationId?: string,
    cause?: Error
  ) {
    super(message);
    this.name = this.constructor.name;
    this.timestamp = new Date();
    this.correlationId = correlationId;
    
    if (cause) {
      this.stack = `${this.stack}\nCaused by: ${cause.stack}`;
    }

    Error.captureStackTrace(this, this.constructor);
  }

  toJSON(): Record<string, any> {
    return {
      name: this.name,
      code: this.code,
      message: this.message,
      statusCode: this.statusCode,
      timestamp: this.timestamp.toISOString(),
      correlationId: this.correlationId,
    };
  }
}
```

### Domain Errors

```typescript
// src/domain/shared/errors/domain.error.ts
export abstract class DomainError extends BaseError {
  readonly statusCode = 400; // Bad Request for domain violations
}

// src/domain/contacts/errors/contact.errors.ts
export class InvalidEmailError extends DomainError {
  readonly code = 'INVALID_EMAIL';
  
  constructor(email: string, correlationId?: string) {
    super(`Invalid email format: ${email}`, correlationId);
  }
}

export class InvalidPhoneNumberError extends DomainError {
  readonly code = 'INVALID_PHONE_NUMBER';
  
  constructor(phone: string, correlationId?: string) {
    super(`Invalid phone number format: ${phone}`, correlationId);
  }
}

export class ContactBusinessRuleViolationError extends DomainError {
  readonly code = 'CONTACT_BUSINESS_RULE_VIOLATION';
  
  constructor(rule: string, correlationId?: string) {
    super(`Contact business rule violated: ${rule}`, correlationId);
  }
}

export class ContactInvariantViolationError extends DomainError {
  readonly code = 'CONTACT_INVARIANT_VIOLATION';
  
  constructor(invariant: string, correlationId?: string) {
    super(`Contact invariant violated: ${invariant}`, correlationId);
  }
}
```

### Application Errors

```typescript
// src/application/shared/errors/application.error.ts
export abstract class ApplicationError extends BaseError {}

// src/application/contacts/errors/contact-application.errors.ts
export class ContactNotFoundError extends ApplicationError {
  readonly code = 'CONTACT_NOT_FOUND';
  readonly statusCode = 404;
  
  constructor(contactId: string, correlationId?: string) {
    super(`Contact with ID ${contactId} not found`, correlationId);
  }
}

export class DuplicateContactError extends ApplicationError {
  readonly code = 'DUPLICATE_CONTACT';
  readonly statusCode = 409;
  
  constructor(email: string, correlationId?: string) {
    super(`Contact with email ${email} already exists`, correlationId);
  }
}

export class ContactValidationError extends ApplicationError {
  readonly code = 'CONTACT_VALIDATION_ERROR';
  readonly statusCode = 422;
  readonly details: Record<string, string[]>;
  
  constructor(
    details: Record<string, string[]>,
    correlationId?: string
  ) {
    const message = 'Contact validation failed';
    super(message, correlationId);
    this.details = details;
  }

  toJSON(): Record<string, any> {
    return {
      ...super.toJSON(),
      details: this.details,
    };
  }
}

export class UnauthorizedContactAccessError extends ApplicationError {
  readonly code = 'UNAUTHORIZED_CONTACT_ACCESS';
  readonly statusCode = 403;
  
  constructor(contactId: string, userId: string, correlationId?: string) {
    super(
      `User ${userId} is not authorized to access contact ${contactId}`,
      correlationId
    );
  }
}
```

### Infrastructure Errors

```typescript
// src/infrastructure/shared/errors/infrastructure.error.ts
export abstract class InfrastructureError extends BaseError {
  readonly statusCode = 500; // Internal Server Error for infrastructure issues
}

// Database errors
export class DatabaseConnectionError extends InfrastructureError {
  readonly code = 'DATABASE_CONNECTION_ERROR';
  
  constructor(details: string, correlationId?: string, cause?: Error) {
    super(`Database connection failed: ${details}`, correlationId, cause);
  }
}

export class DatabaseQueryError extends InfrastructureError {
  readonly code = 'DATABASE_QUERY_ERROR';
  
  constructor(query: string, correlationId?: string, cause?: Error) {
    super(`Database query failed: ${query}`, correlationId, cause);
  }
}

// External service errors
export class ExternalServiceError extends InfrastructureError {
  readonly code = 'EXTERNAL_SERVICE_ERROR';
  readonly serviceName: string;
  
  constructor(
    serviceName: string,
    details: string,
    correlationId?: string,
    cause?: Error
  ) {
    super(`External service ${serviceName} error: ${details}`, correlationId, cause);
    this.serviceName = serviceName;
  }
}

export class ServiceTimeoutError extends InfrastructureError {
  readonly code = 'SERVICE_TIMEOUT_ERROR';
  readonly timeout: number;
  
  constructor(serviceName: string, timeout: number, correlationId?: string) {
    super(
      `Service ${serviceName} timed out after ${timeout}ms`,
      correlationId
    );
    this.timeout = timeout;
  }
}

// Configuration errors
export class ConfigurationError extends InfrastructureError {
  readonly code = 'CONFIGURATION_ERROR';
  readonly statusCode = 500;
  
  constructor(key: string, correlationId?: string) {
    super(`Configuration missing or invalid: ${key}`, correlationId);
  }
}
```

## Exception Filters

### Global Exception Filter

```typescript
// src/infrastructure/http/filters/global-exception.filter.ts
import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import { Request, Response } from 'express';
import { BaseError } from '../../../shared/kernel/errors/base.error';
import { DomainError } from '../../../domain/shared/errors/domain.error';
import { ApplicationError } from '../../../application/shared/errors/application.error';
import { InfrastructureError } from '../../../infrastructure/shared/errors/infrastructure.error';
import { Logger } from '../../../shared/kernel/logger';

@Catch()
export class GlobalExceptionFilter implements ExceptionFilter {
  constructor(private readonly logger: Logger) {}

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();
    const correlationId = request.headers['x-correlation-id'] as string;

    const errorResponse = this.buildErrorResponse(exception, correlationId);
    
    // Log the error
    this.logError(exception, request, correlationId);

    response.status(errorResponse.statusCode).json(errorResponse);
  }

  private buildErrorResponse(
    exception: unknown,
    correlationId: string
  ): ErrorResponse {
    if (exception instanceof BaseError) {
      return {
        statusCode: exception.statusCode,
        code: exception.code,
        message: exception.message,
        timestamp: exception.timestamp.toISOString(),
        correlationId,
        ...(exception instanceof ContactValidationError && {
          details: exception.details,
        }),
      };
    }

    if (exception instanceof HttpException) {
      return {
        statusCode: exception.getStatus(),
        code: 'HTTP_EXCEPTION',
        message: exception.message,
        timestamp: new Date().toISOString(),
        correlationId,
      };
    }

    // Unknown error - don't expose internal details
    return {
      statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
      code: 'INTERNAL_SERVER_ERROR',
      message: 'An unexpected error occurred',
      timestamp: new Date().toISOString(),
      correlationId,
    };
  }

  private logError(
    exception: unknown,
    request: Request,
    correlationId: string
  ): void {
    const context = {
      correlationId,
      method: request.method,
      url: request.url,
      userAgent: request.headers['user-agent'],
      ip: request.ip,
    };

    if (exception instanceof DomainError) {
      this.logger.warn('Domain error occurred', {
        ...context,
        error: exception.toJSON(),
      });
    } else if (exception instanceof ApplicationError) {
      this.logger.warn('Application error occurred', {
        ...context,
        error: exception.toJSON(),
      });
    } else if (exception instanceof InfrastructureError) {
      this.logger.error('Infrastructure error occurred', {
        ...context,
        error: exception.toJSON(),
        stack: exception.stack,
      });
    } else {
      this.logger.error('Unexpected error occurred', {
        ...context,
        error: {
          name: exception?.constructor?.name || 'Unknown',
          message: exception instanceof Error ? exception.message : String(exception),
          stack: exception instanceof Error ? exception.stack : undefined,
        },
      });
    }
  }
}

interface ErrorResponse {
  statusCode: number;
  code: string;
  message: string;
  timestamp: string;
  correlationId: string;
  details?: Record<string, any>;
}
```

### Validation Exception Filter

```typescript
// src/infrastructure/http/filters/validation-exception.filter.ts
import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  BadRequestException,
} from '@nestjs/common';
import { Request, Response } from 'express';
import { ValidationError } from 'class-validator';

@Catch(BadRequestException)
export class ValidationExceptionFilter implements ExceptionFilter {
  catch(exception: BadRequestException, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();
    const correlationId = request.headers['x-correlation-id'] as string;

    const exceptionResponse = exception.getResponse() as any;
    
    let details: Record<string, string[]> = {};
    
    if (Array.isArray(exceptionResponse.message)) {
      details = this.formatValidationErrors(exceptionResponse.message);
    }

    response.status(422).json({
      statusCode: 422,
      code: 'VALIDATION_ERROR',
      message: 'Input validation failed',
      timestamp: new Date().toISOString(),
      correlationId,
      details,
    });
  }

  private formatValidationErrors(errors: any[]): Record<string, string[]> {
    const formatted: Record<string, string[]> = {};
    
    errors.forEach(error => {
      if (typeof error === 'string') {
        formatted.general = formatted.general || [];
        formatted.general.push(error);
      } else if (error.property && error.constraints) {
        formatted[error.property] = Object.values(error.constraints);
      }
    });
    
    return formatted;
  }
}
```

## Logging Implementation

### Structured Logger

```typescript
// src/shared/kernel/logger/logger.interface.ts
export interface Logger {
  debug(message: string, meta?: Record<string, any>): void;
  info(message: string, meta?: Record<string, any>): void;
  warn(message: string, meta?: Record<string, any>): void;
  error(message: string, meta?: Record<string, any>): void;
  setContext(context: string): void;
  child(bindings: Record<string, any>): Logger;
}

// src/infrastructure/logging/pino.logger.ts
import { Injectable } from '@nestjs/common';
import * as pino from 'pino';
import { Logger as ILogger } from '../../shared/kernel/logger/logger.interface';

@Injectable()
export class PinoLogger implements ILogger {
  private logger: pino.Logger;
  private context?: string;

  constructor() {
    this.logger = pino({
      level: process.env.LOG_LEVEL || 'info',
      ...(process.env.NODE_ENV === 'production'
        ? {
            // Production: JSON format
            timestamp: pino.stdTimeFunctions.isoTime,
          }
        : {
            // Development: Pretty format
            transport: {
              target: 'pino-pretty',
              options: {
                colorize: true,
                translateTime: 'SYS:standard',
                ignore: 'pid,hostname',
              },
            },
          }),
      serializers: {
        error: pino.stdSerializers.err,
        req: pino.stdSerializers.req,
        res: pino.stdSerializers.res,
      },
    });
  }

  debug(message: string, meta: Record<string, any> = {}): void {
    this.logger.debug(this.formatMeta(meta), message);
  }

  info(message: string, meta: Record<string, any> = {}): void {
    this.logger.info(this.formatMeta(meta), message);
  }

  warn(message: string, meta: Record<string, any> = {}): void {
    this.logger.warn(this.formatMeta(meta), message);
  }

  error(message: string, meta: Record<string, any> = {}): void {
    this.logger.error(this.formatMeta(meta), message);
  }

  setContext(context: string): void {
    this.context = context;
  }

  child(bindings: Record<string, any>): Logger {
    const childLogger = new PinoLogger();
    childLogger.logger = this.logger.child(bindings);
    childLogger.context = this.context;
    return childLogger;
  }

  private formatMeta(meta: Record<string, any>): Record<string, any> {
    return {
      ...meta,
      ...(this.context && { context: this.context }),
    };
  }
}
```

### Logging Interceptor

```typescript
// src/infrastructure/http/interceptors/logging.interceptor.ts
import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import { tap, catchError } from 'rxjs/operators';
import { Request, Response } from 'express';
import { Logger } from '../../../shared/kernel/logger';

@Injectable()
export class LoggingInterceptor implements NestInterceptor {
  constructor(private readonly logger: Logger) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const ctx = context.switchToHttp();
    const request = ctx.getRequest<Request>();
    const response = ctx.getResponse<Response>();
    const startTime = Date.now();
    
    const correlationId = request.headers['x-correlation-id'] as string;
    const requestLogger = this.logger.child({ correlationId });

    // Log incoming request
    requestLogger.info('Incoming request', {
      method: request.method,
      url: request.url,
      userAgent: request.headers['user-agent'],
      ip: request.ip,
      contentLength: request.headers['content-length'],
    });

    return next
      .handle()
      .pipe(
        tap(() => {
          const duration = Date.now() - startTime;
          
          // Log successful response
          requestLogger.info('Request completed', {
            method: request.method,
            url: request.url,
            statusCode: response.statusCode,
            duration,
          });
        }),
        catchError((error) => {
          const duration = Date.now() - startTime;
          
          // Log error response
          requestLogger.error('Request failed', {
            method: request.method,
            url: request.url,
            duration,
            error: {
              name: error.name,
              message: error.message,
            },
          });
          
          throw error;
        })
      );
  }
}
```

## Correlation ID Implementation

### Correlation ID Middleware

```typescript
// src/infrastructure/http/middleware/correlation-id.middleware.ts
import { Injectable, NestMiddleware } from '@nestjs/common';
import { Request, Response, NextFunction } from 'express';
import { randomUUID } from 'crypto';

@Injectable()
export class CorrelationIdMiddleware implements NestMiddleware {
  use(req: Request, res: Response, next: NextFunction): void {
    // Use existing correlation ID or generate new one
    const correlationId = req.headers['x-correlation-id'] as string || randomUUID();
    
    // Add to request headers
    req.headers['x-correlation-id'] = correlationId;
    
    // Add to response headers
    res.setHeader('x-correlation-id', correlationId);
    
    // Make available to request context
    (req as any).correlationId = correlationId;
    
    next();
  }
}
```

### Correlation ID Service

```typescript
// src/shared/kernel/correlation/correlation-id.service.ts
import { Injectable } from '@nestjs/common';
import { AsyncLocalStorage } from 'async_hooks';

@Injectable()
export class CorrelationIdService {
  private readonly asyncLocalStorage = new AsyncLocalStorage<string>();

  get correlationId(): string | undefined {
    return this.asyncLocalStorage.getStore();
  }

  run<T>(correlationId: string, fn: () => T): T {
    return this.asyncLocalStorage.run(correlationId, fn);
  }

  runAsync<T>(correlationId: string, fn: () => Promise<T>): Promise<T> {
    return this.asyncLocalStorage.run(correlationId, fn);
  }
}
```

### Use Case with Correlation ID

```typescript
// Example: Use case with correlation ID logging
export class CreateContactUseCase {
  constructor(
    private readonly contactRepository: ContactRepositoryPort,
    private readonly logger: Logger,
    private readonly correlationService: CorrelationIdService
  ) {}

  async execute(input: CreateContactInputDto): Promise<Result<CreateContactOutputDto>> {
    const correlationId = this.correlationService.correlationId;
    const contextLogger = this.logger.child({ correlationId });

    contextLogger.info('Starting contact creation', {
      email: input.email,
      useCase: 'CreateContact',
    });

    try {
      // Business logic with correlation ID context
      const emailResult = Email.create(input.email);
      if (emailResult.isFailure) {
        contextLogger.warn('Invalid email provided', {
          email: input.email,
          error: emailResult.getError().message,
        });
        return Result.failure(new InvalidEmailError(input.email, correlationId));
      }

      // ... rest of use case logic

      contextLogger.info('Contact created successfully', {
        contactId: contact.id.toString(),
        email: input.email,
      });

      return Result.success(CreateContactOutputDto.fromDomain(contact));

    } catch (error) {
      contextLogger.error('Contact creation failed', {
        email: input.email,
        error: error.message,
      });
      
      return Result.failure(
        new Error(`Failed to create contact: ${error.message}`)
      );
    }
  }
}
```

## Error Mapping Strategies

### Domain to Application Error Mapping

```typescript
// src/application/contacts/mappers/error.mapper.ts
export class ContactErrorMapper {
  static mapDomainError(error: DomainError, correlationId?: string): ApplicationError {
    switch (error.code) {
      case 'INVALID_EMAIL':
        return new ContactValidationError(
          { email: [error.message] },
          correlationId
        );
      
      case 'INVALID_PHONE_NUMBER':
        return new ContactValidationError(
          { phone: [error.message] },
          correlationId
        );
      
      case 'CONTACT_BUSINESS_RULE_VIOLATION':
        return new ContactValidationError(
          { general: [error.message] },
          correlationId
        );
      
      default:
        return new ContactValidationError(
          { general: ['Contact validation failed'] },
          correlationId
        );
    }
  }
}
```

### Infrastructure to Application Error Mapping

```typescript
// src/adapters/out/db/error.mapper.ts
export class DatabaseErrorMapper {
  static mapToApplicationError(
    error: any,
    correlationId?: string
  ): ApplicationError {
    // Prisma specific error mapping
    if (error.code === 'P2002') {
      // Unique constraint violation
      const field = error.meta?.target?.[0] || 'unknown';
      if (field === 'email') {
        return new DuplicateContactError(
          error.meta?.target_value || 'unknown',
          correlationId
        );
      }
    }
    
    if (error.code === 'P2025') {
      // Record not found
      return new ContactNotFoundError('unknown', correlationId);
    }
    
    // Generic database error
    throw new DatabaseQueryError(
      error.message || 'Database operation failed',
      correlationId,
      error
    );
  }
}
```

## Logging Conventions

### Log Levels

- **DEBUG**: Detailed information for debugging
- **INFO**: General information about application flow
- **WARN**: Warning conditions that should be noted
- **ERROR**: Error conditions that require attention

### Log Message Format

```typescript
// Standard log format
this.logger.info('Operation completed', {
  operation: 'createContact',
  contactId: 'uuid-here',
  email: 'user@example.com',
  duration: 150,
  correlationId: 'correlation-id',
});
```

### Sensitive Data Handling

```typescript
// src/shared/utils/log-sanitizer.ts
export class LogSanitizer {
  private static sensitiveFields = [
    'password',
    'token',
    'secret',
    'key',
    'creditCard',
    'ssn',
  ];

  static sanitize(obj: any): any {
    if (typeof obj !== 'object' || obj === null) {
      return obj;
    }

    if (Array.isArray(obj)) {
      return obj.map(item => LogSanitizer.sanitize(item));
    }

    const sanitized: any = {};
    
    for (const [key, value] of Object.entries(obj)) {
      if (LogSanitizer.isSensitiveField(key)) {
        sanitized[key] = '[REDACTED]';
      } else if (typeof value === 'object') {
        sanitized[key] = LogSanitizer.sanitize(value);
      } else {
        sanitized[key] = value;
      }
    }

    return sanitized;
  }

  private static isSensitiveField(field: string): boolean {
    const lowerField = field.toLowerCase();
    return LogSanitizer.sensitiveFields.some(sensitive => 
      lowerField.includes(sensitive)
    );
  }
}
```

## Health Check Error Monitoring

```typescript
// src/infrastructure/health/health.controller.ts
import { Controller, Get } from '@nestjs/common';
import { 
  HealthCheckService, 
  HealthCheck, 
  TypeOrmHealthIndicator,
  MemoryHealthIndicator 
} from '@nestjs/terminus';
import { Logger } from '../../shared/kernel/logger';

@Controller('health')
export class HealthController {
  constructor(
    private readonly health: HealthCheckService,
    private readonly db: TypeOrmHealthIndicator,
    private readonly memory: MemoryHealthIndicator,
    private readonly logger: Logger
  ) {}

  @Get()
  @HealthCheck()
  check() {
    return this.health.check([
      () => this.db.pingCheck('database'),
      () => this.memory.checkHeap('memory_heap', 150 * 1024 * 1024),
      () => this.memory.checkRSS('memory_rss', 150 * 1024 * 1024),
    ]);
  }

  @Get('ready')
  readiness() {
    // Readiness check for Kubernetes
    return { status: 'ok', timestamp: new Date().toISOString() };
  }

  @Get('live')
  liveness() {
    // Liveness check for Kubernetes
    return { status: 'ok', timestamp: new Date().toISOString() };
  }
}
```

## Testing Error Handling

### Unit Tests for Error Mapping

```typescript
describe('ContactErrorMapper', () => {
  it('should map domain validation error to application validation error', () => {
    const domainError = new InvalidEmailError('invalid-email');
    const correlationId = 'test-correlation-id';
    
    const applicationError = ContactErrorMapper.mapDomainError(
      domainError,
      correlationId
    );
    
    expect(applicationError).toBeInstanceOf(ContactValidationError);
    expect(applicationError.correlationId).toBe(correlationId);
    expect(applicationError.details.email).toContain(domainError.message);
  });
});
```

### Integration Tests for Error Responses

```typescript
describe('ContactController Error Handling', () => {
  it('should return 409 for duplicate email', async () => {
    const duplicateEmail = 'existing@example.com';
    
    // Setup: Create a contact first
    await request(app)
      .post('/api/v1/contacts')
      .send(createContactRequest({ email: duplicateEmail }))
      .expect(201);
    
    // Test: Try to create another contact with same email
    const response = await request(app)
      .post('/api/v1/contacts')
      .send(createContactRequest({ email: duplicateEmail }))
      .expect(409);
    
    expect(response.body).toMatchObject({
      statusCode: 409,
      code: 'DUPLICATE_CONTACT',
      message: expect.stringContaining(duplicateEmail),
      correlationId: expect.any(String),
    });
  });
});
```

## Error Monitoring and Alerting

### Error Metrics

```typescript
// src/infrastructure/monitoring/error-metrics.service.ts
import { Injectable } from '@nestjs/common';
import { Counter, Histogram } from 'prom-client';

@Injectable()
export class ErrorMetricsService {
  private readonly errorCounter = new Counter({
    name: 'application_errors_total',
    help: 'Total number of application errors',
    labelNames: ['error_type', 'error_code', 'operation'],
  });

  private readonly errorDuration = new Histogram({
    name: 'error_handling_duration_seconds',
    help: 'Time spent handling errors',
    labelNames: ['error_type'],
  });

  recordError(errorType: string, errorCode: string, operation: string): void {
    this.errorCounter.inc({
      error_type: errorType,
      error_code: errorCode,
      operation,
    });
  }

  recordErrorHandlingTime(errorType: string, durationMs: number): void {
    this.errorDuration.observe(
      { error_type: errorType },
      durationMs / 1000
    );
  }
}
```

## Best Practices

### Error Handling Guidelines

1. **Fail Fast**: Validate inputs early and fail fast
2. **Be Specific**: Use specific error types for different scenarios
3. **Don't Expose Internals**: Never leak internal details to clients
4. **Log Context**: Always include correlation ID and relevant context
5. **Graceful Degradation**: Handle errors gracefully when possible
6. **Monitor and Alert**: Track error rates and patterns

### Logging Best Practices

1. **Structured Logging**: Always use structured logs with consistent fields
2. **Correlation IDs**: Include correlation IDs in all log entries
3. **Sanitize Sensitive Data**: Never log passwords, tokens, or PII
4. **Appropriate Levels**: Use correct log levels for different scenarios
5. **Performance**: Be mindful of logging performance in hot paths
6. **Context**: Include relevant business context in logs

## Glossary

- **Correlation ID**: Unique identifier that traces a request across services
- **Error Taxonomy**: Classification system for different types of errors
- **Exception Filter**: NestJS mechanism for handling unhandled exceptions
- **Structured Logging**: Logging format that uses consistent, machine-readable structure
- **Error Mapping**: Process of converting between different error types across layers
- **Graceful Degradation**: Continuing to operate despite errors, with reduced functionality