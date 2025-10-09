import { ValueObject, Result, ValueObjectProps } from '@shared/kernel';
import { InvalidPersonNameError } from '@shared/errors';

interface PersonNameProps extends ValueObjectProps {
  value: string;
}

export class PersonName extends ValueObject<PersonNameProps> {
  private constructor(props: PersonNameProps) {
    super(props);
  }

  public get value(): string {
    return this.props.value;
  }

  public static create(name: string): Result<PersonName> {
    if (!this.isValidName(name)) {
      return Result.fail(new InvalidPersonNameError(name).message);
    }

    const trimmedName = name.trim();
    return Result.ok(new PersonName({ value: trimmedName }));
  }

  private static isValidName(name: string): boolean {
    if (!name || typeof name !== 'string') {
      return false;
    }

    const trimmedName = name.trim();
    
    // Must be between 1 and 50 characters
    if (trimmedName.length < 1 || trimmedName.length > 50) {
      return false;
    }

    // Only letters, spaces, hyphens, and apostrophes
    const nameRegex = /^[a-zA-Z\s'-]+$/;
    return nameRegex.test(trimmedName);
  }

  public toString(): string {
    return this.props.value;
  }
}