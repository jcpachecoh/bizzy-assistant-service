import { Result } from '@shared/kernel';

// Simple UUID generation without external dependency
function generateUuid(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
    const r = Math.random() * 16 | 0;
    const v = c === 'x' ? r : (r & 0x3 | 0x8);
    return v.toString(16);
  });
}

export class ContactId {
  private readonly _value: string;

  private constructor(value: string) {
    this._value = value;
  }

  public get value(): string {
    return this._value;
  }

  public static create(id?: string): Result<ContactId> {
    const idValue = id || generateUuid();
    
    if (!idValue || idValue.trim().length === 0) {
      return Result.fail('Contact ID cannot be empty');
    }

    return Result.ok(new ContactId(idValue));
  }

  public equals(other: ContactId): boolean {
    return this._value === other._value;
  }

  public toString(): string {
    return this._value;
  }
}