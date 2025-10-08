# Observability

This document covers metrics, traces, and logs implementation using OpenTelemetry for comprehensive observability of the Bizzy Assistant Service.

## Overview

Observability is implemented using the three pillars approach:
- **Metrics**: Quantitative measurements of system behavior
- **Traces**: Request flow through distributed systems
- **Logs**: Discrete events with contextual information

```mermaid
flowchart LR
    APP[Application] --> OTEL[OpenTelemetry SDK]
    OTEL --> METRICS[Metrics]
    OTEL --> TRACES[Traces]
    OTEL --> LOGS[Logs]
    
    METRICS --> PROM[Prometheus]
    TRACES --> JAEGER[Jaeger]
    LOGS --> ELK[ELK Stack]
    
    PROM --> GRAFANA[Grafana]
    JAEGER --> GRAFANA
    ELK --> KIBANA[Kibana]
```

## OpenTelemetry Setup

### Basic Configuration

```typescript
// src/infrastructure/observability/telemetry.ts
import { NodeSDK } from '@opentelemetry/auto-instrumentations-node';
import { getNodeAutoInstrumentations } from '@opentelemetry/auto-instrumentations-node';
import { PeriodicExportingMetricReader } from '@opentelemetry/sdk-metrics';
import { Resource } from '@opentelemetry/resources';
import { SemanticResourceAttributes } from '@opentelemetry/semantic-conventions';
import { OTLPTraceExporter } from '@opentelemetry/exporter-trace-otlp-http';
import { OTLPMetricExporter } from '@opentelemetry/exporter-metrics-otlp-http';
import { BatchSpanProcessor } from '@opentelemetry/sdk-trace-node';

export class TelemetryService {
  private sdk?: NodeSDK;

  initialize(): void {
    const serviceName = process.env.OTEL_SERVICE_NAME || 'bizzy-assistant-service';
    const serviceVersion = process.env.npm_package_version || '1.0.0';
    const environment = process.env.NODE_ENV || 'development';

    const resource = new Resource({
      [SemanticResourceAttributes.SERVICE_NAME]: serviceName,
      [SemanticResourceAttributes.SERVICE_VERSION]: serviceVersion,
      [SemanticResourceAttributes.DEPLOYMENT_ENVIRONMENT]: environment,
      [SemanticResourceAttributes.SERVICE_NAMESPACE]: 'bizzy',
    });

    this.sdk = new NodeSDK({
      resource,
      instrumentations: [
        getNodeAutoInstrumentations({
          '@opentelemetry/instrumentation-fs': {
            enabled: false, // Disable file system instrumentation
          },
          '@opentelemetry/instrumentation-http': {
            enabled: true,
            requestHook: this.httpRequestHook,
            responseHook: this.httpResponseHook,
          },
          '@opentelemetry/instrumentation-express': {
            enabled: true,
          },
          '@opentelemetry/instrumentation-nestjs-core': {
            enabled: true,
          },
        }),
      ],
      traceExporter: new OTLPTraceExporter({
        url: process.env.OTEL_EXPORTER_OTLP_TRACES_ENDPOINT || 'http://localhost:4318/v1/traces',
      }),
      metricReader: new PeriodicExportingMetricReader({
        exporter: new OTLPMetricExporter({
          url: process.env.OTEL_EXPORTER_OTLP_METRICS_ENDPOINT || 'http://localhost:4318/v1/metrics',
        }),
        exportIntervalMillis: 5000,
      }),
    });

    this.sdk.start();
    console.log('OpenTelemetry started successfully');
  }

  shutdown(): Promise<void> {
    return this.sdk?.shutdown() ?? Promise.resolve();
  }

  private httpRequestHook = (span: any, request: any): void => {
    span.setAttributes({
      'http.request.body.size': request.headers['content-length'],
      'http.user_agent': request.headers['user-agent'],
      'http.client_ip': request.ip,
    });
  };

  private httpResponseHook = (span: any, response: any): void => {
    span.setAttributes({
      'http.response.body.size': response.getHeader('content-length'),
    });
  };
}

// Initialize telemetry before importing other modules
const telemetry = new TelemetryService();
telemetry.initialize();

export { telemetry };
```

