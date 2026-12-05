import { Router } from 'express'
import { z } from 'zod'
import { Booking, ACTIVE_STATUSES, BOOKING_STATUSES, STATUS_TRANSITIONS } from '../../shared/models/Booking.js'
import { advanceStage, stagePatch } from '../../shared/services/stageServices.js'
import { viewOne, viewsFor } from '../../shared/views/bookingView.js'
import { CANCELLABLE_STAGES, STAGE_LIST } from '../../shared/stages.js'
import { Service } from '../../shared/models/Service.js'
import { CITIES } from '../../config/index.js'
import { nowInZone } from '../../shared/utils/time.js'
import { asyncHandler, HttpError } from '../../shared/utils/http.js'
import { expireUnpaidBookings, refundBooking } from '../../shared/services/payments.js'
import { assertJobNotStarted, assignJob, cancelJob, listServicemen } from '../rider/services/dispatchService.js'
import adminAuthRoutes from './routes/adminAuthRoutes.js'
import { requireAdmin, requireSameOrigin } from './auth/session.js'

const router = Router()

router.use(requireSameOrigin)   // CSRF guard on every non-GET
router.use(adminAuthRoutes)     // /register /login /me /logout  (public)
router.use(requireAdmin)        // everything below needs an admin session

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const dateStr = z.string().regex(/^\d{4}-\d{2}-\d{2}$/)

const serviceView = ({ _id, __v, createdAt, updatedAt, ...rest }) => rest

const listQuery = z.object({
  status: z.enum(BOOKING_STATUSES).optional(),
  stage: z.enum(STAGE_LIST).optional(),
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
    const { status, stage, city, date, q, page, limit } = listQuery.parse(req.query)
    await expireUnpaidBookings()
    const filter = { ...(status && { status }), ...(stage && { stage }), ...(city && { city }), ...(date && { date }) }
    if (q) {
      const rx = new RegExp(escapeRegex(q), 'i')
      filter.$or = [{ code: rx }, { customerName: rx }, { phone: rx }]
    }
    const [items, total] = await Promise.all([
      Booking.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
      Booking.countDocuments(filter),
    ])
    res.json({ items: await viewsFor(items, 'admin'), total, page, pages: Math.max(1, Math.ceil(total / limit)) })
  }),
)

// Admin can confirm a pending booking or cancel one that hasn't started. It can NOT mark a service completed:
// that happens only when the customer approves (or via force-complete below).
router.patch(
  '/bookings/:code/status',
  asyncHandler(async (req, res) => {
    const { status } = z.object({ status: z.enum(['confirmed', 'cancelled']) }).parse(req.body)
    const allowedFrom = BOOKING_STATUSES.filter((s) => STATUS_TRANSITIONS[s].includes(status))
    if (status === 'cancelled') await assertJobNotStarted(req.params.code)
    const update =
      status === 'cancelled'
        ? stagePatch({ to: 'cancelled', actor: { type: 'admin', name: req.admin.name }, note: 'Cancelled by admin' })
        : { status }
    const updated = await Booking.findOneAndUpdate(
      { code: req.params.code, status: { $in: allowedFrom }, ...(status === 'cancelled' && { stage: { $in: CANCELLABLE_STAGES } }) },
      update,
      { returnDocument: 'after' },
    )
    if (updated) {
      let result = updated
      if (status === 'cancelled') {
        await cancelJob(updated.code)
        result = await refundBooking(updated)
      }
      return res.json(await viewOne(result, 'admin'))
    }
    if (!(await Booking.exists({ code: req.params.code }))) throw new HttpError(404, 'Booking not found')
    throw new HttpError(409, `This booking can't be changed to ${status}`)
  }),
)

// Escape hatch for a customer who never answers. Needs a reason, which is saved in the stage history.
router.post(
  '/bookings/:code/force-complete',
  asyncHandler(async (req, res) => {
    const { reason } = z.object({ reason: z.string().trim().min(3, 'Give a reason').max(200) }).parse(req.body)
    const { booking } = await advanceStage({
      bookingCode: req.params.code,
      to: 'completed',
      from: ['awaiting_approval'],
      actor: { type: 'admin', name: req.admin.name },
      note: `Force-completed by admin: ${reason}`,
      jobSet: { customerDecision: { decision: 'approved', note: 'Completed by Orbit support', decidedAt: new Date() } },
    })
    res.json(await viewOne(booking, 'admin'))
  }),
)

router.get(
  '/servicemen',
  asyncHandler(async (_req, res) => res.json(await listServicemen())),
)

router.post(
  '/bookings/:code/assign',
  asyncHandler(async (req, res) => {
    const { servicemanId } = z.object({ servicemanId: z.string().min(1) }).parse(req.body)
    const booking = await Booking.findOne({ code: req.params.code })
    if (!booking) throw new HttpError(404, 'Booking not found')
    if (!['pending', 'confirmed'].includes(booking.status)) throw new HttpError(409, `A ${booking.status} booking can't be assigned`)
    if (booking.paymentMethod === 'online' && booking.paymentStatus !== 'paid') {
      throw new HttpError(409, 'Wait for the online payment before assigning a rider')
    }

    const { job, serviceman } = await assignJob(booking, servicemanId)
    // Booked/assigned -> assigned. The job now shows in the rider's Assigned tab; nothing else is marked done.
    const { booking: updated } = await advanceStage({
      bookingCode: booking.code,
      to: 'assigned',
      from: ['booked', 'assigned'],
      actor: { type: 'admin', name: req.admin.name },
      note: `${serviceman.name} (${serviceman.staffId}) assigned`,
      set: { jobCode: job.jobCode, servicemanName: serviceman.name },
    })
    res.json(await viewOne(updated, 'admin'))
  }),
)

router.post(
  '/bookings/:code/refund',
  asyncHandler(async (req, res) => {
    const booking = await Booking.findOne({ code: req.params.code })
    if (!booking) throw new HttpError(404, 'Booking not found')
    if (booking.paymentStatus !== 'refund_pending') throw new HttpError(409, 'No refund is pending for this booking')
    res.json(await viewOne(await refundBooking(booking), 'admin'))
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
    includes: z.array(z.string().trim().min(1).max(100)).max(12),
    riderInstructions: z.array(z.string().trim().min(1).max(160)).max(15),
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