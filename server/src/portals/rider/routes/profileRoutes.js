import { Router } from 'express';
import * as ctrl from '../controllers/profileController.js';
import { protect } from '../middleware/auth.middleware.js';
import { uploadPhoto } from '../middleware/upload.middleware.js';
import { validate } from '../middleware/validate.middleware.js';
import {
  emergencyContactSchema,
  locationSchema,
  shiftRequestSchema,
  updateProfileSchema,
} from '../validators/profileValidators.js';

const router = Router();
router.use(protect);

router.get('/', ctrl.getMe);
router.patch('/', validate(updateProfileSchema), ctrl.updateMe);
router.get('/dashboard', ctrl.dashboard);
router.put('/photo', uploadPhoto, ctrl.setPhoto);
router.delete('/photo', ctrl.removePhoto);
router.get('/shift-requests', ctrl.listShiftRequests);
router.post('/shift-requests', validate(shiftRequestSchema), ctrl.createShiftRequest);
router.delete('/shift-requests/:requestId', ctrl.withdrawShiftRequest);
router.patch('/location', validate(locationSchema), ctrl.updateLocation);
router.put('/emergency-contact', validate(emergencyContactSchema), ctrl.setEmergencyContact);
router.delete('/emergency-contact', ctrl.clearEmergencyContact);

export default router;