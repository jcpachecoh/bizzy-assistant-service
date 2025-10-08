import { PersonName } from '../../../src/domain/contacts/value-objects/person-name';

describe('PersonName', () => {
  describe('create', () => {
    it('should create valid person name', () => {
      const result = PersonName.create('John');
      
      expect(result.isSuccess).toBe(true);
      expect(result.getValue().value).toBe('John');
    });

    it('should trim whitespace', () => {
      const result = PersonName.create('  John  ');
      
      expect(result.isSuccess).toBe(true);
      expect(result.getValue().value).toBe('John');
    });

    it('should accept names with hyphens', () => {
      const result = PersonName.create('Mary-Jane');
      
      expect(result.isSuccess).toBe(true);
      expect(result.getValue().value).toBe('Mary-Jane');
    });

    it('should accept names with apostrophes', () => {
      const result = PersonName.create("O'Connor");
      
      expect(result.isSuccess).toBe(true);
      expect(result.getValue().value).toBe("O'Connor");
    });

    it('should accept names with spaces', () => {
      const result = PersonName.create('Jean Luc');
      
      expect(result.isSuccess).toBe(true);
      expect(result.getValue().value).toBe('Jean Luc');
    });

    it('should reject empty name', () => {
      const result = PersonName.create('');
      
      expect(result.isFailure).toBe(true);
      expect(result.getError()).toContain('not valid');
    });

    it('should reject whitespace-only name', () => {
      const result = PersonName.create('   ');
      
      expect(result.isFailure).toBe(true);
      expect(result.getError()).toContain('not valid');
    });

    it('should reject names with numbers', () => {
      const result = PersonName.create('John123');
      
      expect(result.isFailure).toBe(true);
      expect(result.getError()).toContain('not valid');
    });

    it('should reject names with special characters', () => {
      const result = PersonName.create('John@Doe');
      
      expect(result.isFailure).toBe(true);
      expect(result.getError()).toContain('not valid');
    });

    it('should reject names that are too long', () => {
      const longName = 'a'.repeat(51);
      const result = PersonName.create(longName);
      
      expect(result.isFailure).toBe(true);
      expect(result.getError()).toContain('not valid');
    });
  });

  describe('equals', () => {
    it('should return true for same name', () => {
      const name1 = PersonName.create('John').getValue();
      const name2 = PersonName.create('John').getValue();
      
      expect(name1.equals(name2)).toBe(true);
    });

    it('should return false for different names', () => {
      const name1 = PersonName.create('John').getValue();
      const name2 = PersonName.create('Jane').getValue();
      
      expect(name1.equals(name2)).toBe(false);
    });
  });
});