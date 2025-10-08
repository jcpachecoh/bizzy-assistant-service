import { UpdateContactUseCaseImpl } from '../../../src/application/contacts/use-cases/update-contact.use-case';
import { UpdateContactInputDto } from '../../../src/application/contacts/dtos/update-contact.dto';
import { ContactRepository } from '../../../src/domain/contacts/repositories/contact.repository';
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
    return [...this.contacts];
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

describe('UpdateContactUseCaseImpl', () => {
  let useCase: UpdateContactUseCaseImpl;
  let mockRepository: MockContactRepository;
  let existingContact: Contact;

  beforeEach(async () => {
    mockRepository = new MockContactRepository();
    useCase = new UpdateContactUseCaseImpl(mockRepository);

    // Create an existing contact for testing
    const contactResult = Contact.create({
      email: 'john.doe@example.com',
      firstName: 'John',
      lastName: 'Doe',
      phone: '+1234567890',
    });
    existingContact = contactResult.getValue();
    await mockRepository.save(existingContact);
  });

  describe('execute', () => {
    it('should update contact first name successfully', async () => {
      const inputData = {
        id: existingContact.contactId.value,
        firstName: 'Jane',
      };
      const input = UpdateContactInputDto.create(inputData);

      const result = await useCase.execute(input);

      expect(result.isSuccess).toBe(true);
      const output = result.getValue();
      
      expect(output.id).toBe(existingContact.contactId.value);
      expect(output.firstName).toBe('Jane');
      expect(output.lastName).toBe('Doe'); // Unchanged
      expect(output.phone).toBe('+1234567890'); // Unchanged
    });

    it('should update contact last name successfully', async () => {
      const inputData = {
        id: existingContact.contactId.value,
        lastName: 'Smith',
      };
      const input = UpdateContactInputDto.create(inputData);

      const result = await useCase.execute(input);

      expect(result.isSuccess).toBe(true);
      const output = result.getValue();
      
      expect(output.firstName).toBe('John'); // Unchanged
      expect(output.lastName).toBe('Smith');
    });

    it('should update contact phone successfully', async () => {
      const inputData = {
        id: existingContact.contactId.value,
        phone: '(987) 654-3210',
      };
      const input = UpdateContactInputDto.create(inputData);

      const result = await useCase.execute(input);

      expect(result.isSuccess).toBe(true);
      const output = result.getValue();
      
      expect(output.phone).toBe('+19876543210'); // Normalized
    });

    it('should update multiple fields successfully', async () => {
      const inputData = {
        id: existingContact.contactId.value,
        firstName: 'Jane',
        lastName: 'Smith',
        phone: '(987) 654-3210',
      };
      const input = UpdateContactInputDto.create(inputData);

      const result = await useCase.execute(input);

      expect(result.isSuccess).toBe(true);
      const output = result.getValue();
      
      expect(output.firstName).toBe('Jane');
      expect(output.lastName).toBe('Smith');
      expect(output.phone).toBe('+19876543210');
    });

    it('should clear phone number when empty string provided', async () => {
      const inputData = {
        id: existingContact.contactId.value,
        phone: '',
      };
      const input = UpdateContactInputDto.create(inputData);

      const result = await useCase.execute(input);

      expect(result.isSuccess).toBe(true);
      const output = result.getValue();
      
      expect(output.phone).toBeUndefined();
    });

    it('should fail when contact not found', async () => {
      const inputData = {
        id: 'non-existent-id',
        firstName: 'Jane',
      };
      const input = UpdateContactInputDto.create(inputData);

      const result = await useCase.execute(input);

      expect(result.isFailure).toBe(true);
      expect(result.getError()).toContain('not found');
    });

    it('should fail with invalid first name', async () => {
      const inputData = {
        id: existingContact.contactId.value,
        firstName: '',
      };
      const input = UpdateContactInputDto.create(inputData);

      const result = await useCase.execute(input);

      expect(result.isFailure).toBe(true);
      expect(result.getError()).toContain('not valid');
    });

    it('should fail with invalid last name', async () => {
      const inputData = {
        id: existingContact.contactId.value,
        lastName: '',
      };
      const input = UpdateContactInputDto.create(inputData);

      const result = await useCase.execute(input);

      expect(result.isFailure).toBe(true);
      expect(result.getError()).toContain('not valid');
    });

    it('should fail with invalid phone number', async () => {
      const inputData = {
        id: existingContact.contactId.value,
        phone: '123', // Too short
      };
      const input = UpdateContactInputDto.create(inputData);

      const result = await useCase.execute(input);

      expect(result.isFailure).toBe(true);
      expect(result.getError()).toContain('not valid');
    });

    it('should fail with invalid contact ID format', async () => {
      const inputData = {
        id: 'invalid-uuid',
        firstName: 'Jane',
      };
      const input = UpdateContactInputDto.create(inputData);

      const result = await useCase.execute(input);

      expect(result.isFailure).toBe(true);
      expect(result.getError()).toContain('Contact not found');
    });
  });
});