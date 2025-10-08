# Ports and Adapters

This document explains the implementation of inbound and outbound ports and their corresponding adapters in the Hexagonal Architecture.

## Overview

Ports define interfaces for communication with external systems. Adapters implement these interfaces, translating between the external world and the application's internal model.

```mermaid
flowchart LR
    subgraph "External Systems"
        HTTP[HTTP Client]
        GQL[GraphQL Client]
        DB[(Database)]
        CACHE[(Redis Cache)]
        QUEUE[Message Queue]
        EMAIL[Email Service]
    end
    
    subgraph "Inbound Adapters"
        CTRL[REST Controller]
        RSLV[GraphQL Resolver]
    end
    
    subgraph "Application Core"
        UC[Use Cases]
        PORTS[Ports/Interfaces]
    end
    
    subgraph "Outbound Adapters"
        REPO[Repository Adapter]
        CACHE_ADAPTER[Cache Adapter]
        QUEUE_ADAPTER[Queue Adapter]
        EMAIL_ADAPTER[Email Adapter]
    end
    
    HTTP --> CTRL
    GQL --> RSLV
    CTRL --> UC
    RSLV --> UC
    UC --> PORTS
    PORTS --> REPO
    PORTS --> CACHE_ADAPTER
    PORTS --> QUEUE_ADAPTER
    PORTS --> EMAIL_ADAPTER
    REPO --> DB
    CACHE_ADAPTER --> CACHE
    QUEUE_ADAPTER --> QUEUE
    EMAIL_ADAPTER --> EMAIL
```

## Inbound Adapters

Inbound adapters handle requests from external clients and translate them into application use cases.

### HTTP REST Controller

