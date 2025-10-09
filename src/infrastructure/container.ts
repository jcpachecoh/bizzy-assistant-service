import { PrismaClient } from '@prisma/client';
import { ConfigService } from '../infrastructure/config/config.service';
import { PrismaContactRepository } from '../infrastructure/adapters/out/prisma-contact.repository';
import { CreateContactUseCaseImpl } from '../application/contacts/use-cases/create-contact-impl.use-case';
import { UpdateContactUseCaseImpl } from '../application/contacts/use-cases/update-contact-impl.use-case';
import { ListContactsUseCaseImpl } from '../application/contacts/use-cases/list-contacts-impl.use-case';

export class Container {
  private static instance: Container;
  private _configService?: ConfigService;
  private _prismaClient?: PrismaClient;
  private _contactRepository?: PrismaContactRepository;
  private _createContactUseCase?: CreateContactUseCaseImpl;
  private _updateContactUseCase?: UpdateContactUseCaseImpl;
  private _listContactsUseCase?: ListContactsUseCaseImpl;

  private constructor() {}

  public static getInstance(): Container {
    if (!Container.instance) {
      Container.instance = new Container();
    }
    return Container.instance;
  }

  public get configService(): ConfigService {
    if (!this._configService) {
      this._configService = new ConfigService();
    }
    return this._configService;
  }

  public get prismaClient(): PrismaClient {
    if (!this._prismaClient) {
      this._prismaClient = new PrismaClient({
        log: ['query', 'info', 'warn', 'error'],
        datasources: {
          db: {
            url: this.configService.get('database').url
          }
        }
      });
    }
    return this._prismaClient;
  }

  public get contactRepository(): PrismaContactRepository {
    if (!this._contactRepository) {
      this._contactRepository = new PrismaContactRepository(this.prismaClient);
    }
    return this._contactRepository;
  }

  public get createContactUseCase(): CreateContactUseCaseImpl {
    if (!this._createContactUseCase) {
      this._createContactUseCase = new CreateContactUseCaseImpl(this.contactRepository);
    }
    return this._createContactUseCase;
  }

  public get updateContactUseCase(): UpdateContactUseCaseImpl {
    if (!this._updateContactUseCase) {
      this._updateContactUseCase = new UpdateContactUseCaseImpl(this.contactRepository);
    }
    return this._updateContactUseCase;
  }

  public get listContactsUseCase(): ListContactsUseCaseImpl {
    if (!this._listContactsUseCase) {
      this._listContactsUseCase = new ListContactsUseCaseImpl(this.contactRepository);
    }
    return this._listContactsUseCase;
  }

  public async initialize(): Promise<void> {
    // Connect to database
    await this.prismaClient.$connect();
    console.log('✅ Database connected');

    // Configuration is already validated in constructor
    console.log('✅ Configuration loaded');
  }

  public async cleanup(): Promise<void> {
    if (this._prismaClient) {
      await this._prismaClient.$disconnect();
      console.log('🔌 Database disconnected');
    }
  }
}