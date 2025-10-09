/**
 * Simple demo application that can actually run
 * This demonstrates the core business logic without complex imports
 */

/* eslint-disable @typescript-eslint/prefer-readonly */

// Simple UUID generation 
const generateUuid = (): string => {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
    const r = Math.random() * 16 | 0;
    const v = c === 'x' ? r : (r & 0x3 | 0x8);
    return v.toString(16);
  });
};

// Simple Result pattern implementation
class Result<T> {
  private constructor(
    private readonly _isSuccess: boolean,
    private readonly _error?: string,
    private readonly _value?: T
  ) {}

  public static ok<U>(value: U): Result<U> {
    return new Result(true, undefined, value);
  }

  public static fail<U>(error: string): Result<U> {
    return new Result(false, error);
  }

  public get isSuccess(): boolean {
    return this._isSuccess;
  }

  public get isFailure(): boolean {
    return !this._isSuccess;
  }

  public getValue(): T {
    if (!this._isSuccess) {
      throw new Error('Cannot get value from failed result');
    }
    return this._value!;
  }

  public getError(): string {
    if (this._isSuccess) {
      throw new Error('Cannot get error from successful result');
    }
    return this._error!;
  }
}

// Simple email validation
class ContactEmail {
  private constructor(public readonly value: string) {}

  public static create(email: string): Result<ContactEmail> {
    if (!email || email.trim().length === 0) {
      return Result.fail('Email cannot be empty');
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return Result.fail('Invalid email format');
    }

    return Result.ok(new ContactEmail(email.toLowerCase().trim()));
  }
}

// Simple person name validation
class PersonName {
  private constructor(public readonly value: string) {}

  public static create(name: string): Result<PersonName> {
    if (!name || name.trim().length === 0) {
      return Result.fail('Name cannot be empty');
    }

    if (name.trim().length < 2) {
      return Result.fail('Name must be at least 2 characters');
    }

    if (name.trim().length > 50) {
      return Result.fail('Name cannot exceed 50 characters');
    }

    return Result.ok(new PersonName(name.trim()));
  }
}

// Simple phone number validation
class PhoneNumber {
  private constructor(public readonly value: string) {}

  public static create(phone: string): Result<PhoneNumber> {
    if (!phone || phone.trim().length === 0) {
      return Result.fail('Phone cannot be empty');
    }

    // Simple phone validation - just remove spaces and check basic format
    const cleanPhone = phone.replace(/\s+/g, '');
    const phoneRegex = /^\+?[\d\-()s]{10,}$/;
    
    if (!phoneRegex.test(cleanPhone)) {
      return Result.fail('Invalid phone format');
    }

    return Result.ok(new PhoneNumber(cleanPhone));
  }
}

// Contact ID value object
class ContactId {
  private constructor(public readonly value: string) {}

  public static create(id?: string): Result<ContactId> {
    const contactId = id || generateUuid();
    
    if (!contactId || contactId.trim().length === 0) {
      return Result.fail('Contact ID cannot be empty');
    }

    return Result.ok(new ContactId(contactId));
  }
}

// Contact aggregate
interface ContactProps {
  email: ContactEmail;
  firstName: PersonName;
  lastName: PersonName;
  phone?: PhoneNumber;
  createdAt: Date;
  updatedAt: Date;
  version: number;
}

class Contact {
  private constructor(
    private props: ContactProps,
    public readonly id: string
  ) {}

  public get email(): ContactEmail {
    return this.props.email;
  }

  public get firstName(): PersonName {
    return this.props.firstName;
  }

  public get lastName(): PersonName {
    return this.props.lastName;
  }

  public get phone(): PhoneNumber | undefined {
    return this.props.phone;
  }

  public get fullName(): string {
    return `${this.props.firstName.value} ${this.props.lastName.value}`;
  }

  public get createdAt(): Date {
    return this.props.createdAt;
  }

  public get updatedAt(): Date {
    return this.props.updatedAt;
  }

  public get version(): number {
    return this.props.version;
  }

  public static create(data: {
    email: string;
    firstName: string;
    lastName: string;
    phone?: string;
    id?: string;
  }): Result<Contact> {
    const contactIdResult = ContactId.create(data.id);
    if (contactIdResult.isFailure) {
      return Result.fail(contactIdResult.getError());
    }

    const emailResult = ContactEmail.create(data.email);
    if (emailResult.isFailure) {
      return Result.fail(emailResult.getError());
    }

    const firstNameResult = PersonName.create(data.firstName);
    if (firstNameResult.isFailure) {
      return Result.fail(firstNameResult.getError());
    }

    const lastNameResult = PersonName.create(data.lastName);
    if (lastNameResult.isFailure) {
      return Result.fail(lastNameResult.getError());
    }

    let phoneResult: Result<PhoneNumber> | undefined;
    if (data.phone) {
      phoneResult = PhoneNumber.create(data.phone);
      if (phoneResult.isFailure) {
        return Result.fail(phoneResult.getError());
      }
    }

    const now = new Date();
    const contact = new Contact(
      {
        email: emailResult.getValue(),
        firstName: firstNameResult.getValue(),
        lastName: lastNameResult.getValue(),
        phone: phoneResult?.getValue(),
        createdAt: now,
        updatedAt: now,
        version: 1,
      },
      contactIdResult.getValue().value
    );

    return Result.ok(contact);
  }

