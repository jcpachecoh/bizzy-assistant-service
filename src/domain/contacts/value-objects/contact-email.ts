import { ValueObject, Result, ValueObjectProps } from '@shared/kernel';
import { InvalidEmailError } from '@shared/errors';

interface ContactEmailProps extends ValueObjectProps {
  value: string;
}

export class ContactEmail extends ValueObject<ContactEmailProps> {
  private constructor(props: ContactEmailProps) {
    super(props);
  }

  public get value(): string {
    return this.props.value;
  }

  public static create(email: string): Result<ContactEmail> {
    if (!this.isValidEmail(email)) {
      return Result.fail(new InvalidEmailError(email).message);
    }

    const normalizedEmail = email.toLowerCase().trim();
    return Result.ok(new ContactEmail({ value: normalizedEmail }));
  }

  private static isValidEmail(email: string): boolean {
    if (!email || typeof email !== 'string') {
      return false;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email.trim());
  }

  public toString(): string {
    return this.props.value;
  }
}