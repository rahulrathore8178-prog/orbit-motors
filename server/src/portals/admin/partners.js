// Admin's view of the riders: list with performance, one rider in full, who is working now, leaves.
import { Router } from 'express'
import { isValidObjectId } from 'mongoose'
import { z } from 'zod'
import { JOB_STATUS } from '../../config/rider.js'
import { Job } from '../../shared/models/Job.js'
import { Leave } from '../../shared/models/Leave.js'
import { Serviceman } from '../../shared/models/Serviceman.js'
import { ShiftRequest } from '../../shared/models/ShiftRequest.js'
import { viewsFor } from '../../shared/views/bookingView.js'
import { asyncHandler, HttpError } from '../../shared/utils/http.js'
import { addDays } from '../../shared/utils/time.js'
import { istDate, shiftFor, shiftLabel } from '../../shared/utils/shifts.js'
import { getDashboard } from '../rider/services/dashboardServices.js'
import { cancelLeave } from '../rider/services/leaveService.js'

const router = Router()
const OPEN = [JOB_STATUS.ASSIGNED, JOB_STATUS.IN_PROGRESS, JOB_STATUS.REWORK]
const UNSETTLED = [JOB_STATUS.AWAITING_APPROVAL, JOB_STATUS.AWAITING_PAYMENT, JOB_STATUS.CONFIRM_CASH]
const WORKING = [JOB_STATUS.IN_PROGRESS, JOB_STATUS.REWORK, ...UNSETTLED]

const riderCard = (r) => ({
    id: String(r._id),
    staffId: r.staffId,
    name: r.name,
    phone: r.phone,
    city: r.city ?? '',
    photoUrl: r.photo?.url ?? null,
    shiftLabel: shiftLabel(shiftFor(r)),
    state: r.isSuspended ? 'suspended' : r.status === 'onleave' ? 'onleave' : r.currentJob ? 'onJob' : 'available',
    isSuspended: Boolean(r.isSuspended),
    joinedAt: r.createdAt,
})

router.get(
    '/riders',
    asyncHandler(async (_req, res) => {
        const [riders, jobs] = await Promise.all([
            Serviceman.find().sort({ name: 1 }),
            Job.find({ status: { $ne: JOB_STATUS.CANCELLED } }, 'serviceman status payout completedAt settledAt customerDecision updatedAt').lean(),
        ])
        const today = istDate()
        const month = today.slice(0, 7)
        const stats = new Map()
        for (const j of jobs) {
            const s = stats.get(String(j.serviceman)) ?? { completed: 0, lifetime: 0, month: 0, open: 0, awaiting: 0 }
            if (j.status === JOB_STATUS.APPROVED) {
                s.completed += 1
                s.lifetime += j.payout ?? 0
                if (istDate(j.settledAt ?? j.customerDecision?.decidedAt ?? j.completedAt ?? j.updatedAt).startsWith(month)) s.month += j.payout ?? 0
            } else if (OPEN.includes(j.status)) s.open += 1
            else if (UNSETTLED.includes(j.status)) s.awaiting += 1
            stats.set(String(j.serviceman), s)
        }
        const empty = { completed: 0, lifetime: 0, month: 0, open: 0, awaiting: 0 }
        res.json(riders.map((r) => ({ ...riderCard(r), ...(stats.get(String(r._id)) ?? empty) })))
    }),
)

