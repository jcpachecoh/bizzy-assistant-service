# Contributing

This document outlines the development workflow, standards, and processes for contributing to the Bizzy Assistant Service.

## Development Workflow

### Git Workflow

We follow the **Git Flow** branching strategy with the following branch types:

```mermaid
gitGraph
    commit id: "Initial"
    branch develop
    checkout develop
    commit id: "Setup"
    
    branch feature/user-management
    checkout feature/user-management
    commit id: "Add User entity"
    commit id: "Add User repository"
    commit id: "Add User use cases"
    
    checkout develop
    merge feature/user-management
    commit id: "Merge feature"
    
    branch release/v1.1.0
    checkout release/v1.1.0
    commit id: "Bump version"
    commit id: "Update changelog"
    
    checkout main
    merge release/v1.1.0
    commit id: "Release v1.1.0"
    
    checkout develop
    merge release/v1.1.0
    
    branch hotfix/security-patch
    checkout main
    checkout hotfix/security-patch
    commit id: "Fix security issue"
    
    checkout main
    merge hotfix/security-patch
    commit id: "Hotfix v1.1.1"
    
    checkout develop
    merge hotfix/security-patch
```

### Branch Types

| Branch Type | Purpose | Naming Convention | Base Branch |
|-------------|---------|-------------------|-------------|
| `main` | Production-ready code | `main` | - |
| `develop` | Integration branch | `develop` | `main` |
| `feature/*` | New features | `feature/issue-123-user-auth` | `develop` |
| `bugfix/*` | Bug fixes | `bugfix/issue-456-email-validation` | `develop` |
| `hotfix/*` | Critical production fixes | `hotfix/security-patch-cve-2024-1234` | `main` |
| `release/*` | Release preparation | `release/v1.2.0` | `develop` |

### Branch Workflow

#### Feature Development

```bash
# Start new feature
git checkout develop
git pull origin develop
git checkout -b feature/issue-123-contact-search

# Work on feature
git add .
git commit -m "feat(contacts): add search by email functionality

Implements search functionality for contacts using email address.
Includes validation, error handling, and unit tests.

Closes #123"

# Push feature branch
git push origin feature/issue-123-contact-search

# Create Pull Request to develop
```

#### Release Process

```bash
# Create release branch
git checkout develop
git pull origin develop
git checkout -b release/v1.2.0

# Update version and changelog
npm version minor
npm run changelog

# Commit release changes
git add .
git commit -m "chore(release): prepare v1.2.0"

# Push and create PR to main
git push origin release/v1.2.0

# After PR approval, merge to main and tag
git checkout main
git merge release/v1.2.0
git tag v1.2.0
git push origin main --tags

# Merge back to develop
git checkout develop
git merge release/v1.2.0
git push origin develop
```

#### Hotfix Process

```bash
# Create hotfix from main
git checkout main
git pull origin main
git checkout -b hotfix/security-patch-cve-2024-1234

# Fix the issue
git add .
git commit -m "fix(security): patch JWT validation vulnerability

Fixes CVE-2024-1234 by properly validating JWT signature.
Updates dependencies and adds regression tests.

BREAKING CHANGE: Invalid tokens now return 401 instead of 500"

# Push and create PR to main
git push origin hotfix/security-patch-cve-2024-1234

# After merge, also merge to develop
git checkout develop
git merge hotfix/security-patch-cve-2024-1234
```

## Commit Standards

We use **Conventional Commits** specification for consistent commit messages.

### Commit Format

```
<type>[optional scope]: <description>

[optional body]

[optional footer(s)]
```

### Commit Types

| Type | Description | Example |
|------|-------------|---------|
| `feat` | New feature | `feat(contacts): add search functionality` |
| `fix` | Bug fix | `fix(auth): resolve JWT expiration issue` |
| `docs` | Documentation | `docs(api): update contact endpoints` |
| `style` | Code style changes | `style(contacts): fix linting issues` |
| `refactor` | Code refactoring | `refactor(domain): extract validation logic` |
| `perf` | Performance improvements | `perf(db): optimize contact queries` |
| `test` | Test changes | `test(contacts): add integration tests` |
| `build` | Build system changes | `build(docker): update Node.js to v18` |
| `ci` | CI/CD changes | `ci(github): add security scanning` |
| `chore` | Maintenance tasks | `chore(deps): update dependencies` |
| `revert` | Revert previous commit | `revert: feat(contacts): add search` |

