# Use Cases

This document explains the application layer's use cases, input/output ports, DTOs, transactional boundaries, and idempotency patterns.

## Overview

Use cases represent application-specific business rules. They orchestrate the flow of data between the user interface and the domain model, and coordinate domain objects to achieve business goals.

## Use Case Architecture

```mermaid
flowchart TD
    C[Controller/Resolver] -->|Input DTO| UC[Use Case]
    UC -->|Domain Operations| D[Domain Model]
    UC -->|Query/Command| R[Repository Port]
    UC -->|Notification| N[Notification Port]
    UC -->|Events| E[Event Bus Port]
    UC -->|Output DTO| C
    
    subgraph "Application Layer"
        UC
        R
        N
        E
    end
    
    subgraph "Domain Layer"
        D
    end
```

## Base Use Case Pattern

All use cases implement a common interface for consistency:

```typescript
// src/shared/kernel/use-case.ts
export abstract class UseCase<TInput, TOutput> {
  abstract execute(input: TInput): Promise<Result<TOutput>>;
}

export abstract class UseCaseWithoutInput<TOutput> {
  abstract execute(): Promise<Result<TOutput>>;
}
```

## Contact Use Cases

### Create Contact Use Case

```typescript
// src/application/contacts/use-cases/create-contact/create-contact.use-case.ts
import { Injectable } from '@nestjs/common';
import { UseCase } from '../../../../shared/kernel/use-case';
import { Result } from '../../../../shared/kernel/result';
import { Contact } from '../../../../domain/contacts/entities/contact.entity';
import { Email } from '../../../../domain/contacts/value-objects/email.vo';
import { PersonName } from '../../../../domain/contacts/value-objects/person-name.vo';
import { PhoneNumber } from '../../../../domain/contacts/value-objects/phone-number.vo';
import { ContactRepositoryPort } from '../ports/output/contact-repository.port';
import { NotificationPort } from '../ports/output/notification.port';
import { EventBusPort } from '../ports/output/event-bus.port';
import { CreateContactInputDto } from './create-contact.input.dto';
import { CreateContactOutputDto } from './create-contact.output.dto';

@Injectable()
export class CreateContactUseCase implements UseCase<CreateContactInputDto, CreateContactOutputDto> {
  constructor(
    private readonly contactRepository: ContactRepositoryPort,
    private readonly notificationService: NotificationPort,
    private readonly eventBus: EventBusPort
  ) {}

  async execute(input: CreateContactInputDto): Promise<Result<CreateContactOutputDto>> {
    try {
      // 1. Create value objects
      const emailResult = Email.create(input.email);
      if (emailResult.isFailure) {
        return Result.failure(emailResult.getError());
      }

      const nameResult = PersonName.create(input.firstName, input.lastName);
      if (nameResult.isFailure) {
        return Result.failure(nameResult.getError());
      }

      let phone: PhoneNumber | undefined;
      if (input.phone) {
        const phoneResult = PhoneNumber.create(input.phone, input.countryCode);
        if (phoneResult.isFailure) {
          return Result.failure(phoneResult.getError());
        }
        phone = phoneResult.getValue();
      }

      // 2. Check business rules
      const email = emailResult.getValue();
      const emailExists = await this.contactRepository.existsByEmail(email);
      if (emailExists) {
        return Result.failure(new Error('Contact with this email already exists'));
      }

      // 3. Create domain entity
      const contactResult = Contact.create({
        email,
        name: nameResult.getValue(),
        phone,
      });

      if (contactResult.isFailure) {
        return Result.failure(contactResult.getError());
      }

      const contact = contactResult.getValue();

      // 4. Persist the contact (transactional boundary)
      await this.contactRepository.save(contact);

      // 5. Publish domain events
      const events = contact.getUncommittedEvents();
      await this.eventBus.publishAll(events);
      contact.markEventsAsCommitted();

      // 6. Send welcome notification (fire and forget)
      this.notificationService
        .sendWelcomeEmail(email, nameResult.getValue())
        .catch(error => {
          // Log error but don't fail the use case
          console.error('Failed to send welcome email:', error);
        });

      // 7. Return output DTO
      return Result.success(
        CreateContactOutputDto.fromDomain(contact)
      );

    } catch (error) {
      return Result.failure(
        new Error(`Failed to create contact: ${error.message}`)
      );
    }
  }
}
```

#### Input DTO

