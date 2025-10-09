import { ContactEmail } from '../value-objects';
import { Result } from '@shared/kernel';

export interface EmailValidationService {
  validateEmailFormat(email: string): Result<boolean>;
  isDisposableEmail(email: string): Promise<Result<boolean>>;
  normalizeEmail(email: string): Result<ContactEmail>;
}

export class DomainEmailValidationService implements EmailValidationService {
  validateEmailFormat(email: string): Result<boolean> {
    const emailResult = ContactEmail.create(email);
    return Result.ok(emailResult.isSuccess);
  }

  async isDisposableEmail(email: string): Promise<Result<boolean>> {
    // Simple implementation - in production, this would check against a real service
    const disposableDomains = [
      '10minutemail.com',
      'tempmail.org',
      'guerrillamail.com',
      'mailinator.com',
    ];

    const domain = email.split('@')[1]?.toLowerCase();
    const isDisposable = disposableDomains.includes(domain);
    
    return Result.ok(isDisposable);
  }

  normalizeEmail(email: string): Result<ContactEmail> {
    return ContactEmail.create(email);
  }
}