### Service Instrumentation

```typescript
// src/shared/kernel/observability/instrumentation.service.ts
import { Injectable } from '@nestjs/common';
import { metrics, trace } from '@opentelemetry/api';
import { Logger } from '../logger';

@Injectable()
export class InstrumentationService {
  private readonly tracer = trace.getTracer('bizzy-assistant-service');
  private readonly meter = metrics.getMeter('bizzy-assistant-service');
  
  // Metrics
  private readonly httpRequestsTotal = this.meter.createCounter(
    'http_requests_total',
    {
      description: 'Total number of HTTP requests',
    }
  );

  private readonly httpRequestDuration = this.meter.createHistogram(
    'http_request_duration_seconds',
    {
      description: 'HTTP request duration in seconds',
      unit: 's',
    }
  );

  private readonly useCaseExecutions = this.meter.createCounter(
    'use_case_executions_total',
    {
      description: 'Total number of use case executions',
    }
  );

  private readonly useCaseExecutionDuration = this.meter.createHistogram(
    'use_case_execution_duration_seconds',
    {
      description: 'Use case execution duration in seconds',
      unit: 's',
    }
  );

  private readonly businessErrors = this.meter.createCounter(
    'business_errors_total',
    {
      description: 'Total number of business errors',
    }
  );

  private readonly activeConnections = this.meter.createUpDownCounter(
    'active_connections',
    {
      description: 'Number of active connections',
    }
  );

  constructor(private readonly logger: Logger) {}

  // Tracing methods
  createSpan(name: string, options?: trace.SpanOptions): trace.Span {
    return this.tracer.startSpan(name, options);
  }

  async traceAsyncOperation<T>(
    name: string,
    operation: (span: trace.Span) => Promise<T>,
    options?: trace.SpanOptions
  ): Promise<T> {
    const span = this.tracer.startSpan(name, options);
    
    try {
      const result = await operation(span);
      span.setStatus({ code: trace.SpanStatusCode.OK });
      return result;
    } catch (error) {
      span.setStatus({
        code: trace.SpanStatusCode.ERROR,
        message: error.message,
      });
      span.recordException(error);
      throw error;
    } finally {
      span.end();
    }
  }

  traceOperation<T>(
    name: string,
    operation: (span: trace.Span) => T,
    options?: trace.SpanOptions
  ): T {
    const span = this.tracer.startSpan(name, options);
    
    try {
      const result = operation(span);
      span.setStatus({ code: trace.SpanStatusCode.OK });
      return result;
    } catch (error) {
      span.setStatus({
        code: trace.SpanStatusCode.ERROR,
        message: error.message,
      });
      span.recordException(error);
      throw error;
    } finally {
      span.end();
    }
  }

  // Metrics methods
  recordHttpRequest(method: string, route: string, statusCode: number): void {
    this.httpRequestsTotal.add(1, {
      method,
      route,
      status_code: statusCode.toString(),
    });
  }

  recordHttpRequestDuration(
    method: string,
    route: string,
    statusCode: number,
    duration: number
  ): void {
    this.httpRequestDuration.record(duration / 1000, {
      method,
      route,
      status_code: statusCode.toString(),
    });
  }

  recordUseCaseExecution(useCaseName: string, success: boolean): void {
    this.useCaseExecutions.add(1, {
      use_case: useCaseName,
      success: success.toString(),
    });
  }

  recordUseCaseExecutionDuration(
    useCaseName: string,
    duration: number,
    success: boolean
  ): void {
    this.useCaseExecutionDuration.record(duration / 1000, {
      use_case: useCaseName,
      success: success.toString(),
    });
  }

  recordBusinessError(errorType: string, errorCode: string): void {
    this.businessErrors.add(1, {
      error_type: errorType,
      error_code: errorCode,
    });
  }

  incrementActiveConnections(): void {
    this.activeConnections.add(1);
  }

  decrementActiveConnections(): void {
    this.activeConnections.add(-1);
  }
}
```