```typescript
// src/application/contacts/use-cases/create-contact/create-contact.input.dto.ts
import { IsEmail, IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';

export class CreateContactInputDto {
  @IsEmail()
  @IsNotEmpty()
  readonly email: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  readonly firstName: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  readonly lastName: string;

  @IsOptional()
  @IsString()
  readonly phone?: string;

  @IsOptional()
  @IsString()
  readonly countryCode?: string = '+1';

  @IsOptional()
  @IsString()
  readonly company?: string;

  @IsOptional()
  @IsString()
  readonly jobTitle?: string;
}
```

#### Output DTO

```typescript
// src/application/contacts/use-cases/create-contact/create-contact.output.dto.ts
import { Contact } from '../../../../domain/contacts/entities/contact.entity';

export class CreateContactOutputDto {
  readonly id: string;
  readonly email: string;
  readonly firstName: string;
  readonly lastName: string;
  readonly phone?: string;
  readonly status: string;
  readonly createdAt: Date;

  private constructor(props: CreateContactOutputDto) {
    Object.assign(this, props);
  }

  static fromDomain(contact: Contact): CreateContactOutputDto {
    return new CreateContactOutputDto({
      id: contact.id.toString(),
      email: contact.email.toString(),
      firstName: contact.name.first,
      lastName: contact.name.last,
      phone: contact.phone?.toString(),
      status: contact.status,
      createdAt: contact.props.createdAt,
    });
  }
}
```

### Update Contact Use Case

```typescript
// src/application/contacts/use-cases/update-contact/update-contact.use-case.ts
import { Injectable } from '@nestjs/common';
import { UseCase } from '../../../../shared/kernel/use-case';
import { Result } from '../../../../shared/kernel/result';
import { ContactId } from '../../../../domain/contacts/value-objects/contact-id.vo';
import { Email } from '../../../../domain/contacts/value-objects/email.vo';
import { PhoneNumber } from '../../../../domain/contacts/value-objects/phone-number.vo';
import { ContactRepositoryPort } from '../ports/output/contact-repository.port';
import { EventBusPort } from '../ports/output/event-bus.port';
import { UpdateContactInputDto } from './update-contact.input.dto';
import { UpdateContactOutputDto } from './update-contact.output.dto';

@Injectable()
export class UpdateContactUseCase implements UseCase<UpdateContactInputDto, UpdateContactOutputDto> {
  constructor(
    private readonly contactRepository: ContactRepositoryPort,
    private readonly eventBus: EventBusPort
  ) {}

  async execute(input: UpdateContactInputDto): Promise<Result<UpdateContactOutputDto>> {
    try {
      // 1. Parse contact ID
      const contactIdResult = ContactId.create(input.contactId);
      if (contactIdResult.isFailure) {
        return Result.failure(contactIdResult.getError());
      }

      // 2. Find existing contact
      const contact = await this.contactRepository.findById(contactIdResult.getValue());
      if (!contact) {
        return Result.failure(new Error('Contact not found'));
      }

      // 3. Update email if provided
      if (input.email) {
        const emailResult = Email.create(input.email);
        if (emailResult.isFailure) {
          return Result.failure(emailResult.getError());
        }

        // Check if email is already taken by another contact
        const existingContact = await this.contactRepository.findByEmail(emailResult.getValue());
        if (existingContact && !existingContact.id.equals(contact.id)) {
          return Result.failure(new Error('Email already taken by another contact'));
        }

        const updateEmailResult = contact.updateEmail(emailResult.getValue());
        if (updateEmailResult.isFailure) {
          return Result.failure(updateEmailResult.getError());
        }
      }

      // 4. Update phone if provided
      if (input.phone) {
        const phoneResult = PhoneNumber.create(input.phone, input.countryCode);
        if (phoneResult.isFailure) {
          return Result.failure(phoneResult.getError());
        }

        const updatePhoneResult = contact.updatePhone(phoneResult.getValue());
        if (updatePhoneResult.isFailure) {
          return Result.failure(updatePhoneResult.getError());
        }
      }

      // 5. Save changes (transactional boundary)
      await this.contactRepository.save(contact);

      // 6. Publish domain events
      const events = contact.getUncommittedEvents();
      await this.eventBus.publishAll(events);
      contact.markEventsAsCommitted();

      // 7. Return updated contact
      return Result.success(
        UpdateContactOutputDto.fromDomain(contact)
      );

    } catch (error) {
      return Result.failure(
        new Error(`Failed to update contact: ${error.message}`)
      );
    }
  }
}
```

#### Input DTO

