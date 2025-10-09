import * as express from 'express';
import { Application, Request, Response, NextFunction } from 'express';
import * as cors from 'cors';
import helmet from 'helmet';
import * as morgan from 'morgan';
import rateLimit from 'express-rate-limit';
import * as swaggerUi from 'swagger-ui-express';

import { Container } from './infrastructure/container';
// import { swaggerSpec } from './infrastructure/config/swagger.config';
// import routes from './infrastructure/routes';

export class App {
  private app: Application;
  private container: Container;

  constructor() {
    this.app = express();
    this.container = Container.getInstance();
  }

  public async initialize(): Promise<Application> {
    // Initialize dependencies
    await this.container.initialize();

    // Setup middleware
    this.setupMiddleware();

    // Setup routes
    this.setupRoutes();

    // Setup Swagger documentation
    // this.setupSwagger(); // Temporarily disabled

    // Setup error handling
    this.setupErrorHandling();

    return this.app;
  }

  private setupMiddleware(): void {
    const config = this.container.configService.getConfig();

    // Security middleware
    this.app.use(helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          styleSrc: ["'self'", "'unsafe-inline'", "https://cdnjs.cloudflare.com"],
          scriptSrc: ["'self'", "'unsafe-inline'", "https://cdnjs.cloudflare.com"],
          imgSrc: ["'self'", "data:", "https:"],
        },
      },
    }));

    // CORS
    this.app.use(cors({
      origin: config.cors.origin,
      credentials: true
    }));

    // Rate limiting
    const limiter = rateLimit({
      windowMs: config.rateLimit.windowMs,
      max: config.rateLimit.max,
      message: {
        error: 'Too many requests',
        message: 'Please try again later'
      },
      standardHeaders: true,
      legacyHeaders: false,
    });
    this.app.use('/api', limiter);

    // Body parsing
    this.app.use(express.json({ limit: '10mb' }));
    this.app.use(express.urlencoded({ extended: true }));

    // Logging
    if (config.nodeEnv !== 'test') {
      this.app.use((morgan as any)('combined'));
    }

    // Health check middleware
    this.app.use('/health', (req: Request, res: Response) => {
      res.status(200).json({
        status: 'healthy',
        timestamp: new Date().toISOString(),
        service: 'bizzy-assistant-service',
        version: '1.0.0',
        uptime: process.uptime()
      });
    });
  }

  private setupRoutes(): void {
    // Temporarily simplified routes for debugging
    this.app.get('/health', (req: Request, res: Response) => {
      res.json({
        status: 'ok',
        timestamp: new Date().toISOString(),
        uptime: process.uptime(),
        version: '1.0.0'
      });
    });

    // Simple test route
    this.app.get('/test', (req: Request, res: Response) => {
      res.json({ message: 'Test route working' });
    });

    // Original routes commented out for debugging
    // this.app.use('/', routes);
  }

  private setupSwagger(): void {
    // Completely disabled for debugging
    /*
    // Swagger UI options
    const swaggerOptions = {
      explorer: true,
      customCss: '.swagger-ui .topbar { display: none }',
      customSiteTitle: 'Bizzy Assistant Service API',
      swaggerOptions: {
        docExpansion: 'list',
        filter: true,
        showRequestDuration: true
      }
    };

    // Serve Swagger documentation
    this.app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec, swaggerOptions));
    
    // Serve raw OpenAPI spec
    this.app.get('/api-docs.json', (req, res) => {
      res.setHeader('Content-Type', 'application/json');
      res.send(swaggerSpec);
    });

    // Root endpoint redirects to API docs
    this.app.get('/', (req: Request, res: Response) => {
      res.redirect('/api-docs');
    });
    */
  }

  private setupErrorHandling(): void {
    // 404 handler - catch all unmatched routes with proper wildcard syntax
    this.app.all('*', (req: Request, res: Response) => {
      res.status(404).json({
        error: 'Not Found',
        message: `Cannot ${req.method} ${req.originalUrl}`,
        documentation: '/api-docs'
      });
    });

    // Global error handler
    this.app.use((err: Error, req: Request, res: Response, next: NextFunction) => {
      console.error('Unhandled error:', err);

      // Don't leak error details in production
      const config = this.container.configService.getConfig();
      const isDevelopment = config.nodeEnv === 'development';

      res.status(500).json({
        error: 'Internal Server Error',
        message: isDevelopment ? err.message : 'An unexpected error occurred',
        ...(isDevelopment && { stack: err.stack })
      });
    });
  }

  public async cleanup(): Promise<void> {
    await this.container.cleanup();
  }

  public getApp(): Application {
    return this.app;
  }
}