import { Router } from 'express'
import { z } from 'zod'
import { Booking, ACTIVE_STATUSES, BOOKING_STATUSES, STATUS_TRANSITIONS } from '../models/Booking.js'
import { Service } from '../models/Service.js'
import { CITIES } from '../config.js'
import { nowInZone } from '../utils/time.js'
import { asyncHandler, HttpError } from '../utils/http.js'
import { loadUser, requireRole } from '../middleware/auth.js'
import { expireUnpaidBookings, refundBooking } from '../services/payments.js'

const router = Router()
router.use(loadUser, requireRole('admin'))

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const dateStr = z.string().regex(/^\d{4}-\d{2}-\d{2}$/)

const bookingView = (b) => ({
  code: b.code,
  customerName: b.customerName,
  phone: b.phone,
  carLabel: b.carLabel,
  serviceName: b.serviceName,
  city: b.city,
  date: b.date,
  slotLabel: b.slotLabel,
  address: b.address,
  total: b.total,
  status: b.status,
  paymentMethod: b.paymentMethod,
  paymentStatus: b.paymentStatus,
  createdAt: b.createdAt,
  nextStatuses: STATUS_TRANSITIONS[b.status],
})

const serviceView = ({ _id, __v, createdAt, updatedAt, ...rest }) => rest

const listQuery = z.object({
  status: z.enum(BOOKING_STATUSES).optional(),
  city: z.enum(CITIES).optional(),
  date: dateStr.optional(),
  q: z.string().trim().max(80).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
})

router.get(
  '/stats',
  asyncHandler(async (_req, res) => {
    const today = nowInZone().date
    const [byStatus, revenue, todayCount, upcoming] = await Promise.all([
      Booking.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
      Booking.aggregate([{ $match: { status: 'completed' } }, { $group: { _id: null, total: { $sum: '$total' } } }]),
      Booking.countDocuments({ date: today, status: { $in: ACTIVE_STATUSES } }),
      Booking.countDocuments({ date: { $gte: today }, status: { $in: ['pending', 'confirmed'] } }),
    ])
    const counts = Object.fromEntries(BOOKING_STATUSES.map((s) => [s, 0]))
    byStatus.forEach((r) => (counts[r._id] = r.count))
    res.json({ counts, revenue: revenue[0]?.total ?? 0, today: todayCount, upcoming })
  }),
)

router.get(
  '/bookings',
  asyncHandler(async (req, res) => {
    const { status, city, date, q, page, limit } = listQuery.parse(req.query)
    await expireUnpaidBookings()
    const filter = { ...(status && { status }), ...(city && { city }), ...(date && { date }) }
    if (q) {
      const rx = new RegExp(escapeRegex(q), 'i')
      filter.$or = [{ code: rx }, { customerName: rx }, { phone: rx }]
    }
    const [items, total] = await Promise.all([
      Booking.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
      Booking.countDocuments(filter),
    ])
    res.json({ items: items.map(bookingView), total, page, pages: Math.max(1, Math.ceil(total / limit)) })
  }),
)

router.patch(
  '/bookings/:code/status',
  asyncHandler(async (req, res) => {
    const { status } = z.object({ status: z.enum(BOOKING_STATUSES) }).parse(req.body)
    const allowedFrom = BOOKING_STATUSES.filter((s) => STATUS_TRANSITIONS[s].includes(status))
    const updated = await Booking.findOneAndUpdate(
      { code: req.params.code, status: { $in: allowedFrom } },
      { status },
      { returnDocument: 'after' },
    )
    if (updated) {
      let result = updated
      if (status === 'completed') {
        // Cash/UPI collected at the doorstep counts as paid once the job is done.
        result = (await Booking.findOneAndUpdate(
          { _id: updated._id, paymentMethod: 'on_service', paymentStatus: 'unpaid' },
          { paymentStatus: 'paid' },
          { returnDocument: 'after' },
        )) ?? updated
      }
      if (status === 'cancelled') result = await refundBooking(updated)
      return res.json(bookingView(result))
    }
    if (!(await Booking.exists({ code: req.params.code }))) throw new HttpError(404, 'Booking not found')
    throw new HttpError(409, `This booking can't be changed to ${status}`)
  }),
)

router.post(
  '/bookings/:code/refund',
  asyncHandler(async (req, res) => {
    const booking = await Booking.findOne({ code: req.params.code })
    if (!booking) throw new HttpError(404, 'Booking not found')
    if (booking.paymentStatus !== 'refund_pending') throw new HttpError(409, 'No refund is pending for this booking')
    res.json(bookingView(await refundBooking(booking)))
  }),
)

router.get(
  '/services',
  asyncHandler(async (_req, res) => {
    const services = await Service.find().sort({ price: 1 }).lean()
    res.json(services.map(serviceView))
  }),
)

const serviceUpdate = z
  .object({
    name: z.string().trim().min(2).max(60),
    price: z.number().int().min(1).max(100000),
    duration: z.number().int().min(5).max(480),
    blurb: z.string().trim().max(120),
    popular: z.boolean(),
    active: z.boolean(),
  })
  .partial()
  .strict()
  .refine((v) => Object.keys(v).length > 0, 'Nothing to update')

router.patch(
  '/services/:key',
  asyncHandler(async (req, res) => {
    const patch = serviceUpdate.parse(req.body)
    const service = await Service.findOneAndUpdate({ key: req.params.key }, { $set: patch }, { returnDocument: 'after' }).lean()
    if (!service) throw new HttpError(404, 'Service not found')
    res.json(serviceView(service))
  }),
)

export default router
