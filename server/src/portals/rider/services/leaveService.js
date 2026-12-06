import { JOB_STATUS, LEAVE_POLICY, LEAVE_STATUS, SERVICEMAN_STATUS } from '../../../config/rider.js';
import { Job } from '../../../shared/models/Job.js';
import { Leave } from '../../../shared/models/Leave.js';
import { Serviceman } from '../../../shared/models/Serviceman.js';
import { ApiError } from '../utils/ApiError.js';

const DAY_MS = 86_400_000;
const OPEN_STATUSES = [LEAVE_STATUS.SCHEDULED, LEAVE_STATUS.ONGOING];

// Leaves that need a state change right now: a scheduled one that has started,
// or an ongoing one whose end date has passed.
const dueFilter = (now) => ({
  $or: [
    { status: LEAVE_STATUS.SCHEDULED, startDate: { $lte: now } },
    { status: LEAVE_STATUS.ONGOING, endDate: { $lte: now } },
  ],
});

/**
 * The single place where leave <-> serviceman status changes happen.
 *   scheduled -> ongoing   : serviceman becomes "onleave" (with reason)
 *   ongoing   -> completed : serviceman goes back to "available"
 */
export const applyLeaveTransition = async (leave, now = new Date()) => {
  const serviceman = await Serviceman.findById(leave.serviceman);
  if (!serviceman) return;

  // Leave that was never reached (e.g. server was down for its whole length)
  if (leave.status === LEAVE_STATUS.SCHEDULED && leave.endDate <= now) {
    leave.status = LEAVE_STATUS.COMPLETED;
    await leave.save();
    return;
  }

  if (leave.status === LEAVE_STATUS.SCHEDULED && leave.startDate <= now) {
    if (serviceman.currentJob) return; // never pull someone off a running job; retried on next sweep
    leave.status = LEAVE_STATUS.ONGOING;
    serviceman.status = SERVICEMAN_STATUS.ONLEAVE;
    serviceman.currentLeave = {
      leaveId: leave._id,
      reason: leave.reason,
      startDate: leave.startDate,
      endDate: leave.endDate,
    };
    serviceman.location = undefined;
    serviceman.locationUpdatedAt = undefined;
    await Promise.all([leave.save(), serviceman.save()]);
    return;
  }

  if (leave.status === LEAVE_STATUS.ONGOING && leave.endDate <= now) {
    leave.status = LEAVE_STATUS.COMPLETED;
    await leave.save();
    if (String(serviceman.currentLeave?.leaveId) === String(leave._id)) {
      serviceman.status = SERVICEMAN_STATUS.AVAILABLE;
      serviceman.currentLeave = undefined;
      await serviceman.save();
    }
  }
};

// Called on every authenticated request so the serviceman always sees the correct status.
export const syncLeavesFor = async (servicemanId) => {
  const now = new Date();
  const due = await Leave.find({ serviceman: servicemanId, ...dueFilter(now) }).sort({ startDate: 1 });
  for (const leave of due) await applyLeaveTransition(leave, now);
};

// Called by a timer in server.js so statuses stay right even if nobody opens the app.
export const runLeaveSweep = async () => {
  const now = new Date();
  const due = await Leave.find(dueFilter(now)).sort({ startDate: 1 });
  for (const leave of due) await applyLeaveTransition(leave, now);
};

export const createLeave = async (serviceman, { startDate, endDate, reason }) => {
  const now = new Date();
  if (startDate <= now) throw new ApiError(400, 'Leave must start in the future');
  if (endDate <= startDate) throw new ApiError(400, 'End date must be after start date');
  if ((endDate - startDate) / DAY_MS > LEAVE_POLICY.maxDurationDays) {
    throw new ApiError(400, `Leave cannot be longer than ${LEAVE_POLICY.maxDurationDays} days`);
  }
  const overlapping = await Leave.exists({
    serviceman: serviceman._id,
    status: { $in: OPEN_STATUSES },
    startDate: { $lt: endDate },
    endDate: { $gt: startDate },
  });
  if (overlapping) throw new ApiError(409, 'You already have a leave in this period');

  const booked = await Job.countDocuments({
    serviceman: serviceman._id,
    status: JOB_STATUS.ASSIGNED,
    scheduledAt: { $gte: startDate, $lt: endDate },
  });
  if (booked) throw new ApiError(409, `You have ${booked} job(s) booked in this period. Ask your admin to reassign them first.`);

  return Leave.create({ serviceman: serviceman._id, startDate, endDate, reason });
};

export const listLeaves = (servicemanId, status) =>
  Leave.find({ serviceman: servicemanId, ...(status && { status }) }).sort({ startDate: -1 });

export const cancelLeave = async (serviceman, leaveId) => {
  const leave = await Leave.findOne({ _id: leaveId, serviceman: serviceman._id });
  if (!leave) throw new ApiError(404, 'Leave not found');
  if (!OPEN_STATUSES.includes(leave.status)) throw new ApiError(409, `Leave is already ${leave.status}`);

  const wasOngoing = leave.status === LEAVE_STATUS.ONGOING;
  leave.status = LEAVE_STATUS.CANCELLED;
  leave.cancelledAt = new Date();
  await leave.save();

  if (wasOngoing && String(serviceman.currentLeave?.leaveId) === String(leave._id)) {
    serviceman.status = SERVICEMAN_STATUS.AVAILABLE;
    serviceman.currentLeave = undefined;
    await serviceman.save();
  }
  return leave;
};