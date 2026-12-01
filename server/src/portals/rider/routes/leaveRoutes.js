import { Router } from 'express';
import * as ctrl from '../controllers/leaveController.js';
import { protect } from '../middleware/auth.middleware.js';
import { validate } from '../middleware/validate.middleware.js';
import { createLeaveSchema, listLeavesQuerySchema } from '../validators/leaveValidators.js';

const router = Router();
router.use(protect);

router.post('/', validate(createLeaveSchema), ctrl.createLeave);
router.get('/', validate(listLeavesQuerySchema, 'query'), ctrl.listLeaves);
router.delete('/:leaveId', ctrl.cancelLeave);

export default router;
