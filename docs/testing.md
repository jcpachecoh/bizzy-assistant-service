# Testing Strategy

This document outlines the comprehensive testing approach for the Bizzy Assistant Service, covering unit tests, integration tests, and end-to-end tests with practical examples.

## Testing Pyramid

```mermaid
graph TD
    E2E[End-to-End Tests<br/>5-10%<br/>Slow, Expensive, Brittle]
    INT[Integration Tests<br/>15-25%<br/>Medium Speed, Medium Cost]
    UNIT[Unit Tests<br/>70-80%<br/>Fast, Cheap, Reliable]
    
    E2E --> INT
    INT --> UNIT
    
    style E2E fill:#ff6b6b
    style INT fill:#4ecdc4
    style UNIT fill:#45b7d1
```

## Test Strategy by Layer

### Domain Layer Testing (Unit Tests)

Focus on business logic, value objects, entities, and domain services.

#### Value Object Tests

```typescript
// tests/unit/domain/value-objects/email.vo.spec.ts
import { Email } from '../../../../src/domain/contacts/value-objects/email.vo';

describe('Email Value Object', () => {
  describe('create', () => {
    it('should create valid email', () => {
      const result = Email.create('user@example.com');
      
      expect(result.isSuccess).toBe(true);
      expect(result.getValue().toString()).toBe('user@example.com');
    });

    it('should normalize email to lowercase', () => {
      const result = Email.create('USER@EXAMPLE.COM');
      
      expect(result.isSuccess).toBe(true);
      expect(result.getValue().toString()).toBe('user@example.com');
    });

    it('should reject empty email', () => {
      const result = Email.create('');
      
      expect(result.isFailure).toBe(true);
      expect(result.getError().message).toBe('Email is required');
    });

    it('should reject invalid email format', () => {
      const invalidEmails = [
        'invalid-email',
        '@example.com',
        'user@',
        'user..double.dot@example.com',
      ];

      invalidEmails.forEach(email => {
        const result = Email.create(email);
        expect(result.isFailure).toBe(true);
        expect(result.getError().message).toBe('Invalid email format');
      });
    });

    it('should reject email that is too long', () => {
      const longEmail = 'a'.repeat(250) + '@example.com';
      const result = Email.create(longEmail);
      
      expect(result.isFailure).toBe(true);
      expect(result.getError().message).toBe('Email too long');
    });
  });

  describe('methods', () => {
    it('should return domain part', () => {
      const email = Email.create('user@example.com').getValue();
      
      expect(email.getDomain()).toBe('example.com');
    });

    it('should return local part', () => {
      const email = Email.create('user@example.com').getValue();
      
      expect(email.getLocalPart()).toBe('user');
    });

    it('should check equality correctly', () => {
      const email1 = Email.create('user@example.com').getValue();
      const email2 = Email.create('user@example.com').getValue();
      const email3 = Email.create('other@example.com').getValue();
      
      expect(email1.equals(email2)).toBe(true);
      expect(email1.equals(email3)).toBe(false);
    });
  });
});
```

#### Entity Tests

