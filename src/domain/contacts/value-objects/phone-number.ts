import { ValueObject, Result, ValueObjectProps } from '@shared/kernel';
import { InvalidPhoneNumberError } from '@shared/errors';

interface PhoneNumberProps extends ValueObjectProps {
  value: string;
}

export class PhoneNumber extends ValueObject<PhoneNumberProps> {
  private constructor(props: PhoneNumberProps) {
    super(props);
  }

  public get value(): string {
    return this.props.value;
  }

  public static create(phone: string): Result<PhoneNumber> {
    if (!this.isValidPhoneNumber(phone)) {
      return Result.fail(new InvalidPhoneNumberError(phone).message);
    }

    const normalizedPhone = this.normalizePhoneNumber(phone);
    return Result.ok(new PhoneNumber({ value: normalizedPhone }));
  }

  private static isValidPhoneNumber(phone: string): boolean {
    if (!phone || typeof phone !== 'string') {
      return false;
    }

    // Remove all non-digit characters for validation
    const digitsOnly = phone.replace(/\D/g, '');
    
    // Must have between 10 and 15 digits (international format)
    return digitsOnly.length >= 10 && digitsOnly.length <= 15;
  }

  private static normalizePhoneNumber(phone: string): string {
    // Remove all non-digit characters except + at the beginning
    const normalized = phone.replace(/[^\d+]/g, '');
    
    // If it doesn't start with +, assume it's a local number
    if (!normalized.startsWith('+')) {
      return `+1${normalized}`; // Default to US/Canada
    }
    
    return normalized;
  }

  public toString(): string {
    return this.props.value;
  }

  public getDisplayFormat(): string {
    const digits = this.props.value.replace(/\D/g, '');
    
    if (digits.length === 11 && digits.startsWith('1')) {
      // US/Canada format
      const areaCode = digits.slice(1, 4);
      const exchange = digits.slice(4, 7);
      const number = digits.slice(7);
      return `+1 (${areaCode}) ${exchange}-${number}`;
    }
    
    return this.props.value; // Return as-is for other formats
  }
}