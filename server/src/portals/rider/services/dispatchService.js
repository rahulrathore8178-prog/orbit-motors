import mongoose from 'mongoose';
import { JOB_STATUS } from '../../../config/rider.js';
import { blockReason, loadDay } from '../../../shared/services/availability.js';
import { istTime, payoutFor, shiftFor, shiftLabel } from '../../../shared/utils/shifts.js';
import { Job } from '../../../shared/models/Job.js';
import { Serviceman } from '../../../shared/models/Serviceman.js';
import { HttpError } from '../../../shared/utils/http.js';
import { generateJobCode } from '../utils/idGenerator.js';
import { slotStartMap } from '../../../shared/services/slots.js';

// Used by the admin and customer portals to hand bookings to riders and to withdraw them.

const STARTED = { $nin: [JOB_STATUS.ASSIGNED, JOB_STATUS.CANCELLED] };

const workOf = (booking, slotStarts) => {
  const start = slotStarts.get(booking.slotId) ?? 0;
  return { start, end: start + booking.duration };
};

/** Riders in the booking's city, each marked free or with the reason they can't take it. Free riders first. */
export async function ridersForBooking(booking) {
  const day = await loadDay(booking.city, booking.date, { ignoreCode: booking.code });
  const work = workOf(booking, day.slotStarts);
  return day.riders
    .map((r) => ({
      id: String(r._id),
      staffId: r.staffId,
      name: r.name,
      shift: shiftLabel(shiftFor(r, booking.date)),
      jobsThatDay: day.busy.get(String(r._id)).length,
      reason: blockReason(day, r, work),
    }))
    .sort((a, b) => Boolean(a.reason) - Boolean(b.reason) || a.jobsThatDay - b.jobsThatDay);
}

/** Creates the rider's job for a booking, or moves it to another rider while it is still unstarted. */
export async function assignJob(booking, servicemanId) {
  if (!mongoose.isValidObjectId(servicemanId)) throw new HttpError(400, 'Invalid rider');
  const serviceman = await Serviceman.findOne({ _id: servicemanId, isSuspended: { $ne: true } });
  if (!serviceman) throw new HttpError(404, 'Rider not found');

  const option = (await ridersForBooking(booking)).find((r) => r.id === String(serviceman._id));
  if (!option) throw new HttpError(409, `${serviceman.name} does not work in ${booking.city}`);
  if (option.reason) throw new HttpError(409, `${serviceman.name} can't take this slot: ${option.reason.toLowerCase()}`);

  const existing = await Job.findOne({ bookingCode: booking.code });
  if (existing) {
    const moved = await Job.findOneAndUpdate(
      { _id: existing._id, status: { $in: [JOB_STATUS.ASSIGNED, JOB_STATUS.CANCELLED] } },
      {
        serviceman: serviceman._id, status: JOB_STATUS.ASSIGNED, assignedAt: new Date(),
        payout: existing.payout ?? booking.riderPayout ?? payoutFor(booking.carCategory)
      },
      { returnDocument: 'after' }
    );
    if (!moved) throw new HttpError(409, 'This job has already started and cannot be reassigned');
    return { job: moved, serviceman };
  }

  const { start } = workOf(booking, await slotStartMap());
  try {
    const job = await Job.create({
      jobCode: await generateJobCode(),
      bookingCode: booking.code,
      serviceman: serviceman._id,
      customer: { name: booking.customerName, phone: booking.phone },
      vehicle: { model: booking.carLabel, vehicleType: booking.carCategory },
      payout: booking.riderPayout ?? payoutFor(booking.carCategory),
      durationMin: booking.duration,
      serviceName: booking.serviceName,
      serviceSnapshot: {
        includes: [...(booking.serviceSnapshot?.includes ?? [])],
        riderInstructions: [...(booking.serviceSnapshot?.riderInstructions ?? [])],
      },
      scheduledAt: istTime(booking.date, start),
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