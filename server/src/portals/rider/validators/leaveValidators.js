import { z } from 'zod';
import { LEAVE_STATUS } from '../../../config/rider.js';

export const createLeaveSchema = z.object({
  startDate: z.coerce.date(), // ISO string with timezone, e.g. 2026-12-10T00:00:00+05:30
  endDate: z.coerce.date(),
  reason: z.string().trim().min(3, 'Please give a reason').max(200),
});

export const listLeavesQuerySchema = z.object({ status: z.enum(Object.values(LEAVE_STATUS)).optional() });