```typescript
// tests/unit/domain/entities/contact.entity.spec.ts
import { Contact, ContactStatus } from '../../../../src/domain/contacts/entities/contact.entity';
import { Email } from '../../../../src/domain/contacts/value-objects/email.vo';
import { PersonName } from '../../../../src/domain/contacts/value-objects/person-name.vo';
import { PhoneNumber } from '../../../../src/domain/contacts/value-objects/phone-number.vo';

describe('Contact Entity', () => {
  const createValidContactProps = () => ({
    email: Email.create('john.doe@example.com').getValue(),
    name: PersonName.create('John', 'Doe').getValue(),
  });

  describe('create', () => {
    it('should create contact with valid props', () => {
      const props = createValidContactProps();
      const result = Contact.create(props);
      
      expect(result.isSuccess).toBe(true);
      
      const contact = result.getValue();
      expect(contact.email).toBe(props.email);
      expect(contact.name).toBe(props.name);
      expect(contact.status).toBe(ContactStatus.ACTIVE);
      expect(contact.isActive).toBe(true);
    });

    it('should generate unique ID for each contact', () => {
      const props = createValidContactProps();
      
      const contact1 = Contact.create(props).getValue();
      const contact2 = Contact.create(props).getValue();
      
      expect(contact1.id.equals(contact2.id)).toBe(false);
    });

    it('should emit ContactCreatedEvent', () => {
      const props = createValidContactProps();
      const contact = Contact.create(props).getValue();
      
      const events = contact.getUncommittedEvents();
      
      expect(events).toHaveLength(1);
      expect(events[0].eventName).toBe('ContactCreated');
    });

    it('should set default preferences', () => {
      const props = createValidContactProps();
      const contact = Contact.create(props).getValue();
      
      expect(contact.preferences.emailNotifications).toBe(true);
      expect(contact.preferences.smsNotifications).toBe(false);
      expect(contact.preferences.marketingEmails).toBe(false);
    });
  });

  describe('updateEmail', () => {
    it('should update email successfully', () => {
      const contact = Contact.create(createValidContactProps()).getValue();
      const newEmail = Email.create('new@example.com').getValue();
      
      const result = contact.updateEmail(newEmail);
      
      expect(result.isSuccess).toBe(true);
      expect(contact.email).toBe(newEmail);
    });

    it('should emit ContactUpdatedEvent when email changes', () => {
      const contact = Contact.create(createValidContactProps()).getValue();
      contact.markEventsAsCommitted(); // Clear creation event
      
      const newEmail = Email.create('new@example.com').getValue();
      contact.updateEmail(newEmail);
      
      const events = contact.getUncommittedEvents();
      expect(events).toHaveLength(1);
      expect(events[0].eventName).toBe('ContactUpdated');
    });

    it('should not emit event when email is same', () => {
      const contact = Contact.create(createValidContactProps()).getValue();
      contact.markEventsAsCommitted();
      
      const result = contact.updateEmail(contact.email);
      
      expect(result.isSuccess).toBe(true);
      expect(contact.getUncommittedEvents()).toHaveLength(0);
    });

    it('should fail when contact is blocked', () => {
      const contact = Contact.create(createValidContactProps()).getValue();
      contact.block();
      
      const newEmail = Email.create('new@example.com').getValue();
      const result = contact.updateEmail(newEmail);
      
      expect(result.isFailure).toBe(true);
      expect(result.getError().message).toBe('Cannot update email for blocked contact');
    });
  });

  describe('business rules', () => {
    it('should block contact successfully', () => {
      const contact = Contact.create(createValidContactProps()).getValue();
      
      const result = contact.block();
      
      expect(result.isSuccess).toBe(true);
      expect(contact.status).toBe(ContactStatus.BLOCKED);
    });

    it('should fail to block already blocked contact', () => {
      const contact = Contact.create(createValidContactProps()).getValue();
      contact.block();
      
      const result = contact.block();
      
      expect(result.isFailure).toBe(true);
      expect(result.getError().message).toBe('Contact is already blocked');
    });

    it('should mark contact as inactive', () => {
      const contact = Contact.create(createValidContactProps()).getValue();
      
      contact.markAsInactive();
      
      expect(contact.status).toBe(ContactStatus.INACTIVE);
      expect(contact.isActive).toBe(false);
    });
  });
});
```

#### Domain Service Tests

```typescript
// tests/unit/domain/services/contact-validation.service.spec.ts
import { ContactValidationService } from '../../../../src/domain/contacts/services/contact-validation.service';
import { Email } from '../../../../src/domain/contacts/value-objects/email.vo';
import { PhoneNumber } from '../../../../src/domain/contacts/value-objects/phone-number.vo';

describe('ContactValidationService', () => {
  describe('validateUniqueEmail', () => {
    it('should pass when email is unique', () => {
      const newEmail = Email.create('new@example.com').getValue();
      const existingEmails = [
        Email.create('existing1@example.com').getValue(),
        Email.create('existing2@example.com').getValue(),
      ];
      
      const result = ContactValidationService.validateUniqueEmail(
        newEmail,
        existingEmails
      );
      
      expect(result.isSuccess).toBe(true);
    });

    it('should fail when email already exists', () => {
      const duplicateEmail = Email.create('duplicate@example.com').getValue();
      const existingEmails = [
        Email.create('existing@example.com').getValue(),
        duplicateEmail,
      ];
      
      const result = ContactValidationService.validateUniqueEmail(
        duplicateEmail,
        existingEmails
      );
      
      expect(result.isFailure).toBe(true);
      expect(result.getError().message).toBe('Email already exists in the system');
    });
  });

  describe('validateBusinessEmail', () => {
    it('should pass for business domain', () => {
      const businessEmail = Email.create('user@company.com').getValue();
      
      const result = ContactValidationService.validateBusinessEmail(businessEmail);
      
      expect(result.isSuccess).toBe(true);
    });

    it('should fail for personal email domains', () => {
      const personalDomains = ['gmail.com', 'yahoo.com', 'outlook.com', 'hotmail.com'];
      
      personalDomains.forEach(domain => {
        const email = Email.create(`user@${domain}`).getValue();
        const result = ContactValidationService.validateBusinessEmail(email);
        
        expect(result.isFailure).toBe(true);
        expect(result.getError().message).toBe('Business email required');
      });
    });
  });
});
```

