import { Router } from 'express'
import { z } from 'zod'

import { Service } from '../../../shared/models/Service.js'
import { Car } from '../../../shared/models/Car.js'
import { brandModels, listBrands, listCategories, searchCars } from '../../../shared/services/vehicleCatalog.js'
import { hasCapacity, loadDay } from '../../../shared/services/availability.js'

import {
  BOOKING_WINDOW_DAYS,
  CITIES,
  SLOTS,
  paymentsEnabled,
} from '../../../config/index.js'

import {
  isBookableDate,
  isSlotInPast,
  nowInZone,
} from '../../../shared/utils/time.js'

import {
  asyncHandler,
  HttpError,
} from '../../../shared/utils/http.js'

import { expireUnpaidBookings } from '../../../shared/services/payments.js'

const router = Router()

const strip = ({ _id, __v, createdAt, updatedAt, active, ...rest }) => rest

// Services
router.get(
  '/services',
  asyncHandler(async (_req, res) => {
    const services = await Service.find({ active: true })
      .sort({ sortOrder: 1, price: 1 })
      .lean()

    res.json(services.map(({ riderInstructions, ...rest }) => strip(rest)))
  }),
)

// Cars (existing collection)
router.get(
  '/cars',
  asyncHandler(async (_req, res) => {
    const cars = await Car.find({ active: true }).lean()
    res.json(cars.map(strip))
  }),
)

router.get('/vehicles/categories', asyncHandler(async (_req, res) => {
  res.json(await listCategories())
}))

router.get('/vehicles/brands', asyncHandler(async (_req, res) => {
  res.json({ success: true, brands: await listBrands() })
}))

router.get('/vehicles/brands/:brandId/models', asyncHandler(async (req, res) => {
  const data = await brandModels(req.params.brandId)
  if (!data) throw new HttpError(404, 'Brand not found')
  res.json({ success: true, ...data })
}))

router.get('/vehicles/search', asyncHandler(async (req, res) => {
  res.json({ success: true, models: await searchCars(String(req.query.q ?? '').slice(0, 50)) })
}))

// Configuration
router.get('/config', (_req, res) =>
  res.json({
    cities: CITIES,
    today: nowInZone().date,
    windowDays: BOOKING_WINDOW_DAYS,
    onlinePayments: paymentsEnabled,
  }),
)

// Slots validation
const slotsQuery = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  city: z.enum(CITIES),
})

// Available slots
router.get(
  '/slots',
  asyncHandler(async (req, res) => {
    const { date, city } = slotsQuery.parse(req.query)

    if (!isBookableDate(date)) {
      return res.json(
        SLOTS.map((s) => ({
          id: s.id,
          label: s.label,
          taken: true,
        })),
      )
    }

    await expireUnpaidBookings()

    // A slot is open while some rider on shift can still fit at least the shortest service.
    // The exact duration is checked again when the booking is made.
    const [day, shortest] = await Promise.all([
      loadDay(city, date),
      Service.findOne({ active: true, pausedReason: null }, 'duration').sort({ duration: 1 }).lean(),
    ])

    res.json(
      SLOTS.map((s) => ({
        id: s.id,
        label: s.label,
        taken: isSlotInPast(date, s.minutes) || !hasCapacity(day, s.minutes, shortest?.duration ?? 30),
      })),
    )
  }),
)

export default router