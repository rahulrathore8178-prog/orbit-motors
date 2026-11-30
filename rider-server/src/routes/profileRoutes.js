import { Router } from 'express';
import * as ctrl from '../controllers/profileController.js';
import { protect } from '../middleware/auth.middleware.js';
import { validate } from '../middleware/validate.middleware.js';
import {
  emergencyContactSchema,
  locationSchema,
  statusSchema,
  updateProfileSchema,
} from '../validators/profileValidators.js';

const router = Router();
router.use(protect);

router.get('/', ctrl.getMe);
router.patch('/', validate(updateProfileSchema), ctrl.updateMe);
router.patch('/status', validate(statusSchema), ctrl.updateStatus);
router.patch('/location', validate(locationSchema), ctrl.updateLocation);
router.put('/emergency-contact', validate(emergencyContactSchema), ctrl.setEmergencyContact);
router.delete('/emergency-contact', ctrl.clearEmergencyContact);

export default router;