```typescript
// src/adapters/in/http/contact.controller.ts
import {
  Controller,
  Post,
  Get,
  Put,
  Delete,
  Body,
  Param,
  Query,
  HttpStatus,
  HttpCode,
  Headers,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiParam,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { ContactManagementPort } from '../../../application/contacts/ports/input/contact-management.port';
import { CreateContactInputDto } from '../../../application/contacts/use-cases/create-contact/create-contact.input.dto';
import { UpdateContactInputDto } from '../../../application/contacts/use-cases/update-contact/update-contact.input.dto';
import { ListContactsInputDto } from '../../../application/contacts/use-cases/list-contacts/list-contacts.input.dto';
import { ContactResponseDto } from './dtos/contact-response.dto';
import { ErrorResponseDto } from './dtos/error-response.dto';
import { Logger } from '../../../shared/kernel/logger';

@ApiTags('contacts')
@Controller('api/v1/contacts')
@ApiBearerAuth()
export class ContactController {
  constructor(
    private readonly contactManagement: ContactManagementPort,
    private readonly logger: Logger
  ) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create a new contact' })
  @ApiResponse({
    status: 201,
    description: 'Contact created successfully',
    type: ContactResponseDto,
  })
  @ApiResponse({
    status: 400,
    description: 'Invalid input data',
    type: ErrorResponseDto,
  })
  @ApiResponse({
    status: 409,
    description: 'Contact with email already exists',
    type: ErrorResponseDto,
  })
  async createContact(
    @Body() body: CreateContactInputDto,
    @Headers('idempotency-key') idempotencyKey?: string,
    @Headers('x-request-id') requestId?: string
  ): Promise<ContactResponseDto> {
    this.logger.info('Creating contact', {
      email: body.email,
      requestId,
      idempotencyKey,
    });

    const input = {
      ...body,
      idempotencyKey,
    };

    const result = await this.contactManagement.createContact(input);

    if (result.isFailure) {
      this.logger.error('Failed to create contact', {
        error: result.getError().message,
        requestId,
      });
      throw this.mapErrorToHttpException(result.getError());
    }

    this.logger.info('Contact created successfully', {
      contactId: result.getValue().id,
      requestId,
    });

    return ContactResponseDto.fromApplicationDto(result.getValue());
  }

  @Get()
  @ApiOperation({ summary: 'List contacts with pagination' })
  @ApiResponse({
    status: 200,
    description: 'Contacts retrieved successfully',
    type: [ContactResponseDto],
  })
  async listContacts(
    @Query() query: ListContactsInputDto
  ): Promise<{ contacts: ContactResponseDto[]; pagination: any }> {
    const result = await this.contactManagement.listContacts(query);

    if (result.isFailure) {
      throw this.mapErrorToHttpException(result.getError());
    }

    const response = result.getValue();
    return {
      contacts: response.contacts.map(contact =>
        ContactResponseDto.fromApplicationDto(contact)
      ),
      pagination: response.pagination,
    };
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get contact by ID' })
  @ApiParam({ name: 'id', description: 'Contact ID' })
  @ApiResponse({
    status: 200,
    description: 'Contact retrieved successfully',
    type: ContactResponseDto,
  })
  @ApiResponse({
    status: 404,
    description: 'Contact not found',
    type: ErrorResponseDto,
  })
  async getContact(@Param('id') id: string): Promise<ContactResponseDto> {
    const result = await this.contactManagement.getContact(id);

    if (result.isFailure) {
      throw this.mapErrorToHttpException(result.getError());
    }

    return ContactResponseDto.fromApplicationDto(result.getValue());
  }

  @Put(':id')
  @ApiOperation({ summary: 'Update contact' })
  @ApiParam({ name: 'id', description: 'Contact ID' })
  @ApiResponse({
    status: 200,
    description: 'Contact updated successfully',
    type: ContactResponseDto,
  })
  async updateContact(
    @Param('id') id: string,
    @Body() body: Omit<UpdateContactInputDto, 'contactId'>,
    @Headers('idempotency-key') idempotencyKey?: string
  ): Promise<ContactResponseDto> {
    const input: UpdateContactInputDto = {
      ...body,
      contactId: id,
      idempotencyKey,
    };

    const result = await this.contactManagement.updateContact(input);

    if (result.isFailure) {
      throw this.mapErrorToHttpException(result.getError());
    }

    return ContactResponseDto.fromApplicationDto(result.getValue());
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete contact' })
  @ApiParam({ name: 'id', description: 'Contact ID' })
  @ApiResponse({
    status: 204,
    description: 'Contact deleted successfully',
  })
  async deleteContact(@Param('id') id: string): Promise<void> {
    const result = await this.contactManagement.deleteContact(id);

    if (result.isFailure) {
      throw this.mapErrorToHttpException(result.getError());
    }
  }

  private mapErrorToHttpException(error: Error): never {
    // Error mapping logic (see error-handling-logging.md)
    throw error;
  }
}
```

### GraphQL Resolver (Optional)

```typescript
// src/adapters/in/graphql/contact.resolver.ts
import { Resolver, Query, Mutation, Args, ID } from '@nestjs/graphql';
import { ContactManagementPort } from '../../../application/contacts/ports/input/contact-management.port';
import { ContactType } from './types/contact.type';
import { CreateContactInput } from './inputs/create-contact.input';
import { UpdateContactInput } from './inputs/update-contact.input';
import { ListContactsArgs } from './args/list-contacts.args';

@Resolver(() => ContactType)
export class ContactResolver {
  constructor(
    private readonly contactManagement: ContactManagementPort
  ) {}

  @Query(() => ContactType, { nullable: true })
  async contact(@Args('id', { type: () => ID }) id: string): Promise<ContactType | null> {
    const result = await this.contactManagement.getContact(id);
    return result.isSuccess ? result.getValue() : null;
  }

  @Query(() => [ContactType])
  async contacts(@Args() args: ListContactsArgs): Promise<ContactType[]> {
    const result = await this.contactManagement.listContacts(args);
    return result.isSuccess ? result.getValue().contacts : [];
  }

  @Mutation(() => ContactType)
  async createContact(@Args('input') input: CreateContactInput): Promise<ContactType> {
    const result = await this.contactManagement.createContact(input);
    
    if (result.isFailure) {
      throw new Error(result.getError().message);
    }
    
    return result.getValue();
  }

  @Mutation(() => ContactType)
  async updateContact(
    @Args('id', { type: () => ID }) id: string,
    @Args('input') input: UpdateContactInput
  ): Promise<ContactType> {
    const result = await this.contactManagement.updateContact({
      ...input,
      contactId: id,
    });
    
    if (result.isFailure) {
      throw new Error(result.getError().message);
    }
    
    return result.getValue();
  }
}
```

