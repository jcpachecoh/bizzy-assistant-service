import { Result } from './result';

export interface ValueObjectProps {
  [index: string]: unknown;
}

export abstract class ValueObject<T extends ValueObjectProps> {
  protected readonly props: T;

  constructor(props: T) {
    this.props = Object.freeze(props);
  }

  public equals(vo?: ValueObject<T>): boolean {
    if (vo === null || vo === undefined) {
      return false;
    }

    if (vo.props === undefined) {
      return false;
    }

    return JSON.stringify(this.props) === JSON.stringify(vo.props);
  }

  public getProps(): T {
    return this.props;
  }

  protected static isValidString(value: string, minLength = 1): boolean {
    return typeof value === 'string' && value.trim().length >= minLength;
  }

  protected static createResult<T>(
    valueObject: T,
    error?: string
  ): Result<T> {
    return error ? Result.fail<T>(error) : Result.ok<T>(valueObject);
  }
}