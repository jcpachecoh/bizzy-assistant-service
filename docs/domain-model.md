# Domain Model

This document explains the domain modeling approach using DDD tactical patterns with TypeScript examples from the Contact aggregate.

## Overview

The domain model represents the core business concepts and rules. It's the heart of the application, containing:

- **Aggregates**: Consistency boundaries for related entities
- **Entities**: Objects with identity and lifecycle
- **Value Objects**: Immutable objects defined by their attributes
- **Domain Events**: Important business occurrences
- **Domain Services**: Business operations that don't fit naturally in entities

## Contact Aggregate

The Contact aggregate demonstrates a complete domain model implementation.

```mermaid
classDiagram
    class Contact {
        -ContactId id
        -Email email
        -PersonName name
        -PhoneNumber phone
        -Address address
        -ContactPreferences preferences
        -ContactStatus status
        -Date createdAt
        -Date updatedAt
        +create(props) Contact
        +updateEmail(email) Result~void~
        +updatePhone(phone) Result~void~
        +updatePreferences(prefs) Result~void~
        +markAsInactive() void
        +getUncommittedEvents() DomainEvent[]
    }
    
    class Email {
        -string value
        +create(email) Result~Email~
        +equals(other) boolean
        +toString() string
    }
    
    class PersonName {
        -string firstName
        -string lastName
        +create(first, last) Result~PersonName~
        +fullName() string
    }
    
    class PhoneNumber {
        -string value
        -string countryCode
        +create(phone, country) Result~PhoneNumber~
        +format() string
    }
    
    Contact --> Email
    Contact --> PersonName
    Contact --> PhoneNumber
    Contact --> ContactPreferences
```

## Entities

Entities have identity and can change over time while maintaining their identity.

### Contact Entity (Aggregate Root)

```typescript
// src/domain/contacts/entities/contact.entity.ts
import { AggregateRoot } from '../../../shared/kernel/aggregate-root';
import { ContactId } from '../value-objects/contact-id.vo';
import { Email } from '../value-objects/email.vo';
import { PersonName } from '../value-objects/person-name.vo';
import { PhoneNumber } from '../value-objects/phone-number.vo';
import { Address } from '../value-objects/address.vo';
import { ContactCreatedEvent } from '../events/contact-created.event';
import { ContactUpdatedEvent } from '../events/contact-updated.event';
import { Result } from '../../../shared/kernel/result';

export enum ContactStatus {
  ACTIVE = 'active',
  INACTIVE = 'inactive',
  BLOCKED = 'blocked'
}

export interface ContactProps {
  readonly id: ContactId;
  readonly email: Email;
  readonly name: PersonName;
  readonly phone?: PhoneNumber;
  readonly address?: Address;
  readonly preferences: ContactPreferences;
  readonly status: ContactStatus;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

export class Contact extends AggregateRoot<ContactProps> {
  private constructor(props: ContactProps) {
    super(props);
  }

  static create(props: {
    email: Email;
    name: PersonName;
    phone?: PhoneNumber;
    address?: Address;
  }): Result<Contact> {
    // Business invariants validation
    const contactId = ContactId.generate();
    const now = new Date();
    
    const contact = new Contact({
      id: contactId,
      email: props.email,
      name: props.name,
      phone: props.phone,
      address: props.address,
      preferences: ContactPreferences.createDefault(),
      status: ContactStatus.ACTIVE,
      createdAt: now,
      updatedAt: now,
    });

    // Domain event
    contact.addDomainEvent(
      new ContactCreatedEvent(contactId, props.email, props.name)
    );

    return Result.success(contact);
  }

  // Getters
  get id(): ContactId {
    return this.props.id;
  }

  get email(): Email {
    return this.props.email;
  }

  get name(): PersonName {
    return this.props.name;
  }

  get phone(): PhoneNumber | undefined {
    return this.props.phone;
  }

  get address(): Address | undefined {
    return this.props.address;
  }

  get preferences(): ContactPreferences {
    return this.props.preferences;
  }

  get status(): ContactStatus {
    return this.props.status;
  }

  get isActive(): boolean {
    return this.props.status === ContactStatus.ACTIVE;
  }

  // Business methods
  updateEmail(newEmail: Email): Result<void> {
    if (this.props.status === ContactStatus.BLOCKED) {
      return Result.failure(
        new Error('Cannot update email for blocked contact')
      );
    }

    if (this.props.email.equals(newEmail)) {
      return Result.success(undefined);
    }

    this.props = {
      ...this.props,
      email: newEmail,
      updatedAt: new Date(),
    };

    this.addDomainEvent(
      new ContactUpdatedEvent(this.props.id, { email: newEmail })
    );

    return Result.success(undefined);
  }

  updatePhone(newPhone: PhoneNumber): Result<void> {
    if (this.props.status === ContactStatus.BLOCKED) {
      return Result.failure(
        new Error('Cannot update phone for blocked contact')
      );
    }

    this.props = {
      ...this.props,
      phone: newPhone,
      updatedAt: new Date(),
    };

    this.addDomainEvent(
      new ContactUpdatedEvent(this.props.id, { phone: newPhone })
    );

    return Result.success(undefined);
  }

  updatePreferences(newPreferences: ContactPreferences): Result<void> {
    this.props = {
      ...this.props,
      preferences: newPreferences,
      updatedAt: new Date(),
    };

    return Result.success(undefined);
  }

  markAsInactive(): void {
    if (this.props.status === ContactStatus.ACTIVE) {
      this.props = {
        ...this.props,
        status: ContactStatus.INACTIVE,
        updatedAt: new Date(),
      };
    }
  }

  block(): Result<void> {
    if (this.props.status === ContactStatus.BLOCKED) {
      return Result.failure(new Error('Contact is already blocked'));
    }

    this.props = {
      ...this.props,
      status: ContactStatus.BLOCKED,
      updatedAt: new Date(),
    };

    return Result.success(undefined);
  }
}
```