### Response DTOs

```typescript
// src/adapters/in/http/dtos/contact-response.dto.ts
import { ApiProperty } from '@nestjs/swagger';
import { CreateContactOutputDto } from '../../../../application/contacts/use-cases/create-contact/create-contact.output.dto';

export class ContactResponseDto {
  @ApiProperty({ example: 'uuid-here' })
  readonly id: string;

  @ApiProperty({ example: 'john.doe@example.com' })
  readonly email: string;

  @ApiProperty({ example: 'John' })
  readonly firstName: string;

  @ApiProperty({ example: 'Doe' })
  readonly lastName: string;

  @ApiProperty({ example: '+1234567890', required: false })
  readonly phone?: string;

  @ApiProperty({ example: 'active' })
  readonly status: string;

  @ApiProperty()
  readonly createdAt: Date;

  @ApiProperty()
  readonly updatedAt: Date;

  static fromApplicationDto(dto: CreateContactOutputDto): ContactResponseDto {
    return {
      id: dto.id,
      email: dto.email,
      firstName: dto.firstName,
      lastName: dto.lastName,
      phone: dto.phone,
      status: dto.status,
      createdAt: dto.createdAt,
      updatedAt: dto.updatedAt || dto.createdAt,
    };
  }
}
```

## Outbound Adapters

Outbound adapters implement the output ports and handle communication with external systems.

### Database Repository Adapter

