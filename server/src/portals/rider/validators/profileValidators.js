import { z } from 'zod';
import { SERVICEMAN_STATUS } from '../../../config/rider.js';
import { latitudeSchema, longitudeSchema, phoneSchema } from './common.js';

export const updateProfileSchema = z
  .object({
    name: z.string().trim().min(2).max(80).optional(),
    username: z
      .string()
      .trim()
      .min(3)
      .max(30)
      .regex(/^[A-Za-z0-9._]+$/, 'Only letters, numbers, dot and underscore allowed')
      .optional(),
  })
  .refine((data) => Object.keys(data).length > 0, { message: 'Nothing to update' });

// "onleave" is intentionally missing - it is only set by the leave module.
export const statusSchema = z.object({ status: z.enum([SERVICEMAN_STATUS.ACTIVE, SERVICEMAN_STATUS.INACTIVE]) });

export const locationSchema = z.object({ latitude: latitudeSchema, longitude: longitudeSchema });

export const emergencyContactSchema = z.object({
  phone: phoneSchema,
  name: z.string().trim().max(60).optional(),
  relation: z.string().trim().max(30).optional(),
});
