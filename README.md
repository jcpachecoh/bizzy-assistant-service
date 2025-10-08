# Bizzy Assistant Service

A NestJS microservice implementing Hexagonal Architecture (Ports & Adapters) with Domain-Driven Design tactical patterns.

## 🎯 Overview

This service demonstrates a clean, maintainable architecture for complex business applications:

- **Hexagonal Architecture**: Clear separation between business logic and external concerns
- **DDD Tactical Patterns**: Aggregates, entities, value objects, and domain events
- **Type Safety**: Full TypeScript coverage with strict mode
- **Observability**: OpenTelemetry integration for metrics, traces, and logs
- **Testing**: Comprehensive test suite with unit, integration, and e2e tests

## 🚀 Quick Start

### Prerequisites

- Node.js 18+ and npm
- Docker & Docker Compose
- PostgreSQL (or use Docker)
- Redis (or use Docker)

### Setup

```bash
# Clone and install
git clone <repository-url>
cd bizzy-assistant-service
npm install

# Copy environment variables
cp .env.example .env

# Start dependencies
docker-compose up -d postgres redis

# Run migrations
npx prisma migrate dev

# Start development server
npm run start:dev
```

### Available Scripts

| Command | Description |
|---------|-------------|
| `npm run start:dev` | Start development server with hot reload |
| `npm run build` | Build for production |
| `npm run start:prod` | Start production server |
| `npm run test` | Run unit tests |
| `npm run test:e2e` | Run end-to-end tests |
| `npm run test:cov` | Run tests with coverage |
| `npm run lint` | Lint code |
| `npm run format` | Format code with Prettier |
| `npm run db:migrate` | Run database migrations |
| `npm run db:seed` | Seed database with test data |

## 📁 Project Structure

```
src/
├── domain/                    # Domain layer (business logic)
│   └── contacts/
│       ├── entities/          # Domain entities
│       ├── value-objects/     # Value objects
│       ├── events/            # Domain events
│       ├── services/          # Domain services
│       └── repositories/      # Repository interfaces
├── application/               # Application layer (use cases)
│   └── contacts/
│       ├── use-cases/         # Application use cases
│       ├── ports/             # Input/output ports
│       └── dtos/              # Data transfer objects
├── infrastructure/            # Infrastructure layer
│   ├── persistence/           # Database implementations
│   ├── messaging/             # Event bus implementations
│   ├── cache/                 # Cache implementations
│   └── http/                  # HTTP infrastructure
├── adapters/                  # Adapters layer
│   ├── in/
│   │   ├── http/              # REST controllers
│   │   └── graphql/           # GraphQL resolvers (optional)
│   └── out/
│       ├── db/                # Database adapters
│       ├── cache/             # Cache adapters
│       └── queue/             # Queue adapters
└── shared/                    # Shared concerns
    ├── config/                # Configuration
    ├── utils/                 # Utilities
    └── kernel/                # Base abstractions
```

## 🏗️ Architecture

This service follows **Hexagonal Architecture** principles:

- **Domain Layer**: Pure business logic with no external dependencies
- **Application Layer**: Orchestrates domain objects and external services
- **Adapters Layer**: Implements external interfaces (HTTP, DB, Cache, etc.)
- **Infrastructure Layer**: Framework-specific implementations

### Dependency Rules

1. **Domain** depends on nothing
2. **Application** depends only on Domain and Application ports
3. **Adapters** depend on Application/Domain ports
4. **Infrastructure** provides implementations for ports

## 📋 Sample API Endpoints

### Contacts

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/v1/contacts` | Create new contact |
| GET | `/api/v1/contacts` | List contacts with pagination |
| GET | `/api/v1/contacts/:id` | Get contact by ID |
| PUT | `/api/v1/contacts/:id` | Update existing contact |
| DELETE | `/api/v1/contacts/:id` | Delete contact |

### Health

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/health` | Health check |
| GET | `/health/ready` | Readiness probe |
| GET | `/health/live` | Liveness probe |

## 🔧 Configuration

Key environment variables:

```env
# Application
NODE_ENV=development
PORT=3000
APP_NAME=bizzy-assistant-service

# Database
DATABASE_URL=postgresql://user:pass@localhost:5432/bizzy

# Redis
REDIS_HOST=localhost
REDIS_PORT=6379

# Observability
OTEL_SERVICE_NAME=bizzy-assistant-service
OTEL_EXPORTER_OTLP_ENDPOINT=http://localhost:4317
```

## 📚 Documentation

- [**Architecture**](./docs/architecture.md) - Hexagonal architecture overview
- [**Domain Model**](./docs/domain-model.md) - Aggregates, entities, and value objects
- [**Use Cases**](./docs/use-cases.md) - Application services and ports
- [**Ports & Adapters**](./docs/ports-and-adapters.md) - Interface implementations
- [**Error Handling**](./docs/error-handling-logging.md) - Error management and logging
- [**Testing**](./docs/testing.md) - Testing strategies and examples
- [**Observability**](./docs/observability.md) - Metrics, traces, and logs
- [**Security**](./docs/security.md) - Security considerations
- [**Contributing**](./docs/contributing.md) - Development guidelines

## 🤝 Contributing

1. Read [Contributing Guidelines](./docs/contributing.md)
2. Follow [Conventional Commits](https://conventionalcommits.org/)
3. Ensure tests pass: `npm test`
4. Follow code review checklist

## 📜 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## 🔍 Key Features

- ✅ **Clean Architecture**: Hexagonal design with clear boundaries
- ✅ **Type Safety**: Full TypeScript with strict mode
- ✅ **Validation**: Request/response validation with class-validator
- ✅ **Logging**: Structured logging with Pino
- ✅ **Observability**: OpenTelemetry metrics and tracing
- ✅ **Caching**: Redis integration with cache abstraction
- ✅ **Queuing**: BullMQ for background job processing
- ✅ **Testing**: Unit, integration, and e2e tests
- ✅ **API Documentation**: OpenAPI/Swagger integration
- ✅ **Error Handling**: Centralized error management
- ✅ **Security**: Input validation and secure defaults

## 🎖️ Examples

The codebase includes a complete **Contact** aggregate demonstrating:

- Domain modeling with entities and value objects
- Use cases: CreateContact, UpdateContact, ListContacts
- Repository pattern with Prisma implementation
- REST API with OpenAPI documentation
- Comprehensive test coverage

See the [documentation](./docs/) for detailed examples and patterns.