## Instrumented Use Cases

### Use Case with Observability

```typescript
// src/application/contacts/use-cases/create-contact/instrumented-create-contact.use-case.ts
import { Injectable } from '@nestjs/common';
import { UseCase } from '../../../../shared/kernel/use-case';
import { Result } from '../../../../shared/kernel/result';
import { InstrumentationService } from '../../../../shared/kernel/observability/instrumentation.service';
import { Logger } from '../../../../shared/kernel/logger';
import { CreateContactInputDto } from './create-contact.input.dto';
import { CreateContactOutputDto } from './create-contact.output.dto';
import { CreateContactUseCase } from './create-contact.use-case';

@Injectable()
export class InstrumentedCreateContactUseCase implements UseCase<CreateContactInputDto, CreateContactOutputDto> {
  constructor(
    private readonly createContactUseCase: CreateContactUseCase,
    private readonly instrumentation: InstrumentationService,
    private readonly logger: Logger
  ) {}

  async execute(input: CreateContactInputDto): Promise<Result<CreateContactOutputDto>> {
    return this.instrumentation.traceAsyncOperation(
      'use_case.create_contact',
      async (span) => {
        const startTime = Date.now();
        
        // Add input attributes to span
        span.setAttributes({
          'use_case.name': 'CreateContact',
          'contact.email': input.email,
          'contact.has_phone': !!input.phone,
        });

        try {
          this.logger.info('Starting CreateContact use case', {
            email: input.email,
            traceId: span.spanContext().traceId,
          });

          const result = await this.createContactUseCase.execute(input);
          
          const duration = Date.now() - startTime;
          const success = result.isSuccess;

          // Record metrics
          this.instrumentation.recordUseCaseExecution('CreateContact', success);
          this.instrumentation.recordUseCaseExecutionDuration('CreateContact', duration, success);

          if (success) {
            span.setAttributes({
              'contact.id': result.getValue().id,
              'contact.status': result.getValue().status,
            });
            
            this.logger.info('CreateContact use case completed successfully', {
              contactId: result.getValue().id,
              duration,
              traceId: span.spanContext().traceId,
            });
          } else {
            const error = result.getError();
            span.setAttributes({
              'error.type': error.constructor.name,
              'error.message': error.message,
            });

            this.instrumentation.recordBusinessError(
              error.constructor.name,
              error.code || 'UNKNOWN'
            );

            this.logger.warn('CreateContact use case failed', {
              error: error.message,
              duration,
              traceId: span.spanContext().traceId,
            });
          }

          return result;
        } catch (error) {
          const duration = Date.now() - startTime;
          
          this.instrumentation.recordUseCaseExecution('CreateContact', false);
          this.instrumentation.recordUseCaseExecutionDuration('CreateContact', duration, false);

          this.logger.error('CreateContact use case threw exception', {
            error: error.message,
            duration,
            traceId: span.spanContext().traceId,
          });

          throw error;
        }
      },
      {
        kind: trace.SpanKind.INTERNAL,
        attributes: {
          'component': 'use_case',
          'operation': 'create_contact',
        },
      }
    );
  }
}
```

### Repository with Observability

