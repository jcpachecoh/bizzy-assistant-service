# Security

This document covers security considerations for the Bizzy Assistant Service, including configuration management, input validation, authentication, authorization, and protective measures.

## Security Overview

Security is implemented through multiple layers of defense:

```mermaid
flowchart TD
    CLIENT[Client] --> WAF[Web Application Firewall]
    WAF --> LB[Load Balancer]
    LB --> RL[Rate Limiting]
    RL --> AUTH[Authentication]
    AUTH --> AUTHZ[Authorization]
    AUTHZ --> VAL[Input Validation]
    VAL --> APP[Application Logic]
    APP --> AUDIT[Audit Logging]
    
    subgraph "Security Layers"
        WAF
        RL
        AUTH
        AUTHZ
        VAL
        AUDIT
    end
```

## Configuration and Secrets Management

### Environment Configuration

```typescript
// src/shared/config/security.config.ts
import { registerAs } from '@nestjs/config';

export default registerAs('security', () => ({
  // JWT Configuration
  jwt: {
    secret: process.env.JWT_SECRET || (() => {
      if (process.env.NODE_ENV === 'production') {
        throw new Error('JWT_SECRET must be set in production');
      }
      return 'dev-secret-key';
    })(),
    expiresIn: process.env.JWT_EXPIRES_IN || '24h',
    algorithm: 'HS256',
    issuer: process.env.JWT_ISSUER || 'bizzy-assistant-service',
    audience: process.env.JWT_AUDIENCE || 'bizzy-assistant-client',
  },

  // API Keys
  apiKeys: {
    internal: process.env.INTERNAL_API_KEY,
    partner: process.env.PARTNER_API_KEY,
  },

  // Encryption
  encryption: {
    key: process.env.ENCRYPTION_KEY || (() => {
      if (process.env.NODE_ENV === 'production') {
        throw new Error('ENCRYPTION_KEY must be set in production');
      }
      return 'dev-encryption-key-32-chars-long';
    })(),
    algorithm: 'aes-256-gcm',
  },

  // Rate Limiting
  rateLimit: {
    windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS || '900000'), // 15 minutes
    max: parseInt(process.env.RATE_LIMIT_MAX || '100'), // limit each IP to 100 requests per windowMs
    skipSuccessfulRequests: false,
    skipFailedRequests: false,
  },

  // CORS
  cors: {
    origin: process.env.CORS_ORIGIN?.split(',') || ['http://localhost:3000'],
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: [
      'Origin',
      'X-Requested-With',
      'Content-Type',
      'Accept',
      'Authorization',
      'X-Correlation-ID',
      'Idempotency-Key',
    ],
  },

  // Content Security Policy
  csp: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      scriptSrc: ["'self'"],
      imgSrc: ["'self'", 'data:', 'https:'],
      connectSrc: ["'self'"],
      fontSrc: ["'self'"],
      objectSrc: ["'none'"],
      mediaSrc: ["'self'"],
      frameSrc: ["'none'"],
    },
  },

  // Password Requirements
  password: {
    minLength: 12,
    requireUppercase: true,
    requireLowercase: true,
    requireNumbers: true,
    requireSpecialChars: true,
    maxAge: 90, // days
  },

  // Session Configuration
  session: {
    secret: process.env.SESSION_SECRET || 'dev-session-secret',
    resave: false,
    saveUninitialized: false,
    cookie: {
      secure: process.env.NODE_ENV === 'production',
      httpOnly: true,
      maxAge: 24 * 60 * 60 * 1000, // 24 hours
      sameSite: 'strict',
    },
  },
}));
```

### Secrets Management Service