```typescript
// src/application/contacts/use-cases/update-contact/update-contact.input.dto.ts
import { IsEmail, IsOptional, IsString, IsUUID } from 'class-validator';

export class UpdateContactInputDto {
  @IsUUID()
  readonly contactId: string;

  @IsOptional()
  @IsEmail()
  readonly email?: string;

  @IsOptional()
  @IsString()
  readonly phone?: string;

  @IsOptional()
  @IsString()
  readonly countryCode?: string;

  // Idempotency support
  @IsOptional()
  @IsString()
  readonly idempotencyKey?: string;
}
```

#### Output DTO

```typescript
// src/application/contacts/use-cases/update-contact/update-contact.output.dto.ts
import { Contact } from '../../../../domain/contacts/entities/contact.entity';

export class UpdateContactOutputDto {
  readonly id: string;
  readonly email: string;
  readonly firstName: string;
  readonly lastName: string;
  readonly phone?: string;
  readonly status: string;
  readonly updatedAt: Date;

  private constructor(props: UpdateContactOutputDto) {
    Object.assign(this, props);
  }

  static fromDomain(contact: Contact): UpdateContactOutputDto {
    return new UpdateContactOutputDto({
      id: contact.id.toString(),
      email: contact.email.toString(),
      firstName: contact.name.first,
      lastName: contact.name.last,
      phone: contact.phone?.toString(),
      status: contact.status,
      updatedAt: contact.props.updatedAt,
    });
  }
}
```

### List Contacts Use Case

```typescript
// src/application/contacts/use-cases/list-contacts/list-contacts.use-case.ts
import { Injectable } from '@nestjs/common';
import { UseCase } from '../../../../shared/kernel/use-case';
import { Result } from '../../../../shared/kernel/result';
import { ContactRepositoryPort } from '../ports/output/contact-repository.port';
import { ListContactsInputDto } from './list-contacts.input.dto';
import { ListContactsOutputDto } from './list-contacts.output.dto';

@Injectable()
export class ListContactsUseCase implements UseCase<ListContactsInputDto, ListContactsOutputDto> {
  constructor(private readonly contactRepository: ContactRepositoryPort) {}

  async execute(input: ListContactsInputDto): Promise<Result<ListContactsOutputDto>> {
    try {
      // 1. Validate pagination parameters
      const limit = Math.min(input.limit || 20, 100); // Max 100 items
      const offset = Math.max(input.offset || 0, 0);

      // 2. Query contacts
      const result = await this.contactRepository.findAll({
        limit,
        offset,
      });

      // 3. Build response
      const contacts = result.contacts.map(contact => ({
        id: contact.id.toString(),
        email: contact.email.toString(),
        firstName: contact.name.first,
        lastName: contact.name.last,
        phone: contact.phone?.toString(),
        status: contact.status,
        createdAt: contact.props.createdAt,
      }));

      const totalPages = Math.ceil(result.total / limit);
      const currentPage = Math.floor(offset / limit) + 1;

      return Result.success(
        new ListContactsOutputDto({
          contacts,
          pagination: {
            currentPage,
            totalPages,
            totalItems: result.total,
            itemsPerPage: limit,
            hasNext: currentPage < totalPages,
            hasPrevious: currentPage > 1,
          },
        })
      );

    } catch (error) {
      return Result.failure(
        new Error(`Failed to list contacts: ${error.message}`)
      );
    }
  }
}
```

## Input and Output Ports

### Input Ports (Driving Adapters)

Input ports define how external actors interact with the application:

```typescript
// src/application/contacts/ports/input/contact-management.port.ts
import { Result } from '../../../../shared/kernel/result';
import { CreateContactInputDto, CreateContactOutputDto } from '../use-cases/create-contact';
import { UpdateContactInputDto, UpdateContactOutputDto } from '../use-cases/update-contact';
import { ListContactsInputDto, ListContactsOutputDto } from '../use-cases/list-contacts';

export interface ContactManagementPort {
  createContact(input: CreateContactInputDto): Promise<Result<CreateContactOutputDto>>;
  updateContact(input: UpdateContactInputDto): Promise<Result<UpdateContactOutputDto>>;
  listContacts(input: ListContactsInputDto): Promise<Result<ListContactsOutputDto>>;
  getContact(contactId: string): Promise<Result<ContactOutputDto>>;
  deleteContact(contactId: string): Promise<Result<void>>;
}
```

### Output Ports (Driven Adapters)

Output ports define what the application needs from external services:

#### Repository Port

