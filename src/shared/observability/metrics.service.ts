// Simple metrics service - would use Prometheus client in production
export interface MetricLabels {
  [key: string]: string | number;
}

export interface CounterMetric {
  name: string;
  value: number;
  labels: MetricLabels;
  timestamp: number;
}

export interface HistogramMetric {
  name: string;
  value: number;
  labels: MetricLabels;
  timestamp: number;
}

export class MetricsService {
  private readonly counters: Map<string, CounterMetric> = new Map();
  private readonly histograms: Map<string, HistogramMetric[]> = new Map();

  constructor(private readonly serviceName: string = 'bizzy-assistant-service') {}

  public incrementCounter(name: string, labels: MetricLabels = {}, value: number = 1): void {
    const key = this.createMetricKey(name, labels);
    const existing = this.counters.get(key);
    
    if (existing) {
      existing.value += value;
      existing.timestamp = Date.now();
    } else {
      this.counters.set(key, {
        name,
        value,
        labels: { service: this.serviceName, ...labels },
        timestamp: Date.now(),
      });
    }
  }

  public recordHistogram(name: string, value: number, labels: MetricLabels = {}): void {
    const key = this.createMetricKey(name, labels);
    const metric: HistogramMetric = {
      name,
      value,
      labels: { service: this.serviceName, ...labels },
      timestamp: Date.now(),
    };

    const existing = this.histograms.get(key) || [];
    existing.push(metric);
    
    // Keep only last 100 measurements per metric
    if (existing.length > 100) {
      existing.shift();
    }
    
    this.histograms.set(key, existing);
  }

  public recordDuration(name: string, startTime: number, labels: MetricLabels = {}): void {
    const duration = Date.now() - startTime;
    this.recordHistogram(name, duration, labels);
  }

  public getCounters(): CounterMetric[] {
    return Array.from(this.counters.values());
  }

  public getHistograms(): HistogramMetric[] {
    return Array.from(this.histograms.values()).flat();
  }

  public getMetricsSummary(): string {
    const counters = this.getCounters();
    const histograms = this.getHistograms();

    const summary = {
      counters: counters.length,
      histograms: histograms.length,
      timestamp: new Date().toISOString(),
    };

    return JSON.stringify(summary, null, 2);
  }

  private createMetricKey(name: string, labels: MetricLabels): string {
    const sortedLabels = Object.entries(labels)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([key, value]) => `${key}=${value}`)
      .join(',');
    
    return `${name}{${sortedLabels}}`;
  }

  // Business domain metrics helpers
  public recordUseCase(useCaseName: string, success: boolean, duration: number): void {
    const labels = { use_case: useCaseName, success: success.toString() };
    
    this.incrementCounter('use_case_executions_total', labels);
    this.recordHistogram('use_case_duration_ms', duration, labels);
    
    if (!success) {
      this.incrementCounter('use_case_errors_total', labels);
    }
  }

  public recordDomainEvent(eventType: string): void {
    this.incrementCounter('domain_events_total', { event_type: eventType });
  }

  public recordRepositoryOperation(operation: string, success: boolean, duration: number): void {
    const labels = { operation, success: success.toString() };
    
    this.incrementCounter('repository_operations_total', labels);
    this.recordHistogram('repository_operation_duration_ms', duration, labels);
  }
}

// Global metrics instance
export const metrics = new MetricsService();

// Decorator for automatic metrics collection
export function withMetrics(metricName: string, labels: MetricLabels = {}) {
  return function (target: unknown, propertyName: string, descriptor: PropertyDescriptor) {
    const method = descriptor.value;

    descriptor.value = async function (...args: unknown[]) {
      const startTime = Date.now();
      let success = true;
      
      try {
        const result = await method.apply(this, args);
        return result;
      } catch (error) {
        success = false;
        throw error;
      } finally {
        const duration = Date.now() - startTime;
        metrics.recordHistogram(metricName, duration, { ...labels, success: success.toString() });
        metrics.incrementCounter(`${metricName}_total`, { ...labels, success: success.toString() });
      }
    };

    return descriptor;
  };
}