```typescript
// src/infrastructure/security/secrets.service.ts
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as crypto from 'crypto';

@Injectable()
export class SecretsService {
  constructor(private readonly configService: ConfigService) {}

  getJwtSecret(): string {
    const secret = this.configService.get<string>('security.jwt.secret');
    if (!secret) {
      throw new Error('JWT secret not configured');
    }
    return secret;
  }

  getEncryptionKey(): string {
    const key = this.configService.get<string>('security.encryption.key');
    if (!key || key.length !== 32) {
      throw new Error('Invalid encryption key - must be 32 characters');
    }
    return key;
  }

  getApiKey(type: 'internal' | 'partner'): string {
    const key = this.configService.get<string>(`security.apiKeys.${type}`);
    if (!key) {
      throw new Error(`${type} API key not configured`);
    }
    return key;
  }

  encrypt(text: string): { encrypted: string; iv: string; tag: string } {
    const algorithm = 'aes-256-gcm';
    const key = this.getEncryptionKey();
    const iv = crypto.randomBytes(16);
    
    const cipher = crypto.createCipher(algorithm, key, iv);
    let encrypted = cipher.update(text, 'utf8', 'hex');
    encrypted += cipher.final('hex');
    
    const tag = cipher.getAuthTag();
    
    return {
      encrypted,
      iv: iv.toString('hex'),
      tag: tag.toString('hex'),
    };
  }

  decrypt(encryptedData: { encrypted: string; iv: string; tag: string }): string {
    const algorithm = 'aes-256-gcm';
    const key = this.getEncryptionKey();
    const iv = Buffer.from(encryptedData.iv, 'hex');
    const tag = Buffer.from(encryptedData.tag, 'hex');
    
    const decipher = crypto.createDecipher(algorithm, key, iv);
    decipher.setAuthTag(tag);
    
    let decrypted = decipher.update(encryptedData.encrypted, 'hex', 'utf8');
    decrypted += decipher.final('utf8');
    
    return decrypted;
  }

  generateSecureToken(length = 32): string {
    return crypto.randomBytes(length).toString('hex');
  }

  hashPassword(password: string): Promise<string> {
    return new Promise((resolve, reject) => {
      const salt = crypto.randomBytes(16).toString('hex');
      crypto.pbkdf2(password, salt, 100000, 64, 'sha512', (err, derivedKey) => {
        if (err) reject(err);
        resolve(`${salt}:${derivedKey.toString('hex')}`);
      });
    });
  }

  verifyPassword(password: string, hash: string): Promise<boolean> {
    return new Promise((resolve, reject) => {
      const [salt, storedHash] = hash.split(':');
      crypto.pbkdf2(password, salt, 100000, 64, 'sha512', (err, derivedKey) => {
        if (err) reject(err);
        resolve(storedHash === derivedKey.toString('hex'));
      });
    });
  }
}
```

## Input Validation

### Validation Pipes and DTOs

```typescript
// src/shared/validation/validation.pipe.ts
import {
  PipeTransform,
  Injectable,
  ArgumentMetadata,
  BadRequestException,
} from '@nestjs/common';
import { validate } from 'class-validator';
import { plainToClass } from 'class-transformer';
import { Logger } from '../kernel/logger';

@Injectable()
export class ValidationPipe implements PipeTransform<any> {
  constructor(private readonly logger: Logger) {}

  async transform(value: any, { metatype }: ArgumentMetadata) {
    if (!metatype || !this.toValidate(metatype)) {
      return value;
    }

    const object = plainToClass(metatype, value);
    const errors = await validate(object, {
      whitelist: true, // Strip unknown properties
      forbidNonWhitelisted: true, // Throw error on unknown properties
      transform: true, // Transform to target type
      validateCustomDecorators: true,
    });

    if (errors.length > 0) {
      const validationErrors = this.formatErrors(errors);
      
      this.logger.warn('Validation failed', {
        errors: validationErrors,
        input: this.sanitizeInput(value),
      });

      throw new BadRequestException({
        message: 'Validation failed',
        errors: validationErrors,
      });
    }

    return object;
  }

  private toValidate(metatype: Function): boolean {
    const types: Function[] = [String, Boolean, Number, Array, Object];
    return !types.includes(metatype);
  }

  private formatErrors(errors: any[]): Record<string, string[]> {
    const formatted: Record<string, string[]> = {};
    
    errors.forEach(error => {
      if (error.constraints) {
        formatted[error.property] = Object.values(error.constraints);
      }
      
      // Handle nested validation errors
      if (error.children && error.children.length > 0) {
        const childErrors = this.formatErrors(error.children);
        Object.keys(childErrors).forEach(key => {
          formatted[`${error.property}.${key}`] = childErrors[key];
        });
      }
    });

    return formatted;
  }

  private sanitizeInput(input: any): any {
    // Remove sensitive fields from logging
    const sensitiveFields = ['password', 'token', 'secret', 'key'];
    const sanitized = { ...input };

    Object.keys(sanitized).forEach(key => {
      if (sensitiveFields.some(field => key.toLowerCase().includes(field))) {
        sanitized[key] = '[REDACTED]';
      }
    });

    return sanitized;
  }
}
```

