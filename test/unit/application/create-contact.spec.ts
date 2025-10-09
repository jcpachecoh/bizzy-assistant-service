import { CreateContactUseCaseImpl } from '../../../src/application/contacts/use-cases/create-contact.use-case';
import { CreateContactInputDto } from '../../../src/application/contacts/dtos/create-contact.dto';
import { ContactRepository } from '../../../src/domain/contacts/repositories/contact.repository';
import { EmailValidationService } from '../../../src/domain/contacts/services/email-validation.service';
import { Contact } from '../../../src/domain/contacts/entities/contact.entity';
import { ContactId, ContactEmail } from '../../../src/domain/contacts/value-objects';
import { Result } from '../../../src/shared/kernel';

// Mock repository implementation
class MockContactRepository implements ContactRepository {
  private readonly contacts: Contact[] = [];

  async save(contact: Contact): Promise<void> {
    this.contacts.push(contact);
  }

  async findById(id: ContactId): Promise<Contact | null> {
    const contact = this.contacts.find(c => c.contactId.value === id.value);
    return contact || null;
  }

  async findByEmail(email: ContactEmail): Promise<Contact | null> {
    const contact = this.contacts.find(c => c.email.value === email.value);
    return contact || null;
  }

  async findAll(limit?: number, offset?: number): Promise<Contact[]> {
    let contacts = [...this.contacts];
    if (offset) {
      contacts = contacts.slice(offset);
    }
    if (limit) {
      contacts = contacts.slice(0, limit);
    }
    return contacts;
  }

  async delete(id: ContactId): Promise<void> {
    const index = this.contacts.findIndex(c => c.contactId.value === id.value);
    if (index >= 0) {
      this.contacts.splice(index, 1);
    }
  }

  async exists(email: ContactEmail): Promise<boolean> {
    const contact = await this.findByEmail(email);
    return contact !== null;
  }
}

// Mock email validation service
class MockEmailValidationService implements EmailValidationService {
  validateEmailFormat(email: string): Result<boolean> {
    return Result.ok(email.includes('@'));
  }

  async isDisposableEmail(email: string): Promise<Result<boolean>> {
    return Result.ok(false); // Always return false for testing
  }

  normalizeEmail(email: string): Result<ContactEmail> {
    return ContactEmail.create(email);
  }
}

describe('CreateContactUseCaseImpl', () => {
  let useCase: CreateContactUseCaseImpl;
  let mockRepository: MockContactRepository;
  let mockEmailService: MockEmailValidationService;

  beforeEach(() => {
    mockRepository = new MockContactRepository();
    mockEmailService = new MockEmailValidationService();
    useCase = new CreateContactUseCaseImpl(mockRepository, mockEmailService);
  });

  describe('execute', () => {
    it('should create contact successfully with valid data', async () => {
      const inputData = {
        email: 'john.doe@example.com',
        firstName: 'John',
        lastName: 'Doe',
        phone: '+1234567890',
      };
      const input = CreateContactInputDto.create(inputData);

      const result = await useCase.execute(input);

      expect(result.isSuccess).toBe(true);
      const output = result.getValue();
      
      expect(output.id).toBeDefined();
      expect(output.email).toBe('john.doe@example.com');
      expect(output.firstName).toBe('John');
      expect(output.lastName).toBe('Doe');
      expect(output.phone).toBe('+1234567890');
      expect(output.createdAt).toBeInstanceOf(Date);
    });

    it('should create contact without phone number', async () => {
      const inputData = {
        email: 'jane.doe@example.com',
        firstName: 'Jane',
        lastName: 'Doe',
      };
      const input = CreateContactInputDto.create(inputData);

      const result = await useCase.execute(input);

      expect(result.isSuccess).toBe(true);
      const output = result.getValue();
      
      expect(output.phone).toBeUndefined();
      expect(output.firstName).toBe('Jane');
      expect(output.lastName).toBe('Doe');
    });

    it('should fail with invalid email format', async () => {
      const inputData = {
        email: 'invalid-email',
        firstName: 'John',
        lastName: 'Doe',
      };
      const input = CreateContactInputDto.create(inputData);

      const result = await useCase.execute(input);

      expect(result.isFailure).toBe(true);
      expect(result.getError()).toContain('not valid');
    });

    it('should fail with empty first name', async () => {
      const inputData = {
        email: 'john.doe@example.com',
        firstName: '',
        lastName: 'Doe',
      };
      const input = CreateContactInputDto.create(inputData);

      const result = await useCase.execute(input);

      expect(result.isFailure).toBe(true);
      expect(result.getError()).toContain('not valid');
    });

    it('should fail with empty last name', async () => {
      const inputData = {
        email: 'john.doe@example.com',
        firstName: 'John',
        lastName: '',
      };
      const input = CreateContactInputDto.create(inputData);

      const result = await useCase.execute(input);

      expect(result.isFailure).toBe(true);
      expect(result.getError()).toContain('not valid');
    });

    it('should fail with invalid phone number', async () => {
      const inputData = {
        email: 'john.doe@example.com',
        firstName: 'John',
        lastName: 'Doe',
        phone: '123', // Too short
      };
      const input = CreateContactInputDto.create(inputData);

      const result = await useCase.execute(input);

      expect(result.isFailure).toBe(true);
      expect(result.getError()).toContain('not valid');
    });

    it('should persist contact to repository', async () => {
      const inputData = {
        email: 'john.doe@example.com',
        firstName: 'John',
        lastName: 'Doe',
      };
      const input = CreateContactInputDto.create(inputData);

      await useCase.execute(input);

      // Verify contact was saved to repository
      const contacts = await mockRepository.findAll();
      expect(contacts).toHaveLength(1);
      expect(contacts[0].email.value).toBe('john.doe@example.com');
    });
  });
});