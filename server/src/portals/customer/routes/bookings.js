import { Router } from 'express'
import { randomBytes } from 'node:crypto'
import { z } from 'zod'
import { Service, PAUSE_REASONS } from '../../../shared/models/Service.js'
import { Booking } from '../../../shared/models/Booking.js'
import { CITIES, paymentsEnabled } from '../../../config/index.js'
import { isBookableDate } from '../../../shared/utils/time.js'
import { asyncHandler, HttpError } from '../../../shared/utils/http.js'
import { publicView } from '../utils/views.js'
import { viewOne, viewsFor } from '../../../shared/views/bookingView.js'
import { advanceStage, stagePatch } from '../../../shared/services/stageServices.js'
import { CANCELLABLE_STAGES, PAYABLE_STAGES } from '../../../shared/stages.js'
import { Job } from '../../../shared/models/Job.js'
import { expireUnpaidBookings, reconcilePayment, refundBooking } from '../../../shared/services/payments.js'
import { assertJobNotStarted, cancelJob } from '../../rider/services/dispatchService.js'
import { loadUser, requireAuth } from '../../../shared/middleware/auth.js'
import { resolveCatalogVehicle } from '../../../shared/services/vehicleCatalog.js'
import { hasCapacity, loadDay } from '../../../shared/services/availability.js'
import { amountDue, applyWallet, completeWithWallet } from '../../../shared/services/wallet.js'
import { withLock } from '../../../shared/utils/lock.js'
import { toAdmin } from '../../../shared/services/serviceAlerts.js'
import { priceOf } from '../../../shared/services/pricing.js'
import { getBookingSettings, isSlotClosed } from '../../../shared/services/bookingSettings.js'
import { getSlotTable, slotBlock } from '../../../shared/services/slots.js'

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

// Step 1 of 3: the customer approves the work. The service completes only after payment (step 2 and 3).
router.post(
  '/:code/approve',
  requireAuth,
  asyncHandler(async (req, res) => {
    const current = await Booking.findOne({ code: req.params.code, user: req.user._id }, 'paymentStatus').lean()
    if (!current) throw new HttpError(404, 'Booking not found')
    const { booking } = await advanceStage({
      bookingCode: req.params.code,
      to: current.paymentStatus === 'paid' ? 'completed' : 'awaiting_payment', // older prepaid bookings owe nothing
      from: ['awaiting_approval'],
      actor: { type: 'customer', name: req.user.name },
      note: 'Approved by customer',
      where: { user: req.user._id },
      jobSet: { customerDecision: { decision: 'approved', decidedAt: new Date() } },
    })
    res.json(await viewOne(booking, 'customer'))
  }),
)

// Step 2 (cash and/or wallet): the customer says how they are paying. Any cash left over is confirmed by the rider;
// if the Orbit wallet covers the whole bill, the service completes right away.
router.post(
  '/:code/pay-cash',
  requireAuth,
  asyncHandler(async (req, res) => {
    const { useWallet } = z.object({ useWallet: z.boolean().default(false) }).parse(req.body ?? {})
    const owner = { code: req.params.code, user: req.user._id }
    const actor = { type: 'customer', name: req.user.name }

    const result = await withLock(`pay:${req.params.code}`, async () => {
      let booking = await Booking.findOne(owner)
      if (!booking) throw new HttpError(404, 'Booking not found')
      // If an online attempt already went through, don't ask for cash on top of it.
      if (paymentsEnabled) booking = await reconcilePayment(booking)
      if (booking.paymentStatus !== 'unpaid' || !PAYABLE_STAGES.includes(booking.stage)) {
        if (booking.paymentStatus === 'unpaid') throw new HttpError(409, 'This booking is not waiting for payment')
        return booking
      }
      // The rider may already be looking at a cash amount; don't change it under them.
      if (booking.stage === 'awaiting_cash') return booking

      booking = await applyWallet(booking, useWallet)
      if (amountDue(booking) === 0) return completeWithWallet(booking, actor)
        ; ({ booking } = await advanceStage({
          bookingCode: booking.code,
          to: 'awaiting_cash',
          from: ['awaiting_payment'],
          actor,
          note: 'Chose to pay in cash',
          set: { paymentMethod: 'on_service', cashDisputed: false },
          where: { user: req.user._id, paymentStatus: 'unpaid' },
          jobSet: { cashDue: amountDue(booking) },
        }))
      return booking
    })
    res.json(await viewOne(result, 'customer'))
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
    if (!isBookableDate(input.date)) throw new HttpError(400, 'Choose a date within the booking window')
    const slot = (await getSlotTable(input.city, input.date)).find((s) => s.key === input.slotId)
    if (!slot || slot.paused) throw new HttpError(409, 'That slot is not available. Please pick another.')

    const settings = await getBookingSettings()
    if (isSlotClosed(input.date, slot.start, settings)) {
      throw new HttpError(409, 'That slot is no longer open for booking. Please pick another.')
    }

    const vehicle = await resolveCatalogVehicle(input.brandId, input.modelId)
    if (!vehicle) throw new HttpError(400, 'Unknown car')
    const service = await Service.findOne({ key: input.serviceId, active: true }).lean()
    if (!service) throw new HttpError(400, 'Unknown service')
    if (service.pausedReason) throw new HttpError(409, `${service.name} can't be booked right now (${PAUSE_REASONS[service.pausedReason]})`)

    const price = priceOf(service, vehicle.category)
    if (price == null) throw new HttpError(409, `${service.name} isn't available for ${vehicle.categoryLabel} cars yet`)
    const fee = service.doorstepFee?.enabled ? service.doorstepFee.amount : 0
    await expireUnpaidBookings()
    // Checked and created under one lock so two customers can't both get the last free rider.
    const booking = await withLock(`${input.city}:${input.date}`, async () => {
      // Read again inside the lock so the last place can't be sold twice.
      const table = await getSlotTable(input.city, input.date)
      const current = table.find((t) => t.key === slot.key)
      if (!current || slotBlock(table, current, service.duration)) {
        throw new HttpError(409, 'That slot is full. Please pick another.')
      }
      const day = await loadDay(input.city, input.date)
      if (!hasCapacity(day, slot.start, service.duration)) {
        throw new HttpError(409, 'No rider is free for this service in that slot. Please pick another.')
      }
      if (isSlotClosed(input.date, slot.start, settings)) throw new HttpError(409, 'That slot just closed. Please pick another.')
      return Booking.create({
        code: newCode(),
        user: req.user?._id,
        carKey: vehicle.id,
        carLabel: vehicle.label,
        carCategory: vehicle.category,
        riderPayout: vehicle.riderPayout,
        serviceKey: service.key,
        serviceName: service.name,
        duration: service.duration,
        city: input.city,
        date: input.date,
        slotId: slot.key,
        slotLabel: slot.label,
        address: input.address,
        customerName: input.customerName,
        phone: input.phone,
        price,
        fee,
        total: price + fee,
        paymentMethod: 'on_service', // the real method is chosen after the customer approves the work
        serviceSnapshot: { includes: service.includes ?? [], riderInstructions: service.riderInstructions ?? [] },
        stageHistory: [{ stage: 'booked', by: 'customer', byName: input.customerName }],
      })
    })
    await toAdmin(`booked:${booking.code}`, 'New booking',
      `${booking.serviceName} on ${booking.date}, ${booking.slotLabel}`, booking.code)
    res.status(201).json(publicView(booking))
  }),
)

export default router