### Custom Validation Decorators

```typescript
// src/shared/validation/decorators/safe-string.decorator.ts
import {
  registerDecorator,
  ValidationOptions,
  ValidatorConstraint,
  ValidatorConstraintInterface,
  ValidationArguments,
} from 'class-validator';

@ValidatorConstraint({ async: false })
export class IsSafeStringConstraint implements ValidatorConstraintInterface {
  validate(text: string, args: ValidationArguments) {
    if (typeof text !== 'string') {
      return false;
    }

    // Check for SQL injection patterns
    const sqlPatterns = [
      /(\b(SELECT|INSERT|UPDATE|DELETE|DROP|CREATE|ALTER|EXEC|UNION)\b)/i,
      /(\b(OR|AND)\b.*=.*)/i,
      /(--|\/\*|\*\/)/,
      /['"`;]/,
    ];

    // Check for XSS patterns
    const xssPatterns = [
      /<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi,
      /<iframe\b[^<]*(?:(?!<\/iframe>)<[^<]*)*<\/iframe>/gi,
      /javascript:/i,
      /on\w+\s*=/i,
    ];

    // Check for path traversal
    const pathTraversalPatterns = [
      /\.\./,
      /\/etc\/passwd/,
      /\/proc\/self/,
    ];

    const allPatterns = [...sqlPatterns, ...xssPatterns, ...pathTraversalPatterns];
    
    return !allPatterns.some(pattern => pattern.test(text));
  }

  defaultMessage(args: ValidationArguments) {
    return 'Text contains potentially unsafe content';
  }
}

export function IsSafeString(validationOptions?: ValidationOptions) {
  return function (object: Object, propertyName: string) {
    registerDecorator({
      target: object.constructor,
      propertyName: propertyName,
      options: validationOptions,
      constraints: [],
      validator: IsSafeStringConstraint,
    });
  };
}

// Usage in DTOs
export class CreateContactInputDto {
  @IsEmail()
  @IsNotEmpty()
  readonly email: string;

  @IsString()
  @IsNotEmpty()
  @IsSafeString()
  @MaxLength(50)
  readonly firstName: string;

  @IsString()
  @IsNotEmpty()
  @IsSafeString()
  @MaxLength(50)
  readonly lastName: string;
}
```

### Request Sanitization

```typescript
// src/infrastructure/security/sanitization.service.ts
import { Injectable } from '@nestjs/common';
import * as DOMPurify from 'isomorphic-dompurify';

@Injectable()
export class SanitizationService {
  sanitizeHtml(input: string): string {
    return DOMPurify.sanitize(input, {
      ALLOWED_TAGS: [], // No HTML tags allowed
      ALLOWED_ATTR: [],
    });
  }

  sanitizeString(input: string): string {
    if (typeof input !== 'string') {
      return input;
    }

    return input
      .trim()
      .replace(/[\x00-\x1F\x7F]/g, '') // Remove control characters
      .replace(/[<>'"&]/g, (char) => { // Escape HTML characters
        const escapeMap: Record<string, string> = {
          '<': '&lt;',
          '>': '&gt;',
          '"': '&quot;',
          "'": '&#x27;',
          '&': '&amp;',
        };
        return escapeMap[char] || char;
      });
  }

  sanitizeObject<T extends Record<string, any>>(obj: T): T {
    const sanitized = { ...obj };

    Object.keys(sanitized).forEach(key => {
      const value = sanitized[key];
      
      if (typeof value === 'string') {
        sanitized[key] = this.sanitizeString(value);
      } else if (typeof value === 'object' && value !== null) {
        sanitized[key] = this.sanitizeObject(value);
      }
    });

    return sanitized;
  }

  validateFileUpload(file: Express.Multer.File): boolean {
    // File type validation
    const allowedMimeTypes = [
      'image/jpeg',
      'image/jpg', 
      'image/png',
      'image/gif',
      'application/pdf',
      'text/plain',
    ];

    if (!allowedMimeTypes.includes(file.mimetype)) {
      return false;
    }

    // File size validation (5MB max)
    const maxSize = 5 * 1024 * 1024;
    if (file.size > maxSize) {
      return false;
    }

    // Filename validation
    const filenamePattern = /^[a-zA-Z0-9._-]+$/;
    if (!filenamePattern.test(file.originalname)) {
      return false;
    }

    return true;
  }
}
```

## Authentication and Authorization

### JWT Authentication Guard

```typescript
// src/infrastructure/security/guards/jwt-auth.guard.ts
import {
  Injectable,
  CanActivate,
  ExecutionContext,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Request } from 'express';