### Application Layer Testing (Unit Tests)

Test use cases in isolation using test doubles for ports.

#### Use Case Tests

```typescript
// tests/unit/application/use-cases/create-contact.use-case.spec.ts
import { CreateContactUseCase } from '../../../../src/application/contacts/use-cases/create-contact/create-contact.use-case';
import { ContactRepositoryPort } from '../../../../src/application/contacts/ports/output/contact-repository.port';
import { NotificationPort } from '../../../../src/application/contacts/ports/output/notification.port';
import { EventBusPort } from '../../../../src/application/contacts/ports/output/event-bus.port';
import { CreateContactInputDto } from '../../../../src/application/contacts/use-cases/create-contact/create-contact.input.dto';

describe('CreateContactUseCase', () => {
  let useCase: CreateContactUseCase;
  let mockRepository: jest.Mocked<ContactRepositoryPort>;
  let mockNotificationService: jest.Mocked<NotificationPort>;
  let mockEventBus: jest.Mocked<EventBusPort>;

  beforeEach(() => {
    mockRepository = {
      save: jest.fn(),
      findById: jest.fn(),
      findByEmail: jest.fn(),
      findAll: jest.fn(),
      delete: jest.fn(),
      existsByEmail: jest.fn(),
    } as jest.Mocked<ContactRepositoryPort>;

    mockNotificationService = {
      sendWelcomeEmail: jest.fn(),
      sendContactUpdatedNotification: jest.fn(),
      sendPasswordResetEmail: jest.fn(),
    } as jest.Mocked<NotificationPort>;

    mockEventBus = {
      publishAll: jest.fn(),
      publish: jest.fn(),
      subscribe: jest.fn(),
    } as jest.Mocked<EventBusPort>;

    useCase = new CreateContactUseCase(
      mockRepository,
      mockNotificationService,
      mockEventBus
    );
  });

  describe('execute', () => {
    const validInput: CreateContactInputDto = {
      email: 'john.doe@example.com',
      firstName: 'John',
      lastName: 'Doe',
      phone: '+1234567890',
      countryCode: '+1',
    };

    it('should create contact successfully', async () => {
      // Arrange
      mockRepository.existsByEmail.mockResolvedValue(false);
      mockRepository.save.mockResolvedValue();
      mockEventBus.publishAll.mockResolvedValue();
      mockNotificationService.sendWelcomeEmail.mockResolvedValue();

      // Act
      const result = await useCase.execute(validInput);

      // Assert
      expect(result.isSuccess).toBe(true);
      
      const output = result.getValue();
      expect(output.email).toBe(validInput.email);
      expect(output.firstName).toBe(validInput.firstName);
      expect(output.lastName).toBe(validInput.lastName);
      
      // Verify interactions
      expect(mockRepository.existsByEmail).toHaveBeenCalledWith(
        expect.objectContaining({ toString: expect.any(Function) })
      );
      expect(mockRepository.save).toHaveBeenCalledTimes(1);
      expect(mockEventBus.publishAll).toHaveBeenCalledTimes(1);
    });

    it('should fail when email already exists', async () => {
      // Arrange
      mockRepository.existsByEmail.mockResolvedValue(true);

      // Act
      const result = await useCase.execute(validInput);

      // Assert
      expect(result.isFailure).toBe(true);
      expect(result.getError().message).toBe('Contact with this email already exists');
      
      // Verify no side effects
      expect(mockRepository.save).not.toHaveBeenCalled();
      expect(mockEventBus.publishAll).not.toHaveBeenCalled();
    });

    it('should fail with invalid email', async () => {
      // Arrange
      const invalidInput = { ...validInput, email: 'invalid-email' };

      // Act
      const result = await useCase.execute(invalidInput);

      // Assert
      expect(result.isFailure).toBe(true);
      expect(result.getError().message).toBe('Invalid email format');
    });

    it('should fail with invalid phone number', async () => {
      // Arrange
      const invalidInput = { ...validInput, phone: 'invalid-phone' };
      mockRepository.existsByEmail.mockResolvedValue(false);

      // Act
      const result = await useCase.execute(invalidInput);

      // Assert
      expect(result.isFailure).toBe(true);
      expect(result.getError().message).toContain('Phone number must be between 10 and 15 digits');
    });

    it('should handle repository save failure', async () => {
      // Arrange
      mockRepository.existsByEmail.mockResolvedValue(false);
      mockRepository.save.mockRejectedValue(new Error('Database error'));

      // Act
      const result = await useCase.execute(validInput);

      // Assert
      expect(result.isFailure).toBe(true);
      expect(result.getError().message).toBe('Failed to create contact: Database error');
    });

    it('should handle notification failure gracefully', async () => {
      // Arrange
      mockRepository.existsByEmail.mockResolvedValue(false);
      mockRepository.save.mockResolvedValue();
      mockEventBus.publishAll.mockResolvedValue();
      mockNotificationService.sendWelcomeEmail.mockRejectedValue(
        new Error('Email service error')
      );

      // Spy on console.error to verify error logging
      const consoleSpy = jest.spyOn(console, 'error').mockImplementation();

      // Act
      const result = await useCase.execute(validInput);

      // Assert
      expect(result.isSuccess).toBe(true); // Should still succeed
      
      // Wait for async error handling
      await new Promise(resolve => setTimeout(resolve, 0));
      
      expect(consoleSpy).toHaveBeenCalledWith(
        'Failed to send welcome email:',
        expect.any(Error)
      );

      consoleSpy.mockRestore();
    });
  });
});
```

