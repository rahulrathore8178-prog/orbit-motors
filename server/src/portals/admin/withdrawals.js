// Admin's view of rider withdrawal requests: list them, approve (debits the wallet) or reject.
import { Router } from 'express'
import { isValidObjectId } from 'mongoose'
import { z } from 'zod'
import { Withdrawal } from '../../shared/models/Withdrawal.js'
import { asyncHandler, HttpError } from '../../shared/utils/http.js'
import { decideWithdrawal } from '../rider/services/walletService.js'

const router = Router()

const decisionSchema = z.object({
    decision: z.enum(['approved', 'rejected']),
    note: z.string().trim().max(200).optional(),
})

router.get(
    '/withdrawals',
    asyncHandler(async (_req, res) => {
        const list = await Withdrawal.find().sort({ createdAt: -1 }).limit(200).populate('serviceman', 'name staffId city photo').lean()
        res.json(
            list
                .filter((w) => w.serviceman)
                .map((w) => ({
                    id: String(w._id),
                    amount: w.amount,
                    status: w.status,
                    note: w.note ?? '',
                    decidedBy: w.decidedBy ?? null,
                    decidedAt: w.decidedAt ?? null,
                    createdAt: w.createdAt,
                    rider: { name: w.serviceman.name, staffId: w.serviceman.staffId, city: w.serviceman.city, photoUrl: w.serviceman.photo?.url ?? null },
                })),
        )
    }),
)

router.patch(
    '/withdrawals/:id',
    asyncHandler(async (req, res) => {
        const body = decisionSchema.parse(req.body)
        if (!isValidObjectId(req.params.id)) throw new HttpError(400, 'Invalid request')
        try {
            await decideWithdrawal(req.params.id, body, req.admin.name)
        } catch (err) {
            throw err.statusCode ? new HttpError(err.statusCode, err.message) : err
        }
        res.json({ ok: true })
    }),
)

export default router