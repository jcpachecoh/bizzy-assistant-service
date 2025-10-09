import { Result, BaseUseCase } from '@shared/kernel';
import { Contact } from '@domain/contacts';
import { ContactRepository } from '@domain/contacts';
import { ListContactsInputDto, ListContactsOutputDto, ContactDto } from '../dtos';
import { ListContactsUseCase } from '../ports';

export class ListContactsUseCaseImpl extends BaseUseCase<ListContactsInputDto, ListContactsOutputDto> implements ListContactsUseCase {
  constructor(
    private readonly contactRepository: ContactRepository
  ) {
    super();
  }

  async execute(input: ListContactsInputDto): Promise<Result<ListContactsOutputDto>> {
    try {
      // 1. Validate input parameters
      const limit = Math.min(input.limit || 20, 100); // Max 100 items per page
      const offset = Math.max(input.offset || 0, 0);

      // 2. Get contacts from repository
      const contacts = await this.contactRepository.findAll(limit, offset);

      // 3. Transform to DTOs
      const contactDtos = contacts.map(contact => {
        const snapshot = contact.toSnapshot();
        return new ContactDto(
          snapshot.id,
          snapshot.email,
          snapshot.firstName,
          snapshot.lastName,
          `${snapshot.firstName} ${snapshot.lastName}`, // fullName
          snapshot.createdAt,
          snapshot.updatedAt,
          snapshot.version,
          snapshot.phone
        );
      });

      // 4. Create output DTO
      const output = new ListContactsOutputDto(
        contactDtos,
        contactDtos.length,
        limit,
        offset
      );

      return Result.ok(output);
    } catch (error) {
      return Result.fail(`Failed to list contacts: ${error}`);
    }
  }
}