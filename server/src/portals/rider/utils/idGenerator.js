import { COMPANY_PREFIX } from '../../../config/rider.js';
import { Counter } from '../../../shared/models/Counter.js';

// Atomic counter: two people registering at the same moment never get the same number.
const nextSequence = async (key) => {
  const counter = await Counter.findOneAndUpdate({ _id: key }, { $inc: { seq: 1 } }, { new: true, upsert: true });
  return counter.seq;
};

// OM-SM-1001, OM-SM-1002 ... / OM-CM-1001 ... (each role has its own counter)
export const generateStaffId = async (roleCode) => {
  const seq = await nextSequence(`staff:${roleCode}`);
  return `${COMPANY_PREFIX}-${roleCode}-${1000 + seq}`;
};

// OM-JOB-100001 ...
export const generateJobCode = async () => {
  const seq = await nextSequence('job');
  return `${COMPANY_PREFIX}-JOB-${100000 + seq}`;
};
