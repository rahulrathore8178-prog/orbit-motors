import { Booking } from '../../../shared/models/Booking.js';
import { JOB_EVENTS, jobEvents } from '../events/jobEvents.js';

// Customers and admin read the booking, so it has to follow the rider's job.
const guarded = (handler) => (payload) => {
  if (!payload.bookingCode) return; // jobs created without a booking (e.g. seed:job)
  handler(payload).catch((err) => console.error(`[booking-sync] ${payload.bookingCode}:`, err.message));
};

export const registerBookingSync = () => {
  jobEvents.on(
    JOB_EVENTS.STARTED,
    guarded(async ({ bookingCode }) => {
      await Booking.updateOne({ code: bookingCode }, { jobStatus: 'inProgress' });
    })
  );

  jobEvents.on(
    JOB_EVENTS.COMPLETED,
    guarded(async ({ bookingCode }) => {
      await Booking.updateOne({ code: bookingCode }, { jobStatus: 'awaitingApproval' });
    })
  );
};
