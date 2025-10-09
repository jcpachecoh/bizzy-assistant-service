import { Router } from 'express';
import { ContactController } from '../adapters/in/http/contact.controller';

const router = Router();
const contactController = new ContactController();

/**
 * @swagger
 * tags:
 *   name: Contacts
 *   description: Contact management operations
 */

/**
 * @swagger
 * /api/contacts:
 *   post:
 *     summary: Create a new contact
 *     tags: [Contacts]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/CreateContactRequest'
 *           example:
 *             email: "john.doe@example.com"
 *             firstName: "John"
 *             lastName: "Doe"
 *             phone: "+1-555-0101"
 *     responses:
 *       201:
 *         description: Contact created successfully
 *         content:
 *           application/json:
 *             schema:
 *               allOf:
 *                 - $ref: '#/components/schemas/SuccessResponse'
 *                 - type: object
 *                   properties:
 *                     data:
 *                       $ref: '#/components/schemas/Contact'
 *             example:
 *               success: true
 *               data:
 *                 id: "cltx1234567890abcdef"
 *                 email: "john.doe@example.com"
 *                 firstName: "John"
 *                 lastName: "Doe"
 *                 phone: "+1-555-0101"
 *                 createdAt: "2023-10-08T10:30:00Z"
 *       400:
 *         $ref: '#/components/responses/BadRequest'
 *       500:
 *         $ref: '#/components/responses/InternalServerError'
 */
router.post('/contacts', contactController.createContact);

/**
 * @swagger
 * /api/contacts:
 *   get:
 *     summary: List contacts
 *     tags: [Contacts]
 *     parameters:
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           minimum: 1
 *           maximum: 100
 *           default: 20
 *         description: Maximum number of contacts to return
 *       - in: query
 *         name: offset
 *         schema:
 *           type: integer
 *           minimum: 0
 *           default: 0
 *         description: Number of contacts to skip
 *       - in: query
 *         name: email
 *         schema:
 *           type: string
 *           format: email
 *         description: Filter contacts by email
 *     responses:
 *       200:
 *         description: List of contacts retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               allOf:
 *                 - $ref: '#/components/schemas/SuccessResponse'
 *                 - type: object
 *                   properties:
 *                     data:
 *                       $ref: '#/components/schemas/ContactList'
 *             example:
 *               success: true
 *               data:
 *                 contacts:
 *                   - id: "cltx1234567890abcdef"
 *                     email: "john.doe@example.com"
 *                     firstName: "John"
 *                     lastName: "Doe"
 *                     fullName: "John Doe"
 *                     phone: "+1-555-0101"
 *                     createdAt: "2023-10-08T10:30:00Z"
 *                     updatedAt: "2023-10-08T10:30:00Z"
 *                     version: 1
 *                 total: 1
 *                 limit: 20
 *                 offset: 0
 *       400:
 *         $ref: '#/components/responses/BadRequest'
 *       500:
 *         $ref: '#/components/responses/InternalServerError'
 */
router.get('/contacts', contactController.listContacts);

/**
 * @swagger
 * /api/contacts/{id}:
 *   get:
 *     summary: Get a contact by ID
 *     tags: [Contacts]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Contact ID
 *         example: "cltx1234567890abcdef"
 *     responses:
 *       200:
 *         description: Contact retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               allOf:
 *                 - $ref: '#/components/schemas/SuccessResponse'
 *                 - type: object
 *                   properties:
 *                     data:
 *                       $ref: '#/components/schemas/Contact'
 *             example:
 *               success: true
 *               data:
 *                 id: "cltx1234567890abcdef"
 *                 email: "john.doe@example.com"
 *                 firstName: "John"
 *                 lastName: "Doe"
 *                 fullName: "John Doe"
 *                 phone: "+1-555-0101"
 *                 createdAt: "2023-10-08T10:30:00Z"
 *                 updatedAt: "2023-10-08T10:30:00Z"
 *                 version: 1
 *       404:
 *         $ref: '#/components/responses/NotFound'
 *       500:
 *         $ref: '#/components/responses/InternalServerError'
 */
router.get('/contacts/:id', contactController.getContact);

/**
 * @swagger
 * /api/contacts/{id}:
 *   put:
 *     summary: Update a contact
 *     tags: [Contacts]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Contact ID
 *         example: "cltx1234567890abcdef"
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/UpdateContactRequest'
 *           example:
 *             firstName: "Johnny"
 *             lastName: "Doe"
 *             phone: "+1-555-9999"
 *     responses:
 *       200:
 *         description: Contact updated successfully
 *         content:
 *           application/json:
 *             schema:
 *               allOf:
 *                 - $ref: '#/components/schemas/SuccessResponse'
 *                 - type: object
 *                   properties:
 *                     data:
 *                       $ref: '#/components/schemas/Contact'
 *             example:
 *               success: true
 *               data:
 *                 id: "cltx1234567890abcdef"
 *                 email: "john.doe@example.com"
 *                 firstName: "Johnny"
 *                 lastName: "Doe"
 *                 fullName: "Johnny Doe"
 *                 phone: "+1-555-9999"
 *                 createdAt: "2023-10-08T10:30:00Z"
 *                 updatedAt: "2023-10-08T15:45:00Z"
 *                 version: 2
 *       400:
 *         $ref: '#/components/responses/BadRequest'
 *       404:
 *         $ref: '#/components/responses/NotFound'
 *       500:
 *         $ref: '#/components/responses/InternalServerError'
 */
router.put('/contacts/:id', contactController.updateContact);

export default router;