import { Router } from 'express';
import * as ctrl from '../controllers/jobController.js';
import { protect } from '../middleware/auth.middleware.js';
import { uploadPhoto } from '../middleware/upload.middleware.js';
import { validate } from '../middleware/validate.middleware.js';
import { completeJobSchema, confirmCashSchema, listJobsQuerySchema, photoBodySchema } from '../validators/jobValidators.js';

const router = Router();
router.use(protect);

router.get('/', validate(listJobsQuerySchema, 'query'), ctrl.listJobs);
router.get('/:jobId', ctrl.getJob);
// order matters: multer must parse the multipart body BEFORE validate reads req.body
router.post('/:jobId/photos', uploadPhoto, validate(photoBodySchema), ctrl.uploadPhoto);
router.post('/:jobId/start', ctrl.startJob);
router.post('/:jobId/complete', validate(completeJobSchema), ctrl.completeJob);

router.post('/:jobId/confirm-cash', validate(confirmCashSchema), ctrl.confirmCash);

export default router;