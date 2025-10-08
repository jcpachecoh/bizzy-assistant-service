import { Result, BaseUseCase } from '@shared/kernel';
import { Contact, ContactRepository, ContactEmail, EmailValidationService } from '@domain/contacts';
import { ContactAlreadyExistsError } from '@shared/errors';
import { CreateContactInputDto, CreateContactOutputDto } from '../dtos';
import { CreateContactUseCase } from '../ports';

export class CreateContactUseCaseImpl extends BaseUseCase<CreateContactInputDto, CreateContactOutputDto> implements CreateContactUseCase {
  constructor(
    private readonly contactRepository: ContactRepository,
    private readonly emailValidationService: EmailValidationService
  ) {
    super();
  }

  async execute(input: CreateContactInputDto): Promise<Result<CreateContactOutputDto>> {
    return this.executeImpl(input, async (input) => {
      // 1. Validate email format
      const emailValidationResult = this.emailValidationService.validateEmailFormat(input.email);
      if (emailValidationResult.isFailure) {
        return Result.fail(emailValidationResult.getError());
      }

      // 2. Check if email is disposable
      const isDisposableResult = await this.emailValidationService.isDisposableEmail(input.email);
      if (isDisposableResult.isFailure) {
        return Result.fail(isDisposableResult.getError());
      }

      if (isDisposableResult.getValue()) {
        return Result.fail('Disposable email addresses are not allowed');
      }

      // 3. Normalize email
      const emailResult = ContactEmail.create(input.email);
      if (emailResult.isFailure) {
        return Result.fail(emailResult.getError());
      }

      // 4. Check if contact already exists
      const existingContact = await this.contactRepository.findByEmail(emailResult.getValue());
      if (existingContact) {
        return Result.fail(new ContactAlreadyExistsError(input.email).message);
      }

      // 5. Create contact
      const contactResult = Contact.create({
        email: input.email,
        firstName: input.firstName,
        lastName: input.lastName,
        phone: input.phone,
      });

      if (contactResult.isFailure) {
        return Result.fail(contactResult.getError());
      }

      // 6. Save contact
      const contact = contactResult.getValue();
      await this.contactRepository.save(contact);

      // 7. Return output DTO
      const output = new CreateContactOutputDto(
        contact.id,
        contact.email.value,
        contact.firstName.value,
        contact.lastName.value,
        contact.createdAt,
        contact.phone?.value
      );

      return Result.ok(output);
    });
  }
}