  public update(data: {
    firstName?: string;
    lastName?: string;
    phone?: string;
  }): Result<void> {
    if (data.firstName !== undefined) {
      const firstNameResult = PersonName.create(data.firstName);
      if (firstNameResult.isFailure) {
        return Result.fail(firstNameResult.getError());
      }
      this.props.firstName = firstNameResult.getValue();
    }

    if (data.lastName !== undefined) {
      const lastNameResult = PersonName.create(data.lastName);
      if (lastNameResult.isFailure) {
        return Result.fail(lastNameResult.getError());
      }
      this.props.lastName = lastNameResult.getValue();
    }

    if (data.phone !== undefined) {
      if (data.phone === '') {
        this.props.phone = undefined;
      } else {
        const phoneResult = PhoneNumber.create(data.phone);
        if (phoneResult.isFailure) {
          return Result.fail(phoneResult.getError());
        }
        this.props.phone = phoneResult.getValue();
      }
    }

    this.props.updatedAt = new Date();
    this.props.version += 1;

    return Result.ok(undefined);
  }

  public toSnapshot() {
    return {
      id: this.id,
      email: this.props.email.value,
      firstName: this.props.firstName.value,
      lastName: this.props.lastName.value,
      phone: this.props.phone?.value,
      createdAt: this.props.createdAt,
      updatedAt: this.props.updatedAt,
      version: this.props.version,
    };
  }
}

// In-memory repository for demo
class InMemoryContactRepository {
  private contacts: Contact[] = [];

  async save(contact: Contact): Promise<void> {
    const existingIndex = this.contacts.findIndex(c => c.id === contact.id);
    if (existingIndex >= 0) {
      this.contacts[existingIndex] = contact;
    } else {
      this.contacts.push(contact);
    }
  }

  async findById(id: string): Promise<Contact | null> {
    return this.contacts.find(c => c.id === id) || null;
  }

  async findByEmail(email: string): Promise<Contact | null> {
    return this.contacts.find(c => c.email.value === email.toLowerCase()) || null;
  }

  async findAll(limit = 10, offset = 0): Promise<Contact[]> {
    return this.contacts
      .slice(offset, offset + limit)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  }

  async delete(id: string): Promise<void> {
    const index = this.contacts.findIndex(c => c.id === id);
    if (index >= 0) {
      this.contacts.splice(index, 1);
    }
  }

  async count(): Promise<number> {
    return this.contacts.length;
  }
}

// Use cases
class CreateContactUseCase {
  constructor(private repository: InMemoryContactRepository) {}

  async execute(data: {
    email: string;
    firstName: string;
    lastName: string;
    phone?: string;
  }): Promise<Result<Contact>> {
    // Check if contact already exists
    const existingContact = await this.repository.findByEmail(data.email);
    if (existingContact) {
      return Result.fail(`Contact with email ${data.email} already exists`);
    }

    // Create contact
    const contactResult = Contact.create(data);
    if (contactResult.isFailure) {
      return Result.fail(contactResult.getError());
    }

    const contact = contactResult.getValue();
    await this.repository.save(contact);

    return Result.ok(contact);
  }
}

class UpdateContactUseCase {
  constructor(private repository: InMemoryContactRepository) {}

  async execute(id: string, data: {
    firstName?: string;
    lastName?: string;
    phone?: string;
  }): Promise<Result<Contact>> {
    // Find contact
    const contact = await this.repository.findById(id);
    if (!contact) {
      return Result.fail(`Contact with ID ${id} not found`);
    }

    // Update contact
    const updateResult = contact.update(data);
    if (updateResult.isFailure) {
      return Result.fail(updateResult.getError());
    }

    await this.repository.save(contact);

    return Result.ok(contact);
  }
}

class ListContactsUseCase {
  constructor(private repository: InMemoryContactRepository) {}

  async execute(params: {
    limit?: number;
    offset?: number;
  } = {}): Promise<Result<{ contacts: Contact[]; total: number }>> {
    const limit = params.limit || 10;
    const offset = params.offset || 0;

    const contacts = await this.repository.findAll(limit, offset);
    const total = await this.repository.count();

    return Result.ok({ contacts, total });
  }
}

// Application class
class BizzyAssistantApp {
  private repository = new InMemoryContactRepository();
  private createContactUseCase = new CreateContactUseCase(this.repository);
  private updateContactUseCase = new UpdateContactUseCase(this.repository);
  private listContactsUseCase = new ListContactsUseCase(this.repository);

