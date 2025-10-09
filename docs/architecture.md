# Architecture

This document outlines the Hexagonal Architecture (Ports & Adapters) implementation for the Bizzy Assistant Service.

## Overview

Hexagonal Architecture promotes separation of concerns by isolating the core business logic from external dependencies. This approach makes the system more testable, maintainable, and adaptable to change.

## System Architecture

```mermaid
flowchart LR
  U[User/Client] -->|HTTP/GraphQL| A[Inbound Adapter]
  A -->|Calls Input Port| APP[Application Layer - Use Cases]
  APP -->|Operates on| D[Domain Model]
  APP -->|Calls Output Ports| P[Outbound Ports]
  P -->|DB/Cache/Queue/3P| X[Outbound Adapters]
  
  subgraph "Adapters Layer"
    A
    X
  end
  
  subgraph "Application Layer"
    APP
    P
  end
  
  subgraph "Domain Layer"
    D
  end
```

## Architectural Layers

### 1. Domain Layer (`src/domain/`)

The core business logic containing:
- **Entities**: Objects with identity and lifecycle
- **Value Objects**: Immutable objects defined by their attributes
- **Aggregates**: Consistency boundaries for entities
- **Domain Events**: Important business occurrences
- **Domain Services**: Business operations that don't naturally fit in entities

**Example Structure:**
```
src/domain/contacts/
├── entities/
│   └── contact.entity.ts
├── value-objects/
│   ├── email.vo.ts
│   └── phone-number.vo.ts
├── events/
│   └── contact-created.event.ts
├── services/
│   └── contact-validation.service.ts
└── repositories/
    └── contact.repository.interface.ts
```

### 2. Application Layer (`src/application/`)

Orchestrates business operations:
- **Use Cases**: Application-specific business rules
- **Input Ports**: Interfaces for driving adapters
- **Output Ports**: Interfaces for driven adapters
- **DTOs**: Data transfer objects for boundaries

**Example Structure:**
```
src/application/contacts/
├── use-cases/
│   ├── create-contact.use-case.ts
│   ├── update-contact.use-case.ts
│   └── list-contacts.use-case.ts
├── ports/
│   ├── input/
│   │   └── contact-management.port.ts
│   └── output/
│       ├── contact-repository.port.ts
│       └── notification.port.ts
└── dtos/
    ├── create-contact.dto.ts
    └── contact-response.dto.ts
```

### 3. Adapters Layer (`src/adapters/`)

Implements the ports to connect with external systems:

#### Inbound Adapters (`src/adapters/in/`)
- **HTTP Controllers**: REST API endpoints
- **GraphQL Resolvers**: GraphQL query/mutation handlers
- **Event Handlers**: Message queue consumers

#### Outbound Adapters (`src/adapters/out/`)
- **Database Adapters**: Repository implementations
- **Cache Adapters**: Redis/memory cache implementations
- **Queue Adapters**: Message queue producers
- **External Service Adapters**: Third-party API clients

**Example Structure:**
```
src/adapters/
├── in/
│   ├── http/
│   │   └── contact.controller.ts
│   └── graphql/
│       └── contact.resolver.ts
└── out/
    ├── db/
    │   └── prisma-contact.repository.ts
    ├── cache/
    │   └── redis-cache.adapter.ts
    └── queue/
        └── bullmq-queue.adapter.ts
```

### 4. Infrastructure Layer (`src/infrastructure/`)

Framework-specific implementations and configurations:
- **Persistence**: Database connection and migrations
- **Messaging**: Event bus implementations
- **HTTP**: Framework-specific HTTP setup
- **Cache**: Cache connection and configuration

### 5. Shared Layer (`src/shared/`)

Cross-cutting concerns:
- **Configuration**: Environment and app config
- **Utilities**: Helper functions and utilities
- **Kernel**: Base abstractions (Result, Either, UseCase base classes)

## Dependency Rules

The architecture enforces strict dependency rules to maintain clean separation:

### ✅ Allowed Dependencies

1. **Domain Layer**: 
   - ❌ No external dependencies
   - ❌ No framework dependencies
   - ❌ No infrastructure concerns

2. **Application Layer**:
   - ✅ Can depend on Domain
   - ✅ Can depend on Application ports (interfaces)
   - ❌ Cannot depend on Adapters or Infrastructure

3. **Adapters Layer**:
   - ✅ Can depend on Application ports
   - ✅ Can depend on Domain (for DTOs and models)
   - ✅ Can depend on Infrastructure
   - ❌ Cannot depend on other Adapters

4. **Infrastructure Layer**:
   - ✅ Can depend on everything (framework layer)

### Dependency Inversion

- **High-level modules** (Domain, Application) don't depend on low-level modules (Adapters, Infrastructure)
- Both depend on **abstractions** (interfaces/ports)
- **Abstractions** don't depend on details
- **Details** depend on abstractions

