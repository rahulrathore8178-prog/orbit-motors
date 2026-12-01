import mongoose from 'mongoose';
import { JOB_STATUS, PHOTO_PHASE, SERVICEMAN_STATUS } from '../../../config/rider.js';
import { JOB_EVENTS, jobEvents } from '../events/jobEvents.js';
import { Job } from '../../../shared/models/Job.js';
import { toPoint } from '../../../shared/models/pointSchema.js';
import { Serviceman } from '../../../shared/models/Serviceman.js';
import { ApiError } from '../utils/ApiError.js';
import { storage } from './storage/index.js';

const EXTENSIONS = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };

// What the frontend receives for a job: the job + a ready-made photo checklist.
export const serializeJob = (job) => ({ ...job.toJSON(), photoChecklist: job.photoChecklist() });

// Every job lookup goes through here, so a serviceman can never touch someone else's job.
const findOwnedJob = async (jobId, servicemanId) => {
  const job = mongoose.isValidObjectId(jobId) ? await Job.findOne({ _id: jobId, serviceman: servicemanId }) : null;
  if (!job) throw new ApiError(404, 'Job not found');
  return job;
};

export const listJobs = async (servicemanId, status) => {
  const jobs = await Job.find({ serviceman: servicemanId, ...(status && { status }) }).sort({ createdAt: -1 });
  return jobs.map(serializeJob);
};

export const getJob = async (jobId, servicemanId) => serializeJob(await findOwnedJob(jobId, servicemanId));

// before photos -> only before work starts; after photos -> only while working (or on rework)
const UPLOAD_RULES = {
  [PHOTO_PHASE.BEFORE]: [JOB_STATUS.ASSIGNED],
  [PHOTO_PHASE.AFTER]: [JOB_STATUS.IN_PROGRESS, JOB_STATUS.REWORK],
};

export const uploadPhoto = async (serviceman, jobId, { phase, side, file, latitude, longitude }) => {
  const job = await findOwnedJob(jobId, serviceman._id);
  if (!file) throw new ApiError(400, 'Photo file is required (form field "photo")');
  if (!UPLOAD_RULES[phase].includes(job.status)) {
    throw new ApiError(409, `Cannot upload ${phase} photos while the job is "${job.status}"`);
  }

  const { url, fileId } = await storage.upload({
    buffer: file.buffer,
    mimeType: file.mimetype,
    folder: `jobs/${job.jobCode}`,
    filename: `${phase}-${side}-${Date.now()}.${EXTENSIONS[file.mimetype]}`,
  });

  // Keep the old photo as evidence, just stop treating it as current.
  job.photos.forEach((p) => {
    if (p.phase === phase && p.side === side) p.superseded = true;
  });
  job.photos.push({
    phase,
    side,
    url,
    fileId,
    mimeType: file.mimetype,
    size: file.size,
    ...(latitude !== undefined && longitude !== undefined && { location: toPoint(latitude, longitude) }),
  });
  await job.save();
  return serializeJob(job);
};

export const startJob = async (serviceman, jobId) => {
  const job = await findOwnedJob(jobId, serviceman._id);
  if (![JOB_STATUS.ASSIGNED, JOB_STATUS.REWORK].includes(job.status)) {
    throw new ApiError(409, `Job cannot be started from "${job.status}"`);
  }
  const missing = job.missingSides(PHOTO_PHASE.BEFORE);
  if (missing.length) throw new ApiError(422, 'Upload all 4 "before" photos first', { missing });

  // Atomic claim: only succeeds if he is active AND not already on another job.
  const claimed = await Serviceman.findOneAndUpdate(
    { _id: serviceman._id, status: SERVICEMAN_STATUS.ACTIVE, currentJob: null },
    { $set: { currentJob: job._id } }
  );
  if (!claimed) throw new ApiError(409, 'You must be active and have no other job running to start this job');

  job.status = JOB_STATUS.IN_PROGRESS;
  job.startedAt = job.startedAt || new Date();
  await job.save();
  jobEvents.emit(JOB_EVENTS.STARTED, { jobCode: job.jobCode, bookingCode: job.bookingCode });
  return serializeJob(job);
};

export const completeJob = async (serviceman, jobId, { note }) => {
  const job = await findOwnedJob(jobId, serviceman._id);
  if (![JOB_STATUS.IN_PROGRESS, JOB_STATUS.REWORK].includes(job.status)) {
    throw new ApiError(409, `Job cannot be completed from "${job.status}"`);
  }
  const missing = job.missingSides(PHOTO_PHASE.AFTER);
  if (missing.length) throw new ApiError(422, 'Upload all 4 "after" photos first', { missing });

  job.status = JOB_STATUS.AWAITING_APPROVAL;
  job.completedAt = new Date();
  if (note) job.servicemanNote = note;
  await job.save();

  // Serviceman is free again while the customer reviews.
  await Serviceman.updateOne({ _id: serviceman._id, currentJob: job._id }, { $set: { currentJob: null } });

  // Customer portal / notification service listens to this event.
  jobEvents.emit(JOB_EVENTS.COMPLETED, {
    jobId: job._id,
    jobCode: job.jobCode,
    bookingCode: job.bookingCode,
    customer: job.customer,
    servicemanName: serviceman.name,
    beforePhotos: job.currentPhotos(PHOTO_PHASE.BEFORE).map((p) => ({ side: p.side, url: p.url })),
    afterPhotos: job.currentPhotos(PHOTO_PHASE.AFTER).map((p) => ({ side: p.side, url: p.url })),
  });
  return serializeJob(job);
};
