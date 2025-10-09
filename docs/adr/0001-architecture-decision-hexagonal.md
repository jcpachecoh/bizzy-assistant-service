# ADR-0001: Adopt Hexagonal Architecture for NestJS Application

## Status
Accepted

## Context

The Bizzy Assistant Service is a new microservice that needs to handle complex business logic around contact management, user interactions, and external integrations. We need to choose an architectural pattern that will:

1. **Maintain clean separation of concerns** between business logic and infrastructure
2. **Enable independent testing** of business logic without external dependencies
3. **Allow flexible infrastructure choices** without impacting core business rules
4. **Support multiple interfaces** (REST API, GraphQL, potential CLI tools)
5. **Facilitate team collaboration** with clear boundaries and contracts
6. **Enable evolution** of the system as requirements change

We evaluated several architectural approaches for organizing the codebase and managing dependencies between different layers of the application.

## Decision

We will adopt **Hexagonal Architecture** (also known as Ports and Adapters) as the primary architectural pattern for the Bizzy Assistant Service.

### Key Implementation Decisions:

1. **Core Domain**: Business entities, value objects, and domain services will be completely independent of external frameworks
2. **Application Layer**: Use cases will orchestrate domain operations and define input/output ports
3. **Adapter Layer**: Separate adapters for different concerns (HTTP, database, external services)
4. **Dependency Inversion**: All dependencies point inward toward the domain
5. **NestJS Integration**: Use NestJS dependency injection and decorators only in the adapter layer

### Folder Structure:
```
src/
├── domain/                 # Core business logic
│   ├── entities/          # Domain entities
│   ├── value-objects/     # Value objects
│   ├── services/          # Domain services
│   └── events/            # Domain events
├── application/           # Use cases and ports
│   ├── use-cases/         # Application use cases
│   ├── ports/             # Input/output port interfaces
│   └── dtos/              # Data transfer objects
├── infrastructure/        # External adapters
│   ├── controllers/       # HTTP controllers (inbound)
│   ├── repositories/      # Database adapters (outbound)
│   ├── services/          # External service adapters
│   └── config/            # Configuration
└── shared/                # Cross-cutting concerns
    ├── kernel/            # Base classes and interfaces
    ├── errors/            # Error types
    └── utils/             # Utilities
```

## Consequences

### Positive

- **Clean Separation**: Business logic is completely isolated from infrastructure concerns, making it easier to understand and maintain
- **Testability**: Domain and application layers can be tested independently without external dependencies (databases, HTTP, etc.)
- **Flexibility**: Can easily swap infrastructure components (different databases, message queues, etc.) without changing business logic
- **Multiple Interfaces**: Can easily add new interfaces (GraphQL, gRPC, CLI) without modifying core logic
- **Team Productivity**: Clear boundaries enable parallel development and reduce merge conflicts
- **Technology Independence**: Core business logic doesn't depend on NestJS, making it portable
- **Explicit Contracts**: Ports define clear interfaces between layers, improving documentation and understanding
- **Evolutionary Architecture**: Easy to refactor and extend as requirements evolve

### Negative

- **Initial Complexity**: More complex folder structure and additional abstraction layers
- **Learning Curve**: Team needs to understand hexagonal architecture principles and dependency inversion
- **Boilerplate Code**: More interfaces and adapter classes compared to simpler architectures
- **Potential Over-Engineering**: Risk of creating unnecessary abstractions for simple CRUD operations
- **Performance Overhead**: Additional abstraction layers may introduce minimal performance overhead
- **Debugging Complexity**: More layers to navigate when debugging issues

### Neutral

- **Code Volume**: More files and classes, but each with focused responsibilities
- **Development Speed**: Initial development may be slower, but maintenance becomes faster
- **Testing Strategy**: Requires different testing approaches for different layers

## Alternatives Considered

### 1. Layered Architecture (Traditional N-Tier)
```
src/
├── controllers/
├── services/
├── repositories/
└── models/
```

**Rejected because:**
- Business logic tends to leak into service layer mixed with infrastructure concerns
- Difficult to test business logic independently
- Tight coupling between layers makes changes risky
- Database entities often become domain models, violating separation of concerns

### 2. Feature-Based Architecture
```
src/
├── contacts/
│   ├── controller.ts
│   ├── service.ts
│   ├── repository.ts
│   └── entity.ts
├── users/
└── notifications/
```

**Rejected because:**
- Still suffers from tight coupling between technical layers
- Business logic scattered across feature modules
- Difficult to maintain consistent domain boundaries
- Cross-cutting concerns become duplicated

### 3. CQRS + Event Sourcing
```
src/
├── commands/
├── queries/
├── events/
├── aggregates/
└── projections/
```

**Rejected because:**
- Too complex for current requirements (no complex business workflows)
- Event sourcing adds significant operational complexity
- Current domain doesn't benefit from event replay capabilities
- Team lacks experience with event sourcing patterns

### 4. Modular Monolith
```
src/
├── contact-management/
├── user-management/
├── notification-service/
└── shared-kernel/
```

**Considered but not chosen because:**
- Good for larger applications with multiple bounded contexts
- Current scope is focused enough for single bounded context
- May be considered for future evolution
- Hexagonal architecture doesn't prevent future modularization

### 5. Clean Architecture (Uncle Bob)
Very similar to Hexagonal Architecture but with specific layer naming:
```
src/
├── entities/
├── use-cases/
├── interface-adapters/
└── frameworks-and-drivers/
```

**Not chosen because:**
- Very similar benefits to Hexagonal Architecture
- Hexagonal Architecture is more flexible in terms of layer organization
- Team more familiar with ports and adapters terminology
- Better alignment with NestJS module system

## Implementation Guidelines

### Dependency Rules
1. **Domain layer** has no dependencies on external frameworks
2. **Application layer** depends only on domain layer
3. **Infrastructure layer** can depend on application and domain layers
4. **Shared layer** provides utilities used across all layers

### Port Definitions
```typescript
// Input ports (driven by external actors)
export interface CreateContactUseCase {
  execute(input: CreateContactInput): Promise<CreateContactOutput>;
}

// Output ports (drive external systems)
export interface ContactRepository {
  save(contact: Contact): Promise<void>;
  findById(id: ContactId): Promise<Contact | null>;
}
```

### Adapter Implementation
```typescript
// Inbound adapter (HTTP controller)
@Controller('contacts')
export class ContactController {
  constructor(
    private readonly createContact: CreateContactUseCase
  ) {}
}

// Outbound adapter (Database repository)
@Injectable()
export class PrismaContactRepository implements ContactRepository {
  // Implementation details
}
```

### Testing Strategy
- **Domain**: Pure unit tests with no mocks
- **Application**: Unit tests with mocked outbound ports
- **Infrastructure**: Integration tests with real external systems

## Related

- [Domain Model Documentation](../domain-model.md)
- [Use Cases Documentation](../use-cases.md) 
- [Ports and Adapters Documentation](../ports-and-adapters.md)
- [Testing Strategy](../testing.md)

## Future Considerations

1. **Microservices Evolution**: If the service grows, hexagonal architecture makes it easier to extract bounded contexts into separate services
2. **Event-Driven Architecture**: Can easily add domain events and event handlers without changing core structure
3. **CQRS Integration**: Can introduce command/query separation if read/write patterns become complex
4. **GraphQL Addition**: Can add GraphQL adapters alongside REST without touching business logic

## Review History

- **2024-01-15**: Initial decision - Architecture team consensus
- **2024-01-15**: Approved by Tech Lead and Principal Engineer