### Commit Examples

```bash
# Simple feature
git commit -m "feat(contacts): add email validation"

# Feature with scope and body
git commit -m "feat(auth): implement JWT refresh tokens

- Add refresh token endpoint
- Update auth middleware to handle refresh
- Add tests for token refresh flow

Closes #234"

# Breaking change
git commit -m "feat(api): update contact response format

BREAKING CHANGE: Contact API now returns camelCase instead of snake_case.
Migration guide available in docs/migrations/v2.md"

# Bug fix with issue reference
git commit -m "fix(validation): handle empty email strings

Fixes issue where empty email strings passed validation.
Now properly validates against empty and whitespace-only strings.

Fixes #456"
```

### Commit Message Guidelines

1. **Use imperative mood**: "add" not "added" or "adding"
2. **Keep subject line under 50 characters**
3. **Capitalize subject line**
4. **Don't end subject line with period**
5. **Use body to explain what and why, not how**
6. **Separate subject and body with blank line**
7. **Reference issues and PRs in footer**

## Code Review Process

### Code Review Checklist

#### Architecture & Design
- [ ] Changes follow hexagonal architecture principles
- [ ] Domain logic is properly separated from infrastructure
- [ ] Dependencies point inward (towards domain)
- [ ] No business logic in controllers or repositories
- [ ] Use cases are properly defined and focused

#### Code Quality
- [ ] Code follows TypeScript best practices
- [ ] Proper error handling and logging
- [ ] No hardcoded values or magic numbers
- [ ] Consistent naming conventions
- [ ] Proper use of TypeScript types and interfaces
- [ ] No commented-out code
- [ ] No console.log statements

#### Testing
- [ ] Unit tests cover new functionality
- [ ] Integration tests for adapter layers
- [ ] Test cases cover edge cases and error conditions
- [ ] Tests are readable and maintainable
- [ ] Mocks are properly used for external dependencies

#### Security
- [ ] Input validation is implemented
- [ ] No sensitive data in logs
- [ ] Proper authentication/authorization checks
- [ ] SQL injection protection
- [ ] XSS protection for user inputs
- [ ] Rate limiting considerations

#### Performance
- [ ] No obvious performance bottlenecks
- [ ] Database queries are optimized
- [ ] Proper use of caching where appropriate
- [ ] Memory leaks are avoided
- [ ] Async operations are properly handled

#### Documentation
- [ ] Public APIs are documented
- [ ] Complex business logic is commented
- [ ] README and docs are updated if needed
- [ ] ADRs are created for significant decisions

### Code Review Process

1. **Self Review**: Review your own code before creating PR
2. **Automated Checks**: Ensure CI passes (linting, tests, security)
3. **Peer Review**: At least one approval from team member
4. **Architecture Review**: Senior developer approval for architectural changes
5. **Security Review**: Security team approval for security-related changes

### Review Response Guidelines

#### For Authors
- Respond to all feedback
- Address comments or explain why not
- Update code based on feedback
- Re-request review after changes
- Be open to suggestions and learning

#### For Reviewers
- Be constructive and specific
- Explain the "why" behind suggestions
- Distinguish between must-fix and nice-to-have
- Approve when ready, don't delay unnecessarily
- Focus on code, not the person

## Development Environment Setup

### Prerequisites

```bash
# Required tools
node --version    # v18.0.0+
npm --version     # v8.0.0+
docker --version  # v20.0.0+
git --version     # v2.30.0+

# Optional but recommended
nvm --version     # Node version management
```

### Initial Setup

```bash
# Clone repository
git clone https://github.com/your-org/bizzy-assistant-service.git
cd bizzy-assistant-service

# Install dependencies
npm install

# Copy environment file
cp .env.example .env.local

# Start development services
npm run dev:services

# Run migrations
npm run db:migrate

# Start development server
npm run dev
```

### Development Scripts

