import { Contact } from '../../../src/domain/contacts/entities/contact.entity';

describe('Contact Entity', () => {
  describe('create', () => {
    it('should create contact with valid data', () => {
      const result = Contact.create({
        email: 'john.doe@example.com',
        firstName: 'John',
        lastName: 'Doe',
        phone: '+1234567890',
      });

      expect(result.isSuccess).toBe(true);
      const contact = result.getValue();
      
      expect(contact.email.value).toBe('john.doe@example.com');
      expect(contact.firstName.value).toBe('John');
      expect(contact.lastName.value).toBe('Doe');
      expect(contact.phone?.value).toBe('+1234567890'); // Normalized
      expect(contact.fullName).toBe('John Doe');
      expect(contact.version).toBe(1);
    });

    it('should create contact without phone', () => {
      const result = Contact.create({
        email: 'john.doe@example.com',
        firstName: 'John',
        lastName: 'Doe',
      });

      expect(result.isSuccess).toBe(true);
      const contact = result.getValue();
      
      expect(contact.phone).toBeUndefined();
    });

    it('should fail with invalid email', () => {
      const result = Contact.create({
        email: 'invalid-email',
        firstName: 'John',
        lastName: 'Doe',
      });

      expect(result.isFailure).toBe(true);
      expect(result.getError()).toContain('not valid');
    });

    it('should fail with invalid first name', () => {
      const result = Contact.create({
        email: 'john.doe@example.com',
        firstName: '',
        lastName: 'Doe',
      });

      expect(result.isFailure).toBe(true);
      expect(result.getError()).toContain('not valid');
    });

    it('should generate domain event when created', () => {
      const result = Contact.create({
        email: 'john.doe@example.com',
        firstName: 'John',
        lastName: 'Doe',
        phone: '+1234567890',
      });
      
      const contact = result.getValue();
      const events = contact.getUncommittedEvents();

      expect(events).toHaveLength(1);
      expect(events[0].eventType).toBe('ContactCreated');
      expect(events[0].aggregateId).toBe(contact.contactId.value);
    });
  });

  describe('update', () => {
    let contact: Contact;

    beforeEach(() => {
      const result = Contact.create({
        email: 'john.doe@example.com',
        firstName: 'John',
        lastName: 'Doe',
        phone: '+1234567890',
      });
      contact = result.getValue();
      contact.clearEvents(); // Clear creation event
    });

    it('should update first name', () => {
      const result = contact.update({ firstName: 'Jane' });

      expect(result.isSuccess).toBe(true);
      expect(contact.firstName.value).toBe('Jane');
      expect(contact.fullName).toBe('Jane Doe');
      expect(contact.version).toBe(2);
    });

    it('should update last name', () => {
      const result = contact.update({ lastName: 'Smith' });

      expect(result.isSuccess).toBe(true);
      expect(contact.lastName.value).toBe('Smith');
      expect(contact.fullName).toBe('John Smith');
      expect(contact.version).toBe(2);
    });

    it('should update phone', () => {
      const result = contact.update({ phone: '(987) 654-3210' });

      expect(result.isSuccess).toBe(true);
      expect(contact.phone?.value).toBe('+19876543210');
      expect(contact.version).toBe(2);
    });

    it('should clear phone when empty string provided', () => {
      const result = contact.update({ phone: '' });

      expect(result.isSuccess).toBe(true);
      expect(contact.phone).toBeUndefined();
      expect(contact.version).toBe(2);
    });

    it('should update multiple fields', () => {
      const result = contact.update({
        firstName: 'Jane',
        lastName: 'Smith',
        phone: '(987) 654-3210',
      });

      expect(result.isSuccess).toBe(true);
      expect(contact.firstName.value).toBe('Jane');
      expect(contact.lastName.value).toBe('Smith');
      expect(contact.phone?.value).toBe('+19876543210');
      expect(contact.fullName).toBe('Jane Smith');
      expect(contact.version).toBe(2);
    });

    it('should fail with invalid first name', () => {
      const result = contact.update({ firstName: '' });

      expect(result.isFailure).toBe(true);
      expect(result.getError()).toContain('not valid');
      expect(contact.firstName.value).toBe('John'); // Unchanged
      expect(contact.version).toBe(1); // Unchanged
    });

    it('should generate domain event when updated', () => {
      contact.update({ firstName: 'Jane' });
      const events = contact.getUncommittedEvents();

      expect(events).toHaveLength(1);
      expect(events[0].eventType).toBe('ContactUpdated');
      expect(events[0].aggregateId).toBe(contact.contactId.value);
    });

    it('should generate event when field value provided', () => {
      contact.update({ firstName: 'John' }); // Same value but still recorded as update
      const events = contact.getUncommittedEvents();

      expect(events).toHaveLength(1);
      expect(events[0].eventType).toBe('ContactUpdated');
    });
  });

  describe('isActive', () => {
    it('should return true for recently created contact', () => {
      const result = Contact.create({
        email: 'john.doe@example.com',
        firstName: 'John',
        lastName: 'Doe',
      });
      const contact = result.getValue();

      expect(contact.isActive()).toBe(true);
    });
  });

  describe('toSnapshot and fromSnapshot', () => {
    it('should serialize and deserialize correctly', () => {
      const originalResult = Contact.create({
        email: 'john.doe@example.com',
        firstName: 'John',
        lastName: 'Doe',
        phone: '+1234567890',
      });
      const originalContact = originalResult.getValue();
      
      const snapshot = originalContact.toSnapshot();
      const restoredResult = Contact.fromSnapshot(snapshot);

      expect(restoredResult.isSuccess).toBe(true);
      const restoredContact = restoredResult.getValue();

      expect(restoredContact.contactId.value).toBe(originalContact.contactId.value);
      expect(restoredContact.email.value).toBe(originalContact.email.value);
      expect(restoredContact.firstName.value).toBe(originalContact.firstName.value);
      expect(restoredContact.lastName.value).toBe(originalContact.lastName.value);
      expect(restoredContact.phone?.value).toBe(originalContact.phone?.value);
      expect(restoredContact.version).toBe(originalContact.version);
    });
  });
});