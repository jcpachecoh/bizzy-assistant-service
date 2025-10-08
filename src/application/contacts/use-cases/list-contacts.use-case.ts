import { Result, BaseUseCase } from '@shared/kernel';
import { ContactRepository, ContactEmail } from '@domain/contacts';
import { ListContactsInputDto, ListContactsOutputDto, ContactDto } from '../dtos';
import { ListContactsUseCase } from '../ports';

export class ListContactsUseCaseImpl extends BaseUseCase<ListContactsInputDto, ListContactsOutputDto> implements ListContactsUseCase {
  constructor(
    private readonly contactRepository: ContactRepository
  ) {
    super();
  }

  async execute(input: ListContactsInputDto): Promise<Result<ListContactsOutputDto>> {
    return this.executeImpl(input, async (input) => {
      const limit = input.limit || 10;
      const offset = input.offset || 0;

      // If email filter is provided, search by email
      if (input.email) {
        const emailResult = ContactEmail.create(input.email);
        if (emailResult.isFailure) {
          return Result.fail(emailResult.getError());
        }

        const contact = await this.contactRepository.findByEmail(emailResult.getValue());
        const contacts = contact ? [contact] : [];
        const contactDtos = contacts.map(this.mapContactToDto);

        const output = new ListContactsOutputDto(
          contactDtos,
          contactDtos.length,
          limit,
          offset
        );

        return Result.ok(output);
      }

      // Otherwise, get all contacts with pagination
      const contacts = await this.contactRepository.findAll(limit, offset);
      const contactDtos = contacts.map(this.mapContactToDto);

      // For simplicity, we're not implementing total count
      // In production, you'd want a separate count query
      const output = new ListContactsOutputDto(
        contactDtos,
        contactDtos.length,
        limit,
        offset
      );

      return Result.ok(output);
    });
  }

  private mapContactToDto(contact: any): ContactDto {
    return new ContactDto(
      contact.contactId.value,
      contact.email.value,
      contact.firstName.value,
      contact.lastName.value,
      contact.fullName,
      contact.createdAt,
      contact.updatedAt,
      contact.version,
      contact.phone?.value
    );
  }
}