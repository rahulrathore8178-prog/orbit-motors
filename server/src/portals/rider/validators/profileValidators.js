import { z } from 'zod';
import { SHIFT_STARTS } from '../../../config/rider.js';
import { latitudeSchema, longitudeSchema, phoneSchema } from './common.js';

export const updateProfileSchema = z
  .object({
    name: z.string().trim().min(2).max(80).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, { message: 'Nothing to update' });

export const shiftStartSchema = z.number().int().refine((v) => SHIFT_STARTS.includes(v), 'Choose one of the available shifts');

export const shiftRequestSchema = z.object({ toStart: shiftStartSchema, reason: z.string().trim().max(200).optional() });

export const locationSchema = z.object({ latitude: latitudeSchema, longitude: longitudeSchema });

export const emergencyContactSchema = z.object({
  phone: phoneSchema,
  name: z.string().trim().max(60).optional(),
  relation: z.string().trim().max(30).optional(),
});