import { Logger } from '../../../shared/kernel/logger';

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly jwtService: JwtService,
    private readonly logger: Logger
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<Request>();
    const token = this.extractTokenFromHeader(request);

    if (!token) {
      this.logger.warn('No token provided', {
        path: request.path,
        method: request.method,
        ip: request.ip,
      });
      throw new UnauthorizedException('Access token required');
    }

    try {
      const payload = await this.jwtService.verifyAsync(token);
      
      // Add user info to request
      request['user'] = {
        id: payload.sub,
        email: payload.email,
        roles: payload.roles || [],
        permissions: payload.permissions || [],
      };

      this.logger.debug('Token validated successfully', {
        userId: payload.sub,
        path: request.path,
      });

      return true;
    } catch (error) {
      this.logger.warn('Token validation failed', {
        error: error.message,
        path: request.path,
        method: request.method,
        ip: request.ip,
      });

      if (error.name === 'TokenExpiredError') {
        throw new UnauthorizedException('Token has expired');
      } else if (error.name === 'JsonWebTokenError') {
        throw new UnauthorizedException('Invalid token');
      } else {
        throw new UnauthorizedException('Token validation failed');
      }
    }
  }

  private extractTokenFromHeader(request: Request): string | undefined {
    const [type, token] = request.headers.authorization?.split(' ') ?? [];
    return type === 'Bearer' ? token : undefined;
  }
}
```

### Role-Based Authorization

```typescript
// src/infrastructure/security/guards/roles.guard.ts
import {
  Injectable,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Logger } from '../../../shared/kernel/logger';

export enum Role {
  ADMIN = 'admin',
  USER = 'user',
  MANAGER = 'manager',
  READONLY = 'readonly',
}

export const ROLES_KEY = 'roles';
export const Roles = (...roles: Role[]) => SetMetadata(ROLES_KEY, roles);

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly logger: Logger
  ) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredRoles = this.reflector.getAllAndOverride<Role[]>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (!requiredRoles) {
      return true; // No roles required
    }

    const request = context.switchToHttp().getRequest();
    const user = request.user;

    if (!user) {
      this.logger.warn('No user in request for role check', {
        path: request.path,
        requiredRoles,
      });
      throw new ForbiddenException('User not authenticated');
    }

    const hasRole = requiredRoles.some(role => user.roles?.includes(role));

    if (!hasRole) {
      this.logger.warn('Insufficient permissions', {
        userId: user.id,
        userRoles: user.roles,
        requiredRoles,
        path: request.path,
      });
      throw new ForbiddenException('Insufficient permissions');
    }

    this.logger.debug('Role authorization successful', {
      userId: user.id,
      userRoles: user.roles,
      requiredRoles,
    });

    return true;
  }
}

// Usage in controllers
@Controller('admin')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.ADMIN)
export class AdminController {
  @Get('users')
  getUsers() {
    // Only accessible by admin users
  }
}
```

### Permission-Based Authorization

```typescript
// src/infrastructure/security/guards/permissions.guard.ts
import {
  Injectable,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';

export enum Permission {
  CREATE_CONTACT = 'create:contact',
  READ_CONTACT = 'read:contact',
  UPDATE_CONTACT = 'update:contact',
  DELETE_CONTACT = 'delete:contact',
  MANAGE_USERS = 'manage:users',
  VIEW_ANALYTICS = 'view:analytics',
}

export const PERMISSIONS_KEY = 'permissions';
export const RequirePermissions = (...permissions: Permission[]) =>
  SetMetadata(PERMISSIONS_KEY, permissions);

@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredPermissions = this.reflector.getAllAndOverride<Permission[]>(
      PERMISSIONS_KEY,
      [context.getHandler(), context.getClass()]
    );

    if (!requiredPermissions) {
      return true;
    }

    const request = context.switchToHttp().getRequest();
    const user = request.user;

    if (!user) {
      throw new ForbiddenException('User not authenticated');
    }

    const hasPermission = requiredPermissions.every(permission =>
      user.permissions?.includes(permission)
    );

    if (!hasPermission) {
      throw new ForbiddenException('Insufficient permissions');
    }

    return true;
  }
}

