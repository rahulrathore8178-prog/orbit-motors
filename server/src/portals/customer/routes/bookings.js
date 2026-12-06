import { Router } from 'express'
import { randomBytes } from 'node:crypto'
import { z } from 'zod'
import { Service } from '../../../shared/models/Service.js'
import { Booking, ACTIVE_STATUSES, PAYMENT_METHODS } from '../../../shared/models/Booking.js'
import { CITIES, SLOTS, DOORSTEP_FEE, paymentsEnabled } from '../../../config/index.js'
import { isBookableDate, isSlotInPast } from '../../../shared/utils/time.js'
import { asyncHandler, HttpError } from '../../../shared/utils/http.js'
import { publicView } from '../utils/views.js'
import { viewOne, viewsFor } from '../../../shared/views/bookingView.js'
import { advanceStage, stagePatch } from '../../../shared/services/stageServices.js'
import { CANCELLABLE_STAGES } from '../../../shared/stages.js'
import { Job } from '../../../shared/models/Job.js'
import { expireUnpaidBookings, refundBooking } from '../../../shared/services/payments.js'
import { assertJobNotStarted, cancelJob } from '../../rider/services/dispatchService.js'
import { loadUser, requireAuth } from '../../../shared/middleware/auth.js'
import { resolveCatalogVehicle } from '../../../shared/data/vehicles.js'
import { hasCapacity, loadDay } from '../../../shared/services/availability.js'
import { withLock } from '../../../shared/utils/lock.js'

const router = Router()
router.use(loadUser)

const bookingInput = z.object({
  brandId: z.string().min(1),
  modelId: z.string().min(1),
  serviceId: z.string().min(1),
  slotId: z.string().min(1),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  city: z.enum(CITIES),
  address: z.string().trim().min(3).max(200),
  customerName: z.string().trim().min(2).max(80),
  phone: z.string().trim().regex(/^\+?\d{10,13}$/, 'Enter a valid phone number'),
  paymentMethod: z.enum(PAYMENT_METHODS).default('on_service'),
})

// Unambiguous characters only, so codes are easy to read out over the phone.
const newCode = () => {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  const bytes = randomBytes(6)
  return 'OM-' + Array.from(bytes, (b) => alphabet[b % alphabet.length]).join('')
}

router.get(
  '/mine',
  requireAuth,
  asyncHandler(async (req, res) => {
    await expireUnpaidBookings()
    const digits = String(req.user.phone ?? '').replace(/\D/g, '')
    const localPhone = digits.length === 12 && digits.startsWith('91') ? digits.slice(2) : digits
    if (localPhone.length === 10) {
      await Booking.updateMany(
        { user: null, phone: { $in: [localPhone, `+91${localPhone}`] } },
        { $set: { user: req.user._id } },
      )
    }
    const bookings = await Booking.find({ user: req.user._id }).sort({ createdAt: -1 }).lean()
    res.json(await viewsFor(bookings, 'customer'))
  }),
)

router.patch(
  '/:code/cancel',
  requireAuth,
  asyncHandler(async (req, res) => {
    const owner = { code: req.params.code, user: req.user._id }
    if (await Booking.exists(owner)) await assertJobNotStarted(req.params.code)
    const cancelled = await Booking.findOneAndUpdate(
      { ...owner, status: { $in: ['pending', 'confirmed'] }, stage: { $in: CANCELLABLE_STAGES } },
      stagePatch({ to: 'cancelled', actor: { type: 'customer', name: req.user.name }, note: 'Cancelled by customer' }),
      { returnDocument: 'after' },
    )
    if (cancelled) {
      await cancelJob(cancelled.code)
      return res.json(await viewOne(await refundBooking(cancelled), 'customer'))
    }
    if (!(await Booking.exists(owner))) throw new HttpError(404, 'Booking not found')
    throw new HttpError(409, 'This booking can no longer be cancelled')
  }),
)

