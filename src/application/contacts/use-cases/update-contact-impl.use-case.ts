import { Result, BaseUseCase } from '@shared/kernel';
import { Contact } from '@domain/contacts';
import { ContactRepository } from '@domain/contacts';
import { ContactId } from '@domain/contacts';
import { UpdateContactInputDto, UpdateContactOutputDto } from '../dtos';
import { UpdateContactUseCase } from '../ports';

export class UpdateContactUseCaseImpl extends BaseUseCase<UpdateContactInputDto, UpdateContactOutputDto> implements UpdateContactUseCase {
  constructor(
    private readonly contactRepository: ContactRepository
  ) {
    super();
  }

  async execute(input: UpdateContactInputDto): Promise<Result<UpdateContactOutputDto>> {
    try {
      // 1. Validate and create contact ID
      const contactIdResult = ContactId.create(input.id);
      if (contactIdResult.isFailure) {
        return Result.fail(contactIdResult.getError());
      }

      // 2. Find existing contact
      const existingContact = await this.contactRepository.findById(contactIdResult.getValue());
      if (!existingContact) {
        return Result.fail(`Contact with id ${input.id} not found`);
      }

      // 3. Update contact
      const updateResult = existingContact.update({
        firstName: input.firstName,
        lastName: input.lastName,
        phone: input.phone,
      });

      if (updateResult.isFailure) {
        return Result.fail(updateResult.getError());
      }

      // 4. Save updated contact
      await this.contactRepository.save(existingContact);

      // 5. Return output DTO
      const snapshot = existingContact.toSnapshot();
      const output = new UpdateContactOutputDto(
        snapshot.id,
        snapshot.email,
        snapshot.firstName,
        snapshot.lastName,
        snapshot.updatedAt,
        snapshot.version,
        snapshot.phone
      );

      return Result.ok(output);
    } catch (error) {
      return Result.fail(`Failed to update contact: ${error}`);
    }
  }
}