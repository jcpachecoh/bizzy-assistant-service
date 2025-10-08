import { Contact } from '../../src/domain/contacts/entities/contact.entity';
import { ContactId } from '../../src/domain/contacts/value-objects/contact-id';
import { PersonName } from '../../src/domain/contacts/value-objects/person-name';
import { ContactEmail } from '../../src/domain/contacts/value-objects/contact-email';
import { PhoneNumber } from '../../src/domain/contacts/value-objects/phone-number';
import { logger, metrics } from '../../src/shared/observability';
import { createTestId } from './setup';

// Simple in-memory contact repository for testing
class InMemoryContactRepository {
  private contacts: Map<string, Contact> = new Map();

  async save(contact: Contact): Promise<void> {
    this.contacts.set(contact.contactId.value, contact);
  }

  async findById(id: ContactId): Promise<Contact | null> {
    return this.contacts.get(id.value) || null;
  }

  async findByEmail(email: ContactEmail): Promise<Contact | null> {
    for (const contact of this.contacts.values()) {
      if (contact.email.value === email.value) {
        return contact;
      }
    }
    return null;
  }

  async findAll(): Promise<Contact[]> {
    return Array.from(this.contacts.values());
  }

  async delete(id: ContactId): Promise<void> {
    this.contacts.delete(id.value);
  }
}