// The customer's decision on finished work. Approving is the ONLY thing that completes a service.
router.post(
  '/:code/approve',
  requireAuth,
  asyncHandler(async (req, res) => {
    const { booking } = await advanceStage({
      bookingCode: req.params.code,
      to: 'completed',
      from: ['awaiting_approval'],
      actor: { type: 'customer', name: req.user.name },
      note: 'Approved by customer',
      where: { user: req.user._id },
      jobSet: { customerDecision: { decision: 'approved', decidedAt: new Date() } },
    })
    res.json(await viewOne(booking, 'customer'))
  }),
)

// "Needs improvement": the job goes back to the rider (Ongoing) with the customer's note, and the rider must retake the after photos.
router.post(
  '/:code/rework',
  requireAuth,
  asyncHandler(async (req, res) => {
    const { note } = z.object({ note: z.string().trim().min(3, 'Tell the rider what needs fixing').max(300) }).parse(req.body)
    const { booking } = await advanceStage({
      bookingCode: req.params.code,
      to: 'ongoing',
      from: ['awaiting_approval'],
      actor: { type: 'customer', name: req.user.name },
      note,
      inc: { reworkCount: 1 },
      where: { user: req.user._id },
      jobStatus: 'rework',
      jobSet: { customerDecision: { decision: 'rework', note, decidedAt: new Date() } },
    })
    await Job.updateOne({ bookingCode: booking.code }, { $set: { 'photos.$[p].superseded': true } }, { arrayFilters: [{ 'p.phase': 'after' }] })
    res.json(await viewOne(booking, 'customer'))
  }),
)

router.post(
  '/',
  asyncHandler(async (req, res) => {
    const input = bookingInput.parse(req.body)
    if (input.paymentMethod === 'online' && !paymentsEnabled) {
      throw new HttpError(400, 'Online payment is not available right now')
    }

    if (!isBookableDate(input.date)) throw new HttpError(400, 'Choose a date within the booking window')
    // Same-day bookings are not allowed: earliest is tomorrow (IST)
    const todayIST = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' })
    if (input.date <= todayIST) throw new HttpError(400, 'Bookings open from tomorrow onwards')
    const slot = SLOTS.find((s) => s.id === input.slotId)
    if (!slot) throw new HttpError(400, 'Unknown time slot')
    if (isSlotInPast(input.date, slot.minutes)) throw new HttpError(409, 'That slot has already passed')

    const vehicle = await resolveCatalogVehicle(input.brandId, input.modelId)
    if (!vehicle) throw new HttpError(400, 'Unknown car')
    const service = await Service.findOne({ key: input.serviceId, active: true }).lean()
    if (!service) throw new HttpError(400, 'Unknown service')

    const price = Math.round(service.price * vehicle.multiplier)
    await expireUnpaidBookings()
    // Checked and created under one lock so two customers can't both get the last free rider.
    const booking = await withLock(`${input.city}:${input.date}`, async () => {
      const day = await loadDay(input.city, input.date)
      if (!hasCapacity(day, slot.minutes, service.duration)) {
        throw new HttpError(409, 'No rider is free for this service in that slot. Please pick another.')
      }
      return Booking.create({
        code: newCode(),
        user: req.user?._id,
        carKey: vehicle.id,
        carLabel: vehicle.label,
        carCategory: vehicle.category,
        serviceKey: service.key,
        serviceName: service.name,
        duration: service.duration,
        city: input.city,
        date: input.date,
        slotId: slot.id,
        slotLabel: slot.label,
        address: input.address,
        customerName: input.customerName,
        phone: input.phone,
        price,
        fee: DOORSTEP_FEE,
        total: price + DOORSTEP_FEE,
        paymentMethod: input.paymentMethod,
        serviceSnapshot: { includes: service.includes ?? [], riderInstructions: service.riderInstructions ?? [] },
        stageHistory: [{ stage: 'booked', by: 'customer', byName: input.customerName }],
      })
    })
    res.status(201).json(publicView(booking))
  }),
)

export default router