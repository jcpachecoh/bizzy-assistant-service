import { Result, BaseUseCase } from '@shared/kernel';
import { Contact } from '@domain/contacts';
import { ContactRepository } from '@domain/contacts';
import { ContactEmail, ContactId } from '@domain/contacts';
import { CreateContactInputDto, CreateContactOutputDto } from '../dtos';
import { CreateContactUseCase } from '../ports';

export class CreateContactUseCaseImpl extends BaseUseCase<CreateContactInputDto, CreateContactOutputDto> implements CreateContactUseCase {
  constructor(
    private readonly contactRepository: ContactRepository
  ) {
    super();
  }

  async execute(input: CreateContactInputDto): Promise<Result<CreateContactOutputDto>> {
    try {
      // 1. Validate email format and create value object
      const emailResult = ContactEmail.create(input.email);
      if (emailResult.isFailure) {
        return Result.fail(emailResult.getError());
      }

      // 2. Check if contact already exists
      const existingContact = await this.contactRepository.findByEmail(emailResult.getValue());
      if (existingContact) {
        return Result.fail(`Contact with email ${input.email} already exists`);
      }

      // 3. Create contact entity
      const contactResult = Contact.create({
        email: input.email,
        firstName: input.firstName,
        lastName: input.lastName,
        phone: input.phone,
      });

      if (contactResult.isFailure) {
        return Result.fail(contactResult.getError());
      }

      // 4. Save contact
      const contact = contactResult.getValue();
      await this.contactRepository.save(contact);

      // 5. Return output DTO
      const snapshot = contact.toSnapshot();
      const output = new CreateContactOutputDto(
        snapshot.id,
        snapshot.email,
        snapshot.firstName,
        snapshot.lastName,
        snapshot.createdAt,
        snapshot.phone
      );

      return Result.ok(output);
    } catch (error) {
      return Result.fail(`Failed to create contact: ${error}`);
    }
  }
}