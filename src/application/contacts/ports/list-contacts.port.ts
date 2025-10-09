import { UseCase, Result } from '@shared/kernel';
import { ListContactsInputDto, ListContactsOutputDto } from '../dtos';

export interface ListContactsUseCase extends UseCase<ListContactsInputDto, ListContactsOutputDto> {
  execute(input: ListContactsInputDto): Promise<Result<ListContactsOutputDto>>;
}

export const LIST_CONTACTS_USE_CASE = Symbol('ListContactsUseCase');