```typescript
// src/adapters/out/db/instrumented-prisma-contact.repository.ts
import { Injectable } from '@nestjs/common';
import { ContactRepositoryPort } from '../../../application/contacts/ports/output/contact-repository.port';
import { PrismaContactRepository } from './prisma-contact.repository';
import { InstrumentationService } from '../../../shared/kernel/observability/instrumentation.service';
import { Contact } from '../../../domain/contacts/entities/contact.entity';
import { ContactId } from '../../../domain/contacts/value-objects/contact-id.vo';
import { Email } from '../../../domain/contacts/value-objects/email.vo';

@Injectable()
export class InstrumentedPrismaContactRepository implements ContactRepositoryPort {
  constructor(
    private readonly repository: PrismaContactRepository,
    private readonly instrumentation: InstrumentationService
  ) {}

  async save(contact: Contact): Promise<void> {
    return this.instrumentation.traceAsyncOperation(
      'repository.contact.save',
      async (span) => {
        span.setAttributes({
          'repository.operation': 'save',
          'contact.id': contact.id.toString(),
          'contact.email': contact.email.toString(),
        });

        return this.repository.save(contact);
      },
      {
        kind: trace.SpanKind.INTERNAL,
        attributes: {
          'component': 'repository',
          'db.operation': 'upsert',
          'db.collection.name': 'contacts',
        },
      }
    );
  }

  async findById(id: ContactId): Promise<Contact | null> {
    return this.instrumentation.traceAsyncOperation(
      'repository.contact.find_by_id',
      async (span) => {
        span.setAttributes({
          'repository.operation': 'findById',
          'contact.id': id.toString(),
        });

        const contact = await this.repository.findById(id);
        
        span.setAttributes({
          'repository.result.found': !!contact,
        });

        return contact;
      },
      {
        kind: trace.SpanKind.INTERNAL,
        attributes: {
          'component': 'repository',
          'db.operation': 'select',
          'db.collection.name': 'contacts',
        },
      }
    );
  }

  async findByEmail(email: Email): Promise<Contact | null> {
    return this.instrumentation.traceAsyncOperation(
      'repository.contact.find_by_email',
      async (span) => {
        span.setAttributes({
          'repository.operation': 'findByEmail',
          'contact.email': email.toString(),
        });

        const contact = await this.repository.findByEmail(email);
        
        span.setAttributes({
          'repository.result.found': !!contact,
        });

        return contact;
      }
    );
  }

  async findAll(pagination: {
    offset: number;
    limit: number;
  }): Promise<{ contacts: Contact[]; total: number }> {
    return this.instrumentation.traceAsyncOperation(
      'repository.contact.find_all',
      async (span) => {
        span.setAttributes({
          'repository.operation': 'findAll',
          'pagination.offset': pagination.offset,
          'pagination.limit': pagination.limit,
        });

        const result = await this.repository.findAll(pagination);
        
        span.setAttributes({
          'repository.result.count': result.contacts.length,
          'repository.result.total': result.total,
        });

        return result;
      }
    );
  }

  async delete(id: ContactId): Promise<void> {
    return this.instrumentation.traceAsyncOperation(
      'repository.contact.delete',
      async (span) => {
        span.setAttributes({
          'repository.operation': 'delete',
          'contact.id': id.toString(),
        });

        return this.repository.delete(id);
      }
    );
  }

  async existsByEmail(email: Email): Promise<boolean> {
    return this.instrumentation.traceAsyncOperation(
      'repository.contact.exists_by_email',
      async (span) => {
        span.setAttributes({
          'repository.operation': 'existsByEmail',
          'contact.email': email.toString(),
        });

        const exists = await this.repository.existsByEmail(email);
        
        span.setAttributes({
          'repository.result.exists': exists,
        });

        return exists;
      }
    );
  }
}
```

## HTTP Observability Middleware

### Request Tracking Middleware

```typescript
// src/infrastructure/http/middleware/observability.middleware.ts
import { Injectable, NestMiddleware } from '@nestjs/common';
import { Request, Response, NextFunction } from 'express';
import { InstrumentationService } from '../../../shared/kernel/observability/instrumentation.service';
import { Logger } from '../../../shared/kernel/logger';

@Injectable()
export class ObservabilityMiddleware implements NestMiddleware {
  constructor(
    private readonly instrumentation: InstrumentationService,
    private readonly logger: Logger
  ) {}

  use(req: Request, res: Response, next: NextFunction): void {
    const startTime = Date.now();
    
    // Track active connections
    this.instrumentation.incrementActiveConnections();

    // Add cleanup on response finish
    res.on('finish', () => {
      const duration = Date.now() - startTime;
      const route = this.extractRoute(req);

      // Record metrics
      this.instrumentation.recordHttpRequest(
        req.method,
        route,
        res.statusCode
      );

      this.instrumentation.recordHttpRequestDuration(
        req.method,
        route,
        res.statusCode,
        duration
      );

      // Decrement active connections
      this.instrumentation.decrementActiveConnections();

      // Log request completion
      this.logger.info('HTTP request completed', {
        method: req.method,
        route,
        statusCode: res.statusCode,
        duration,
        userAgent: req.headers['user-agent'],
        ip: req.ip,
        correlationId: req.headers['x-correlation-id'],
      });
    });

    next();
  }

  private extractRoute(req: Request): string {
    // Extract route pattern from Express
    return req.route?.path || req.path;
  }
}
```