```json
{
  "scripts": {
    "dev": "nest start --watch",
    "dev:debug": "nest start --debug --watch",
    "dev:services": "docker-compose up -d postgres redis",
    "build": "nest build",
    "start": "node dist/main",
    "test": "jest",
    "test:watch": "jest --watch",
    "test:cov": "jest --coverage",
    "test:e2e": "jest --config ./test/jest-e2e.json",
    "lint": "eslint \"{src,apps,libs,test}/**/*.ts\" --fix",
    "format": "prettier --write \"src/**/*.ts\" \"test/**/*.ts\"",
    "db:migrate": "prisma migrate dev",
    "db:reset": "prisma migrate reset",
    "db:studio": "prisma studio",
    "changelog": "conventional-changelog -p angular -i CHANGELOG.md -s"
  }
}
```

### IDE Configuration

#### VSCode Settings

```json
// .vscode/settings.json
{
  "editor.defaultFormatter": "esbenp.prettier-vscode",
  "editor.formatOnSave": true,
  "editor.codeActionsOnSave": {
    "source.fixAll.eslint": true,
    "source.organizeImports": true
  },
  "typescript.preferences.importModuleSpecifier": "relative",
  "jest.autoRun": "watch",
  "files.exclude": {
    "**/node_modules": true,
    "**/dist": true,
    "**/.git": true
  }
}
```

#### VSCode Extensions

```json
// .vscode/extensions.json
{
  "recommendations": [
    "esbenp.prettier-vscode",
    "dbaeumer.vscode-eslint",
    "bradlc.vscode-tailwindcss",
    "ms-vscode.vscode-typescript-next",
    "orta.vscode-jest",
    "ms-vscode.vscode-json",
    "redhat.vscode-yaml",
    "ms-vscode-remote.remote-containers"
  ]
}
```

## Testing Standards

### Testing Strategy

```mermaid
pyramid
    title Testing Pyramid
    
    top "E2E Tests"
    middle "Integration Tests"
    bottom "Unit Tests"
```

### Test Categories

#### Unit Tests (70%)
- Test individual functions and classes
- Mock all external dependencies
- Fast execution (< 5ms per test)
- Focus on business logic and edge cases

```typescript
// Example unit test
describe('ContactEmail', () => {
  it('should create valid email', () => {
    const email = ContactEmail.create('test@example.com');
    expect(email.isSuccess).toBe(true);
    expect(email.getValue().value).toBe('test@example.com');
  });

  it('should reject invalid email format', () => {
    const email = ContactEmail.create('invalid-email');
    expect(email.isFailure).toBe(true);
    expect(email.error).toContain('Invalid email format');
  });
});
```

#### Integration Tests (20%)
- Test adapter integrations
- Use real database with Testcontainers
- Test API endpoints end-to-end
- Verify data persistence and retrieval

```typescript
// Example integration test
describe('ContactRepository', () => {
  let repository: ContactRepository;
  let container: StartedPostgreSqlContainer;

  beforeAll(async () => {
    container = await new PostgreSqlContainer().start();
    repository = new PrismaContactRepository(/* config */);
  });

  it('should save and retrieve contact', async () => {
    const contact = Contact.create({
      email: 'test@example.com',
      firstName: 'John',
      lastName: 'Doe',
    });

    await repository.save(contact);
    const retrieved = await repository.findByEmail('test@example.com');
    
    expect(retrieved).toBeDefined();
    expect(retrieved.email.value).toBe('test@example.com');
  });
});
```

#### E2E Tests (10%)
- Test complete user workflows
- Use real HTTP requests
- Test authentication and authorization
- Verify business scenarios

```typescript
// Example E2E test
describe('Contact Management (e2e)', () => {
  it('should create, update, and delete contact', async () => {
    // Create contact
    const createResponse = await request(app.getHttpServer())
      .post('/api/v1/contacts')
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        email: 'test@example.com',
        firstName: 'John',
        lastName: 'Doe',
      })
      .expect(201);

    const contactId = createResponse.body.id;

    // Update contact
    await request(app.getHttpServer())
      .put(`/api/v1/contacts/${contactId}`)
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        firstName: 'Jane',
        lastName: 'Smith',
      })
      .expect(200);

    // Delete contact
    await request(app.getHttpServer())
      .delete(`/api/v1/contacts/${contactId}`)
      .set('Authorization', `Bearer ${authToken}`)
      .expect(204);
  });
});
```

### Test Naming Convention