```typescript
// src/adapters/out/db/prisma-contact.repository.ts
import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../infrastructure/persistence/prisma/prisma.service';
import { ContactRepositoryPort } from '../../../application/contacts/ports/output/contact-repository.port';
import { Contact } from '../../../domain/contacts/entities/contact.entity';
import { ContactId } from '../../../domain/contacts/value-objects/contact-id.vo';
import { Email } from '../../../domain/contacts/value-objects/email.vo';
import { ContactMapper } from './mappers/contact.mapper';
import { Logger } from '../../../shared/kernel/logger';

@Injectable()
export class PrismaContactRepository implements ContactRepositoryPort {
  constructor(
    private readonly prisma: PrismaService,
    private readonly logger: Logger
  ) {}

  async save(contact: Contact): Promise<void> {
    const data = ContactMapper.toPersistence(contact);

    try {
      await this.prisma.contact.upsert({
        where: { id: data.id },
        update: data,
        create: data,
      });

      this.logger.debug('Contact saved successfully', {
        contactId: contact.id.toString(),
      });
    } catch (error) {
      this.logger.error('Failed to save contact', {
        contactId: contact.id.toString(),
        error: error.message,
      });
      throw new Error(`Failed to save contact: ${error.message}`);
    }
  }

  async findById(id: ContactId): Promise<Contact | null> {
    try {
      const contactData = await this.prisma.contact.findUnique({
        where: { id: id.toString() },
        include: {
          preferences: true,
        },
      });

      if (!contactData) {
        return null;
      }

      return ContactMapper.toDomain(contactData);
    } catch (error) {
      this.logger.error('Failed to find contact by ID', {
        contactId: id.toString(),
        error: error.message,
      });
      throw new Error(`Failed to find contact: ${error.message}`);
    }
  }

  async findByEmail(email: Email): Promise<Contact | null> {
    try {
      const contactData = await this.prisma.contact.findUnique({
        where: { email: email.toString() },
        include: {
          preferences: true,
        },
      });

      if (!contactData) {
        return null;
      }

      return ContactMapper.toDomain(contactData);
    } catch (error) {
      this.logger.error('Failed to find contact by email', {
        email: email.toString(),
        error: error.message,
      });
      throw new Error(`Failed to find contact: ${error.message}`);
    }
  }

  async findAll(pagination: {
    offset: number;
    limit: number;
    orderBy?: string;
    orderDirection?: 'ASC' | 'DESC';
  }): Promise<{ contacts: Contact[]; total: number }> {
    try {
      const [contacts, total] = await Promise.all([
        this.prisma.contact.findMany({
          skip: pagination.offset,
          take: pagination.limit,
          orderBy: {
            [pagination.orderBy || 'createdAt']: pagination.orderDirection?.toLowerCase() || 'desc',
          },
          include: {
            preferences: true,
          },
        }),
        this.prisma.contact.count(),
      ]);

      return {
        contacts: contacts.map(ContactMapper.toDomain),
        total,
      };
    } catch (error) {
      this.logger.error('Failed to find contacts', {
        error: error.message,
      });
      throw new Error(`Failed to find contacts: ${error.message}`);
    }
  }

  async existsByEmail(email: Email): Promise<boolean> {
    try {
      const count = await this.prisma.contact.count({
        where: { email: email.toString() },
      });
      return count > 0;
    } catch (error) {
      this.logger.error('Failed to check email existence', {
        email: email.toString(),
        error: error.message,
      });
      throw new Error(`Failed to check email: ${error.message}`);
    }
  }

  async delete(id: ContactId): Promise<void> {
    try {
      await this.prisma.contact.delete({
        where: { id: id.toString() },
      });

      this.logger.debug('Contact deleted successfully', {
        contactId: id.toString(),
      });
    } catch (error) {
      this.logger.error('Failed to delete contact', {
        contactId: id.toString(),
        error: error.message,
      });
      throw new Error(`Failed to delete contact: ${error.message}`);
    }
  }
}
```

### Domain-Persistence Mapper

```typescript
// src/adapters/out/db/mappers/contact.mapper.ts
import { Contact, ContactStatus } from '../../../../domain/contacts/entities/contact.entity';
import { ContactId } from '../../../../domain/contacts/value-objects/contact-id.vo';
import { Email } from '../../../../domain/contacts/value-objects/email.vo';
import { PersonName } from '../../../../domain/contacts/value-objects/person-name.vo';
import { PhoneNumber } from '../../../../domain/contacts/value-objects/phone-number.vo';
import { ContactPreferences } from '../../../../domain/contacts/entities/contact-preferences.entity';

interface ContactPersistenceModel {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  phone?: string;
  countryCode?: string;
  status: string;
  createdAt: Date;
  updatedAt: Date;
  preferences?: {
    emailNotifications: boolean;
    smsNotifications: boolean;
    marketingEmails: boolean;
    preferredContactMethod: string;
    timezone: string;
  };
}

export class ContactMapper {
  static toDomain(raw: ContactPersistenceModel): Contact {
    const contactId = ContactId.create(raw.id).getValue();
    const email = Email.create(raw.email).getValue();
    const name = PersonName.create(raw.firstName, raw.lastName).getValue();
    
    let phone: PhoneNumber | undefined;
    if (raw.phone) {
      phone = PhoneNumber.create(raw.phone, raw.countryCode).getValue();
    }

    const preferences = raw.preferences
      ? ContactPreferences.create({
          emailNotifications: raw.preferences.emailNotifications,
          smsNotifications: raw.preferences.smsNotifications,
          marketingEmails: raw.preferences.marketingEmails,
          preferredContactMethod: raw.preferences.preferredContactMethod as any,
          timezone: raw.preferences.timezone,
        })
      : ContactPreferences.createDefault();

    // Use a factory method or constructor that accepts props
    return Contact.reconstitute({
      id: contactId,
      email,
      name,
      phone,
      preferences,
      status: raw.status as ContactStatus,
      createdAt: raw.createdAt,
      updatedAt: raw.updatedAt,
    });
  }

  static toPersistence(contact: Contact): ContactPersistenceModel {
    return {
      id: contact.id.toString(),
      email: contact.email.toString(),
      firstName: contact.name.first,
      lastName: contact.name.last,
      phone: contact.phone?.rawNumber,
      countryCode: contact.phone?.country,
      status: contact.status,
      createdAt: contact.props.createdAt,
      updatedAt: contact.props.updatedAt,
      preferences: {
        emailNotifications: contact.preferences.emailNotifications,
        smsNotifications: contact.preferences.smsNotifications,
        marketingEmails: contact.preferences.marketingEmails,
        preferredContactMethod: contact.preferences.preferredContactMethod,
        timezone: contact.preferences.timezone,
      },
    };
  }
}
```