  async createContact(data: {
    email: string;
    firstName: string;
    lastName: string;
    phone?: string;
  }) {
    return this.createContactUseCase.execute(data);
  }

  async updateContact(id: string, data: {
    firstName?: string;
    lastName?: string;
    phone?: string;
  }) {
    return this.updateContactUseCase.execute(id, data);
  }

  async listContacts(params?: { limit?: number; offset?: number }) {
    return this.listContactsUseCase.execute(params);
  }

  async getContact(id: string) {
    const contact = await this.repository.findById(id);
    return contact ? Result.ok(contact) : Result.fail(`Contact with ID ${id} not found`);
  }

  async deleteContact(id: string) {
    const contact = await this.repository.findById(id);
    if (!contact) {
      return Result.fail(`Contact with ID ${id} not found`);
    }

    await this.repository.delete(id);
    return Result.ok(undefined);
  }
}

// Demo function
export async function runDemo(): Promise<void> {
  console.log('🎯 Bizzy Assistant Service - Demo Application');
  console.log('=' .repeat(50));

  const app = new BizzyAssistantApp();

  try {
    // 1. Create contacts
    console.log('\n📝 Creating contacts...');
    
    const contact1Result = await app.createContact({
      email: 'john.doe@example.com',
      firstName: 'John',
      lastName: 'Doe',
      phone: '+1234567890',
    });

    if (contact1Result.isSuccess) {
      const contact1 = contact1Result.getValue();
      console.log(`✅ Created: ${contact1.fullName} (${contact1.email.value})`);
    } else {
      console.log(`❌ Failed to create contact: ${contact1Result.getError()}`);
    }

    const contact2Result = await app.createContact({
      email: 'jane.smith@example.com',
      firstName: 'Jane',
      lastName: 'Smith',
    });

    if (contact2Result.isSuccess) {
      const contact2 = contact2Result.getValue();
      console.log(`✅ Created: ${contact2.fullName} (${contact2.email.value})`);
    }

    const contact3Result = await app.createContact({
      email: 'bob.wilson@example.com',
      firstName: 'Bob',
      lastName: 'Wilson',
      phone: '+9876543210',
    });

    if (contact3Result.isSuccess) {
      const contact3 = contact3Result.getValue();
      console.log(`✅ Created: ${contact3.fullName} (${contact3.email.value})`);
    }

    // 2. List contacts
    console.log('\n📋 Listing contacts...');
    const listResult = await app.listContacts({ limit: 5, offset: 0 });
    
    if (listResult.isSuccess) {
      const { contacts, total } = listResult.getValue();
      console.log(`📊 Found ${total} contacts:`);
      
      contacts.forEach((contact, index) => {
        console.log(`  ${index + 1}. ${contact.fullName} (${contact.email.value})${contact.phone ? ` - ${contact.phone.value}` : ''}`);
      });
    }

    // 3. Update a contact
    console.log('\n✏️  Updating contact...');
    if (contact1Result.isSuccess) {
      const contact1 = contact1Result.getValue();
      const updateResult = await app.updateContact(contact1.id, {
        firstName: 'Johnny',
        phone: '+1234567891',
      });

      if (updateResult.isSuccess) {
        const updatedContact = updateResult.getValue();
        console.log(`✅ Updated: ${updatedContact.fullName} (version ${updatedContact.version})`);
      }
    }

    // 4. Try to create duplicate (should fail)
    console.log('\n🚫 Testing duplicate prevention...');
    const duplicateResult = await app.createContact({
      email: 'john.doe@example.com',
      firstName: 'Another',
      lastName: 'John',
    });

    if (duplicateResult.isFailure) {
      console.log(`✅ Duplicate prevented: ${duplicateResult.getError()}`);
    }

    // 5. Test validation
    console.log('\n🔍 Testing validation...');
    const invalidResult = await app.createContact({
      email: 'invalid-email',
      firstName: '',
      lastName: 'Test',
    });

    if (invalidResult.isFailure) {
      console.log(`✅ Validation working: ${invalidResult.getError()}`);
    }

    // Final summary
    console.log('\n📊 Final summary...');
    const finalListResult = await app.listContacts();
    if (finalListResult.isSuccess) {
      const { total } = finalListResult.getValue();
      console.log(`🎉 Total contacts: ${total}`);
      console.log('✅ All operations completed successfully!');
    }

  } catch (error) {
    console.error('❌ Demo failed:', error);
  }
}

// Export for testing and main execution
export { BizzyAssistantApp, Contact, Result };

// Run demo if this file is executed directly
if (require.main === module) {
  runDemo()
    .then(() => {
      console.log('\n🎉 Demo completed!');
      process.exit(0);
    })
    .catch((error) => {
      console.error('\n❌ Demo failed:', error);
      process.exit(1);
    });
}