// Usage
@Post()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@RequirePermissions(Permission.CREATE_CONTACT)
async createContact(@Body() dto: CreateContactInputDto) {
  // Only users with create:contact permission can access
}
```

## Rate Limiting

### Rate Limiting Configuration

```typescript
// src/infrastructure/security/rate-limiting.service.ts
import { Injectable } from '@nestjs/common';
import { ThrottlerGuard, ThrottlerException } from '@nestjs/throttler';
import { ExecutionContext } from '@nestjs/common';
import { Logger } from '../../shared/kernel/logger';

@Injectable()
export class CustomThrottlerGuard extends ThrottlerGuard {
  constructor(private readonly logger: Logger) {
    super();
  }

  protected async getTracker(req: Record<string, any>): Promise<string> {
    // Use user ID if authenticated, otherwise IP
    return req.user?.id || req.ip;
  }

  protected generateKey(context: ExecutionContext, tracker: string): string {
    const request = context.switchToHttp().getRequest();
    const endpoint = `${request.method}:${request.route.path}`;
    return `${tracker}:${endpoint}`;
  }

  protected throwThrottlingException(context: ExecutionContext): void {
    const request = context.switchToHttp().getRequest();
    
    this.logger.warn('Rate limit exceeded', {
      ip: request.ip,
      userAgent: request.headers['user-agent'],
      endpoint: `${request.method} ${request.path}`,
      userId: request.user?.id,
    });

    throw new ThrottlerException('Rate limit exceeded');
  }
}

// Advanced rate limiting with Redis
@Injectable()
export class RedisRateLimitService {
  constructor(
    private readonly redis: Redis,
    private readonly logger: Logger
  ) {}

  async checkRateLimit(
    key: string,
    limit: number,
    windowMs: number
  ): Promise<{ allowed: boolean; remaining: number; resetTime: number }> {
    const now = Date.now();
    const window = Math.floor(now / windowMs);
    const redisKey = `rate_limit:${key}:${window}`;

    try {
      const current = await this.redis.incr(redisKey);
      
      if (current === 1) {
        // First request in this window
        await this.redis.expire(redisKey, Math.ceil(windowMs / 1000));
      }

      const remaining = Math.max(0, limit - current);
      const resetTime = (window + 1) * windowMs;

      if (current > limit) {
        this.logger.warn('Rate limit exceeded', {
          key,
          current,
          limit,
          window,
        });

        return {
          allowed: false,
          remaining: 0,
          resetTime,
        };
      }

      return {
        allowed: true,
        remaining,
        resetTime,
      };
    } catch (error) {
      this.logger.error('Rate limit check failed', {
        key,
        error: error.message,
      });

      // Fail open - allow request if Redis is down
      return {
        allowed: true,
        remaining: limit,
        resetTime: now + windowMs,
      };
    }
  }
}
```

## Request Signing and Verification

### HMAC Request Signing

```typescript
// src/infrastructure/security/request-signing.service.ts
import { Injectable } from '@nestjs/common';
import * as crypto from 'crypto';
import { Logger } from '../../shared/kernel/logger';

@Injectable()
export class RequestSigningService {
  constructor(private readonly logger: Logger) {}

  generateSignature(
    method: string,
    path: string,
    body: string,
    timestamp: string,
    secret: string
  ): string {
    const payload = `${method}\n${path}\n${body}\n${timestamp}`;
    return crypto
      .createHmac('sha256', secret)
      .update(payload)
      .digest('hex');
  }

  verifySignature(
    method: string,
    path: string,
    body: string,
    timestamp: string,
    signature: string,
    secret: string
  ): boolean {
    const expectedSignature = this.generateSignature(
      method,
      path,
      body,
      timestamp,
      secret
    );

    // Use constant-time comparison to prevent timing attacks
    return crypto.timingSafeEqual(
      Buffer.from(signature, 'hex'),
      Buffer.from(expectedSignature, 'hex')
    );
  }

  validateTimestamp(timestamp: string, maxAgeMs = 300000): boolean {
    const now = Date.now();
    const requestTime = parseInt(timestamp, 10);
    
    if (isNaN(requestTime)) {
      return false;
    }

    const age = now - requestTime;
    return age >= 0 && age <= maxAgeMs;
  }
}

