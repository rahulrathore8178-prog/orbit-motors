import { Router } from 'express'
import { z } from 'zod'
import { Booking, ACTIVE_STATUSES, BOOKING_STATUSES, STATUS_TRANSITIONS } from '../../shared/models/Booking.js'
import { advanceStage, stagePatch } from '../../shared/services/stageServices.js'
import { viewOne, viewsFor } from '../../shared/views/bookingView.js'
import { CANCELLABLE_STAGES, STAGE_LIST } from '../../shared/stages.js'
import { CITIES } from '../../config/index.js'
import { addDays, nowInZone } from '../../shared/utils/time.js'
import { isValidObjectId } from 'mongoose'
import { ShiftRequest } from '../../shared/models/ShiftRequest.js'
import { Serviceman } from '../../shared/models/Serviceman.js'
import { Job } from '../../shared/models/Job.js'
import { SHIFT_HOURS } from '../../config/rider.js'
import { istDate, istTime, shiftFor, shiftLabel } from '../../shared/utils/shifts.js'
import { withLock } from '../../shared/utils/lock.js'
import { asyncHandler, HttpError } from '../../shared/utils/http.js'
import { expireUnpaidBookings, refundBooking } from '../../shared/services/payments.js'
import { assertJobNotStarted, assignJob, cancelJob, ridersForBooking } from '../rider/services/dispatchService.js'
import partnerRoutes from './partners.js'
import { getAnalytics } from './analytics.js'
import adminAuthRoutes from './routes/adminAuthRoutes.js'
import { requireAdmin, requireSameOrigin } from './auth/session.js'
import { Withdrawal } from '../../shared/models/Withdrawal.js'
import withdrawalRoutes from './withdrawals.js'
import serviceRoutes from './routes/serviceRoutes.js'
import { toRider } from '../../shared/services/serviceAlerts.js'
import { notificationRoutes } from '../../shared/controllers/notificationController.js'
import carRoutes from './routes/carRoutes.js'
import { getBookingSettings, saveBookingSettings } from '../../shared/services/bookingSettings.js'
import slotRoutes from './routes/slotRoutes.js'

const router = Router()

router.use(requireSameOrigin)   // CSRF guard on every non-GET
router.use(adminAuthRoutes)     // /register /login /me /logout  (public)
router.use(requireAdmin)        // everything below needs an admin session
router.use('/notifications', notificationRoutes(() => ({ role: 'admin' })))

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const dateStr = z.string().regex(/^\d{4}-\d{2}-\d{2}$/)

const serviceView = ({ _id, __v, createdAt, updatedAt, ...rest }) => rest

const bookingSettingsBody = z.object({
  sameDayEnabled: z.boolean().optional(),
  leadMinutes: z.number().int().min(0).max(720).optional(),
}).strict()

router.get('/settings/booking', asyncHandler(async (_req, res) => res.json(await getBookingSettings())))

router.patch('/settings/booking', asyncHandler(async (req, res) => res.json(await saveBookingSettings(bookingSettingsBody.parse(req.body)))))

const listQuery = z.object({
  status: z.enum(BOOKING_STATUSES).optional(),
  // One stage or several, comma separated (the Ongoing tab covers ongoing + awaiting_approval).
  stage: z.string().refine((v) => v.split(',').every((s) => STAGE_LIST.includes(s)), 'Invalid stage').optional(),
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
    const tomorrow = addDays(today, 1)
    const [byStatus, revenue, todayCount, upcoming, unassigned, shiftRequests, withdrawals, byStage, unassignedToday] = await Promise.all([
      Booking.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
      Booking.aggregate([{ $match: { status: 'completed' } }, { $group: { _id: null, total: { $sum: '$total' } } }]),
      Booking.countDocuments({ date: today, status: { $in: ACTIVE_STATUSES } }),
      Booking.countDocuments({ date: { $gte: today }, status: { $in: ['pending', 'confirmed'] } }),
      Booking.countDocuments({ date: tomorrow, stage: 'booked', status: { $ne: 'cancelled' } }),
      ShiftRequest.countDocuments({ status: 'pending' }),
      Withdrawal.countDocuments({ status: 'pending' }),
      Booking.aggregate([{ $group: { _id: '$stage', count: { $sum: 1 } } }]),
      Booking.countDocuments({ date: today, stage: 'booked', status: { $ne: 'cancelled' } }),
    ])
    const counts = Object.fromEntries(BOOKING_STATUSES.map((s) => [s, 0]))
    byStatus.forEach((r) => (counts[r._id] = r.count))
    res.json({ counts, revenue: revenue[0]?.total ?? 0, today: todayCount, upcoming, stages: Object.fromEntries(byStage.map((r) => [r._id, r.count])), unassignedTomorrow: unassigned, tomorrow, shiftRequests, withdrawals,unassignedToday, todayDate: today, })
  }),
)

