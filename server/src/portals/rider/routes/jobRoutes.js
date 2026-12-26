import { Router } from 'express';
import * as ctrl from '../controllers/jobController.js';
import { protect } from '../middleware/auth.middleware.js';
import { uploadPhoto } from '../middleware/upload.middleware.js';
import { validate } from '../middleware/validate.middleware.js';
import { completeJobSchema, confirmCashSchema, listJobsQuerySchema, photoBodySchema } from '../validators/jobValidators.js';
import { releaseJob, toAdmin } from '../../../shared/services/serviceAlerts.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const router = Router();
router.use(protect);

router.get('/', validate(listJobsQuerySchema, 'query'), ctrl.listJobs);
router.get('/:jobId', ctrl.getJob);
// order matters: multer must parse the multipart body BEFORE validate reads req.body
router.post('/:jobId/photos', uploadPhoto, validate(photoBodySchema), ctrl.uploadPhoto);
router.post('/:jobId/start', ctrl.startJob);
router.post('/:jobId/complete', validate(completeJobSchema), ctrl.completeJob);

router.post('/:jobId/confirm-cash', validate(confirmCashSchema), ctrl.confirmCash);

router.post('/:jobId/emergency', asyncHandler(async (req, res) => {
    const reason = String(req.body?.reason ?? '').trim().slice(0, 300);
    if (reason.length < 5) throw new ApiError(400, 'Please give a reason');
    const job = await releaseJob(
        { _id: req.params.jobId, serviceman: req.serviceman._id, scheduledAt: { $gte: new Date(Date.now() + 15 * 60_000) } },
        { type: 'rider', name: req.serviceman.name }, `Emergency: ${reason}`);
    if (!job) throw new ApiError(409, 'Emergency cancel is closed for this job. Call your manager.');
    await toAdmin(`emergency:${job.jobCode}:${req.serviceman._id}`, 'Emergency cancel: assign another rider',
        `${job.jobCode}: ${reason}`, job.bookingCode);
    res.json({ success: true, message: 'Cancelled', data: {} });
}));

export default router;