import { z } from 'zod';
import { JOB_STATUS, PHOTO_PHASE, VEHICLE_SIDES } from '../../../config/rider.js';

export const listJobsQuerySchema = z.object({ status: z.enum(Object.values(JOB_STATUS)).optional() });

// multipart fields arrive as strings, so numbers are coerced
export const photoBodySchema = z.object({
  phase: z.enum(Object.values(PHOTO_PHASE)),
  side: z.enum(VEHICLE_SIDES),
  latitude: z.coerce.number().min(-90).max(90).optional(),
  longitude: z.coerce.number().min(-180).max(180).optional(),
});

export const completeJobSchema = z.object({ note: z.string().trim().max(300).optional() });

export const confirmCashSchema = z.object({ received: z.boolean() });