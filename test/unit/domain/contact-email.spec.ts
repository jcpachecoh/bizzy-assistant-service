import { ContactEmail } from '../../../src/domain/contacts/value-objects/contact-email';

describe('ContactEmail', () => {
  describe('create', () => {
    it('should create valid email', () => {
      const result = ContactEmail.create('test@example.com');
      
      expect(result.isSuccess).toBe(true);
      expect(result.getValue().value).toBe('test@example.com');
    });

    it('should normalize email to lowercase', () => {
      const result = ContactEmail.create('TEST@EXAMPLE.COM');
      
      expect(result.isSuccess).toBe(true);
      expect(result.getValue().value).toBe('test@example.com');
    });

    it('should reject invalid email format', () => {
      const result = ContactEmail.create('invalid-email');
      
      expect(result.isFailure).toBe(true);
      expect(result.getError()).toContain('not valid');
    });

    it('should reject empty email', () => {
      const result = ContactEmail.create('');
      
      expect(result.isFailure).toBe(true);
      expect(result.getError()).toContain('not valid');
    });

    it('should reject email without domain', () => {
      const result = ContactEmail.create('test@');
      
      expect(result.isFailure).toBe(true);
      expect(result.getError()).toContain('not valid');
    });

    it('should reject email without username', () => {
      const result = ContactEmail.create('@example.com');
      
      expect(result.isFailure).toBe(true);
      expect(result.getError()).toContain('not valid');
    });
  });

  describe('equals', () => {
    it('should return true for same email', () => {
      const email1 = ContactEmail.create('test@example.com').getValue();
      const email2 = ContactEmail.create('test@example.com').getValue();
      
      expect(email1.equals(email2)).toBe(true);
    });

    it('should return false for different emails', () => {
      const email1 = ContactEmail.create('test1@example.com').getValue();
      const email2 = ContactEmail.create('test2@example.com').getValue();
      
      expect(email1.equals(email2)).toBe(false);
    });

    it('should return true for emails with different cases', () => {
      const email1 = ContactEmail.create('test@example.com').getValue();
      const email2 = ContactEmail.create('TEST@EXAMPLE.COM').getValue();
      
      expect(email1.equals(email2)).toBe(true);
    });
  });

  describe('toString', () => {
    it('should return email value', () => {
      const email = ContactEmail.create('test@example.com').getValue();
      
      expect(email.toString()).toBe('test@example.com');
    });
  });
});