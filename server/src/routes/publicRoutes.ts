import { Router } from 'express';
import * as publicController from '../controllers/publicController';

const router = Router();

router.get('/spaces', publicController.getSpaces);
router.get('/memberships', publicController.getMemberships);
router.get('/events', publicController.getEvents);

export default router;
