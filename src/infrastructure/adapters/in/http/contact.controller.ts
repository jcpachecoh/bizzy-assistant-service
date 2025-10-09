import { Request, Response } from 'express';
import { Container } from '../../../container';
import { CreateContactInputDto, UpdateContactInputDto, ListContactsInputDto } from '../../../../application/contacts/dtos';

export class ContactController {
  private container: Container;

  constructor() {
    this.container = Container.getInstance();
  }

  public createContact = async (req: Request, res: Response): Promise<void> => {
    try {
      const { email, firstName, lastName, phone } = req.body;

      // Validate required fields
      if (!email || !firstName || !lastName) {
        res.status(400).json({
          error: 'Missing required fields',
          message: 'email, firstName, and lastName are required'
        });
        return;
      }

      // Create input DTO
      const inputDto = CreateContactInputDto.create({
        email,
        firstName,
        lastName,
        phone
      });

      // Execute use case
      const result = await this.container.createContactUseCase.execute(inputDto);

      if (result.isFailure) {
        res.status(400).json({
          error: 'Failed to create contact',
          message: result.getError()
        });
        return;
      }

      const contact = result.getValue();
      res.status(201).json({
        success: true,
        data: contact
      });
    } catch (error) {
      console.error('Error creating contact:', error);
      res.status(500).json({
        error: 'Internal server error',
        message: 'An unexpected error occurred'
      });
    }
  };

  public updateContact = async (req: Request, res: Response): Promise<void> => {
    try {
      const { id } = req.params;
      const { firstName, lastName, phone } = req.body;

      // Validate ID
      if (!id) {
        res.status(400).json({
          error: 'Missing contact ID',
          message: 'Contact ID is required'
        });
        return;
      }

      // Create input DTO
      const inputDto = UpdateContactInputDto.create({
        id,
        firstName,
        lastName,
        phone
      });

      // Execute use case
      const result = await this.container.updateContactUseCase.execute(inputDto);

      if (result.isFailure) {
        const errorMessage = result.getError();
        if (errorMessage.includes('not found')) {
          res.status(404).json({
            error: 'Contact not found',
            message: errorMessage
          });
        } else {
          res.status(400).json({
            error: 'Failed to update contact',
            message: errorMessage
          });
        }
        return;
      }

      const contact = result.getValue();
      res.status(200).json({
        success: true,
        data: contact
      });
    } catch (error) {
      console.error('Error updating contact:', error);
      res.status(500).json({
        error: 'Internal server error',
        message: 'An unexpected error occurred'
      });
    }
  };

  public listContacts = async (req: Request, res: Response): Promise<void> => {
    try {
      const { limit, offset, email } = req.query;

      // Parse query parameters
      const parsedLimit = limit ? parseInt(limit as string, 10) : undefined;
      const parsedOffset = offset ? parseInt(offset as string, 10) : undefined;

      // Create input DTO
      const inputDto = ListContactsInputDto.create({
        limit: parsedLimit,
        offset: parsedOffset,
        email: email as string
      });

      // Execute use case
      const result = await this.container.listContactsUseCase.execute(inputDto);

      if (result.isFailure) {
        res.status(400).json({
          error: 'Failed to list contacts',
          message: result.getError()
        });
        return;
      }

      const contacts = result.getValue();
      res.status(200).json({
        success: true,
        data: contacts
      });
    } catch (error) {
      console.error('Error listing contacts:', error);
      res.status(500).json({
        error: 'Internal server error',
        message: 'An unexpected error occurred'
      });
    }
  };

  public getContact = async (req: Request, res: Response): Promise<void> => {
    try {
      const { id } = req.params;

      if (!id) {
        res.status(400).json({
          error: 'Missing contact ID',
          message: 'Contact ID is required'
        });
        return;
      }

      // For now, we'll use the list with a single item
      // In a full implementation, you'd create a GetContactUseCase
      const inputDto = ListContactsInputDto.create({ limit: 1, offset: 0 });
      const result = await this.container.listContactsUseCase.execute(inputDto);

      if (result.isFailure) {
        res.status(400).json({
          error: 'Failed to get contact',
          message: result.getError()
        });
        return;
      }

      const contacts = result.getValue();
      const contact = contacts.contacts.find(c => c.id === id);

      if (!contact) {
        res.status(404).json({
          error: 'Contact not found',
          message: `Contact with ID ${id} not found`
        });
        return;
      }

      res.status(200).json({
        success: true,
        data: contact
      });
    } catch (error) {
      console.error('Error getting contact:', error);
      res.status(500).json({
        error: 'Internal server error',
        message: 'An unexpected error occurred'
      });
    }
  };
}