### Cache Adapter

```typescript
// src/adapters/out/cache/redis-cache.adapter.ts
import { Injectable } from '@nestjs/common';
import { Redis } from 'ioredis';
import { CachePort } from '../../../application/shared/ports/output/cache.port';
import { Logger } from '../../../shared/kernel/logger';

@Injectable()
export class RedisCacheAdapter implements CachePort {
  constructor(
    private readonly redis: Redis,
    private readonly logger: Logger
  ) {}

  async get<T>(key: string): Promise<T | null> {
    try {
      const value = await this.redis.get(key);
      
      if (!value) {
        return null;
      }

      return JSON.parse(value) as T;
    } catch (error) {
      this.logger.error('Failed to get cache value', {
        key,
        error: error.message,
      });
      return null; // Graceful degradation
    }
  }

  async set<T>(key: string, value: T, ttlSeconds?: number): Promise<void> {
    try {
      const serialized = JSON.stringify(value);
      
      if (ttlSeconds) {
        await this.redis.setex(key, ttlSeconds, serialized);
      } else {
        await this.redis.set(key, serialized);
      }
    } catch (error) {
      this.logger.error('Failed to set cache value', {
        key,
        error: error.message,
      });
      // Don't throw - cache failures shouldn't break the application
    }
  }

  async delete(key: string): Promise<void> {
    try {
      await this.redis.del(key);
    } catch (error) {
      this.logger.error('Failed to delete cache value', {
        key,
        error: error.message,
      });
    }
  }

  async exists(key: string): Promise<boolean> {
    try {
      const result = await this.redis.exists(key);
      return result === 1;
    } catch (error) {
      this.logger.error('Failed to check cache existence', {
        key,
        error: error.message,
      });
      return false;
    }
  }

  async increment(key: string, by = 1): Promise<number> {
    try {
      return await this.redis.incrby(key, by);
    } catch (error) {
      this.logger.error('Failed to increment cache value', {
        key,
        error: error.message,
      });
      throw error;
    }
  }

  async setWithExpiry(key: string, value: any, ttlSeconds: number): Promise<void> {
    await this.set(key, value, ttlSeconds);
  }
}
```

### Message Queue Adapter

