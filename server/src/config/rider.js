// One place for every rule/enum so controllers, models and validators never disagree.

export const COMPANY_PREFIX = 'OM';
export const SERVICE_RADIUS_METERS = 5000; // 5 km service area (for now)
export const LOCATION_STALE_MS = 5 * 60 * 1000; // ignore locations older than 5 min when matching

// Staff ID = OM-<ROLE>-<number>. Add new roles here, nothing else changes.
export const STAFF_ROLES = Object.freeze({
  SM: { code: 'SM', label: 'serviceman' },
  CM: { code: 'CM', label: 'center_manager' },
});

export const SERVICEMAN_STATUS = Object.freeze({
  ACTIVE: 'active',
  INACTIVE: 'inactive',
  ONLEAVE: 'onleave',
});

export const LEAVE_STATUS = Object.freeze({
  SCHEDULED: 'scheduled',
  ONGOING: 'ongoing',
  COMPLETED: 'completed',
  CANCELLED: 'cancelled',
});

// Placeholder until the real leave policy exists. Extend this object, not the code.
export const LEAVE_POLICY = Object.freeze({
  maxDurationDays: 30,
});

export const JOB_STATUS = Object.freeze({
  ASSIGNED: 'assigned',
  IN_PROGRESS: 'inProgress',
  AWAITING_APPROVAL: 'awaitingApproval', // serviceman pressed "job done"
  APPROVED: 'approved', // customer side
  REJECTED: 'rejected', // customer side
  REWORK: 'rework', // customer side: "needs improvement"
  CANCELLED: 'cancelled', // booking was cancelled before work started
});

export const PHOTO_PHASE = Object.freeze({ BEFORE: 'before', AFTER: 'after' });
export const VEHICLE_SIDES = Object.freeze(['front', 'back', 'left', 'right']);

export const AUTH = Object.freeze({
  maxSessions: 5, // devices logged in at once
  otpFreshnessSeconds: 300, // Firebase OTP must have been verified in the last 5 min
  bcryptRounds: 10,
});