router.get(
    '/riders/:id',
    asyncHandler(async (req, res) => {
        if (!isValidObjectId(req.params.id)) throw new HttpError(400, 'Invalid rider')
        const rider = await Serviceman.findById(req.params.id)
        if (!rider) throw new HttpError(404, 'Rider not found')
        const [dash, recent, leaves, shifts] = await Promise.all([
            getDashboard(rider._id),
            Job.find({ serviceman: rider._id }, 'jobCode bookingCode serviceName vehicle status payout scheduledAt').sort({ scheduledAt: -1 }).limit(15).lean(),
            Leave.find({ serviceman: rider._id }).sort({ startDate: -1 }).limit(10).lean(),
            ShiftRequest.find({ serviceman: rider._id }).sort({ createdAt: -1 }).limit(5).lean(),
        ])
        const upcoming = rider.nextShift?.from && rider.nextShift.from > istDate() ? { label: shiftLabel(rider.nextShift.start), from: rider.nextShift.from } : null
        res.json({
            rider: {
                ...riderCard(rider),
                experienceYears: rider.experienceYears ?? null,
                emergencyContact: rider.emergencyContact ?? null,
                lastLoginAt: rider.lastLoginAt ?? null,
                currentLeave: rider.currentLeave ?? null,
                upcomingShift: upcoming,
            },
            dashboard: { earnings: dash.earnings, counts: dash.counts, split: dash.split, series: dash.series },
            recentJobs: recent.map((j) => ({ id: String(j._id), jobCode: j.jobCode, serviceName: j.serviceName, car: j.vehicle?.model, status: j.status, payout: j.payout, scheduledAt: j.scheduledAt })),
            leaves: leaves.map((l) => ({ id: String(l._id), startDate: l.startDate, endDate: l.endDate, reason: l.reason, status: l.status })),
            shiftRequests: shifts.map((s) => ({ id: String(s._id), from: shiftLabel(s.fromStart), to: shiftLabel(s.toStart), status: s.status, createdAt: s.createdAt })),
        })
    }),
)

router.patch(
    '/riders/:id/suspend',
    asyncHandler(async (req, res) => {
        const { suspended } = z.object({ suspended: z.boolean() }).parse(req.body)
        if (!isValidObjectId(req.params.id)) throw new HttpError(400, 'Invalid rider')
        const rider = await Serviceman.findByIdAndUpdate(req.params.id, { isSuspended: suspended }, { returnDocument: 'after' })
        if (!rider) throw new HttpError(404, 'Rider not found')
        res.json({ ok: true, isSuspended: rider.isSuspended })
    }),
)

// Everyone who is working right now, with the full service record.
router.get(
    '/work',
    asyncHandler(async (_req, res) => {
        const jobs = await Job.find({ status: { $in: WORKING } }).sort({ startedAt: 1 }).populate('serviceman', 'name staffId phone photo city').lean()
        const { Booking } = await import('../../shared/models/Booking.js')
        const bookings = await Booking.find({ code: { $in: jobs.map((j) => j.bookingCode).filter(Boolean) } }).lean()
        const views = new Map((await viewsFor(bookings, 'admin')).map((v) => [v.code, v]))
        res.json(
            jobs
                .filter((j) => j.serviceman)
                .map((j) => ({
                    jobCode: j.jobCode,
                    status: j.status,
                    startedAt: j.startedAt ?? null,
                    payout: j.payout ?? null,
                    rider: { name: j.serviceman.name, staffId: j.serviceman.staffId, phone: j.serviceman.phone, city: j.serviceman.city, photoUrl: j.serviceman.photo?.url ?? null },
                    booking: views.get(j.bookingCode) ?? null,
                })),
        )
    }),
)

router.get(
    '/leaves',
    asyncHandler(async (_req, res) => {
        const leaves = await Leave.find().sort({ startDate: -1 }).limit(200).populate('serviceman', 'name staffId city photo').lean()
        res.json(
            leaves
                .filter((l) => l.serviceman)
                .map((l) => ({
                    id: String(l._id),
                    status: l.status,
                    reason: l.reason,
                    startDate: l.startDate,
                    endDate: l.endDate,
                    rider: { name: l.serviceman.name, staffId: l.serviceman.staffId, city: l.serviceman.city, photoUrl: l.serviceman.photo?.url ?? null },
                })),
        )
    }),
)

// Admin can end a leave early or cancel one that hasn't started.
router.delete(
    '/leaves/:id',
    asyncHandler(async (req, res) => {
        if (!isValidObjectId(req.params.id)) throw new HttpError(400, 'Invalid leave')
        const leave = await Leave.findById(req.params.id)
        const rider = leave && (await Serviceman.findById(leave.serviceman))
        if (!rider) throw new HttpError(404, 'Leave not found')
        try {
            await cancelLeave(rider, leave._id)
        } catch (err) {
            throw new HttpError(err.statusCode ?? 409, err.message)
        }
        res.json({ ok: true })
    }),
)

export default router