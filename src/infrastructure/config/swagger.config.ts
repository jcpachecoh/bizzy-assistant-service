import * as swaggerJSDoc from 'swagger-jsdoc';

const swaggerDefinition = {
  openapi: '3.0.0',
  info: {
    title: 'Bizzy Assistant Service API',
    version: '1.0.0',
    description: 'AI-powered business automation platform for contact management',
    contact: {
      name: 'Bizzy Assistant Team',
      email: 'support@bizzy-assistant.com',
      url: 'https://bizzy-assistant.com'
    },
    license: {
      name: 'MIT',
      url: 'https://opensource.org/licenses/MIT'
    }
  },
  servers: [
    {
      url: 'http://localhost:3000',
      description: 'Development server'
    },
    {
      url: 'https://api.bizzy-assistant.com',
      description: 'Production server'
    }
  ],
  components: {
    schemas: {
      Contact: {
        type: 'object',
        properties: {
          id: {
            type: 'string',
            description: 'Unique identifier for the contact',
            example: 'cltx1234567890abcdef'
          },
          email: {
            type: 'string',
            format: 'email',
            description: 'Contact email address',
            example: 'john.doe@example.com'
          },
          firstName: {
            type: 'string',
            description: 'Contact first name',
            example: 'John'
          },
          lastName: {
            type: 'string',
            description: 'Contact last name',
            example: 'Doe'
          },
          fullName: {
            type: 'string',
            description: 'Contact full name',
            example: 'John Doe'
          },
          phone: {
            type: 'string',
            description: 'Contact phone number',
            example: '+1-555-0101',
            nullable: true
          },
          createdAt: {
            type: 'string',
            format: 'date-time',
            description: 'Contact creation timestamp',
            example: '2023-10-08T10:30:00Z'
          },
          updatedAt: {
            type: 'string',
            format: 'date-time',
            description: 'Contact last update timestamp',
            example: '2023-10-08T15:45:00Z'
          },
          version: {
            type: 'integer',
            description: 'Contact version for optimistic locking',
            example: 1
          }
        },
        required: ['id', 'email', 'firstName', 'lastName', 'fullName', 'createdAt', 'updatedAt', 'version']
      },
      CreateContactRequest: {
        type: 'object',
        properties: {
          email: {
            type: 'string',
            format: 'email',
            description: 'Contact email address',
            example: 'john.doe@example.com'
          },
          firstName: {
            type: 'string',
            description: 'Contact first name',
            example: 'John'
          },
          lastName: {
            type: 'string',
            description: 'Contact last name',
            example: 'Doe'
          },
          phone: {
            type: 'string',
            description: 'Contact phone number',
            example: '+1-555-0101',
            nullable: true
          }
        },
        required: ['email', 'firstName', 'lastName']
      },
      UpdateContactRequest: {
        type: 'object',
        properties: {
          firstName: {
            type: 'string',
            description: 'Contact first name',
            example: 'Johnny'
          },
          lastName: {
            type: 'string',
            description: 'Contact last name',
            example: 'Doe'
          },
          phone: {
            type: 'string',
            description: 'Contact phone number',
            example: '+1-555-9999',
            nullable: true
          }
        }
      },
      ContactList: {
        type: 'object',
        properties: {
          contacts: {
            type: 'array',
            items: {
              $ref: '#/components/schemas/Contact'
            },
            description: 'Array of contacts'
          },
          total: {
            type: 'integer',
            description: 'Total number of contacts returned',
            example: 25
          },
          limit: {
            type: 'integer',
            description: 'Maximum number of contacts per page',
            example: 20
          },
          offset: {
            type: 'integer',
            description: 'Number of contacts skipped',
            example: 0
          }
        },
        required: ['contacts', 'total', 'limit', 'offset']
      },
      SuccessResponse: {
        type: 'object',
        properties: {
          success: {
            type: 'boolean',
            example: true
          },
          data: {
            type: 'object',
            description: 'Response data'
          }
        },
        required: ['success', 'data']
      },
      ErrorResponse: {
        type: 'object',
        properties: {
          error: {
            type: 'string',
            description: 'Error type',
            example: 'Validation Error'
          },
          message: {
            type: 'string',
            description: 'Error message',
            example: 'email, firstName, and lastName are required'
          }
        },
        required: ['error', 'message']
      }
    },
    responses: {
      NotFound: {
        description: 'Resource not found',
        content: {
          'application/json': {
            schema: {
              $ref: '#/components/schemas/ErrorResponse'
            },
            example: {
              error: 'Contact not found',
              message: 'Contact with ID xyz123 not found'
            }
          }
        }
      },
      BadRequest: {
        description: 'Bad request',
        content: {
          'application/json': {
            schema: {
              $ref: '#/components/schemas/ErrorResponse'
            },
            example: {
              error: 'Validation Error',
              message: 'email, firstName, and lastName are required'
            }
          }
        }
      },
      InternalServerError: {
        description: 'Internal server error',
        content: {
          'application/json': {
            schema: {
              $ref: '#/components/schemas/ErrorResponse'
            },
            example: {
              error: 'Internal server error',
              message: 'An unexpected error occurred'
            }
          }
        }
      }
    }
  }
};

const options = {
  definition: swaggerDefinition,
  apis: [
    './src/infrastructure/routes/*.ts'
  ]
};

export const swaggerSpec = swaggerJSDoc(options);
export default swaggerSpec;