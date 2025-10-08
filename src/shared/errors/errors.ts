export abstract class DomainError extends Error {
  constructor(message: string) {
    super(message);
    this.name = this.constructor.name;
  }
}

export abstract class ApplicationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = this.constructor.name;
  }
}

export abstract class InfrastructureError extends Error {
  constructor(message: string, public readonly cause?: Error) {
    super(message);
    this.name = this.constructor.name;
  }
}

// Domain Errors
export class InvalidEmailError extends DomainError {
  constructor(email: string) {
    super(`Email "${email}" is not valid`);
  }
}

export class InvalidPersonNameError extends DomainError {
  constructor(name: string) {
    super(`Person name "${name}" is not valid`);
  }
}

export class InvalidPhoneNumberError extends DomainError {
  constructor(phone: string) {
    super(`Phone number "${phone}" is not valid`);
  }
}

export class ContactInvariantViolationError extends DomainError {
  constructor(message: string) {
    super(`Contact invariant violation: ${message}`);
  }
}

// Application Errors
export class ContactNotFoundError extends ApplicationError {
  constructor(identifier: string) {
    super(`Contact not found: ${identifier}`);
  }
}

export class ContactAlreadyExistsError extends ApplicationError {
  constructor(email: string) {
    super(`Contact with email "${email}" already exists`);
  }
}

export class UseCaseValidationError extends ApplicationError {
  constructor(message: string) {
    super(`Use case validation failed: ${message}`);
  }
}

// Infrastructure Errors
export class DatabaseError extends InfrastructureError {
  constructor(message: string, cause?: Error) {
    super(`Database error: ${message}`, cause);
  }
}

export class CacheError extends InfrastructureError {
  constructor(message: string, cause?: Error) {
    super(`Cache error: ${message}`, cause);
  }
}

export class ExternalServiceError extends InfrastructureError {
  constructor(service: string, message: string, cause?: Error) {
    super(`External service error (${service}): ${message}`, cause);
  }
}