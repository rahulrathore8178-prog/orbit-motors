import mongoose from 'mongoose';
import { SLOTS } from '../../../config/index.js';
import { JOB_STATUS } from '../../../config/rider.js';
import { Job } from '../../../shared/models/Job.js';
import { Serviceman } from '../../../shared/models/Serviceman.js';
import { HttpError } from '../../../shared/utils/http.js';
import { generateJobCode } from '../utils/idGenerator.js';

// Used by the admin and customer portals to hand bookings to riders and to withdraw them.

const IST_OFFSET = '+05:30';
const STARTED = { $nin: [JOB_STATUS.ASSIGNED, JOB_STATUS.CANCELLED] };

const scheduledAt = (booking) => {
  const slot = SLOTS.find((s) => s.id === booking.slotId);
  return new Date(new Date(`${booking.date}T00:00:00${IST_OFFSET}`).getTime() + (slot?.minutes ?? 0) * 60_000);
};

export async function listServicemen() {
  const people = await Serviceman.find({ isSuspended: { $ne: true } }, 'staffId name phone status currentJob').sort({ name: 1 }).lean();
  return people.map((p) => ({
    id: String(p._id),
    staffId: p.staffId,
    name: p.name,
    phone: p.phone,
    status: p.status,
    busy: Boolean(p.currentJob),
  }));
}

/** Creates the rider's job for a booking, or moves it to another rider while it is still unstarted. */
export async function assignJob(booking, servicemanId) {
  if (!mongoose.isValidObjectId(servicemanId)) throw new HttpError(400, 'Invalid rider');
  const serviceman = await Serviceman.findOne({ _id: servicemanId, isSuspended: { $ne: true } });
  if (!serviceman) throw new HttpError(404, 'Rider not found');

  const existing = await Job.findOne({ bookingCode: booking.code });
  if (existing) {
    const moved = await Job.findOneAndUpdate(
      { _id: existing._id, status: JOB_STATUS.ASSIGNED },
      { serviceman: serviceman._id },
      { returnDocument: 'after' }
    );
    if (!moved) throw new HttpError(409, 'This job has already started and cannot be reassigned');
    return { job: moved, serviceman };
  }

  try {
    const job = await Job.create({
      jobCode: await generateJobCode(),
      bookingCode: booking.code,
      serviceman: serviceman._id,
      customer: { name: booking.customerName, phone: booking.phone },
      vehicle: { model: booking.carLabel },
      serviceName: booking.serviceName,
      serviceSnapshot: {
        includes: [...(booking.serviceSnapshot?.includes ?? [])],
        riderInstructions: [...(booking.serviceSnapshot?.riderInstructions ?? [])],
      },
      scheduledAt: scheduledAt(booking),
      serviceLocation: { address: `${booking.address}, ${booking.city}` },
    });
    return { job, serviceman };
  } catch (err) {
    if (err?.code === 11000) throw new HttpError(409, 'A rider was just assigned to this booking');
    throw err;
  }
}

/** Blocks cancelling a booking whose service is already underway. */
export async function assertJobNotStarted(bookingCode) {
  if (await Job.exists({ bookingCode, status: STARTED })) {
    throw new HttpError(409, 'The service has already started and cannot be cancelled');
  }
}

/** Withdraws an unstarted job when its booking is cancelled. */
export const cancelJob = (bookingCode) =>
  Job.updateOne({ bookingCode, status: JOB_STATUS.ASSIGNED }, { status: JOB_STATUS.CANCELLED });