### Integration Testing

Test adapters and their integration with external systems using real implementations.

#### Repository Integration Tests

```typescript
// tests/integration/adapters/db/prisma-contact.repository.spec.ts
import { Test, TestingModule } from '@nestjs/testing';
import { PrismaService } from '../../../../src/infrastructure/persistence/prisma/prisma.service';
import { PrismaContactRepository } from '../../../../src/adapters/out/db/prisma-contact.repository';
import { Contact } from '../../../../src/domain/contacts/entities/contact.entity';
import { Email } from '../../../../src/domain/contacts/value-objects/email.vo';
import { PersonName } from '../../../../src/domain/contacts/value-objects/person-name.vo';
import { Logger } from '../../../../src/shared/kernel/logger';

describe('PrismaContactRepository (Integration)', () => {
  let repository: PrismaContactRepository;
  let prisma: PrismaService;
  let module: TestingModule;

  beforeAll(async () => {
    module = await Test.createTestingModule({
      providers: [
        PrismaContactRepository,
        PrismaService,
        {
          provide: Logger,
          useValue: {
            debug: jest.fn(),
            error: jest.fn(),
          },
        },
      ],
    }).compile();

    repository = module.get<PrismaContactRepository>(PrismaContactRepository);
    prisma = module.get<PrismaService>(PrismaService);

    // Clean database before tests
    await prisma.contact.deleteMany();
  });

  afterEach(async () => {
    // Clean up after each test
    await prisma.contact.deleteMany();
  });

  afterAll(async () => {
    await module.close();
  });

  const createTestContact = (): Contact => {
    const email = Email.create('test@example.com').getValue();
    const name = PersonName.create('Test', 'User').getValue();
    return Contact.create({ email, name }).getValue();
  };

  describe('save', () => {
    it('should save new contact', async () => {
      // Arrange
      const contact = createTestContact();

      // Act
      await repository.save(contact);

      // Assert
      const saved = await repository.findById(contact.id);
      expect(saved).toBeDefined();
      expect(saved!.email.toString()).toBe(contact.email.toString());
    });

    it('should update existing contact', async () => {
      // Arrange
      const contact = createTestContact();
      await repository.save(contact);

      const newEmail = Email.create('updated@example.com').getValue();
      contact.updateEmail(newEmail);

      // Act
      await repository.save(contact);

      // Assert
      const updated = await repository.findById(contact.id);
      expect(updated!.email.toString()).toBe('updated@example.com');
    });
  });

  describe('findById', () => {
    it('should return contact when found', async () => {
      // Arrange
      const contact = createTestContact();
      await repository.save(contact);

      // Act
      const found = await repository.findById(contact.id);

      // Assert
      expect(found).toBeDefined();
      expect(found!.id.equals(contact.id)).toBe(true);
    });

    it('should return null when not found', async () => {
      // Arrange
      const nonExistentId = ContactId.generate();

      // Act
      const found = await repository.findById(nonExistentId);

      // Assert
      expect(found).toBeNull();
    });
  });

  describe('findByEmail', () => {
    it('should return contact when found', async () => {
      // Arrange
      const contact = createTestContact();
      await repository.save(contact);

      // Act
      const found = await repository.findByEmail(contact.email);

      // Assert
      expect(found).toBeDefined();
      expect(found!.email.equals(contact.email)).toBe(true);
    });

    it('should return null when not found', async () => {
      // Arrange
      const nonExistentEmail = Email.create('nonexistent@example.com').getValue();

      // Act
      const found = await repository.findByEmail(nonExistentEmail);

      // Assert
      expect(found).toBeNull();
    });
  });

  describe('existsByEmail', () => {
    it('should return true when email exists', async () => {
      // Arrange
      const contact = createTestContact();
      await repository.save(contact);

      // Act
      const exists = await repository.existsByEmail(contact.email);

      // Assert
      expect(exists).toBe(true);
    });

    it('should return false when email does not exist', async () => {
      // Arrange
      const nonExistentEmail = Email.create('nonexistent@example.com').getValue();

      // Act
      const exists = await repository.existsByEmail(nonExistentEmail);

      // Assert
      expect(exists).toBe(false);
    });
  });
});
```

