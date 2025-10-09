import { Router } from 'express';
import { ContactController } from './contact.controller';

const router = Router();
const contactController = new ContactController();

// Contact routes
router.post('/contacts', contactController.createContact);
router.get('/contacts', contactController.listContacts);
router.get('/contacts/:id', contactController.getContact);
router.put('/contacts/:id', contactController.updateContact);

export { router as contactRoutes };