## Folder-by-Layer Guide

### Domain-First Organization

Each domain aggregate gets its own folder with all related concepts:

```
src/domain/contacts/
├── entities/
│   ├── contact.entity.ts           # Contact aggregate root
│   └── contact-preference.entity.ts # Contact child entity
├── value-objects/
│   ├── email.vo.ts                 # Email value object
│   ├── phone-number.vo.ts          # Phone value object
│   └── address.vo.ts               # Address value object
├── events/
│   ├── contact-created.event.ts    # Domain event
│   └── contact-updated.event.ts
├── services/
│   └── contact-validation.service.ts # Domain service
└── repositories/
    └── contact.repository.interface.ts # Repository port
```

### Application Layer Organization

Use cases are organized by feature/aggregate:

```
src/application/contacts/
├── use-cases/
│   ├── create-contact/
│   │   ├── create-contact.use-case.ts
│   │   ├── create-contact.dto.ts
│   │   └── create-contact.spec.ts
│   ├── update-contact/
│   └── list-contacts/
├── ports/
│   ├── input/
│   │   └── contact-management.port.ts
│   └── output/
│       ├── contact-repository.port.ts
│       └── email-service.port.ts
└── dtos/
    ├── contact.dto.ts
    └── pagination.dto.ts
```

## Integration with NestJS

### Module Organization

```typescript
// contacts.module.ts
@Module({
  controllers: [ContactController], // Inbound adapters
  providers: [
    // Use cases
    CreateContactUseCase,
    UpdateContactUseCase,
    ListContactsUseCase,
    
    // Outbound adapter implementations
    {
      provide: ContactRepositoryPort,
      useClass: PrismaContactRepository,
    },
    {
      provide: EmailServicePort,
      useClass: SendGridEmailAdapter,
    },
  ],
})
export class ContactsModule {}
```

### Avoiding Framework Coupling

**❌ Don't do this in Domain:**
```typescript
// BAD: Domain entity with NestJS decorators
@Injectable()
export class Contact {
  constructor(@Inject('LOGGER') private logger: Logger) {}
}
```

**✅ Do this instead:**
```typescript
// GOOD: Pure domain entity
export class Contact {
  private constructor(
    private readonly props: ContactProps
  ) {}
  
  static create(props: CreateContactProps): Result<Contact> {
    // Pure business logic
  }
}
```

## Benefits

### Testability
- **Unit Tests**: Test domain logic in isolation
- **Integration Tests**: Test use cases with test doubles
- **Contract Tests**: Verify adapter implementations

### Maintainability
- **Single Responsibility**: Each layer has a clear purpose
- **Open/Closed**: Easy to extend with new adapters
- **Dependency Inversion**: Business logic independent of frameworks

### Flexibility
- **Database Agnostic**: Switch from Prisma to TypeORM easily
- **Framework Agnostic**: Core logic works with Express, Fastify, etc.
- **Cloud Agnostic**: Deploy to any cloud provider

## Common Patterns

### Result Pattern
```typescript
export class Result<T> {
  static success<T>(value: T): Result<T> { /* */ }
  static failure<T>(error: Error): Result<T> { /* */ }
}
```

### Port Implementation
```typescript
// Port (interface)
export interface ContactRepositoryPort {
  save(contact: Contact): Promise<void>;
  findById(id: ContactId): Promise<Contact | null>;
}

// Adapter (implementation)
@Injectable()
export class PrismaContactRepository implements ContactRepositoryPort {
  // Implementation using Prisma
}
```

### Use Case Pattern
```typescript
export abstract class UseCase<TInput, TOutput> {
  abstract execute(input: TInput): Promise<Result<TOutput>>;
}
```

## How to Extend

### Adding a New Use Case

1. Create use case in `src/application/{domain}/use-cases/`
2. Define input/output DTOs
3. Implement the use case logic
4. Add to module providers
5. Create inbound adapter (controller/resolver)

### Adding a New Adapter

1. Define port interface in `src/application/ports/output/`
2. Implement adapter in `src/adapters/out/`
3. Register in module providers
4. Configure in infrastructure layer

### Adding a New Domain

1. Create domain folder structure
2. Implement entities, value objects, events
3. Define repository interfaces
4. Create application use cases
5. Implement adapters
6. Create NestJS module

## Glossary

- **Port**: Interface that defines how to communicate with a component
- **Adapter**: Implementation of a port that handles external concerns
- **Aggregate**: Cluster of domain objects treated as a single unit
- **Use Case**: Application-specific business rule or workflow
- **Domain Event**: Something important that happened in the domain
- **Value Object**: Immutable object defined by its attributes
- **Entity**: Object with identity that may change over time