import { UseCase, Result } from '@shared/kernel';
import { UpdateContactInputDto, UpdateContactOutputDto } from '../dtos';

export interface UpdateContactUseCase extends UseCase<UpdateContactInputDto, UpdateContactOutputDto> {
  execute(input: UpdateContactInputDto): Promise<Result<UpdateContactOutputDto>>;
}

export const UPDATE_CONTACT_USE_CASE = Symbol('UpdateContactUseCase');