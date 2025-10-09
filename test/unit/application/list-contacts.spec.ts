import { ListContactsUseCaseImpl } from '../../../src/application/contacts/use-cases/list-contacts.use-case';
import { ListContactsInputDto } from '../../../src/application/contacts/dtos/list-contacts.dto';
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

describe('ListContactsUseCaseImpl', () => {
  let useCase: ListContactsUseCaseImpl;
  let mockRepository: MockContactRepository;

  beforeEach(async () => {
    mockRepository = new MockContactRepository();
    useCase = new ListContactsUseCaseImpl(mockRepository);
  });

  describe('execute', () => {
    it('should return empty list when no contacts exist', async () => {
      const inputData = {};
      const input = ListContactsInputDto.create(inputData);

      const result = await useCase.execute(input);

      expect(result.isSuccess).toBe(true);
      const output = result.getValue();
      
      expect(output.contacts).toHaveLength(0);
      expect(output.total).toBe(0);
      expect(output.limit).toBe(10); // Default limit
      expect(output.offset).toBe(0); // Default offset
    });

    it('should return all contacts when no pagination specified', async () => {
      // Create test contacts
      const contact1Result = Contact.create({
        email: 'john.doe@example.com',
        firstName: 'John',
        lastName: 'Doe',
      });
      const contact2Result = Contact.create({
        email: 'jane.smith@example.com',
        firstName: 'Jane',
        lastName: 'Smith',
      });

      await mockRepository.save(contact1Result.getValue());
      await mockRepository.save(contact2Result.getValue());

      const inputData = {};
      const input = ListContactsInputDto.create(inputData);

      const result = await useCase.execute(input);

      expect(result.isSuccess).toBe(true);
      const output = result.getValue();
      
      expect(output.contacts).toHaveLength(2);
      expect(output.total).toBe(2);
      expect(output.contacts[0].email).toBe('john.doe@example.com');
      expect(output.contacts[1].email).toBe('jane.smith@example.com');
    });

    it('should respect limit parameter', async () => {
      // Create multiple test contacts with valid names
      const names = ['Alice', 'Bob', 'Charlie', 'Diana', 'Edward'];
      for (let i = 0; i < 5; i++) {
        const contactResult = Contact.create({
          email: `user${i + 1}@example.com`,
          firstName: names[i],
          lastName: 'Test',
        });
        await mockRepository.save(contactResult.getValue());
      }

      const inputData = { limit: 3 };
      const input = ListContactsInputDto.create(inputData);

      const result = await useCase.execute(input);

      expect(result.isSuccess).toBe(true);
      const output = result.getValue();
      
      expect(output.contacts).toHaveLength(3);
      expect(output.total).toBe(3); // Returns the count of returned contacts, not total available
      expect(output.limit).toBe(3);
    });

    it('should respect offset parameter', async () => {
      // Create multiple test contacts
      const names = ['Alice', 'Bob', 'Charlie', 'Diana', 'Edward'];
      for (let i = 0; i < 5; i++) {
        const contactResult = Contact.create({
          email: `user${i + 1}@example.com`,
          firstName: names[i],
          lastName: 'Test',
        });
        await mockRepository.save(contactResult.getValue());
      }

      const inputData = { offset: 2 };
      const input = ListContactsInputDto.create(inputData);

      const result = await useCase.execute(input);

      expect(result.isSuccess).toBe(true);
      const output = result.getValue();
      
      expect(output.contacts).toHaveLength(3); // 5 - 2 offset
      expect(output.total).toBe(3); // Returns count of returned contacts
      expect(output.offset).toBe(2);
      expect(output.contacts[0].email).toBe('user3@example.com'); // Third contact after offset
    });

    it('should respect both limit and offset parameters', async () => {
      // Create multiple test contacts
      const names = ['Alice', 'Bob', 'Charlie', 'Diana', 'Edward', 'Frank', 'Grace', 'Henry', 'Iris', 'Jack'];
      for (let i = 0; i < 10; i++) {
        const contactResult = Contact.create({
          email: `user${i + 1}@example.com`,
          firstName: names[i],
          lastName: 'Test',
        });
        await mockRepository.save(contactResult.getValue());
      }

      const inputData = { limit: 3, offset: 2 };
      const input = ListContactsInputDto.create(inputData);

      const result = await useCase.execute(input);

      expect(result.isSuccess).toBe(true);
      const output = result.getValue();
      
      expect(output.contacts).toHaveLength(3);
      expect(output.total).toBe(3); // Returns count of returned contacts
      expect(output.limit).toBe(3);
      expect(output.offset).toBe(2);
      expect(output.contacts[0].email).toBe('user3@example.com'); // Third contact after offset
    });

    it('should handle offset beyond available contacts', async () => {
      // Create 3 test contacts
      const names = ['Alice', 'Bob', 'Charlie'];
      for (let i = 0; i < 3; i++) {
        const contactResult = Contact.create({
          email: `user${i + 1}@example.com`,
          firstName: names[i],
          lastName: 'Test',
        });
        await mockRepository.save(contactResult.getValue());
      }

      const inputData = { offset: 10 };
      const input = ListContactsInputDto.create(inputData);

      const result = await useCase.execute(input);

      expect(result.isSuccess).toBe(true);
      const output = result.getValue();
      
      expect(output.contacts).toHaveLength(0);
      expect(output.total).toBe(0); // No contacts returned
      expect(output.offset).toBe(10);
    });

    it('should return correct contact data structure', async () => {
      const contactResult = Contact.create({
        email: 'john.doe@example.com',
        firstName: 'John',
        lastName: 'Doe',
        phone: '+1234567890',
      });
      await mockRepository.save(contactResult.getValue());

      const inputData = {};
      const input = ListContactsInputDto.create(inputData);

      const result = await useCase.execute(input);

      expect(result.isSuccess).toBe(true);
      const output = result.getValue();
      
      expect(output.contacts).toHaveLength(1);
      
      const contactDto = output.contacts[0];
      expect(contactDto.id).toBeDefined();
      expect(contactDto.email).toBe('john.doe@example.com');
      expect(contactDto.firstName).toBe('John');
      expect(contactDto.lastName).toBe('Doe');
      expect(contactDto.phone).toBe('+1234567890');
      expect(contactDto.createdAt).toBeInstanceOf(Date);
    });
  });
});