### Contact Preferences Entity

```typescript
// src/domain/contacts/entities/contact-preferences.entity.ts
export interface ContactPreferencesProps {
  emailNotifications: boolean;
  smsNotifications: boolean;
  marketingEmails: boolean;
  preferredContactMethod: 'email' | 'phone' | 'sms';
  timezone: string;
}

export class ContactPreferences {
  constructor(private readonly props: ContactPreferencesProps) {}

  static createDefault(): ContactPreferences {
    return new ContactPreferences({
      emailNotifications: true,
      smsNotifications: false,
      marketingEmails: false,
      preferredContactMethod: 'email',
      timezone: 'UTC',
    });
  }

  static create(props: ContactPreferencesProps): ContactPreferences {
    return new ContactPreferences(props);
  }

  get emailNotifications(): boolean {
    return this.props.emailNotifications;
  }

  get smsNotifications(): boolean {
    return this.props.smsNotifications;
  }

  get marketingEmails(): boolean {
    return this.props.marketingEmails;
  }

  get preferredContactMethod(): string {
    return this.props.preferredContactMethod;
  }

  get timezone(): string {
    return this.props.timezone;
  }

  updateNotificationSettings(settings: {
    emailNotifications?: boolean;
    smsNotifications?: boolean;
    marketingEmails?: boolean;
  }): ContactPreferences {
    return new ContactPreferences({
      ...this.props,
      ...settings,
    });
  }
}
```

## Value Objects

Value objects are immutable and defined by their attributes, not their identity.

### Email Value Object

```typescript
// src/domain/contacts/value-objects/email.vo.ts
import { Result } from '../../../shared/kernel/result';

export class Email {
  private constructor(private readonly value: string) {}

  static create(email: string): Result<Email> {
    if (!email) {
      return Result.failure(new Error('Email is required'));
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return Result.failure(new Error('Invalid email format'));
    }

    if (email.length > 254) {
      return Result.failure(new Error('Email too long'));
    }

    return Result.success(new Email(email.toLowerCase().trim()));
  }

  toString(): string {
    return this.value;
  }

  equals(other: Email): boolean {
    return this.value === other.value;
  }

  getDomain(): string {
    return this.value.split('@')[1];
  }

  getLocalPart(): string {
    return this.value.split('@')[0];
  }
}
```

### Person Name Value Object

```typescript
// src/domain/contacts/value-objects/person-name.vo.ts
import { Result } from '../../../shared/kernel/result';

export class PersonName {
  private constructor(
    private readonly firstName: string,
    private readonly lastName: string
  ) {}

  static create(firstName: string, lastName: string): Result<PersonName> {
    if (!firstName?.trim()) {
      return Result.failure(new Error('First name is required'));
    }

    if (!lastName?.trim()) {
      return Result.failure(new Error('Last name is required'));
    }

    if (firstName.length > 50) {
      return Result.failure(new Error('First name too long'));
    }

    if (lastName.length > 50) {
      return Result.failure(new Error('Last name too long'));
    }

    const nameRegex = /^[a-zA-ZÀ-ÿ\s'-]+$/;
    if (!nameRegex.test(firstName)) {
      return Result.failure(new Error('Invalid first name format'));
    }

    if (!nameRegex.test(lastName)) {
      return Result.failure(new Error('Invalid last name format'));
    }

    return Result.success(
      new PersonName(firstName.trim(), lastName.trim())
    );
  }

  get first(): string {
    return this.firstName;
  }

  get last(): string {
    return this.lastName;
  }

  fullName(): string {
    return `${this.firstName} ${this.lastName}`;
  }

  initials(): string {
    return `${this.firstName[0]}${this.lastName[0]}`.toUpperCase();
  }

  equals(other: PersonName): boolean {
    return (
      this.firstName === other.firstName && 
      this.lastName === other.lastName
    );
  }
}
```