router.get(
  '/analytics',
  asyncHandler(async (_req, res) => res.json(await getAnalytics())),
)

router.use(partnerRoutes)
router.use(withdrawalRoutes)

router.get(
  '/bookings',
  asyncHandler(async (req, res) => {
    const { status, stage, city, date, q, page, limit } = listQuery.parse(req.query)
    await expireUnpaidBookings()
    const filter = { ...(status && { status }), ...(stage && { stage: { $in: stage.split(',') } }), ...(city && { city }), ...(date && { date }) }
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
      from: ['awaiting_approval', 'awaiting_payment', 'awaiting_cash'],
      actor: { type: 'admin', name: req.admin.name },
      note: `Force-completed by admin: ${reason}`,
      set: { paymentStatus: 'paid', paidAt: new Date(), cashDisputed: false },
      jobSet: { customerDecision: { decision: 'approved', note: 'Completed by Orbit support', decidedAt: new Date() } },
    })
    res.json(await viewOne(booking, 'admin'))
  }),
)

// Riders for one booking, with shift and availability, so only a free rider can be picked.
router.get(
  '/bookings/:code/riders',
  asyncHandler(async (req, res) => {
    const booking = await Booking.findOne({ code: req.params.code }).lean()
    if (!booking) throw new HttpError(404, 'Booking not found')
    res.json(await ridersForBooking(booking))
  }),
)

router.get(
  '/shift-requests',
  asyncHandler(async (_req, res) => {
    const list = await ShiftRequest.find().sort({ createdAt: -1 }).limit(100).populate('serviceman', 'name staffId city photo').lean()
    res.json(
      list
        .filter((r) => r.serviceman)
        .map((r) => ({
          id: String(r._id),
          rider: { name: r.serviceman.name, staffId: r.serviceman.staffId, city: r.serviceman.city, photoUrl: r.serviceman.photo?.url ?? null },
          from: shiftLabel(r.fromStart),
          to: shiftLabel(r.toStart),
          reason: r.reason ?? '',
          status: r.status,
          adminNote: r.adminNote ?? '',
          effectiveFrom: r.effectiveFrom ?? null,
          createdAt: r.createdAt,
        }))
        .sort((a, b) => (b.status === 'pending') - (a.status === 'pending')),
    )
  }),
)

router.patch(
  '/shift-requests/:id',
  asyncHandler(async (req, res) => {
    const { decision, note } = z
      .object({ decision: z.enum(['approved', 'rejected']), note: z.string().trim().max(200).optional() })
      .parse(req.body)
    if (!isValidObjectId(req.params.id)) throw new HttpError(400, 'Invalid application')
    const effectiveFrom = decision === 'approved' ? addDays(istDate(), 1) : undefined
    const request = await ShiftRequest.findOneAndUpdate(
      { _id: req.params.id, status: 'pending' },
      { status: decision, adminNote: note, decidedBy: req.admin.name, decidedAt: new Date(), effectiveFrom },
      { returnDocument: 'after' },
    )
    if (!request) throw new HttpError(409, 'This application was already decided')

    let conflicts = []
    const rider = await Serviceman.findById(request.serviceman)
    if (decision === 'approved' && rider) {
      rider.shiftStart = shiftFor(rider) // keep today's shift, switch from tomorrow
      rider.nextShift = { start: request.toStart, from: effectiveFrom }
      await rider.save()
      // Jobs already assigned that fall outside the new shift need another rider.
      const jobs = await Job.find({ serviceman: rider._id, status: 'assigned', scheduledAt: { $gte: istTime(effectiveFrom) } }).lean()
      conflicts = jobs
        .filter((j) => {
          const start = (j.scheduledAt - istTime(istDate(j.scheduledAt))) / 60_000
          return start < request.toStart * 60 || start + (j.durationMin ?? 60) > (request.toStart + SHIFT_HOURS) * 60
        })
        .map((j) => j.bookingCode ?? j.jobCode)
    }
    res.json({ ok: true, conflicts })
  }),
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

    const { job, serviceman } = await withLock(`${booking.city}:${booking.date}`, () => assignJob(booking, servicemanId))
    // Booked/assigned -> assigned. The job now shows in the rider's Assigned tab; nothing else is marked done.
    const { booking: updated } = await advanceStage({
      bookingCode: booking.code,
      to: 'assigned',
      from: ['booked', 'assigned'],
      actor: { type: 'admin', name: req.admin.name },
      note: `${serviceman.name} (${serviceman.staffId}) assigned`,
      set: { jobCode: job.jobCode, servicemanName: serviceman.name },
    })
    await toRider(job, serviceman._id, `assigned:${job.jobCode}:${serviceman._id}`,
      'New service assigned', `${booking.serviceName} on ${booking.date}, ${booking.slotLabel}`)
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

router.use('/services', serviceRoutes)
router.use('/catalog', carRoutes)
router.use('/slots', slotRoutes)

export default router