```typescript
// src/application/contacts/ports/output/contact-repository.port.ts
import { Contact } from '../../../../domain/contacts/entities/contact.entity';
import { ContactId } from '../../../../domain/contacts/value-objects/contact-id.vo';
import { Email } from '../../../../domain/contacts/value-objects/email.vo';

export interface ContactRepositoryPort {
  save(contact: Contact): Promise<void>;
  findById(id: ContactId): Promise<Contact | null>;
  findByEmail(email: Email): Promise<Contact | null>;
  findAll(pagination: PaginationInput): Promise<PaginationResult<Contact>>;
  delete(id: ContactId): Promise<void>;
  existsByEmail(email: Email): Promise<boolean>;
}

export interface PaginationInput {
  offset: number;
  limit: number;
  orderBy?: string;
  orderDirection?: 'ASC' | 'DESC';
}

export interface PaginationResult<T> {
  items: T[];
  total: number;
}
```

#### Notification Port

```typescript
// src/application/contacts/ports/output/notification.port.ts
import { Email } from '../../../../domain/contacts/value-objects/email.vo';
import { PersonName } from '../../../../domain/contacts/value-objects/person-name.vo';

export interface NotificationPort {
  sendWelcomeEmail(email: Email, name: PersonName): Promise<void>;
  sendContactUpdatedNotification(email: Email, changes: Record<string, any>): Promise<void>;
  sendPasswordResetEmail(email: Email, resetToken: string): Promise<void>;
}
```

#### Event Bus Port

```typescript
// src/application/contacts/ports/output/event-bus.port.ts
import { DomainEvent } from '../../../../shared/kernel/domain-event';

export interface EventBusPort {
  publish(event: DomainEvent): Promise<void>;
  publishAll(events: DomainEvent[]): Promise<void>;
  subscribe<T extends DomainEvent>(
    eventName: string,
    handler: (event: T) => Promise<void>
  ): void;
}
```

## Transactional Boundaries

### Transaction Management

Use cases define transactional boundaries where consistency is required:

```typescript
// Example: Transactional use case with rollback
export class CreateContactWithPreferencesUseCase {
  async execute(input: CreateContactWithPreferencesInputDto): Promise<Result<ContactOutputDto>> {
    // Start transaction
    const transaction = await this.transactionManager.begin();
    
    try {
      // 1. Create contact
      const contact = await this.createContact(input.contactData);
      
      // 2. Create preferences
      await this.createPreferences(contact.id, input.preferences);
      
      // 3. Send welcome email
      await this.sendWelcomeEmail(contact.email);
      
      // 4. Commit transaction
      await transaction.commit();
      
      return Result.success(ContactOutputDto.fromDomain(contact));
      
    } catch (error) {
      // Rollback on any error
      await transaction.rollback();
      return Result.failure(error);
    }
  }
}
```

### Event Consistency

Ensure domain events are published only after successful persistence:

```typescript
export abstract class TransactionalUseCase<TInput, TOutput> extends UseCase<TInput, TOutput> {
  protected async executeInTransaction(
    operation: () => Promise<Result<TOutput>>
  ): Promise<Result<TOutput>> {
    const transaction = await this.transactionManager.begin();
    
    try {
      const result = await operation();
      
      if (result.isFailure) {
        await transaction.rollback();
        return result;
      }
      
      await transaction.commit();
      
      // Publish events only after successful commit
      await this.publishPendingEvents();
      
      return result;
      
    } catch (error) {
      await transaction.rollback();
      throw error;
    }
  }
}
```

## Idempotency Patterns

### Idempotency Key Support

```typescript
// src/application/contacts/use-cases/idempotent-create-contact.use-case.ts
export class IdempotentCreateContactUseCase {
  constructor(
    private readonly createContactUseCase: CreateContactUseCase,
    private readonly idempotencyService: IdempotencyPort
  ) {}

  async execute(input: CreateContactInputDto): Promise<Result<CreateContactOutputDto>> {
    if (!input.idempotencyKey) {
      // No idempotency key, execute normally
      return this.createContactUseCase.execute(input);
    }

    // Check if this operation was already performed
    const existingResult = await this.idempotencyService.get(
      input.idempotencyKey,
      'create-contact'
    );

    if (existingResult) {
      // Return cached result
      return Result.success(existingResult);
    }

    // Execute operation
    const result = await this.createContactUseCase.execute(input);

    if (result.isSuccess) {
      // Cache successful result
      await this.idempotencyService.store(
        input.idempotencyKey,
        'create-contact',
        result.getValue(),
        { ttl: 24 * 60 * 60 } // 24 hours
      );
    }

    return result;
  }
}
```

### Idempotency Port

```typescript
// src/application/shared/ports/output/idempotency.port.ts
export interface IdempotencyPort {
  get<T>(key: string, operation: string): Promise<T | null>;
  store<T>(
    key: string, 
    operation: string, 
    result: T, 
    options?: { ttl?: number }
  ): Promise<void>;
  delete(key: string, operation: string): Promise<void>;
}
```

