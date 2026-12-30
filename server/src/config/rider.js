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
  AVAILABLE: 'available',
  ONLEAVE: 'onleave',
});

// Working day is 9 AM - 9 PM; every rider picks an 8 hour shift inside it (24h clock start hours).
export const SHIFT_HOURS = 8;
export const SHIFT_STARTS = Object.freeze([8, 9, 10, 11, 12, 13]);
export const DEFAULT_SHIFT_START = 9;
export const SHIFT_REQUEST_STATUS = Object.freeze({ PENDING: 'pending', APPROVED: 'approved', REJECTED: 'rejected' });

// What the rider earns per approved job, by car category.
export const PAYOUT_BY_CATEGORY = Object.freeze({ hatchback: 150, sedan: 150, suv: 200, muv: 200 });
export const DEFAULT_PAYOUT = 150;
// Fixed product (chemicals, consumables) cost the company bears on every completed job.
export const PRODUCT_COST_PER_JOB = 50;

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
  AWAITING_PAYMENT: 'awaitingPayment', // customer approved, payment not made yet
  CONFIRM_CASH: 'confirmCash', // customer chose cash, rider has to confirm it
  APPROVED: 'approved', // approved AND paid: the only status that counts as earned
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

export const WITHDRAWAL_STATUS = Object.freeze({
  PENDING: 'pending',
  APPROVED: 'approved',
  REJECTED: 'rejected',
});

// Extend this object, not the code.
export const WITHDRAWAL_POLICY = Object.freeze({
  minAmount: 100,
});