### End-to-End Testing

Test complete user journeys through the HTTP API.

#### HTTP API E2E Tests

```typescript
// tests/e2e/contacts.e2e-spec.ts
import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import * as request from 'supertest';
import { AppModule } from '../../src/app.module';
import { PrismaService } from '../../src/infrastructure/persistence/prisma/prisma.service';

describe('ContactsController (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    prisma = moduleFixture.get<PrismaService>(PrismaService);
    
    await app.init();
  });

  beforeEach(async () => {
    // Clean database before each test
    await prisma.contact.deleteMany();
  });

  afterAll(async () => {
    await prisma.contact.deleteMany();
    await app.close();
  });

  describe('POST /api/v1/contacts', () => {
    const validContactData = {
      email: 'john.doe@example.com',
      firstName: 'John',
      lastName: 'Doe',
      phone: '+1234567890',
    };

    it('should create contact successfully', async () => {
      const response = await request(app.getHttpServer())
        .post('/api/v1/contacts')
        .send(validContactData)
        .expect(201);

      expect(response.body).toMatchObject({
        id: expect.any(String),
        email: validContactData.email,
        firstName: validContactData.firstName,
        lastName: validContactData.lastName,
        phone: validContactData.phone,
        status: 'active',
        createdAt: expect.any(String),
      });

      expect(response.headers['x-correlation-id']).toBeDefined();
    });

    it('should return 409 for duplicate email', async () => {
      // Create first contact
      await request(app.getHttpServer())
        .post('/api/v1/contacts')
        .send(validContactData)
        .expect(201);

      // Try to create duplicate
      const response = await request(app.getHttpServer())
        .post('/api/v1/contacts')
        .send(validContactData)
        .expect(409);

      expect(response.body).toMatchObject({
        statusCode: 409,
        code: 'DUPLICATE_CONTACT',
        message: expect.stringContaining(validContactData.email),
        correlationId: expect.any(String),
      });
    });

    it('should return 422 for invalid email', async () => {
      const invalidData = {
        ...validContactData,
        email: 'invalid-email',
      };

      const response = await request(app.getHttpServer())
        .post('/api/v1/contacts')
        .send(invalidData)
        .expect(422);

      expect(response.body).toMatchObject({
        statusCode: 422,
        code: 'VALIDATION_ERROR',
        message: 'Input validation failed',
        details: {
          email: expect.arrayContaining([
            expect.stringContaining('must be an email'),
          ]),
        },
      });
    });

    it('should handle idempotency correctly', async () => {
      const idempotencyKey = 'test-idempotency-key';

      // First request
      const response1 = await request(app.getHttpServer())
        .post('/api/v1/contacts')
        .set('Idempotency-Key', idempotencyKey)
        .send(validContactData)
        .expect(201);

      // Second request with same idempotency key
      const response2 = await request(app.getHttpServer())
        .post('/api/v1/contacts')
        .set('Idempotency-Key', idempotencyKey)
        .send(validContactData)
        .expect(201);

      // Should return same response
      expect(response1.body.id).toBe(response2.body.id);
    });
  });

  describe('GET /api/v1/contacts', () => {
    beforeEach(async () => {
      // Create test contacts
      const contacts = [
        { email: 'user1@example.com', firstName: 'User', lastName: 'One' },
        { email: 'user2@example.com', firstName: 'User', lastName: 'Two' },
        { email: 'user3@example.com', firstName: 'User', lastName: 'Three' },
      ];

      for (const contact of contacts) {
        await request(app.getHttpServer())
          .post('/api/v1/contacts')
          .send(contact);
      }
    });

    it('should list contacts with pagination', async () => {
      const response = await request(app.getHttpServer())
        .get('/api/v1/contacts')
        .query({ limit: 2, offset: 0 })
        .expect(200);

      expect(response.body).toMatchObject({
        contacts: expect.arrayContaining([
          expect.objectContaining({
            id: expect.any(String),
            email: expect.any(String),
            firstName: expect.any(String),
            lastName: expect.any(String),
          }),
        ]),
        pagination: {
          currentPage: 1,
          totalPages: expect.any(Number),
          totalItems: 3,
          itemsPerPage: 2,
          hasNext: true,
          hasPrevious: false,
        },
      });

      expect(response.body.contacts).toHaveLength(2);
    });

    it('should handle empty results', async () => {
      await prisma.contact.deleteMany();

      const response = await request(app.getHttpServer())
        .get('/api/v1/contacts')
        .expect(200);

      expect(response.body).toMatchObject({
        contacts: [],
        pagination: {
          currentPage: 1,
          totalPages: 0,
          totalItems: 0,
          itemsPerPage: 20,
          hasNext: false,
          hasPrevious: false,
        },
      });
    });
  });

  describe('GET /api/v1/contacts/:id', () => {
    it('should return contact by id', async () => {
      // Create contact
      const createResponse = await request(app.getHttpServer())
        .post('/api/v1/contacts')
        .send({
          email: 'test@example.com',
          firstName: 'Test',
          lastName: 'User',
        })
        .expect(201);

      const contactId = createResponse.body.id;

      // Get contact
      const response = await request(app.getHttpServer())
        .get(`/api/v1/contacts/${contactId}`)
        .expect(200);

      expect(response.body).toMatchObject({
        id: contactId,
        email: 'test@example.com',
        firstName: 'Test',
        lastName: 'User',
      });
    });

    it('should return 404 for non-existent contact', async () => {
      const nonExistentId = '123e4567-e89b-12d3-a456-426614174000';

      const response = await request(app.getHttpServer())
        .get(`/api/v1/contacts/${nonExistentId}`)
        .expect(404);

      expect(response.body).toMatchObject({
        statusCode: 404,
        code: 'CONTACT_NOT_FOUND',
        message: expect.stringContaining(nonExistentId),
      });
    });
  });
});
```