```typescript
// Pattern: should [expected behavior] when [condition]
describe('CreateContactUseCase', () => {
  it('should create contact when valid data provided', () => {});
  it('should return error when email already exists', () => {});
  it('should validate required fields when data is incomplete', () => {});
});

// Pattern: [method/feature] should [expected behavior]
describe('ContactEmail.create()', () => {
  it('should accept valid email formats', () => {});
  it('should reject empty email', () => {});
  it('should normalize email to lowercase', () => {});
});
```

## Architecture Decision Records (ADRs)

We document significant architectural decisions using ADRs to maintain context and rationale.

### ADR Template

```markdown
# ADR-XXXX: [Title]

## Status
[Proposed | Accepted | Deprecated | Superseded]

## Context
[Describe the situation that led to this decision]

## Decision
[State the decision that was made]

## Consequences
### Positive
- [List positive outcomes]

### Negative
- [List negative outcomes]

### Neutral
- [List neutral impacts]

## Alternatives Considered
- [Alternative 1: Brief description and why it was rejected]
- [Alternative 2: Brief description and why it was rejected]

## Related
- [Links to related ADRs, issues, or documentation]
```

### When to Create an ADR

Create an ADR when making decisions about:

- **Architecture Patterns**: Hexagonal architecture, CQRS, Event Sourcing
- **Technology Choices**: Frameworks, databases, external services
- **Design Patterns**: Repository pattern, Factory pattern, Strategy pattern
- **Cross-cutting Concerns**: Logging, monitoring, security, caching
- **Performance Optimizations**: Caching strategies, database optimization
- **Development Process**: Testing strategy, deployment approach

### ADR Process

1. **Proposal**: Create ADR with status "Proposed"
2. **Discussion**: Team reviews and discusses
3. **Decision**: Update status to "Accepted" when decided
4. **Implementation**: Implement the decision
5. **Review**: Periodically review and update if needed

## Continuous Integration

### GitHub Actions Workflow

```yaml
# .github/workflows/ci.yml
name: CI/CD Pipeline

on:
  push:
    branches: [main, develop]
  pull_request:
    branches: [main, develop]

jobs:
  test:
    runs-on: ubuntu-latest
    
    services:
      postgres:
        image: postgres:14
        env:
          POSTGRES_PASSWORD: postgres
          POSTGRES_DB: test
        options: >-
          --health-cmd pg_isready
          --health-interval 10s
          --health-timeout 5s
          --health-retries 5
    
    steps:
      - uses: actions/checkout@v3
      
      - name: Setup Node.js
        uses: actions/setup-node@v3
        with:
          node-version: '18'
          cache: 'npm'
      
      - name: Install dependencies
        run: npm ci
      
      - name: Lint code
        run: npm run lint
      
      - name: Check formatting
        run: npm run format:check
      
      - name: Type check
        run: npm run type-check
      
      - name: Run unit tests
        run: npm run test:cov
      
      - name: Run integration tests
        run: npm run test:integration
        env:
          DATABASE_URL: postgresql://postgres:postgres@localhost:5432/test
      
      - name: Run E2E tests
        run: npm run test:e2e
        env:
          DATABASE_URL: postgresql://postgres:postgres@localhost:5432/test
      
      - name: Upload coverage
        uses: codecov/codecov-action@v3
        with:
          file: ./coverage/lcov.info

  security:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      
      - name: Run security audit
        run: npm audit --audit-level high
      
      - name: Run Snyk security scan
        uses: snyk/actions/node@master
        env:
          SNYK_TOKEN: ${{ secrets.SNYK_TOKEN }}

  build:
    needs: [test, security]
    runs-on: ubuntu-latest
    
    steps:
      - uses: actions/checkout@v3
      
      - name: Setup Node.js
        uses: actions/setup-node@v3
        with:
          node-version: '18'
          cache: 'npm'
      
      - name: Install dependencies
        run: npm ci
      
      - name: Build application
        run: npm run build
      
      - name: Build Docker image
        run: docker build -t bizzy-assistant-service:${{ github.sha }} .
```

### Quality Gates

All PRs must pass these quality gates:

- [ ] All tests pass (unit, integration, e2e)
- [ ] Code coverage > 80%
- [ ] No linting errors
- [ ] No TypeScript errors
- [ ] Security audit passes
- [ ] Docker image builds successfully
- [ ] Code review approval