```typescript
// src/adapters/out/queue/bullmq-queue.adapter.ts
import { Injectable } from '@nestjs/common';
import { Queue, Worker, Job } from 'bullmq';
import { QueuePort } from '../../../application/shared/ports/output/queue.port';
import { DomainEvent } from '../../../shared/kernel/domain-event';
import { Logger } from '../../../shared/kernel/logger';

@Injectable()
export class BullMQQueueAdapter implements QueuePort {
  private readonly eventQueue: Queue;
  private readonly worker: Worker;

  constructor(private readonly logger: Logger) {
    this.eventQueue = new Queue('domain-events', {
      connection: {
        host: process.env.REDIS_HOST,
        port: parseInt(process.env.REDIS_PORT || '6379'),
      },
    });

    this.worker = new Worker(
      'domain-events',
      this.processJob.bind(this),
      {
        connection: {
          host: process.env.REDIS_HOST,
          port: parseInt(process.env.REDIS_PORT || '6379'),
        },
      }
    );
  }

  async publishEvent(event: DomainEvent): Promise<void> {
    try {
      await this.eventQueue.add(
        event.eventName,
        event.toPrimitives(),
        {
          attempts: 3,
          backoff: {
            type: 'exponential',
            delay: 2000,
          },
        }
      );

      this.logger.debug('Event published to queue', {
        eventName: event.eventName,
        eventId: event.toPrimitives().id,
      });
    } catch (error) {
      this.logger.error('Failed to publish event', {
        eventName: event.eventName,
        error: error.message,
      });
      throw error;
    }
  }

  async publishEvents(events: DomainEvent[]): Promise<void> {
    const jobs = events.map(event => ({
      name: event.eventName,
      data: event.toPrimitives(),
      opts: {
        attempts: 3,
        backoff: {
          type: 'exponential' as const,
          delay: 2000,
        },
      },
    }));

    try {
      await this.eventQueue.addBulk(jobs);
      
      this.logger.debug('Events published to queue', {
        count: events.length,
        eventNames: events.map(e => e.eventName),
      });
    } catch (error) {
      this.logger.error('Failed to publish events', {
        count: events.length,
        error: error.message,
      });
      throw error;
    }
  }

  private async processJob(job: Job): Promise<void> {
    this.logger.debug('Processing job', {
      jobName: job.name,
      jobId: job.id,
    });

    try {
      // Handle different event types
      switch (job.name) {
        case 'ContactCreated':
          await this.handleContactCreated(job.data);
          break;
        case 'ContactUpdated':
          await this.handleContactUpdated(job.data);
          break;
        default:
          this.logger.warn('Unknown event type', { eventName: job.name });
      }
    } catch (error) {
      this.logger.error('Failed to process job', {
        jobName: job.name,
        jobId: job.id,
        error: error.message,
      });
      throw error;
    }
  }

  private async handleContactCreated(data: any): Promise<void> {
    // Implement contact created event handling
    this.logger.info('Contact created event processed', {
      contactId: data.contactId,
    });
  }

  private async handleContactUpdated(data: any): Promise<void> {
    // Implement contact updated event handling
    this.logger.info('Contact updated event processed', {
      contactId: data.contactId,
    });
  }
}
```

### External Service Adapter