## Custom Metrics

### Business Metrics Service

```typescript
// src/infrastructure/observability/business-metrics.service.ts
import { Injectable } from '@nestjs/common';
import { metrics } from '@opentelemetry/api';

@Injectable()
export class BusinessMetricsService {
  private readonly meter = metrics.getMeter('bizzy-assistant-business');

  // Contact-specific metrics
  private readonly contactsCreated = this.meter.createCounter(
    'contacts_created_total',
    {
      description: 'Total number of contacts created',
    }
  );

  private readonly contactsUpdated = this.meter.createCounter(
    'contacts_updated_total',
    {
      description: 'Total number of contacts updated',
    }
  );

  private readonly contactsDeleted = this.meter.createCounter(
    'contacts_deleted_total',
    {
      description: 'Total number of contacts deleted',
    }
  );

  private readonly activeContacts = this.meter.createUpDownCounter(
    'contacts_active',
    {
      description: 'Number of active contacts',
    }
  );

  private readonly contactValidationFailures = this.meter.createCounter(
    'contact_validation_failures_total',
    {
      description: 'Total number of contact validation failures',
    }
  );

  // Email-specific metrics
  private readonly emailsValidated = this.meter.createCounter(
    'emails_validated_total',
    {
      description: 'Total number of emails validated',
    }
  );

  private readonly duplicateEmailAttempts = this.meter.createCounter(
    'duplicate_email_attempts_total',
    {
      description: 'Total number of duplicate email creation attempts',
    }
  );

  // Notification metrics
  private readonly notificationsSent = this.meter.createCounter(
    'notifications_sent_total',
    {
      description: 'Total number of notifications sent',
    }
  );

  private readonly notificationFailures = this.meter.createCounter(
    'notification_failures_total',
    {
      description: 'Total number of notification failures',
    }
  );

  // Contact metrics methods
  recordContactCreated(contactType?: string): void {
    this.contactsCreated.add(1, {
      contact_type: contactType || 'standard',
    });
    this.activeContacts.add(1);
  }

  recordContactUpdated(updateType: string): void {
    this.contactsUpdated.add(1, {
      update_type: updateType,
    });
  }

  recordContactDeleted(): void {
    this.contactsDeleted.add(1);
    this.activeContacts.add(-1);
  }

  recordContactValidationFailure(field: string, reason: string): void {
    this.contactValidationFailures.add(1, {
      field,
      reason,
    });
  }

  // Email metrics methods
  recordEmailValidated(domain: string, valid: boolean): void {
    this.emailsValidated.add(1, {
      domain,
      valid: valid.toString(),
    });
  }

  recordDuplicateEmailAttempt(domain: string): void {
    this.duplicateEmailAttempts.add(1, {
      domain,
    });
  }

  // Notification metrics methods
  recordNotificationSent(type: string, channel: string): void {
    this.notificationsSent.add(1, {
      notification_type: type,
      channel,
    });
  }

  recordNotificationFailure(type: string, channel: string, reason: string): void {
    this.notificationFailures.add(1, {
      notification_type: type,
      channel,
      failure_reason: reason,
    });
  }
}
```

## Health Check with Observability

### Health Check Service

