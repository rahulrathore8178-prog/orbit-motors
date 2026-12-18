import { Router } from 'express'
import { z } from 'zod'
import { asyncHandler } from '../../../shared/utils/http.js'
import { loadUser, requireAuth } from '../../../shared/middleware/auth.js'
import { applyPromo, getWallet, removePromo } from '../../../shared/services/wallet.js'
import { viewOne } from '../../../shared/views/bookingView.js'

const router = Router()
router.use(loadUser, requireAuth)

const bookingCode = z.string().regex(/^OM-[A-Z2-9]{6}$/)

router.get('/', asyncHandler(async (req, res) => {
    res.set('Cache-Control', 'no-store')
    res.json(await getWallet(req.user._id))
}))

router.post('/promo', asyncHandler(async (req, res) => {
    const input = z.object({ code: bookingCode, promoCode: z.string().trim().min(1, 'Enter a promo code').max(20) }).parse(req.body)
    res.json(await viewOne(await applyPromo(req.user, input.code, input.promoCode), 'customer'))
}))

router.delete('/promo/:code', asyncHandler(async (req, res) => {
    res.json(await viewOne(await removePromo(req.user, bookingCode.parse(req.params.code)), 'customer'))
}))

export default router