```typescript
// src/adapters/out/email/sendgrid-email.adapter.ts
import { Injectable } from '@nestjs/common';
import { Client } from '@sendgrid/mail';
import { NotificationPort } from '../../../application/contacts/ports/output/notification.port';
import { Email } from '../../../domain/contacts/value-objects/email.vo';
import { PersonName } from '../../../domain/contacts/value-objects/person-name.vo';
import { Logger } from '../../../shared/kernel/logger';

@Injectable()
export class SendGridEmailAdapter implements NotificationPort {
  private readonly client: Client;

  constructor(private readonly logger: Logger) {
    this.client = new Client();
    this.client.setApiKey(process.env.SENDGRID_API_KEY!);
  }

  async sendWelcomeEmail(email: Email, name: PersonName): Promise<void> {
    try {
      const message = {
        to: email.toString(),
        from: process.env.FROM_EMAIL!,
        subject: 'Welcome to Bizzy Assistant',
        templateId: process.env.WELCOME_TEMPLATE_ID!,
        dynamicTemplateData: {
          firstName: name.first,
          lastName: name.last,
        },
      };

      await this.client.send(message);

      this.logger.info('Welcome email sent', {
        email: email.toString(),
        name: name.fullName(),
      });
    } catch (error) {
      this.logger.error('Failed to send welcome email', {
        email: email.toString(),
        error: error.message,
      });
      throw error;
    }
  }

  async sendContactUpdatedNotification(
    email: Email,
    changes: Record<string, any>
  ): Promise<void> {
    try {
      const message = {
        to: email.toString(),
        from: process.env.FROM_EMAIL!,
        subject: 'Contact Information Updated',
        templateId: process.env.UPDATE_TEMPLATE_ID!,
        dynamicTemplateData: {
          changes,
        },
      };

      await this.client.send(message);

      this.logger.info('Update notification sent', {
        email: email.toString(),
        changes,
      });
    } catch (error) {
      this.logger.error('Failed to send update notification', {
        email: email.toString(),
        error: error.message,
      });
      throw error;
    }
  }

  async sendPasswordResetEmail(email: Email, resetToken: string): Promise<void> {
    try {
      const message = {
        to: email.toString(),
        from: process.env.FROM_EMAIL!,
        subject: 'Password Reset Request',
        templateId: process.env.RESET_TEMPLATE_ID!,
        dynamicTemplateData: {
          resetToken,
          resetUrl: `${process.env.FRONTEND_URL}/reset-password?token=${resetToken}`,
        },
      };

      await this.client.send(message);

      this.logger.info('Password reset email sent', {
        email: email.toString(),
      });
    } catch (error) {
      this.logger.error('Failed to send password reset email', {
        email: email.toString(),
        error: error.message,
      });
      throw error;
    }
  }
}
```

## Port Interface Templates

### Input Port Template

```typescript
// Template for input ports (driving adapters)
export interface FeatureManagementPort {
  // Command operations
  createFeature(input: CreateFeatureInputDto): Promise<Result<CreateFeatureOutputDto>>;
  updateFeature(input: UpdateFeatureInputDto): Promise<Result<UpdateFeatureOutputDto>>;
  deleteFeature(id: string): Promise<Result<void>>;
  
  // Query operations
  getFeature(id: string): Promise<Result<FeatureOutputDto>>;
  listFeatures(input: ListFeaturesInputDto): Promise<Result<ListFeaturesOutputDto>>;
  
  // Business operations
  enableFeature(id: string): Promise<Result<void>>;
  disableFeature(id: string): Promise<Result<void>>;
}
```

### Output Port Template

```typescript
// Template for output ports (driven adapters)
export interface FeatureRepositoryPort {
  // Basic CRUD operations
  save(feature: Feature): Promise<void>;
  findById(id: FeatureId): Promise<Feature | null>;
  findAll(pagination: PaginationInput): Promise<PaginationResult<Feature>>;
  delete(id: FeatureId): Promise<void>;
  
  // Query operations
  findByStatus(status: FeatureStatus): Promise<Feature[]>;
  existsByName(name: string): Promise<boolean>;
  
  // Batch operations
  saveMany(features: Feature[]): Promise<void>;
  findByIds(ids: FeatureId[]): Promise<Feature[]>;
}
```

## Adapter Implementation Patterns

### Error Handling in Adapters

```typescript
export class DatabaseAdapter {
  async save(entity: DomainEntity): Promise<void> {
    try {
      const data = this.mapper.toPersistence(entity);
      await this.db.save(data);
    } catch (error) {
      // Log the infrastructure error
      this.logger.error('Database save failed', {
        entityId: entity.id.toString(),
        error: error.message,
      });
      
      // Map to domain-appropriate error
      if (error.code === 'UNIQUE_CONSTRAINT_VIOLATION') {
        throw new DuplicateEntityError(entity.id.toString());
      }
      
      // Generic infrastructure error
      throw new InfrastructureError(`Database operation failed: ${error.message}`);
    }
  }
}
```

### Retry Logic