// Request signing guard
@Injectable()
export class RequestSigningGuard implements CanActivate {
  constructor(
    private readonly signingService: RequestSigningService,
    private readonly secretsService: SecretsService,
    private readonly logger: Logger
  ) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest();
    
    const signature = request.headers['x-signature'];
    const timestamp = request.headers['x-timestamp'];
    const keyId = request.headers['x-key-id'];

    if (!signature || !timestamp || !keyId) {
      this.logger.warn('Missing signature headers', {
        path: request.path,
        hasSignature: !!signature,
        hasTimestamp: !!timestamp,
        hasKeyId: !!keyId,
      });
      return false;
    }

    try {
      // Validate timestamp
      if (!this.signingService.validateTimestamp(timestamp)) {
        this.logger.warn('Invalid or expired timestamp', {
          timestamp,
          path: request.path,
        });
        return false;
      }

      // Get secret for key ID
      const secret = this.secretsService.getApiKey(keyId as any);
      
      // Verify signature
      const body = JSON.stringify(request.body || '');
      const isValid = this.signingService.verifySignature(
        request.method,
        request.path,
        body,
        timestamp,
        signature,
        secret
      );

      if (!isValid) {
        this.logger.warn('Invalid request signature', {
          path: request.path,
          keyId,
        });
        return false;
      }

      this.logger.debug('Request signature verified', {
        path: request.path,
        keyId,
      });

      return true;
    } catch (error) {
      this.logger.error('Request signature verification failed', {
        error: error.message,
        path: request.path,
        keyId,
      });
      return false;
    }
  }
}
```

## Security Headers and Middleware

### Security Headers Middleware

```typescript
// src/infrastructure/security/security-headers.middleware.ts
import { Injectable, NestMiddleware } from '@nestjs/common';
import { Request, Response, NextFunction } from 'express';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class SecurityHeadersMiddleware implements NestMiddleware {
  constructor(private readonly configService: ConfigService) {}

  use(req: Request, res: Response, next: NextFunction): void {
    // Content Security Policy
    const cspDirectives = this.configService.get('security.csp.directives');
    const cspHeader = Object.entries(cspDirectives)
      .map(([key, value]) => `${this.kebabCase(key)} ${(value as string[]).join(' ')}`)
      .join('; ');
    res.setHeader('Content-Security-Policy', cspHeader);

    // Security headers
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('X-XSS-Protection', '1; mode=block');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'geolocation=(), microphone=(), camera=()');

    // HSTS (only in production with HTTPS)
    if (req.secure && process.env.NODE_ENV === 'production') {
      res.setHeader(
        'Strict-Transport-Security',
        'max-age=31536000; includeSubDomains; preload'
      );
    }

    // Remove server identification
    res.removeHeader('X-Powered-By');
    res.setHeader('Server', 'WebServer');

    next();
  }

  private kebabCase(str: string): string {
    return str.replace(/([a-z0-9]|(?=[A-Z]))([A-Z])/g, '$1-$2').toLowerCase();
  }
}
```

### CORS Configuration

```typescript
// src/infrastructure/security/cors.config.ts
import { CorsOptions } from '@nestjs/common/interfaces/external/cors-options.interface';
import { ConfigService } from '@nestjs/config';

export const createCorsConfig = (configService: ConfigService): CorsOptions => ({
  origin: (origin, callback) => {
    const allowedOrigins = configService.get<string[]>('security.cors.origin');
    
    // Allow requests with no origin (mobile apps, Postman, etc.)
    if (!origin) return callback(null, true);
    
    if (allowedOrigins.includes(origin)) {
      callback(null, true);
    } else {
      callback(new Error('Not allowed by CORS'));
    }
  },
  methods: configService.get<string[]>('security.cors.methods'),
  allowedHeaders: configService.get<string[]>('security.cors.allowedHeaders'),
  credentials: configService.get<boolean>('security.cors.credentials'),
  maxAge: 86400, // 24 hours
});
```

## Audit Logging

### Audit Service

```typescript
// src/infrastructure/security/audit.service.ts
import { Injectable } from '@nestjs/common';
import { Logger } from '../../shared/kernel/logger';

export interface AuditEvent {
  action: string;
  resource: string;
  resourceId?: string;
  userId?: string;
  userEmail?: string;
  ip?: string;
  userAgent?: string;
  details?: Record<string, any>;
  result: 'success' | 'failure';
  error?: string;
}

