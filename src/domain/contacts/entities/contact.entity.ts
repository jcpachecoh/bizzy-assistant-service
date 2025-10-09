import { AggregateRoot, Result } from '@shared/kernel';
import { ContactInvariantViolationError } from '@shared/errors';
import { ContactId, ContactEmail, PersonName, PhoneNumber } from '../value-objects';
import { ContactCreatedEvent, ContactUpdatedEvent } from '../events';

export interface ContactProps {
  email: ContactEmail;
  firstName: PersonName;
  lastName: PersonName;
  phone?: PhoneNumber;
  createdAt: Date;
  updatedAt: Date;
  version: number;
}

export interface CreateContactProps {
  email: string;
  firstName: string;
  lastName: string;
  phone?: string;
}

export interface UpdateContactProps {
  firstName?: string;
  lastName?: string;
  phone?: string;
}

export class Contact extends AggregateRoot<ContactProps> {
  private constructor(props: ContactProps, id: ContactId) {
    super(props, id.value);
  }

  public get contactId(): ContactId {
    const result = ContactId.create(this.id);
    if (result.isFailure) {
      throw new Error('Invalid contact ID');
    }
    return result.getValue();
  }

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

  public static create(props: CreateContactProps, id?: string): Result<Contact> {
    // Validate and create value objects
    const contactIdResult = ContactId.create(id);
    if (contactIdResult.isFailure) {
      return Result.fail(contactIdResult.getError());
    }

    const emailResult = ContactEmail.create(props.email);
    if (emailResult.isFailure) {
      return Result.fail(emailResult.getError());
    }

    const firstNameResult = PersonName.create(props.firstName);
    if (firstNameResult.isFailure) {
      return Result.fail(firstNameResult.getError());
    }

    const lastNameResult = PersonName.create(props.lastName);
    if (lastNameResult.isFailure) {
      return Result.fail(lastNameResult.getError());
    }

    let phoneResult: Result<PhoneNumber> | undefined;
    if (props.phone) {
      phoneResult = PhoneNumber.create(props.phone);
      if (phoneResult && phoneResult.isFailure) {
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
      contactIdResult.getValue()
    );

    // Add domain event
    contact.addDomainEvent(
      new ContactCreatedEvent(
        contact.id,
        props.email,
        props.firstName,
        props.lastName
      )
    );

    return Result.ok(contact);
  }

  public update(props: UpdateContactProps): Result<void> {
    const changes: {
      firstName?: string;
      lastName?: string;
      phone?: string;
    } = {};

    // Update first name if provided
    if (props.firstName !== undefined) {
      const firstNameResult = PersonName.create(props.firstName);
      if (firstNameResult.isFailure) {
        return Result.fail(firstNameResult.getError());
      }
      this.props.firstName = firstNameResult.getValue();
      changes.firstName = props.firstName;
    }

    // Update last name if provided
    if (props.lastName !== undefined) {
      const lastNameResult = PersonName.create(props.lastName);
      if (lastNameResult.isFailure) {
        return Result.fail(lastNameResult.getError());
      }
      this.props.lastName = lastNameResult.getValue();
      changes.lastName = props.lastName;
    }

    // Update phone if provided
    if (props.phone !== undefined) {
      if (props.phone === '') {
        // Allow clearing the phone number
        this.props.phone = undefined;
        changes.phone = '';
      } else {
        const phoneResult = PhoneNumber.create(props.phone);
        if (phoneResult.isFailure) {
          return Result.fail(phoneResult.getError());
        }
        this.props.phone = phoneResult.getValue();
        changes.phone = props.phone;
      }
    }

    // Update metadata
    this.props.updatedAt = new Date();
    this.props.version += 1;

    // Add domain event if there were actual changes
    if (Object.keys(changes).length > 0) {
      this.addDomainEvent(new ContactUpdatedEvent(this.id, changes));
    }

    return Result.ok();
  }

  public isActive(): boolean {
    // Business rule: Contact is active if it was created/updated within the last 2 years
    const twoYearsAgo = new Date();
    twoYearsAgo.setFullYear(twoYearsAgo.getFullYear() - 2);
    
    return this.props.updatedAt > twoYearsAgo;
  }

  private validateInvariants(): void {
    // Business invariants
    if (!this.props.email) {
      throw new ContactInvariantViolationError('Contact must have an email');
    }

    if (!this.props.firstName) {
      throw new ContactInvariantViolationError('Contact must have a first name');
    }

    if (!this.props.lastName) {
      throw new ContactInvariantViolationError('Contact must have a last name');
    }

    if (this.props.version < 1) {
      throw new ContactInvariantViolationError('Contact version must be positive');
    }
  }

  public toSnapshot(): {
    id: string;
    email: string;
    firstName: string;
    lastName: string;
    phone?: string;
    createdAt: Date;
    updatedAt: Date;
    version: number;
  } {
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

  public static fromSnapshot(snapshot: {
    id: string;
    email: string;
    firstName: string;
    lastName: string;
    phone?: string;
    createdAt: Date;
    updatedAt: Date;
    version: number;
  }): Result<Contact> {
    const contactIdResult = ContactId.create(snapshot.id);
    if (contactIdResult.isFailure) {
      return Result.fail(contactIdResult.getError());
    }

    const emailResult = ContactEmail.create(snapshot.email);
    if (emailResult.isFailure) {
      return Result.fail(emailResult.getError());
    }

    const firstNameResult = PersonName.create(snapshot.firstName);
    if (firstNameResult.isFailure) {
      return Result.fail(firstNameResult.getError());
    }

    const lastNameResult = PersonName.create(snapshot.lastName);
    if (lastNameResult.isFailure) {
      return Result.fail(lastNameResult.getError());
    }

    let phoneResult: Result<PhoneNumber> | undefined;
    if (snapshot.phone) {
      phoneResult = PhoneNumber.create(snapshot.phone);
      if (phoneResult && phoneResult.isFailure) {
        return Result.fail(phoneResult.getError());
      }
    }

    const contact = new Contact(
      {
        email: emailResult.getValue(),
        firstName: firstNameResult.getValue(),
        lastName: lastNameResult.getValue(),
        phone: phoneResult?.getValue(),
        createdAt: snapshot.createdAt,
        updatedAt: snapshot.updatedAt,
        version: snapshot.version,
      },
      contactIdResult.getValue()
    );

    return Result.ok(contact);
  }
}