```typescript
export class ExternalServiceAdapter {
  async callExternalService(data: any): Promise<any> {
    const maxRetries = 3;
    const baseDelay = 1000;
    
    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      try {
        return await this.httpClient.post('/api/endpoint', data);
      } catch (error) {
        if (attempt === maxRetries) {
          throw error;
        }
        
        if (this.isRetryableError(error)) {
          const delay = baseDelay * Math.pow(2, attempt - 1);
          await this.sleep(delay);
          continue;
        }
        
        throw error; // Non-retryable error
      }
    }
  }
  
  private isRetryableError(error: any): boolean {
    return error.status >= 500 || error.code === 'TIMEOUT';
  }
}
```

## Testing Adapters

### Repository Adapter Test

```typescript
describe('PrismaContactRepository', () => {
  let repository: PrismaContactRepository;
  let prisma: PrismaService;
  
  beforeEach(async () => {
    // Setup test database container
    const module = await Test.createTestingModule({
      providers: [PrismaContactRepository, PrismaService],
    }).compile();
    
    repository = module.get<PrismaContactRepository>(PrismaContactRepository);
    prisma = module.get<PrismaService>(PrismaService);
  });
  
  it('should save and retrieve contact', async () => {
    // Arrange
    const contact = createTestContact();
    
    // Act
    await repository.save(contact);
    const retrieved = await repository.findById(contact.id);
    
    // Assert
    expect(retrieved).toBeDefined();
    expect(retrieved!.email.toString()).toBe(contact.email.toString());
  });
});
```

### HTTP Controller Test

```typescript
describe('ContactController', () => {
  let controller: ContactController;
  let contactManagement: jest.Mocked<ContactManagementPort>;
  
  beforeEach(async () => {
    const mockContactManagement = {
      createContact: jest.fn(),
      updateContact: jest.fn(),
      getContact: jest.fn(),
    };
    
    const module = await Test.createTestingModule({
      controllers: [ContactController],
      providers: [
        {
          provide: ContactManagementPort,
          useValue: mockContactManagement,
        },
      ],
    }).compile();
    
    controller = module.get<ContactController>(ContactController);
    contactManagement = module.get(ContactManagementPort);
  });
  
  it('should create contact successfully', async () => {
    // Arrange
    const input = createContactInputDto();
    const expectedOutput = createContactOutputDto();
    contactManagement.createContact.mockResolvedValue(Result.success(expectedOutput));
    
    // Act
    const response = await controller.createContact(input);
    
    // Assert
    expect(response.id).toBe(expectedOutput.id);
    expect(contactManagement.createContact).toHaveBeenCalledWith(input);
  });
});
```

## How to Extend

### Adding New Inbound Adapter

1. Create adapter class in `src/adapters/in/`
2. Inject required input port(s)
3. Handle request/response transformation
4. Add error handling and logging
5. Write comprehensive tests
6. Register in NestJS module

### Adding New Outbound Adapter

1. Define output port interface
2. Create adapter class in `src/adapters/out/`
3. Implement port interface
4. Add error handling and retry logic
5. Create domain-persistence mappers
6. Write integration tests
7. Register in dependency injection

### Best Practices

1. **Single Responsibility**: Each adapter should handle one external system
2. **Error Isolation**: Don't let infrastructure errors leak to domain
3. **Graceful Degradation**: Handle failures gracefully when possible
4. **Logging**: Log all external interactions for debugging
5. **Testing**: Use real integrations in tests when possible
6. **Monitoring**: Add metrics and health checks for external dependencies

## Glossary

- **Port**: Interface defining communication protocol
- **Adapter**: Implementation of a port for specific technology
- **Inbound Adapter**: Handles incoming requests (controllers, resolvers)
- **Outbound Adapter**: Handles outgoing requests (repositories, external services)
- **Mapper**: Converts between domain and external representations
- **Circuit Breaker**: Pattern to handle external service failures
- **Retry Policy**: Strategy for retrying failed operations