```typescript
// src/infrastructure/health/instrumented-health.service.ts
import { Injectable } from '@nestjs/common';
import { HealthCheckService, HealthCheck } from '@nestjs/terminus';
import { InstrumentationService } from '../../shared/kernel/observability/instrumentation.service';
import { metrics } from '@opentelemetry/api';

@Injectable()
export class InstrumentedHealthService {
  private readonly meter = metrics.getMeter('bizzy-assistant-health');
  
  private readonly healthCheckStatus = this.meter.createGauge(
    'health_check_status',
    {
      description: 'Health check status (1 = healthy, 0 = unhealthy)',
    }
  );

  private readonly healthCheckDuration = this.meter.createHistogram(
    'health_check_duration_seconds',
    {
      description: 'Health check duration in seconds',
      unit: 's',
    }
  );

  constructor(
    private readonly health: HealthCheckService,
    private readonly instrumentation: InstrumentationService
  ) {}

  @HealthCheck()
  async check(): Promise<any> {
    return this.instrumentation.traceAsyncOperation(
      'health_check',
      async (span) => {
        const startTime = Date.now();
        
        try {
          const result = await this.health.check([
            () => this.checkDatabase(),
            () => this.checkRedis(),
            () => this.checkExternalServices(),
          ]);

          const duration = Date.now() - startTime;
          
          // Record successful health check
          this.healthCheckStatus.record(1, {
            check_type: 'overall',
          });
          
          this.healthCheckDuration.record(duration / 1000, {
            status: 'healthy',
          });

          span.setAttributes({
            'health.status': 'healthy',
            'health.duration_ms': duration,
          });

          return result;
        } catch (error) {
          const duration = Date.now() - startTime;
          
          // Record failed health check
          this.healthCheckStatus.record(0, {
            check_type: 'overall',
          });
          
          this.healthCheckDuration.record(duration / 1000, {
            status: 'unhealthy',
          });

          span.setAttributes({
            'health.status': 'unhealthy',
            'health.error': error.message,
            'health.duration_ms': duration,
          });

          throw error;
        }
      }
    );
  }

  private async checkDatabase(): Promise<any> {
    // Database health check implementation
    return { database: { status: 'up' } };
  }

  private async checkRedis(): Promise<any> {
    // Redis health check implementation
    return { redis: { status: 'up' } };
  }

  private async checkExternalServices(): Promise<any> {
    // External services health check implementation
    return { external_services: { status: 'up' } };
  }
}
```

## Observability Configuration

### Environment Configuration

```typescript
// src/shared/config/observability.config.ts
import { registerAs } from '@nestjs/config';

export default registerAs('observability', () => ({
  otel: {
    serviceName: process.env.OTEL_SERVICE_NAME || 'bizzy-assistant-service',
    serviceVersion: process.env.npm_package_version || '1.0.0',
    environment: process.env.NODE_ENV || 'development',
    
    traces: {
      endpoint: process.env.OTEL_EXPORTER_OTLP_TRACES_ENDPOINT || 'http://localhost:4318/v1/traces',
      enabled: process.env.OTEL_TRACES_ENABLED !== 'false',
    },
    
    metrics: {
      endpoint: process.env.OTEL_EXPORTER_OTLP_METRICS_ENDPOINT || 'http://localhost:4318/v1/metrics',
      enabled: process.env.OTEL_METRICS_ENABLED !== 'false',
      exportInterval: parseInt(process.env.OTEL_METRICS_EXPORT_INTERVAL || '5000'),
    },
    
    logs: {
      endpoint: process.env.OTEL_EXPORTER_OTLP_LOGS_ENDPOINT || 'http://localhost:4318/v1/logs',
      enabled: process.env.OTEL_LOGS_ENABLED !== 'false',
    },
  },
  
  sampling: {
    // Sample 10% of traces in production, 100% in development
    ratio: process.env.NODE_ENV === 'production' ? 0.1 : 1.0,
  },
  
  resource: {
    attributes: {
      'service.namespace': 'bizzy',
      'service.instance.id': process.env.HOSTNAME || 'unknown',
      'deployment.environment': process.env.NODE_ENV || 'development',
    },
  },
}));
```

### Docker Compose for Local Development