## Error Handling in Use Cases

### Standardized Error Responses

```typescript
// src/application/shared/errors/application.error.ts
export abstract class ApplicationError extends Error {
  abstract readonly code: string;
  abstract readonly statusCode: number;
}

export class ContactNotFoundError extends ApplicationError {
  readonly code = 'CONTACT_NOT_FOUND';
  readonly statusCode = 404;
  
  constructor(contactId: string) {
    super(`Contact with ID ${contactId} not found`);
  }
}

export class DuplicateEmailError extends ApplicationError {
  readonly code = 'DUPLICATE_EMAIL';
  readonly statusCode = 409;
  
  constructor(email: string) {
    super(`Contact with email ${email} already exists`);
  }
}
```

### Use Case Error Handling

```typescript
export class CreateContactUseCase {
  async execute(input: CreateContactInputDto): Promise<Result<CreateContactOutputDto>> {
    try {
      // ... use case logic
    } catch (error) {
      // Map infrastructure errors to application errors
      if (error.code === 'UNIQUE_CONSTRAINT_VIOLATION') {
        return Result.failure(new DuplicateEmailError(input.email));
      }
      
      // Generic error handling
      return Result.failure(
        new Error(`Failed to create contact: ${error.message}`)
      );
    }
  }
}
```

## Testing Use Cases

### Unit Testing with Mocks

```typescript
// src/application/contacts/use-cases/create-contact/create-contact.use-case.spec.ts
describe('CreateContactUseCase', () => {
  let useCase: CreateContactUseCase;
  let mockRepository: jest.Mocked<ContactRepositoryPort>;
  let mockEventBus: jest.Mocked<EventBusPort>;
  let mockNotification: jest.Mocked<NotificationPort>;

  beforeEach(() => {
    mockRepository = {
      save: jest.fn(),
      existsByEmail: jest.fn(),
    } as any;

    mockEventBus = {
      publishAll: jest.fn(),
    } as any;

    mockNotification = {
      sendWelcomeEmail: jest.fn(),
    } as any;

    useCase = new CreateContactUseCase(
      mockRepository,
      mockNotification,
      mockEventBus
    );
  });

  it('should create contact successfully', async () => {
    // Arrange
    mockRepository.existsByEmail.mockResolvedValue(false);
    mockRepository.save.mockResolvedValue();
    mockEventBus.publishAll.mockResolvedValue();

    const input: CreateContactInputDto = {
      email: 'test@example.com',
      firstName: 'John',
      lastName: 'Doe',
    };

    // Act
    const result = await useCase.execute(input);

    // Assert
    expect(result.isSuccess).toBe(true);
    expect(mockRepository.save).toHaveBeenCalledTimes(1);
    expect(mockEventBus.publishAll).toHaveBeenCalledTimes(1);
  });

  it('should fail when email already exists', async () => {
    // Arrange
    mockRepository.existsByEmail.mockResolvedValue(true);

    const input: CreateContactInputDto = {
      email: 'existing@example.com',
      firstName: 'John',
      lastName: 'Doe',
    };

    // Act
    const result = await useCase.execute(input);

    // Assert
    expect(result.isFailure).toBe(true);
    expect(result.getError().message).toContain('already exists');
    expect(mockRepository.save).not.toHaveBeenCalled();
  });
});
```

## How to Extend

### Adding a New Use Case

1. Create use case folder in `src/application/{domain}/use-cases/`
2. Define input and output DTOs with validation
3. Implement use case class extending `UseCase<TInput, TOutput>`
4. Add required ports to constructor
5. Write comprehensive unit tests
6. Register in NestJS module

### Adding New Ports

1. Define port interface in `src/application/ports/`
2. Include in use case constructor
3. Implement adapter in infrastructure layer
4. Register in dependency injection container

### Error Handling Patterns

1. Create specific error classes for business scenarios
2. Use Result pattern for error propagation
3. Map infrastructure errors to application errors
4. Provide meaningful error messages and codes

## Glossary

- **Use Case**: Application-specific business rule or workflow
- **Port**: Interface defining communication with external components
- **DTO**: Data Transfer Object for crossing architectural boundaries
- **Idempotency**: Property ensuring operation can be applied multiple times safely
- **Transaction**: Unit of work that either succeeds completely or fails completely
- **Input Port**: Interface for driving adapters (controllers, resolvers)
- **Output Port**: Interface for driven adapters (repositories, external services)