### Phone Number Value Object

```typescript
// src/domain/contacts/value-objects/phone-number.vo.ts
import { Result } from '../../../shared/kernel/result';

export class PhoneNumber {
  private constructor(
    private readonly value: string,
    private readonly countryCode: string
  ) {}

  static create(phone: string, countryCode = '+1'): Result<PhoneNumber> {
    if (!phone?.trim()) {
      return Result.failure(new Error('Phone number is required'));
    }

    // Remove all non-digit characters
    const cleanedPhone = phone.replace(/\D/g, '');
    
    if (cleanedPhone.length < 10 || cleanedPhone.length > 15) {
      return Result.failure(
        new Error('Phone number must be between 10 and 15 digits')
      );
    }

    const countryCodeRegex = /^\+\d{1,3}$/;
    if (!countryCodeRegex.test(countryCode)) {
      return Result.failure(new Error('Invalid country code format'));
    }

    return Result.success(new PhoneNumber(cleanedPhone, countryCode));
  }

  toString(): string {
    return `${this.countryCode}${this.value}`;
  }

  format(): string {
    // US format example: +1 (555) 123-4567
    if (this.countryCode === '+1' && this.value.length === 10) {
      return `${this.countryCode} (${this.value.slice(0, 3)}) ${this.value.slice(3, 6)}-${this.value.slice(6)}`;
    }
    
    // Default format
    return this.toString();
  }

  equals(other: PhoneNumber): boolean {
    return (
      this.value === other.value && 
      this.countryCode === other.countryCode
    );
  }

  get rawNumber(): string {
    return this.value;
  }

  get country(): string {
    return this.countryCode;
  }
}
```

### Contact ID Value Object

```typescript
// src/domain/contacts/value-objects/contact-id.vo.ts
import { randomUUID } from 'crypto';
import { Result } from '../../../shared/kernel/result';

export class ContactId {
  private constructor(private readonly value: string) {}

  static generate(): ContactId {
    return new ContactId(randomUUID());
  }

  static create(value: string): Result<ContactId> {
    if (!value?.trim()) {
      return Result.failure(new Error('Contact ID is required'));
    }

    // UUID v4 validation
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
    if (!uuidRegex.test(value)) {
      return Result.failure(new Error('Invalid Contact ID format'));
    }

    return Result.success(new ContactId(value));
  }

  toString(): string {
    return this.value;
  }

  equals(other: ContactId): boolean {
    return this.value === other.value;
  }
}
```

## Domain Events

Domain events represent important business occurrences.

### Contact Created Event

```typescript
// src/domain/contacts/events/contact-created.event.ts
import { DomainEvent } from '../../../shared/kernel/domain-event';
import { ContactId } from '../value-objects/contact-id.vo';
import { Email } from '../value-objects/email.vo';
import { PersonName } from '../value-objects/person-name.vo';

export class ContactCreatedEvent implements DomainEvent {
  readonly eventName = 'ContactCreated';
  readonly occurredOn: Date;

  constructor(
    readonly contactId: ContactId,
    readonly email: Email,
    readonly name: PersonName
  ) {
    this.occurredOn = new Date();
  }

  toPrimitives(): Record<string, any> {
    return {
      contactId: this.contactId.toString(),
      email: this.email.toString(),
      name: {
        firstName: this.name.first,
        lastName: this.name.last,
      },
      occurredOn: this.occurredOn.toISOString(),
    };
  }
}
```

### Contact Updated Event

```typescript
// src/domain/contacts/events/contact-updated.event.ts
import { DomainEvent } from '../../../shared/kernel/domain-event';
import { ContactId } from '../value-objects/contact-id.vo';

export class ContactUpdatedEvent implements DomainEvent {
  readonly eventName = 'ContactUpdated';
  readonly occurredOn: Date;

  constructor(
    readonly contactId: ContactId,
    readonly changes: Record<string, any>
  ) {
    this.occurredOn = new Date();
  }

  toPrimitives(): Record<string, any> {
    return {
      contactId: this.contactId.toString(),
      changes: this.changes,
      occurredOn: this.occurredOn.toISOString(),
    };
  }
}
```

## Domain Services

Domain services contain business logic that doesn't naturally fit in entities or value objects.

### Contact Validation Service

