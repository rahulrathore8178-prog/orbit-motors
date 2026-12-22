import { Router } from 'express'
import { z } from 'zod'

import { Service } from '../../../shared/models/Service.js'
import { Car } from '../../../shared/models/Car.js'
import { Brand } from '../../../shared/models/brand.js'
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

// Step 1: Vehicle brands
router.get(
  '/vehicles/brands',
  asyncHandler(async (_req, res) => {
    const brands = await Brand.find()
      .select('brandId brandName models')
      .sort({ brandName: 1 })
      .lean()

    res.json({
      success: true,
      brands: brands.map((brand) => ({
        id: brand.brandId,
        name: brand.brandName,
        modelCount: brand.models.length,
      })),
    })
  }),
)

// Category display info + price multiplier (keyed by categoryId stored in DB)
const CATEGORY_META = {
  HATCHBACK: { label: 'Hatchback', multiplier: 1, order: 1 },
  SEDAN: { label: 'Sedan', multiplier: 1.2, order: 2 },
  SUV: { label: 'SUV', multiplier: 1.4, order: 3 },
}

const categoryMeta = (id) =>
  CATEGORY_META[id] || {
    label: id.charAt(0) + id.slice(1).toLowerCase(),
    multiplier: 1,
    order: 99,
  }

// Step 2: Models by brand
router.get(
  '/vehicles/brands/:brandId/models',
  asyncHandler(async (req, res) => {
    const brand = await Brand.findOne({
      brandId: req.params.brandId.toUpperCase(),
    })
      .select('brandId brandName models')
      .lean()

    if (!brand) {
      throw new HttpError(404, 'Brand not found')
    }

    const models = brand.models.map((m) => {
      const meta = categoryMeta(m.categoryId)
      return {
        id: m.modelId,
        name: m.modelName,
        label: `${brand.brandName} ${m.modelName}`, // e.g. "Hyundai Creta"
        category: m.categoryId,
        categoryLabel: meta.label,
        multiplier: meta.multiplier,
      }
    })

    // only categories this brand actually has, in a fixed order
    const seen = new Map()
    for (const m of models) {
      if (!seen.has(m.category)) {
        seen.set(m.category, { id: m.category, label: m.categoryLabel, order: categoryMeta(m.category).order })
      }
    }
    const categories = [...seen.values()]
      .sort((a, b) => a.order - b.order)
      .map(({ id, label }) => ({ id, label }))

    res.json({
      success: true,
      brand: { id: brand.brandId, name: brand.brandName },
      categories,
      models,
    })
  }),
)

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