## Test Utilities and Fixtures

### Test Data Builders

```typescript
// tests/utils/builders/contact.builder.ts
import { Contact } from '../../../src/domain/contacts/entities/contact.entity';
import { Email } from '../../../src/domain/contacts/value-objects/email.vo';
import { PersonName } from '../../../src/domain/contacts/value-objects/person-name.vo';
import { PhoneNumber } from '../../../src/domain/contacts/value-objects/phone-number.vo';

export class ContactBuilder {
  private email = 'test@example.com';
  private firstName = 'Test';
  private lastName = 'User';
  private phone?: string;
  private countryCode = '+1';

  withEmail(email: string): ContactBuilder {
    this.email = email;
    return this;
  }

  withName(firstName: string, lastName: string): ContactBuilder {
    this.firstName = firstName;
    this.lastName = lastName;
    return this;
  }

  withPhone(phone: string, countryCode = '+1'): ContactBuilder {
    this.phone = phone;
    this.countryCode = countryCode;
    return this;
  }

  build(): Contact {
    const email = Email.create(this.email).getValue();
    const name = PersonName.create(this.firstName, this.lastName).getValue();
    
    const props: any = { email, name };
    
    if (this.phone) {
      props.phone = PhoneNumber.create(this.phone, this.countryCode).getValue();
    }

    return Contact.create(props).getValue();
  }

  buildMany(count: number): Contact[] {
    return Array.from({ length: count }, (_, index) => 
      this.withEmail(`test${index}@example.com`).build()
    );
  }
}

// Usage in tests
const contact = new ContactBuilder()
  .withEmail('john@example.com')
  .withName('John', 'Doe')
  .withPhone('1234567890')
  .build();
```