## Release Process

### Semantic Versioning

We follow [Semantic Versioning](https://semver.org/):

- **Major** (X.0.0): Breaking changes
- **Minor** (0.X.0): New features (backward compatible)
- **Patch** (0.0.X): Bug fixes (backward compatible)

### Release Types

#### Regular Release
1. Create release branch from develop
2. Update version and changelog
3. Create PR to main
4. After approval, merge and tag
5. Deploy to production
6. Merge back to develop

#### Hotfix Release
1. Create hotfix branch from main
2. Fix critical issue
3. Update version (patch bump)
4. Create PR to main
5. After approval, merge and tag
6. Deploy to production immediately
7. Merge back to develop

### Changelog Generation

We use conventional commits to automatically generate changelogs:

```bash
# Generate changelog
npm run changelog

# Manual changelog entry format
## [1.2.0] - 2024-01-15

### Added
- Contact search functionality
- Email validation improvements

### Changed
- Updated authentication flow
- Improved error messages

### Fixed
- Fixed memory leak in contact service
- Resolved JWT expiration issue

### Security
- Updated dependencies for security patches
```

## Code Style Guide

### TypeScript Guidelines

```typescript
// Use explicit types for public APIs
export interface ContactRepository {
  save(contact: Contact): Promise<void>;
  findById(id: ContactId): Promise<Contact | null>;
  findByEmail(email: ContactEmail): Promise<Contact | null>;
}

// Use type guards for runtime type checking
function isContact(obj: any): obj is Contact {
  return obj && typeof obj.email === 'string' && typeof obj.id === 'string';
}

// Use readonly for immutable data
export interface ContactProps {
  readonly id: ContactId;
  readonly email: ContactEmail;
  readonly firstName: PersonName;
  readonly lastName: PersonName;
  readonly createdAt: Date;
}

// Use enums for constants
export enum ContactStatus {
  ACTIVE = 'active',
  INACTIVE = 'inactive',
  PENDING = 'pending',
}

// Use meaningful variable names
const isContactEmailAlreadyRegistered = await this.contactRepository
  .findByEmail(email) !== null;

// Use early returns to reduce nesting
if (!contact) {
  return Result.fail('Contact not found');
}

if (contact.isInactive()) {
  return Result.fail('Cannot update inactive contact');
}

// Proceed with update...
```

### Naming Conventions

| Type | Convention | Example |
|------|------------|---------|
| Classes | PascalCase | `ContactService`, `EmailValidator` |
| Interfaces | PascalCase with 'I' prefix | `IContactRepository`, `IEmailService` |
| Types | PascalCase | `ContactProps`, `EmailValidationResult` |
| Variables | camelCase | `contactEmail`, `validationResult` |
| Constants | SCREAMING_SNAKE_CASE | `MAX_RETRY_ATTEMPTS`, `DEFAULT_TIMEOUT` |
| Enums | PascalCase | `ContactStatus`, `ValidationErrorType` |
| Files | kebab-case | `contact-service.ts`, `email-validator.ts` |
| Directories | kebab-case | `contact-management`, `shared-kernel` |

## Getting Help

### Documentation Resources
- [Architecture Documentation](./architecture.md)
- [Domain Model Guide](./domain-model.md)
- [API Documentation](../api-docs/)
- [Testing Guide](./testing.md)

### Communication Channels
- **General Questions**: GitHub Discussions
- **Bug Reports**: GitHub Issues
- **Security Issues**: security@yourcompany.com
- **Architecture Decisions**: Architecture Review Board

### Development Support
- **Code Reviews**: Tag `@architecture-team` for architectural questions
- **Testing Help**: Tag `@qa-team` for testing guidance
- **Security Questions**: Tag `@security-team` for security concerns

### Quick Reference

```bash
# Common commands
npm run dev              # Start development server
npm run test:watch       # Run tests in watch mode
npm run lint:fix         # Fix linting issues
npm run type-check       # Check TypeScript types
npm run db:studio        # Open database GUI

# Git shortcuts
git checkout develop && git pull  # Update develop branch
git checkout -b feature/new-feature  # Start new feature
git add . && git commit           # Stage and commit changes
git push -u origin feature/new-feature  # Push new branch
```

Remember: When in doubt, ask! The team is here to help ensure code quality and consistency.