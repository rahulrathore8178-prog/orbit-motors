import mongoose from 'mongoose';
import { JOB_STATUS, PHOTO_PHASE, SERVICEMAN_STATUS } from '../../../config/rider.js';
import { JOB_EVENTS, jobEvents } from '../events/jobEvents.js';
import { Job } from '../../../shared/models/Job.js';
import { toPoint } from '../../../shared/models/pointSchema.js';
import { Serviceman } from '../../../shared/models/Serviceman.js';
import { HttpError } from '../../../shared/utils/http.js';
import { advanceJob } from '../../../shared/services/stageServices.js';
import { istDate } from '../../../shared/utils/shifts.js';
import { ApiError } from '../utils/ApiError.js';
import { storage } from './storage/index.js';

// Shared services throw HttpError; the rider app's error handler only understands ApiError.
const asApiError = (err) => (err instanceof HttpError ? new ApiError(err.status, err.message) : err);

const EXTENSIONS = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };

// A job can be seen ahead of time but only worked on from its service date.
const isUpcomingDay = (job) => Boolean(job.scheduledAt) && istDate(job.scheduledAt) > istDate();

const assertDayReached = (job) => {
  if (isUpcomingDay(job)) {
    const day = new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', weekday: 'long', day: 'numeric', month: 'short' }).format(job.scheduledAt);
    throw new ApiError(409, `This job opens on ${day}`);
  }
};

/** Order the rider works in: running jobs first, then by appointment time. */
export const compareQueue = (a, b) =>
  Number(a.status === JOB_STATUS.ASSIGNED) - Number(b.status === JOB_STATUS.ASSIGNED) || (a.scheduledAt ?? 0) - (b.scheduledAt ?? 0);

// What the frontend receives for a job: the job + a ready-made photo checklist.
export const serializeJob = (job) => ({ ...job.toJSON(), photoChecklist: job.photoChecklist(), locked: isUpcomingDay(job) });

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

  assertDayReached(job);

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

// Starting is the rider's confirmation that the work begins, and it is only accepted once all 4 "before" photos exist.
export const startJob = async (serviceman, jobId) => {
  const job = await findOwnedJob(jobId, serviceman._id);
  if (job.status !== JOB_STATUS.ASSIGNED) throw new ApiError(409, `Job cannot be started from "${job.status}"`);
  assertDayReached(job);
  const missing = job.missingSides(PHOTO_PHASE.BEFORE);
  if (missing.length) throw new ApiError(422, 'Upload all 4 "before" photos first', { missing });

  // Atomic claim: only succeeds if he is not on leave and not already on another job.
  const claimed = await Serviceman.findOneAndUpdate(
    { _id: serviceman._id, status: SERVICEMAN_STATUS.AVAILABLE, currentJob: null },
    { $set: { currentJob: job._id } }
  );
  if (!claimed) throw new ApiError(409, 'Finish your current job (or end your leave) before starting this one');

  let updated;
  try {
    updated = await advanceJob(job, {
      to: 'ongoing',
      from: ['assigned'],
      actor: { type: 'rider', name: serviceman.name },
      note: 'Before photos uploaded, job started',
      jobSet: { startedAt: job.startedAt || new Date() },
    });
  } catch (err) {
    await Serviceman.updateOne({ _id: serviceman._id, currentJob: job._id }, { $set: { currentJob: null } }); // release the claim
    throw asApiError(err);
  }
  jobEvents.emit(JOB_EVENTS.STARTED, { jobCode: job.jobCode, bookingCode: job.bookingCode });
  return serializeJob(updated);
};

// Step 3 of 3 (cash only): the rider confirms whether the money actually arrived.
export const confirmCash = async (serviceman, jobId, { received }) => {
  const job = await findOwnedJob(jobId, serviceman._id);
  if (job.status !== JOB_STATUS.CONFIRM_CASH) throw new ApiError(409, 'There is no cash payment waiting for your confirmation on this job');
  try {
    const actor = { type: 'rider', name: serviceman.name };
    const updated = await advanceJob(job, received
      ? { to: 'completed', from: ['awaiting_cash'], actor, note: 'Cash received', set: { paymentStatus: 'paid', paymentMethod: 'on_service', paymentMode: 'cash', paymentDetail: 'Cash to rider', paidAt: new Date() }, jobSet: { paymentMode: 'cash', paymentDetail: 'Cash to rider' } }
      : { to: 'awaiting_payment', from: ['awaiting_cash'], actor, note: 'Rider did not receive the cash', set: { cashDisputed: true } });
    return serializeJob(updated);
  } catch (err) {
    throw asApiError(err);
  }
};

// "Job done": needs all 4 "after" photos. The customer then approves (or asks for rework); only approval completes it.
export const completeJob = async (serviceman, jobId, { note }) => {
  const job = await findOwnedJob(jobId, serviceman._id);
  if (![JOB_STATUS.IN_PROGRESS, JOB_STATUS.REWORK].includes(job.status)) {
    throw new ApiError(409, `Job cannot be completed from "${job.status}"`);
  }
  const missing = job.missingSides(PHOTO_PHASE.AFTER);
  if (missing.length) throw new ApiError(422, 'Upload all 4 "after" photos first', { missing });

  let updated;
  try {
    updated = await advanceJob(job, {
      to: 'awaiting_approval',
      from: ['ongoing'],
      actor: { type: 'rider', name: serviceman.name },
      note: note ? `After photos uploaded. Rider note: ${note}` : 'After photos uploaded, job done',
      jobSet: { completedAt: new Date(), ...(note && { servicemanNote: note }) },
    });
  } catch (err) {
    throw asApiError(err);
  }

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
  return serializeJob(updated);
};