```yaml
# docker-compose.observability.yml
version: '3.8'

services:
  # Jaeger - Distributed Tracing
  jaeger:
    image: jaegertracing/all-in-one:latest
    ports:
      - "16686:16686"
      - "14268:14268"
      - "14250:14250"
    environment:
      - COLLECTOR_OTLP_ENABLED=true

  # Prometheus - Metrics Collection
  prometheus:
    image: prom/prometheus:latest
    ports:
      - "9090:9090"
    volumes:
      - ./observability/prometheus.yml:/etc/prometheus/prometheus.yml
    command:
      - '--config.file=/etc/prometheus/prometheus.yml'
      - '--storage.tsdb.path=/prometheus'

  # Grafana - Visualization
  grafana:
    image: grafana/grafana:latest
    ports:
      - "3001:3000"
    environment:
      - GF_SECURITY_ADMIN_PASSWORD=admin
    volumes:
      - ./observability/grafana/dashboards:/var/lib/grafana/dashboards
      - ./observability/grafana/provisioning:/etc/grafana/provisioning

  # OpenTelemetry Collector
  otel-collector:
    image: otel/opentelemetry-collector-contrib:latest
    command: ["--config=/etc/otel-collector-config.yml"]
    volumes:
      - ./observability/otel-collector.yml:/etc/otel-collector-config.yml
    ports:
      - "4317:4317"   # OTLP gRPC receiver
      - "4318:4318"   # OTLP HTTP receiver
      - "8888:8888"   # Prometheus metrics
    depends_on:
      - jaeger
      - prometheus
```

### OpenTelemetry Collector Configuration

```yaml
# observability/otel-collector.yml
receivers:
  otlp:
    protocols:
      grpc:
        endpoint: 0.0.0.0:4317
      http:
        endpoint: 0.0.0.0:4318

processors:
  batch:
    timeout: 1s
    send_batch_size: 1024
  memory_limiter:
    limit_mib: 512

exporters:
  jaeger:
    endpoint: jaeger:14250
    tls:
      insecure: true
  
  prometheus:
    endpoint: "0.0.0.0:8888"
  
  logging:
    loglevel: debug

service:
  pipelines:
    traces:
      receivers: [otlp]
      processors: [memory_limiter, batch]
      exporters: [jaeger, logging]
    
    metrics:
      receivers: [otlp]
      processors: [memory_limiter, batch]
      exporters: [prometheus, logging]
```

## Grafana Dashboards

### Application Dashboard

```json
{
  "dashboard": {
    "title": "Bizzy Assistant Service",
    "panels": [
      {
        "title": "Request Rate",
        "type": "graph",
        "targets": [
          {
            "expr": "rate(http_requests_total[5m])",
            "legendFormat": "{{method}} {{route}}"
          }
        ]
      },
      {
        "title": "Request Duration",
        "type": "graph",
        "targets": [
          {
            "expr": "histogram_quantile(0.95, rate(http_request_duration_seconds_bucket[5m]))",
            "legendFormat": "95th percentile"
          },
          {
            "expr": "histogram_quantile(0.50, rate(http_request_duration_seconds_bucket[5m]))",
            "legendFormat": "50th percentile"
          }
        ]
      },
      {
        "title": "Error Rate",
        "type": "graph",
        "targets": [
          {
            "expr": "rate(http_requests_total{status_code=~\"4.*|5.*\"}[5m])",
            "legendFormat": "Error Rate"
          }
        ]
      },
      {
        "title": "Use Case Executions",
        "type": "graph",
        "targets": [
          {
            "expr": "rate(use_case_executions_total[5m])",
            "legendFormat": "{{use_case}} - {{success}}"
          }
        ]
      },
      {
        "title": "Business Metrics",
        "type": "stat",
        "targets": [
          {
            "expr": "contacts_created_total",
            "legendFormat": "Contacts Created"
          },
          {
            "expr": "contacts_active",
            "legendFormat": "Active Contacts"
          }
        ]
      }
    ]
  }
}
```

## Alerting Rules

### Prometheus Alerting

