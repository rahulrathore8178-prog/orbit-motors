import * as jobService from '../services/jobService.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/response.js';

export const listJobs = asyncHandler(async (req, res) => {
  sendSuccess(res, { jobs: await jobService.listJobs(req.serviceman._id, req.query.status) });
});

export const getJob = asyncHandler(async (req, res) => {
  sendSuccess(res, { job: await jobService.getJob(req.params.jobId, req.serviceman._id) });
});

export const uploadPhoto = asyncHandler(async (req, res) => {
  const job = await jobService.uploadPhoto(req.serviceman, req.params.jobId, { ...req.body, file: req.file });
  sendSuccess(res, { job }, `${req.body.phase} / ${req.body.side} photo saved`, 201);
});

export const startJob = asyncHandler(async (req, res) => {
  sendSuccess(res, { job: await jobService.startJob(req.serviceman, req.params.jobId) }, 'Job started');
});

export const confirmCash = asyncHandler(async (req, res) => {
  const job = await jobService.confirmCash(req.serviceman, req.params.jobId, req.body);
  sendSuccess(res, { job }, req.body.received ? 'Payment confirmed. Job complete.' : 'Marked as not received. The customer has been asked to pay again.');
});

export const completeJob = asyncHandler(async (req, res) => {
  const job = await jobService.completeJob(req.serviceman, req.params.jobId, req.body);
  sendSuccess(res, { job }, 'Job marked done. Customer has been notified for approval.');
});