```typescript
// src/domain/contacts/services/contact-validation.service.ts
import { Email } from '../value-objects/email.vo';
import { PhoneNumber } from '../value-objects/phone-number.vo';
import { Result } from '../../../shared/kernel/result';

export class ContactValidationService {
  static validateUniqueEmail(
    email: Email,
    existingEmails: Email[]
  ): Result<void> {
    const isDuplicate = existingEmails.some(existing => 
      existing.equals(email)
    );

    if (isDuplicate) {
      return Result.failure(
        new Error('Email already exists in the system')
      );
    }

    return Result.success(undefined);
  }

  static validateBusinessEmail(email: Email): Result<void> {
    const businessDomains = [
      'gmail.com', 
      'yahoo.com', 
      'outlook.com', 
      'hotmail.com'
    ];
    
    const domain = email.getDomain();
    
    if (businessDomains.includes(domain)) {
      return Result.failure(
        new Error('Business email required')
      );
    }

    return Result.success(undefined);
  }

  static validatePhoneRegion(
    phone: PhoneNumber,
    allowedRegions: string[]
  ): Result<void> {
    if (!allowedRegions.includes(phone.country)) {
      return Result.failure(
        new Error(`Phone region ${phone.country} not allowed`)
      );
    }

    return Result.success(undefined);
  }
}
```

## Repository Interface

The domain defines what it needs from the persistence layer.

```typescript
// src/domain/contacts/repositories/contact.repository.interface.ts
import { Contact } from '../entities/contact.entity';
import { ContactId } from '../value-objects/contact-id.vo';
import { Email } from '../value-objects/email.vo';

export interface ContactRepositoryInterface {
  save(contact: Contact): Promise<void>;
  findById(id: ContactId): Promise<Contact | null>;
  findByEmail(email: Email): Promise<Contact | null>;
  findAll(pagination: {
    offset: number;
    limit: number;
  }): Promise<{
    contacts: Contact[];
    total: number;
  }>;
  delete(id: ContactId): Promise<void>;
  existsByEmail(email: Email): Promise<boolean>;
}
```

## Invariants and Business Rules

### Contact Invariants

1. **Email Uniqueness**: No two contacts can have the same email
2. **Required Fields**: Contact must have email and name
3. **Status Transitions**: Blocked contacts cannot be updated
4. **Email Format**: Must be valid email format
5. **Name Format**: Names must contain only letters, spaces, hyphens, and apostrophes

### Value Object Invariants

1. **Email**: Valid format, max 254 characters, normalized to lowercase
2. **Phone**: 10-15 digits, valid country code
3. **Name**: Required first and last name, max 50 characters each
4. **ContactId**: Valid UUID v4 format

## How to Extend

### Adding New Value Objects

1. Create value object class with validation
2. Make it immutable
3. Implement `equals()` method
4. Add factory method with validation
5. Use Result pattern for error handling

### Adding New Domain Events

1. Implement `DomainEvent` interface
2. Add `toPrimitives()` method
3. Include relevant data and timestamp
4. Emit from aggregate root when business events occur

### Adding New Business Rules

1. Add validation to entity methods
2. Create domain services for complex rules
3. Use Result pattern for error handling
4. Write unit tests for all rules

## Testing Domain Models

### Value Object Tests

```typescript
describe('Email', () => {
  it('should create valid email', () => {
    const result = Email.create('user@example.com');
    
    expect(result.isSuccess).toBe(true);
    expect(result.getValue().toString()).toBe('user@example.com');
  });

  it('should reject invalid email format', () => {
    const result = Email.create('invalid-email');
    
    expect(result.isFailure).toBe(true);
    expect(result.getError().message).toBe('Invalid email format');
  });
});
```

### Entity Tests

```typescript
describe('Contact', () => {
  it('should create contact with valid data', () => {
    const email = Email.create('test@example.com').getValue();
    const name = PersonName.create('John', 'Doe').getValue();
    
    const result = Contact.create({ email, name });
    
    expect(result.isSuccess).toBe(true);
    expect(result.getValue().email).toBe(email);
  });

  it('should update email and emit event', () => {
    const contact = createValidContact();
    const newEmail = Email.create('new@example.com').getValue();
    
    const result = contact.updateEmail(newEmail);
    
    expect(result.isSuccess).toBe(true);
    expect(contact.getUncommittedEvents()).toHaveLength(1);
  });
});
```

## Glossary

- **Aggregate**: Cluster of domain objects treated as a single unit for data changes
- **Entity**: Object with identity that may change over time
- **Value Object**: Immutable object defined by its attributes
- **Domain Event**: Something important that happened in the domain
- **Domain Service**: Business logic that doesn't naturally fit in entities
- **Invariant**: Business rule that must always be true
- **Repository**: Interface for accessing aggregates from persistence