@Injectable()
export class AuditService {
  constructor(private readonly logger: Logger) {}

  logEvent(event: AuditEvent): void {
    this.logger.info('Audit event', {
      audit: true,
      timestamp: new Date().toISOString(),
      ...event,
    });
  }

  logSecurityEvent(event: AuditEvent): void {
    this.logger.warn('Security audit event', {
      audit: true,
      security: true,
      timestamp: new Date().toISOString(),
      ...event,
    });
  }

  logAuthenticationAttempt(
    email: string,
    ip: string,
    userAgent: string,
    success: boolean,
    error?: string
  ): void {
    this.logEvent({
      action: 'authenticate',
      resource: 'user',
      userEmail: email,
      ip,
      userAgent,
      result: success ? 'success' : 'failure',
      error,
    });
  }

  logContactAccess(
    action: 'create' | 'read' | 'update' | 'delete',
    contactId: string,
    userId: string,
    ip: string,
    success: boolean,
    error?: string
  ): void {
    this.logEvent({
      action,
      resource: 'contact',
      resourceId: contactId,
      userId,
      ip,
      result: success ? 'success' : 'failure',
      error,
    });
  }

  logDataExport(
    userId: string,
    dataType: string,
    recordCount: number,
    ip: string
  ): void {
    this.logEvent({
      action: 'export',
      resource: dataType,
      userId,
      ip,
      details: { recordCount },
      result: 'success',
    });
  }

  logPermissionChange(
    targetUserId: string,
    adminUserId: string,
    permissions: string[],
    ip: string
  ): void {
    this.logSecurityEvent({
      action: 'permission_change',
      resource: 'user',
      resourceId: targetUserId,
      userId: adminUserId,
      ip,
      details: { permissions },
      result: 'success',
    });
  }
}
```

### Audit Interceptor

```typescript
// src/infrastructure/security/audit.interceptor.ts
import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import { tap, catchError } from 'rxjs/operators';
import { AuditService } from './audit.service';

@Injectable()
export class AuditInterceptor implements NestInterceptor {
  constructor(private readonly auditService: AuditService) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const request = context.switchToHttp().getRequest();
    const handler = context.getHandler();
    const className = context.getClass().name;
    const methodName = handler.name;
    
    const auditAction = this.getAuditAction(methodName, request.method);
    const resource = this.getResourceName(className);
    
    return next.handle().pipe(
      tap(() => {
        // Log successful operation
        if (this.shouldAudit(auditAction, resource)) {
          this.auditService.logEvent({
            action: auditAction,
            resource,
            resourceId: request.params?.id,
            userId: request.user?.id,
            userEmail: request.user?.email,
            ip: request.ip,
            userAgent: request.headers['user-agent'],
            result: 'success',
          });
        }
      }),
      catchError((error) => {
        // Log failed operation
        if (this.shouldAudit(auditAction, resource)) {
          this.auditService.logEvent({
            action: auditAction,
            resource,
            resourceId: request.params?.id,
            userId: request.user?.id,
            userEmail: request.user?.email,
            ip: request.ip,
            userAgent: request.headers['user-agent'],
            result: 'failure',
            error: error.message,
          });
        }
        throw error;
      })
    );
  }

  private getAuditAction(methodName: string, httpMethod: string): string {
    const methodActions: Record<string, string> = {
      create: 'create',
      update: 'update',
      delete: 'delete',
      remove: 'delete',
      find: 'read',
      get: 'read',
      list: 'read',
    };

    const httpActions: Record<string, string> = {
      POST: 'create',
      PUT: 'update',
      PATCH: 'update',
      DELETE: 'delete',
      GET: 'read',
    };

    return methodActions[methodName.toLowerCase()] || httpActions[httpMethod] || 'unknown';
  }

  private getResourceName(className: string): string {
    return className.replace('Controller', '').toLowerCase();
  }

  private shouldAudit(action: string, resource: string): boolean {
    // Don't audit health checks or read operations on non-sensitive resources
    const skipResources = ['health', 'metrics'];
    const skipActions = action === 'read' && !['user', 'contact'].includes(resource);
    
    return !skipResources.includes(resource) && !skipActions;
  }
}
```

## Environment Configuration

### Environment Variables

```bash
# .env.example
# Application
NODE_ENV=development
PORT=3000
APP_NAME=bizzy-assistant-service

