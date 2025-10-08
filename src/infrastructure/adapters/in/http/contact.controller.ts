// HTTP Controller - will be decorated with NestJS decorators when integrated
import { 
  CreateContactUseCase, 
  UpdateContactUseCase, 
  ListContactsUseCase,
  CreateContactInputDto,
  UpdateContactInputDto,
  ListContactsInputDto,
} from '../../../../application/contacts';

export class ContactController {
  constructor(
    private readonly createContactUseCase: CreateContactUseCase,
    private readonly updateContactUseCase: UpdateContactUseCase,
    private readonly listContactsUseCase: ListContactsUseCase,
  ) {}

  async createContact(body: {
    email: string;
    firstName: string;
    lastName: string;
    phone?: string;
  }) {
    const input = CreateContactInputDto.create({
      email: body.email,
      firstName: body.firstName,
      lastName: body.lastName,
      phone: body.phone,
    });

    const result = await this.createContactUseCase.execute(input);
    
    if (result.isFailure) {
      throw new Error(result.getError());
    }

    return {
      success: true,
      data: result.getValue(),
    };
  }

  async updateContact(id: string, body: {
    firstName?: string;
    lastName?: string;
    phone?: string;
  }) {
    const input = UpdateContactInputDto.create({
      id,
      firstName: body.firstName,
      lastName: body.lastName,
      phone: body.phone,
    });

    const result = await this.updateContactUseCase.execute(input);
    
    if (result.isFailure) {
      throw new Error(result.getError());
    }

    return {
      success: true,
      data: result.getValue(),
    };
  }

  async listContacts(query: {
    limit?: number;
    offset?: number;
    email?: string;
  }) {
    const input = ListContactsInputDto.create({
      limit: query.limit,
      offset: query.offset,
      email: query.email,
    });

    const result = await this.listContactsUseCase.execute(input);
    
    if (result.isFailure) {
      throw new Error(result.getError());
    }

    return {
      success: true,
      data: result.getValue(),
    };
  }
}