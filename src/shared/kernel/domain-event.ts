export interface DomainEvent {
  readonly occurredOn: Date;
  readonly aggregateId: string;
  readonly eventType: string;
  readonly eventVersion: number;
}

export abstract class BaseDomainEvent implements DomainEvent {
  public readonly occurredOn: Date;
  public readonly aggregateId: string;
  public readonly eventType: string;
  public readonly eventVersion: number;

  constructor(aggregateId: string, eventType: string, eventVersion = 1) {
    this.occurredOn = new Date();
    this.aggregateId = aggregateId;
    this.eventType = eventType;
    this.eventVersion = eventVersion;
  }
}

export interface DomainEventHandler<TEvent extends DomainEvent> {
  handle(event: TEvent): Promise<void>;
}

export interface EventBus {
  publish(event: DomainEvent): Promise<void>;
  publishAll(events: DomainEvent[]): Promise<void>;
  subscribe<TEvent extends DomainEvent>(
    eventType: string,
    handler: DomainEventHandler<TEvent>
  ): void;
}