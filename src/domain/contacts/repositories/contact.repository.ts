import { Contact } from '../entities';
import { ContactId, ContactEmail } from '../value-objects';

export interface ContactRepository {
  save(contact: Contact): Promise<void>;
  findById(id: ContactId): Promise<Contact | null>;
  findByEmail(email: ContactEmail): Promise<Contact | null>;
  findAll(limit?: number, offset?: number): Promise<Contact[]>;
  delete(id: ContactId): Promise<void>;
  exists(email: ContactEmail): Promise<boolean>;
}