### Mock Factories

```typescript
// tests/utils/mocks/repository.mock.ts
import { ContactRepositoryPort } from '../../../src/application/contacts/ports/output/contact-repository.port';

export const createMockContactRepository = (): jest.Mocked<ContactRepositoryPort> => ({
  save: jest.fn(),
  findById: jest.fn(),
  findByEmail: jest.fn(),
  findAll: jest.fn(),
  delete: jest.fn(),
  existsByEmail: jest.fn(),
});

// tests/utils/mocks/notification.mock.ts
export const createMockNotificationService = (): jest.Mocked<NotificationPort> => ({
  sendWelcomeEmail: jest.fn(),
  sendContactUpdatedNotification: jest.fn(),
  sendPasswordResetEmail: jest.fn(),
});
```

### Test Database Setup with Testcontainers

```typescript
// tests/utils/test-database.ts
import { GenericContainer, StartedTestContainer } from 'testcontainers';
import { PrismaClient } from '@prisma/client';
import { execSync } from 'child_process';

export class TestDatabase {
  private container?: StartedTestContainer;
  private prisma?: PrismaClient;

  async start(): Promise<string> {
    this.container = await new GenericContainer('postgres:14')
      .withEnvironment({
        POSTGRES_DB: 'test',
        POSTGRES_USER: 'test',
        POSTGRES_PASSWORD: 'test',
      })
      .withExposedPorts(5432)
      .start();

    const port = this.container.getMappedPort(5432);
    const databaseUrl = `postgresql://test:test@localhost:${port}/test`;

    // Run migrations
    process.env.DATABASE_URL = databaseUrl;
    execSync('npx prisma migrate deploy', { stdio: 'inherit' });

    this.prisma = new PrismaClient({
      datasources: {
        db: {
          url: databaseUrl,
        },
      },
    });

    await this.prisma.$connect();
    return databaseUrl;
  }

  async stop(): Promise<void> {
    await this.prisma?.$disconnect();
    await this.container?.stop();
  }

  async cleanup(): Promise<void> {
    if (this.prisma) {
      // Clean all tables
      const tablenames = await this.prisma.$queryRaw<
        Array<{ tablename: string }>
      >`SELECT tablename FROM pg_tables WHERE schemaname='public'`;

      const tables = tablenames
        .map(({ tablename }) => tablename)
        .filter(name => name !== '_prisma_migrations')
        .map(name => `"public"."${name}"`)
        .join(', ');

      if (tables.length > 0) {
        await this.prisma.$executeRawUnsafe(`TRUNCATE TABLE ${tables} CASCADE;`);
      }
    }
  }
}

// Usage in test setup
let testDb: TestDatabase;

beforeAll(async () => {
  testDb = new TestDatabase();
  await testDb.start();
});

afterAll(async () => {
  await testDb.stop();
});

beforeEach(async () => {
  await testDb.cleanup();
});
```

## Testing Configuration

### Jest Configuration

```javascript
// jest.config.js
module.exports = {
  moduleFileExtensions: ['js', 'json', 'ts'],
  rootDir: '.',
  testEnvironment: 'node',
  testRegex: '.*\\.spec\\.ts$',
  transform: {
    '^.+\\.(t|j)s$': 'ts-jest',
  },
  collectCoverageFrom: [
    'src/**/*.(t|j)s',
    '!src/**/*.spec.ts',
    '!src/**/*.interface.ts',
    '!src/main.ts',
  ],
  coverageDirectory: './coverage',
  coverageReporters: ['text', 'lcov', 'html'],
  coverageThresholds: {
    global: {
      branches: 80,
      functions: 80,
      lines: 80,
      statements: 80,
    },
  },
  setupFilesAfterEnv: ['<rootDir>/tests/setup.ts'],
  testPathIgnorePatterns: ['/node_modules/', '/dist/'],
  projects: [
    {
      displayName: 'unit',
      testMatch: ['<rootDir>/tests/unit/**/*.spec.ts'],
    },
    {
      displayName: 'integration',
      testMatch: ['<rootDir>/tests/integration/**/*.spec.ts'],
      setupFilesAfterEnv: ['<rootDir>/tests/integration/setup.ts'],
    },
    {
      displayName: 'e2e',
      testMatch: ['<rootDir>/tests/e2e/**/*.spec.ts'],
      setupFilesAfterEnv: ['<rootDir>/tests/e2e/setup.ts'],
    },
  ],
};
```

### Test Scripts

```json
{
  "scripts": {
    "test": "jest",
    "test:watch": "jest --watch",
    "test:unit": "jest --selectProjects unit",
    "test:integration": "jest --selectProjects integration",
    "test:e2e": "jest --selectProjects e2e",
    "test:cov": "jest --coverage",
    "test:debug": "node --inspect-brk -r tsconfig-paths/register -r ts-node/register node_modules/.bin/jest --runInBand"
  }
}
```

## Performance Testing

### Load Testing with Artillery

```yaml
# tests/performance/load-test.yml
config:
  target: 'http://localhost:3000'
  phases:
    - duration: 60
      arrivalRate: 10
      name: "Warm up"
    - duration: 120
      arrivalRate: 50
      name: "Load test"
    - duration: 60
      arrivalRate: 100
      name: "Stress test"
  variables:
    contactEmail:
      - "user1@example.com"
      - "user2@example.com"
      - "user3@example.com"

