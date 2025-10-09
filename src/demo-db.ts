import { PrismaClient } from '@prisma/client';
import { PrismaContactRepository } from './infrastructure/adapters/out/prisma-contact.repository';
import { Contact } from './domain/contacts/entities';
import { ContactEmail } from './domain/contacts/value-objects';

// Simple use case implementations for demo
class ContactService {
  constructor(private readonly repository: PrismaContactRepository) {}

  async createContact(data: {
    email: string;
    firstName: string;
    lastName: string;
    phone?: string;
  }) {
    const contactResult = Contact.create(data);
    if (contactResult.isFailure) {
      throw new Error(contactResult.getError());
    }

    const contact = contactResult.getValue();
    await this.repository.save(contact);
    return contact;
  }

  async updateContact(id: string, data: {
    firstName?: string;
    lastName?: string;
    phone?: string;
  }) {
    const contactIdResult = ContactEmail.create(id); // Using email as lookup for simplicity
    if (contactIdResult.isFailure) {
      throw new Error('Invalid contact identifier');
    }

    const existingContact = await this.repository.findByEmail(contactIdResult.getValue());
    if (!existingContact) {
      throw new Error('Contact not found');
    }

    const updateResult = existingContact.update(data);
    if (updateResult.isFailure) {
      throw new Error(updateResult.getError());
    }

    await this.repository.save(existingContact);
    return existingContact;
  }

  async listContacts(limit = 10, offset = 0) {
    return this.repository.findAll(limit, offset);
  }

  async findContactByEmail(email: string) {
    const emailResult = ContactEmail.create(email);
    if (emailResult.isFailure) {
      throw new Error(emailResult.getError());
    }

    return this.repository.findByEmail(emailResult.getValue());
  }
}

async function runDatabaseDemo() {
  console.log('🚀 Starting Bizzy Assistant Service - Database Demo\n');

  // Initialize Prisma client
  const prisma = new PrismaClient({
    log: ['query', 'info', 'warn', 'error'],
  });

  try {
    // Test database connection
    await prisma.$connect();
    console.log('✅ Database connected successfully');

    // Initialize repository and service
    const contactRepository = new PrismaContactRepository(prisma);
    const contactService = new ContactService(contactRepository);

    console.log('\n--- Creating contacts ---');

    // Create some test contacts
    try {
      const contact1 = await contactService.createContact({
        email: 'john.doe@example.com',
        firstName: 'John',
        lastName: 'Doe',
        phone: '+1-555-0101'
      });
      console.log('✅ Created contact:', contact1.toSnapshot());
    } catch (error) {
      console.log('❌ Failed to create contact 1:', error);
    }

    try {
      const contact2 = await contactService.createContact({
        email: 'jane.smith@example.com',
        firstName: 'Jane',
        lastName: 'Smith',
        phone: '+1-555-0102'
      });
      console.log('✅ Created contact:', contact2.toSnapshot());
    } catch (error) {
      console.log('❌ Failed to create contact 2:', error);
    }

    try {
      const contact3 = await contactService.createContact({
        email: 'alice.johnson@company.com',
        firstName: 'Alice',
        lastName: 'Johnson'
      });
      console.log('✅ Created contact:', contact3.toSnapshot());
    } catch (error) {
      console.log('❌ Failed to create contact 3:', error);
    }

    console.log('\n--- Listing all contacts ---');

    // List all contacts
    try {
      const contacts = await contactService.listContacts(10, 0);
      console.log(`📋 Found ${contacts.length} contacts:`);
      contacts.forEach((contact: any) => {
        const snapshot = contact.toSnapshot();
        console.log(`  - ${snapshot.firstName} ${snapshot.lastName} (${snapshot.email})`);
      });
    } catch (error) {
      console.log('❌ Failed to list contacts:', error);
    }

    console.log('\n--- Finding specific contact ---');

    // Find a specific contact
    try {
      const foundContact = await contactService.findContactByEmail('john.doe@example.com');
      if (foundContact) {
        console.log('✅ Found contact:', foundContact.toSnapshot());
      } else {
        console.log('❌ Contact not found');
      }
    } catch (error) {
      console.log('❌ Failed to find contact:', error);
    }

    console.log('\n--- Updating a contact ---');

    // Update a contact
    try {
      const updatedContact = await contactService.updateContact('john.doe@example.com', {
        firstName: 'Johnny',
        phone: '+1-555-9999'
      });
      console.log('✅ Updated contact:', updatedContact.toSnapshot());
    } catch (error) {
      console.log('❌ Failed to update contact:', error);
    }

    console.log('\n--- Final contact list ---');

    // List contacts again to see the update
    try {
      const finalContacts = await contactService.listContacts(10, 0);
      console.log(`📋 Final list (${finalContacts.length} contacts):`);
      finalContacts.forEach((contact: any) => {
        const snapshot = contact.toSnapshot();
        console.log(`  - ${snapshot.firstName} ${snapshot.lastName} (${snapshot.email}) - Version: ${snapshot.version}`);
      });
    } catch (error) {
      console.log('❌ Failed to list final contacts:', error);
    }

    console.log('\n--- Database operations demo ---');

    // Demonstrate raw Prisma operations
    const totalContacts = await prisma.contact.count();
    console.log(`📊 Total contacts in database: ${totalContacts}`);

    const recentContacts = await prisma.contact.findMany({
      take: 3,
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        createdAt: true
      }
    });

    console.log('📅 Most recent contacts:');
    recentContacts.forEach(contact => {
      console.log(`  - ${contact.firstName} ${contact.lastName} (${contact.email}) - ${contact.createdAt.toISOString()}`);
    });

    console.log('\n✨ Database demo completed successfully!');

  } catch (error) {
    console.error('💥 Database demo failed:', error);
    throw error;
  } finally {
    // Close the database connection
    await prisma.$disconnect();
    console.log('🔌 Database disconnected');
  }
}

// Run the demo
if (require.main === module) {
  runDatabaseDemo()
    .then(() => {
      console.log('\n🎉 Demo finished successfully!');
      process.exit(0);
    })
    .catch((error) => {
      console.error('\n💥 Demo failed:', error);
      process.exit(1);
    });
}

export { runDatabaseDemo };