# Security
JWT_SECRET=your-jwt-secret-key-here
JWT_EXPIRES_IN=24h
JWT_ISSUER=bizzy-assistant-service
JWT_AUDIENCE=bizzy-assistant-client

ENCRYPTION_KEY=32-character-encryption-key-here
SESSION_SECRET=your-session-secret-here

# API Keys
INTERNAL_API_KEY=internal-api-key-here
PARTNER_API_KEY=partner-api-key-here

# Rate Limiting
RATE_LIMIT_WINDOW_MS=900000
RATE_LIMIT_MAX=100

# CORS
CORS_ORIGIN=http://localhost:3000,https://yourdomain.com

# Database
DATABASE_URL=postgresql://user:pass@localhost:5432/bizzy

# Redis
REDIS_HOST=localhost
REDIS_PORT=6379
REDIS_PASSWORD=

# External Services
SENDGRID_API_KEY=your-sendgrid-api-key
FROM_EMAIL=noreply@yourdomain.com

# Observability
OTEL_SERVICE_NAME=bizzy-assistant-service
OTEL_EXPORTER_OTLP_ENDPOINT=http://localhost:4317
```

## Security Testing

### Security Test Cases

```typescript
// tests/security/security.e2e-spec.ts
describe('Security (e2e)', () => {
  describe('Input Validation', () => {
    it('should reject SQL injection attempts', async () => {
      const maliciousInput = {
        email: "test@example.com'; DROP TABLE contacts; --",
        firstName: 'John',
        lastName: 'Doe',
      };

      await request(app.getHttpServer())
        .post('/api/v1/contacts')
        .send(maliciousInput)
        .expect(422);
    });

    it('should reject XSS attempts', async () => {
      const maliciousInput = {
        email: 'test@example.com',
        firstName: '<script>alert("xss")</script>',
        lastName: 'Doe',
      };

      await request(app.getHttpServer())
        .post('/api/v1/contacts')
        .send(maliciousInput)
        .expect(422);
    });
  });

  describe('Authentication', () => {
    it('should reject requests without token', async () => {
      await request(app.getHttpServer())
        .get('/api/v1/contacts')
        .expect(401);
    });

    it('should reject requests with invalid token', async () => {
      await request(app.getHttpServer())
        .get('/api/v1/contacts')
        .set('Authorization', 'Bearer invalid-token')
        .expect(401);
    });
  });

  describe('Rate Limiting', () => {
    it('should enforce rate limits', async () => {
      const requests = Array(101).fill(null).map(() =>
        request(app.getHttpServer())
          .get('/api/v1/health')
      );

      const responses = await Promise.all(requests);
      const rateLimitedResponses = responses.filter(res => res.status === 429);
      
      expect(rateLimitedResponses.length).toBeGreaterThan(0);
    });
  });
});
```

## Security Checklist

### Development Security

- [ ] Environment variables are not committed to version control
- [ ] Secrets are properly managed and rotated
- [ ] Input validation is implemented for all endpoints
- [ ] SQL injection protection is in place
- [ ] XSS protection is implemented
- [ ] CSRF protection is enabled
- [ ] Rate limiting is configured
- [ ] Authentication is required for protected endpoints
- [ ] Authorization is properly implemented
- [ ] Audit logging is in place
- [ ] Security headers are set
- [ ] HTTPS is enforced in production
- [ ] Dependencies are regularly updated
- [ ] Security tests are included in CI/CD

### Production Security

- [ ] JWT secrets are properly generated and stored
- [ ] Database credentials are encrypted
- [ ] API keys are rotated regularly
- [ ] Rate limits are appropriate for production load
- [ ] Monitoring and alerting is configured
- [ ] Backup and recovery procedures are tested
- [ ] Incident response plan is in place
- [ ] Security scanning is automated
- [ ] Penetration testing is performed regularly

## Glossary

- **Authentication**: Process of verifying user identity
- **Authorization**: Process of determining user permissions
- **CORS**: Cross-Origin Resource Sharing security mechanism
- **CSP**: Content Security Policy header for XSS protection
- **HSTS**: HTTP Strict Transport Security header
- **JWT**: JSON Web Token for stateless authentication
- **Rate Limiting**: Technique to limit number of requests per time window
- **Request Signing**: Method to verify request authenticity using HMAC
- **SQL Injection**: Attack technique targeting database queries
- **XSS**: Cross-Site Scripting attack targeting web applications