scenarios:
  - name: "Create and retrieve contact"
    weight: 70
    flow:
      - post:
          url: "/api/v1/contacts"
          headers:
            Content-Type: "application/json"
          json:
            email: "{{ $randomString() }}@example.com"
            firstName: "{{ $randomString() }}"
            lastName: "{{ $randomString() }}"
          capture:
            - json: "$.id"
              as: "contactId"
      - get:
          url: "/api/v1/contacts/{{ contactId }}"

  - name: "List contacts"
    weight: 30
    flow:
      - get:
          url: "/api/v1/contacts"
          qs:
            limit: 20
            offset: 0
```

## Best Practices

### Testing Guidelines

1. **Test Pyramid**: 70% unit, 25% integration, 5% e2e
2. **Test Independence**: Each test should be isolated and idempotent
3. **Fast Feedback**: Unit tests should run in < 10ms each
4. **Clear Assertions**: Use specific, meaningful assertions
5. **Test Data**: Use builders and factories for consistent test data
6. **Mock Strategy**: Mock external dependencies, test real integrations

### Coverage Guidelines

- **Minimum Coverage**: 80% overall
- **Domain Layer**: 95% coverage (critical business logic)
- **Application Layer**: 85% coverage (use cases)
- **Adapters**: 70% coverage (infrastructure code)

### Test Organization

```
tests/
├── unit/
│   ├── domain/
│   │   ├── entities/
│   │   ├── value-objects/
│   │   └── services/
│   └── application/
│       └── use-cases/
├── integration/
│   ├── adapters/
│   │   ├── db/
│   │   ├── cache/
│   │   └── queue/
│   └── infrastructure/
├── e2e/
│   ├── api/
│   └── workflows/
└── utils/
    ├── builders/
    ├── mocks/
    └── fixtures/
```

## Continuous Integration

### GitHub Actions Workflow

```yaml
# .github/workflows/test.yml
name: Test

on:
  push:
    branches: [main, develop]
  pull_request:
    branches: [main]

jobs:
  unit-tests:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      - uses: actions/setup-node@v3
        with:
          node-version: '18'
          cache: 'npm'
      - run: npm ci
      - run: npm run test:unit
      - run: npm run test:cov
      - uses: codecov/codecov-action@v3

  integration-tests:
    runs-on: ubuntu-latest
    services:
      postgres:
        image: postgres:14
        env:
          POSTGRES_PASSWORD: postgres
        options: >-
          --health-cmd pg_isready
          --health-interval 10s
          --health-timeout 5s
          --health-retries 5
    steps:
      - uses: actions/checkout@v3
      - uses: actions/setup-node@v3
        with:
          node-version: '18'
          cache: 'npm'
      - run: npm ci
      - run: npm run test:integration
        env:
          DATABASE_URL: postgresql://postgres:postgres@localhost:5432/test

  e2e-tests:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      - uses: actions/setup-node@v3
        with:
          node-version: '18'
          cache: 'npm'
      - run: npm ci
      - run: docker-compose up -d
      - run: npm run test:e2e
      - run: docker-compose down
```

## Glossary

- **Test Double**: Generic term for test substitutes (mocks, stubs, fakes)
- **Mock**: Test double that verifies behavior (method calls)
- **Stub**: Test double that provides predetermined responses
- **Fake**: Test double with working implementation (in-memory database)
- **Fixture**: Predefined test data
- **Test Builder**: Pattern for creating test data
- **Integration Test**: Tests interaction between components
- **Contract Test**: Tests interface compliance between services