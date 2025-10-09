export interface AppConfig {
  port: number;
  nodeEnv: string;
  appName: string;
  database: {
    url: string;
  };
  redis: {
    host: string;
    port: number;
    password?: string;
    db: number;
  };
  jwt: {
    secret: string;
    expiresIn: string;
    issuer: string;
    audience: string;
  };
  encryption: {
    key: string;
  };
  rateLimit: {
    windowMs: number;
    max: number;
  };
  cors: {
    origin: string[];
  };
  logging: {
    level: string;
    pretty: boolean;
  };
  observability: {
    serviceName: string;
    otlpEndpoint: string;
    resourceAttributes: string;
  };
}

export class ConfigService {
  private readonly config: AppConfig;

  constructor() {
    this.config = {
      port: parseInt(process.env.PORT || '3000', 10),
      nodeEnv: process.env.NODE_ENV || 'development',
      appName: process.env.APP_NAME || 'bizzy-assistant-service',
      database: {
        url: process.env.DATABASE_URL || 'postgresql://postgres:postgres@localhost:5432/bizzy_dev',
      },
      redis: {
        host: process.env.REDIS_HOST || 'localhost',
        port: parseInt(process.env.REDIS_PORT || '6379', 10),
        password: process.env.REDIS_PASSWORD,
        db: parseInt(process.env.REDIS_DB || '0', 10),
      },
      jwt: {
        secret: process.env.JWT_SECRET || 'default-secret-change-in-production',
        expiresIn: process.env.JWT_EXPIRES_IN || '24h',
        issuer: process.env.JWT_ISSUER || 'bizzy-assistant-service',
        audience: process.env.JWT_AUDIENCE || 'bizzy-assistant-client',
      },
      encryption: {
        key: process.env.ENCRYPTION_KEY || 'default-32-char-encryption-key!!!',
      },
      rateLimit: {
        windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS || '900000', 10),
        max: parseInt(process.env.RATE_LIMIT_MAX || '100', 10),
      },
      cors: {
        origin: process.env.CORS_ORIGIN?.split(',') || ['http://localhost:3000'],
      },
      logging: {
        level: process.env.LOG_LEVEL || 'info',
        pretty: process.env.LOG_PRETTY === 'true',
      },
      observability: {
        serviceName: process.env.OTEL_SERVICE_NAME || 'bizzy-assistant-service',
        otlpEndpoint: process.env.OTEL_EXPORTER_OTLP_ENDPOINT || 'http://localhost:4317',
        resourceAttributes: process.env.OTEL_RESOURCE_ATTRIBUTES || 'service.name=bizzy-assistant-service',
      },
    };

    this.validateConfig();
  }

  get<T extends keyof AppConfig>(key: T): AppConfig[T] {
    return this.config[key];
  }

  getConfig(): AppConfig {
    return { ...this.config };
  }

  private validateConfig(): void {
    if (this.config.nodeEnv === 'production') {
      if (this.config.jwt.secret === 'default-secret-change-in-production') {
        throw new Error('JWT_SECRET must be set in production');
      }
      if (this.config.encryption.key === 'default-32-char-encryption-key!!!') {
        throw new Error('ENCRYPTION_KEY must be set in production');
      }
    }

    if (this.config.encryption.key.length !== 32) {
      throw new Error('ENCRYPTION_KEY must be exactly 32 characters');
    }
  }
}