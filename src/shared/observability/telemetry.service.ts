// Simple telemetry service - would use OpenTelemetry in production
export class TelemetryService {
  private readonly traces: Map<string, Record<string, unknown>> = new Map();

  constructor(
    private readonly serviceName: string = 'bizzy-assistant-service',
    private readonly serviceVersion: string = '1.0.0',
    private readonly environment: string = 'development'
  ) {}

  public start(): void {
    console.log(`📊 Telemetry initialized for ${this.serviceName} v${this.serviceVersion} (${this.environment})`);
  }

  public async shutdown(): Promise<void> {
    console.log('📊 Telemetry shut down successfully');
  }

  public startSpan(name: string, attributes?: Record<string, unknown>): string {
    const spanId = `${Date.now()}-${Math.random()}`;
    this.traces.set(spanId, {
      name,
      startTime: Date.now(),
      attributes: attributes || {},
    });
    return spanId;
  }

  public endSpan(spanId: string, attributes?: Record<string, unknown>): void {
    const span = this.traces.get(spanId);
    if (span) {
      const endTime = Date.now();
      const duration = endTime - (span.startTime as number);
      
      if (attributes) {
        const existingAttributes = (span.attributes as Record<string, unknown>) || {};
        span.attributes = { ...existingAttributes, ...attributes };
      }
      
      console.log(`🔍 Trace: ${span.name} (${duration}ms)`, span.attributes);
      this.traces.delete(spanId);
    }
  }
}

// Initialize telemetry
export const initializeTelemetry = () => {
  const telemetryService = new TelemetryService(
    process.env.SERVICE_NAME || 'bizzy-assistant-service',
    process.env.SERVICE_VERSION || '1.0.0',
    process.env.NODE_ENV || 'development'
  );

  telemetryService.start();

  // Graceful shutdown
  process.on('SIGTERM', async () => {
    await telemetryService.shutdown();
    process.exit(0);
  });

  return telemetryService;
};

// Global telemetry instance
export const telemetry = new TelemetryService();