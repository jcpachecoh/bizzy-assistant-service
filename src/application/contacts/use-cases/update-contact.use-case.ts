import { Result, BaseUseCase } from '@shared/kernel';
import { ContactRepository, ContactId } from '@domain/contacts';
import { ContactNotFoundError } from '@shared/errors';
import { UpdateContactInputDto, UpdateContactOutputDto } from '../dtos';
import { UpdateContactUseCase } from '../ports';

export class UpdateContactUseCaseImpl extends BaseUseCase<UpdateContactInputDto, UpdateContactOutputDto> implements UpdateContactUseCase {
  constructor(
    private readonly contactRepository: ContactRepository
  ) {
    super();
  }

  async execute(input: UpdateContactInputDto): Promise<Result<UpdateContactOutputDto>> {
    return this.executeImpl(input, async (input) => {
      // 1. Parse contact ID
      const contactIdResult = ContactId.create(input.id);
      if (contactIdResult.isFailure) {
        return Result.fail(contactIdResult.getError());
      }

      // 2. Find existing contact
      const contact = await this.contactRepository.findById(contactIdResult.getValue());
      if (!contact) {
        return Result.fail(new ContactNotFoundError(input.id).message);
      }

      // 3. Update contact
      const updateResult = contact.update({
        firstName: input.firstName,
        lastName: input.lastName,
        phone: input.phone,
      });

      if (updateResult.isFailure) {
        return Result.fail(updateResult.getError());
      }

      // 4. Save updated contact
      await this.contactRepository.save(contact);

      // 5. Return output DTO
      const output = new UpdateContactOutputDto(
        contact.id,
        contact.email.value,
        contact.firstName.value,
        contact.lastName.value,
        contact.updatedAt,
        contact.version,
        contact.phone?.value
      );

      return Result.ok(output);
    });
  }
}