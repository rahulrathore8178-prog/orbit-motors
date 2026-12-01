import { Router } from 'express'
import { z } from 'zod'
import { Service } from '../../../shared/models/Service.js'
import { Car } from '../../../shared/models/Car.js'
import { Booking, ACTIVE_STATUSES } from '../../../shared/models/Booking.js'
import { BOOKING_WINDOW_DAYS, CITIES, SLOTS, paymentsEnabled } from '../../../config/index.js'
import { isBookableDate, isSlotInPast, nowInZone } from '../../../shared/utils/time.js'
import { asyncHandler } from '../../../shared/utils/http.js'
import { expireUnpaidBookings } from '../../../shared/services/payments.js'

const router = Router()

const strip = ({ _id, __v, createdAt, updatedAt, active, ...rest }) => rest

router.get(
  '/services',
  asyncHandler(async (_req, res) => {
    const services = await Service.find({ active: true }).sort({ price: 1 }).lean()
    res.json(services.map(strip))
  }),
)

router.get(
  '/cars',
  asyncHandler(async (_req, res) => {
    const cars = await Car.find({ active: true }).lean()
    res.json(cars.map(strip))
  }),
)

router.get('/config', (_req, res) =>
  res.json({ cities: CITIES, today: nowInZone().date, windowDays: BOOKING_WINDOW_DAYS, onlinePayments: paymentsEnabled }),
)

const slotsQuery = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  city: z.enum(CITIES),
})

router.get(
  '/slots',
  asyncHandler(async (req, res) => {
    const { date, city } = slotsQuery.parse(req.query)
    if (!isBookableDate(date)) return res.json(SLOTS.map((s) => ({ id: s.id, label: s.label, taken: true })))

    await expireUnpaidBookings()
    const booked = await Booking.find({ city, date, status: { $in: ACTIVE_STATUSES } }, 'slotId').lean()
    const bookedIds = new Set(booked.map((b) => b.slotId))
    res.json(
      SLOTS.map((s) => ({
        id: s.id,
        label: s.label,
        taken: bookedIds.has(s.id) || isSlotInPast(date, s.minutes),
      })),
    )
  }),
)

export default router