describe('Contact Repository Integration', () => {
  let repository: InMemoryContactRepository;

  beforeEach(() => {
    repository = new InMemoryContactRepository();
    logger.info('🧪 Setup contact repository for test');
  });

  afterEach(() => {
    metrics.recordUseCase('test_cleanup', true, 0);
  });

  describe('Contact CRUD Operations', () => {
    it('should store and retrieve a contact', async () => {
      const startTime = Date.now();
      
      // Arrange
      const contactResult = Contact.create({
        email: 'test@example.com',
        firstName: 'John',
        lastName: 'Doe',
        phone: '+1234567890',
      });

      expect(contactResult.isSuccess).toBe(true);
      const contact = contactResult.getValue();

      // Act
      await repository.save(contact);
      const retrievedContact = await repository.findById(contact.contactId);

      // Assert
      expect(retrievedContact).toBeDefined();
      expect(retrievedContact!.contactId.value).toBe(contact.contactId.value);
      expect(retrievedContact!.email.value).toBe('test@example.com');
      expect(retrievedContact!.firstName.value).toBe('John');
      expect(retrievedContact!.lastName.value).toBe('Doe');
      expect(retrievedContact!.phone?.value).toBe('+1234567890');

      // Record metrics
      const duration = Date.now() - startTime;
      metrics.recordUseCase('contact_crud_test', true, duration);
      logger.info('✅ Contact CRUD test completed', { 
        contactId: contact.contactId.value,
        duration 
      });
    });

    it('should return null for non-existent contact', async () => {
      const startTime = Date.now();
      
      // Arrange
      const nonExistentIdResult = ContactId.create();
      expect(nonExistentIdResult.isSuccess).toBe(true);
      const nonExistentId = nonExistentIdResult.getValue();

      // Act
      const result = await repository.findById(nonExistentId);

      // Assert
      expect(result).toBeNull();

      // Record metrics
      const duration = Date.now() - startTime;
      metrics.recordUseCase('contact_not_found_test', true, duration);
      logger.info('✅ Contact not found test completed', { 
        contactId: nonExistentId.value,
        duration 
      });
    });

    it('should find contact by email', async () => {
      const startTime = Date.now();
      
      // Arrange
      const contactResult = Contact.create({
        email: 'find@example.com',
        firstName: 'Jane',
        lastName: 'Smith',
      });

      expect(contactResult.isSuccess).toBe(true);
      const contact = contactResult.getValue();

      const emailResult = ContactEmail.create('find@example.com');
      expect(emailResult.isSuccess).toBe(true);
      const email = emailResult.getValue();

      // Act
      await repository.save(contact);
      const foundContact = await repository.findByEmail(email);

      // Assert
      expect(foundContact).toBeDefined();
      expect(foundContact!.contactId.value).toBe(contact.contactId.value);
      expect(foundContact!.email.value).toBe('find@example.com');

      // Record metrics
      const duration = Date.now() - startTime;
      metrics.recordUseCase('contact_find_by_email_test', true, duration);
      logger.info('✅ Contact find by email test completed', { 
        email: email.value,
        duration 
      });
    });

    it('should update existing contact', async () => {
      const startTime = Date.now();
      
      // Arrange
      const contactResult = Contact.create({
        email: 'update@example.com',
        firstName: 'Original',
        lastName: 'Name',
      });

      expect(contactResult.isSuccess).toBe(true);
      const contact = contactResult.getValue();

      await repository.save(contact);

      // Act
      const updateResult = contact.update({
        firstName: 'Updated',
        lastName: 'NewName',
        phone: '+9876543210',
      });

      expect(updateResult.isSuccess).toBe(true);
      
      await repository.save(contact);
      const updatedContact = await repository.findById(contact.contactId);

      // Assert
      expect(updatedContact).toBeDefined();
      expect(updatedContact!.firstName.value).toBe('Updated');
      expect(updatedContact!.lastName.value).toBe('NewName');
      expect(updatedContact!.phone?.value).toBe('+9876543210');
      expect(updatedContact!.version).toBeGreaterThan(1);

      // Record metrics
      const duration = Date.now() - startTime;
      metrics.recordUseCase('contact_update_test', true, duration);
      logger.info('✅ Contact update test completed', { 
        contactId: contact.contactId.value,
        duration 
      });
    });
  });

  describe('Contact Business Logic Integration', () => {
    it('should handle contact creation with validation', async () => {
      const startTime = Date.now();
      
      // Test invalid email
      const invalidEmailResult = Contact.create({
        email: 'invalid-email',
        firstName: 'Test',
        lastName: 'User',
      });

      expect(invalidEmailResult.isFailure).toBe(true);

      // Test valid contact
      const validContactResult = Contact.create({
        email: 'valid@example.com',
        firstName: 'Test',
        lastName: 'User',
      });

      expect(validContactResult.isSuccess).toBe(true);
      const contact = validContactResult.getValue();

      // Record metrics
      const duration = Date.now() - startTime;
      metrics.recordUseCase('contact_validation_test', true, duration);
      logger.info('✅ Contact validation test completed', { 
        contactId: contact.contactId.value,
        duration 
      });
    });

    it('should handle contact activity status', async () => {
      const startTime = Date.now();
      
      // Arrange
      const contactResult = Contact.create({
        email: 'active@example.com',
        firstName: 'Active',
        lastName: 'User',
      });

      expect(contactResult.isSuccess).toBe(true);
      const contact = contactResult.getValue();

      // Act & Assert
      expect(contact.isActive()).toBe(true); // New contact should be active

      // Record metrics
      const duration = Date.now() - startTime;
      metrics.recordUseCase('contact_activity_test', true, duration);
      logger.info('✅ Contact activity test completed', { 
        contactId: contact.contactId.value,
        isActive: contact.isActive(),
        duration 
      });
    });

    it('should generate proper snapshots', async () => {
      const startTime = Date.now();
      
      // Arrange
      const contactResult = Contact.create({
        email: 'snapshot@example.com',
        firstName: 'Snapshot',
        lastName: 'Test',
        phone: '+1111111111',
      });

      expect(contactResult.isSuccess).toBe(true);
      const contact = contactResult.getValue();

      // Act
      const snapshot = contact.toSnapshot();

      // Assert
      expect(snapshot.email).toBe('snapshot@example.com');
      expect(snapshot.firstName).toBe('Snapshot');
      expect(snapshot.lastName).toBe('Test');
      expect(snapshot.phone).toBe('+1111111111');
      expect(snapshot.version).toBe(1);
      expect(snapshot.id).toBe(contact.contactId.value);

      // Test round-trip
      const restoredResult = Contact.fromSnapshot(snapshot);
      expect(restoredResult.isSuccess).toBe(true);
      
      const restoredContact = restoredResult.getValue();
      expect(restoredContact.email.value).toBe(contact.email.value);
      expect(restoredContact.fullName).toBe(contact.fullName);

      // Record metrics
      const duration = Date.now() - startTime;
      metrics.recordUseCase('contact_snapshot_test', true, duration);
      logger.info('✅ Contact snapshot test completed', { 
        contactId: contact.contactId.value,
        duration 
      });
    });
  });

  describe('Performance and Load Testing', () => {
    it('should handle multiple concurrent operations', async () => {
      const startTime = Date.now();
      
      // Create multiple contacts concurrently
      const firstNames = ['Alice', 'Bob', 'Charlie', 'Diana', 'Eve', 'Frank', 'Grace', 'Henry', 'Ivy', 'Jack'];
      const contactPromises = Array.from({ length: 10 }, (_, i) => {
        const contactResult = Contact.create({
          email: `concurrent${i + 1}@example.com`,
          firstName: firstNames[i],
          lastName: 'Test',
        });
        
        if (contactResult.isFailure) {
          console.error('Contact creation failed:', contactResult.getError());
          throw new Error(`Failed to create contact ${i + 1}: ${contactResult.getError()}`);
        }
        
        const contact = contactResult.getValue();
        return repository.save(contact);
      });

      // Wait for all contacts to be saved
      await Promise.all(contactPromises);

      // Retrieve all contacts
      const allContacts = await repository.findAll();

      // Assert
      expect(allContacts).toHaveLength(10);

      // Record metrics
      const duration = Date.now() - startTime;
      metrics.recordUseCase('concurrent_operations_test', true, duration);
      logger.info('✅ Concurrent operations test completed', { 
        contactCount: allContacts.length,
        duration 
      });
    });
  });
});