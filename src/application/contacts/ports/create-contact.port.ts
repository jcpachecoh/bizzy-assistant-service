import { UseCase, Result } from '@shared/kernel';
import { CreateContactInputDto, CreateContactOutputDto } from '../dtos';

export interface CreateContactUseCase extends UseCase<CreateContactInputDto, CreateContactOutputDto> {
  execute(input: CreateContactInputDto): Promise<Result<CreateContactOutputDto>>;
}

export const CREATE_CONTACT_USE_CASE = Symbol('CreateContactUseCase');