```yaml
# observability/alerts.yml
groups:
  - name: bizzy-assistant.rules
    rules:
      - alert: HighErrorRate
        expr: rate(http_requests_total{status_code=~"5.*"}[5m]) > 0.1
        for: 5m
        labels:
          severity: critical
        annotations:
          summary: High error rate detected
          description: "Error rate is {{ $value }} errors per second"

      - alert: HighLatency
        expr: histogram_quantile(0.95, rate(http_request_duration_seconds_bucket[5m])) > 1
        for: 5m
        labels:
          severity: warning
        annotations:
          summary: High latency detected
          description: "95th percentile latency is {{ $value }} seconds"

      - alert: ServiceDown
        expr: up == 0
        for: 1m
        labels:
          severity: critical
        annotations:
          summary: Service is down
          description: "Service {{ $labels.instance }} is down"

      - alert: HighMemoryUsage
        expr: process_resident_memory_bytes / 1024 / 1024 > 512
        for: 5m
        labels:
          severity: warning
        annotations:
          summary: High memory usage
          description: "Memory usage is {{ $value }}MB"
```

## Performance Monitoring

### Performance Metrics Decorator

```typescript
// src/shared/decorators/performance.decorator.ts
import { InstrumentationService } from '../kernel/observability/instrumentation.service';

export function Performance(operationName?: string) {
  return function (target: any, propertyName: string, descriptor: PropertyDescriptor) {
    const method = descriptor.value;
    const className = target.constructor.name;
    const metricName = operationName || `${className}.${propertyName}`;

    descriptor.value = async function (...args: any[]) {
      const instrumentation = this.instrumentation as InstrumentationService;
      
      if (!instrumentation) {
        return method.apply(this, args);
      }

      return instrumentation.traceAsyncOperation(
        `performance.${metricName}`,
        async (span) => {
          const startTime = Date.now();
          
          try {
            const result = await method.apply(this, args);
            const duration = Date.now() - startTime;
            
            span.setAttributes({
              'performance.operation': metricName,
              'performance.duration_ms': duration,
              'performance.success': true,
            });
            
            return result;
          } catch (error) {
            const duration = Date.now() - startTime;
            
            span.setAttributes({
              'performance.operation': metricName,
              'performance.duration_ms': duration,
              'performance.success': false,
              'performance.error': error.message,
            });
            
            throw error;
          }
        }
      );
    };

    return descriptor;
  };
}

// Usage
@Injectable()
export class ContactService {
  constructor(private readonly instrumentation: InstrumentationService) {}

  @Performance('contact.validation')
  async validateContact(contact: Contact): Promise<boolean> {
    // Validation logic
    return true;
  }
}
```

## Best Practices

### Observability Guidelines

1. **Trace Critical Paths**: Instrument all use cases and external calls
2. **Meaningful Spans**: Use descriptive span names and add relevant attributes
3. **Correlation**: Maintain correlation IDs across all logs and traces
4. **Sampling**: Use appropriate sampling rates for production
5. **Resource Attributes**: Include service, version, and environment information

### Metrics Best Practices

1. **Business Metrics**: Track business KPIs alongside technical metrics
2. **Cardinality**: Keep metric label cardinality low to avoid explosion
3. **Naming**: Use consistent naming conventions (snake_case)
4. **Units**: Always specify units in metric descriptions
5. **Histograms**: Use histograms for duration and size measurements

### Performance Considerations

1. **Async Operations**: Don't block application threads for telemetry
2. **Batching**: Use batch exporters to reduce overhead
3. **Memory Limits**: Set memory limits for telemetry processors
4. **Sampling**: Use probabilistic sampling in high-traffic scenarios
5. **Circuit Breaking**: Implement circuit breakers for telemetry endpoints

## Glossary

- **Telemetry**: Automated collection of measurements and data
- **Span**: Individual unit of work in a trace
- **Trace**: Collection of spans representing a request journey
- **Metric**: Quantitative measurement captured at runtime
- **Gauge**: Metric that represents a single numerical value
- **Counter**: Metric that represents a cumulative value
- **Histogram**: Metric that samples observations and counts them in buckets
- **Cardinality**: Number of unique combinations of label values
- **Sampling**: Process of selecting a subset of traces for collection