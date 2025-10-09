import { BaseDomainEvent } from '@shared/kernel';

export class ContactCreatedEvent extends BaseDomainEvent {
  constructor(
    aggregateId: string,
    public readonly email: string,
    public readonly firstName: string,
    public readonly lastName: string
  ) {
    super(aggregateId, 'ContactCreated');
  }
}

export class ContactUpdatedEvent extends BaseDomainEvent {
  constructor(
    aggregateId: string,
    public readonly changes: {
      firstName?: string;
      lastName?: string;
      phone?: string;
    }
  ) {
    super(aggregateId, 'ContactUpdated');
  }
}

export class ContactDeletedEvent extends BaseDomainEvent {
  constructor(
    aggregateId: string,
    public readonly email: string
  ) {
    super(aggregateId, 'ContactDeleted');
  }
}