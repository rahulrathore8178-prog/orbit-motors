// Orbit wallet + promo codes. Wallet money can only be spent on a wash: there is no withdraw path.
import { randomBytes } from 'node:crypto'
import { Booking } from '../models/Booking.js'
import { User } from '../models/User.js'
import { WalletTransaction } from '../models/WalletTransaction.js'
import { PAYABLE_STAGES } from '../stages.js'
import { HttpError } from '../utils/http.js'
import { withLock } from '../utils/lock.js'
import { advanceStage } from './stageServices.js'

export const REFERRAL_REWARD = 50
const HISTORY_LIMIT = 100
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'

const newPromoCode = () => 'ORB' + Array.from(randomBytes(6), (b) => ALPHABET[b % ALPHABET.length]).join('')

/** Every customer's personal code, created the first time it is needed (covers existing accounts too). */
export async function ensurePromoCode(userId) {
    for (let attempt = 0; attempt < 5; attempt++) {
        const user = await User.findById(userId, 'promoCode').lean()
        if (user.promoCode) return user.promoCode
        try {
            await User.updateOne({ _id: userId, promoCode: null }, { $set: { promoCode: newPromoCode() } })
        } catch (err) {
            if (err.code !== 11000) throw err // code already taken: try another
        }
    }
    throw new HttpError(500, 'Could not create your promo code. Please try again.')
}

/** A wash is a customer's first if no other wash of theirs (same account or phone) was completed before it. */
async function isFirstWash(userId, { exceptCode, before } = {}) {
    const me = await User.findById(userId, 'phone').lean()
    const ids = me?.phone ? (await User.find({ phone: me.phone }, '_id').lean()).map((u) => u._id) : []
    return !(await Booking.exists({
        user: { $in: [userId, ...ids] },
        status: 'completed',
        ...(exceptCode && { code: { $ne: exceptCode } }),
        ...(before && { paidAt: { $lt: before } }),
    }))
}

/**
 * Credits the code owner for every referred wash that has been paid. It runs whenever the wallet is read, so it works
 * however the wash was paid (online, cash, wallet, admin) and a missed credit can never be lost.
 */
async function settleReferrals(ownerId) {
    const paid = await Booking.find({ referrer: ownerId, status: 'completed', paymentStatus: 'paid' }, 'code user paidAt customerName').lean()
    if (!paid.length) return
    const done = new Set(
        (await WalletTransaction.find({ user: ownerId, reason: 'referral' }, 'bookingCode').lean()).map((t) => t.bookingCode),
    )
    for (const b of paid) {
        if (done.has(b.code) || !(await isFirstWash(b.user, { exceptCode: b.code, before: b.paidAt }))) continue
        try {
            await WalletTransaction.create({
                user: ownerId, type: 'credit', reason: 'referral', amount: REFERRAL_REWARD,
                bookingCode: b.code, friend: b.user, friendName: b.customerName, at: b.paidAt,
            })
        } catch (err) {
            if (err.code !== 11000) throw err // already rewarded
        }
    }
}

const balanceOf = (rows) => rows.reduce((sum, t) => sum + (t.type === 'credit' ? t.amount : -t.amount), 0)
const total = (rows, type) => rows.filter((t) => t.type === type).reduce((sum, t) => sum + t.amount, 0)

export async function getWallet(userId) {
    const promoCode = await ensurePromoCode(userId)
    await settleReferrals(userId)
    const rows = await WalletTransaction.find({ user: userId }).sort({ at: -1 }).lean()
    const debitCodes = rows.filter((t) => t.type === 'debit').map((t) => t.bookingCode)
    const unpaid = new Set(
        (await Booking.find({ code: { $in: debitCodes }, paymentStatus: 'unpaid' }, 'code').lean()).map((b) => b.code),
    )
    return {
        promoCode,
        reward: REFERRAL_REWARD,
        firstWash: await isFirstWash(userId),
        balance: balanceOf(rows),
        earned: total(rows, 'credit'),
        spent: total(rows, 'debit'),
        transactions: rows.slice(0, HISTORY_LIMIT).map((t) => ({
            id: String(t._id),
            type: t.type,
            amount: t.amount,
            bookingCode: t.bookingCode,
            friendName: t.friendName?.split(' ')[0] ?? null,
            pending: t.type === 'debit' && unpaid.has(t.bookingCode),
            at: t.at,
        })),
    }
}

/**
 * Puts wallet money on an unpaid wash (use = true) or takes it back off (use = false). Returns the updated booking.
 * The caller must hold the `pay:<code>` lock and have checked the booking is waiting for payment.
 */
export async function applyWallet(booking, use) {
    await settleReferrals(booking.user)
    return withLock(`wallet:${booking.user}`, async () => {
        const rows = await WalletTransaction.find({ user: booking.user }).lean()
        const held = rows.find((t) => t.reason === 'wash' && t.bookingCode === booking.code)
        const available = balanceOf(rows) + (held?.amount ?? 0)
        const amount = use ? Math.max(0, Math.min(available, booking.total)) : 0

        if (amount) {
            await WalletTransaction.updateOne(
                { reason: 'wash', bookingCode: booking.code },
                { $set: { user: booking.user, type: 'debit', amount, at: new Date() } },
                { upsert: true },
            )
        } else if (held) {
            await WalletTransaction.deleteOne({ _id: held._id })
        }

        if (amount === (booking.walletAmount ?? 0)) return booking
        // The amount due changed, so an online order created for the old amount must not be reused.
        return Booking.findByIdAndUpdate(
            booking._id,
            {
                $set: { walletAmount: amount },
                ...(booking.razorpayOrderId && { $unset: { razorpayOrderId: 1 }, $addToSet: { staleOrderIds: booking.razorpayOrderId } }),
            },
            { returnDocument: 'after' },
        )
    })
}

export const amountDue = (b) => Math.max(0, b.total - (b.walletAmount ?? 0))

/** Closes a wash that the wallet covers completely: nothing for the rider to collect. */
export async function completeWithWallet(booking, actor) {
    const detail = `₹${booking.walletAmount} from Orbit wallet`
    const { booking: done } = await advanceStage({
        bookingCode: booking.code,
        to: 'completed',
        from: PAYABLE_STAGES,
        actor,
        note: 'Paid from Orbit wallet',
        set: { paymentStatus: 'paid', paymentMethod: 'on_service', paymentMode: 'orbit_wallet', paymentDetail: detail, paidAt: new Date(), cashDisputed: false },
        jobSet: { paymentMode: 'orbit_wallet', paymentDetail: detail },
    })
    return done
}

/* ---------------- Promo code on a wash ---------------- */

async function payableBooking(userId, code) {
    const booking = await Booking.findOne({ code, user: userId })
    if (!booking) throw new HttpError(404, 'Booking not found')
    if (booking.paymentStatus !== 'unpaid' || !PAYABLE_STAGES.includes(booking.stage)) {
        throw new HttpError(409, 'A promo code can only be changed while this wash is waiting for payment')
    }
    return booking
}

export async function applyPromo(user, code, input) {
    const booking = await payableBooking(user._id, code)
    const promoCode = input.toUpperCase().replace(/[^A-Z0-9]/g, '')
    const owner = await User.findOne({ promoCode, role: 'customer' }, 'phone').lean()
    if (!promoCode || !owner) throw new HttpError(404, 'That promo code is not valid')
    if (String(owner._id) === String(user._id) || (user.phone && owner.phone === user.phone)) {
        throw new HttpError(409, 'You cannot use your own promo code')
    }
    if (!(await isFirstWash(user._id, { exceptCode: code }))) throw new HttpError(409, 'Promo codes work only on your first wash')
    booking.promoCode = promoCode
    booking.referrer = owner._id
    await booking.save()
    return booking
}

export async function removePromo(user, code) {
    const booking = await payableBooking(user._id, code)
    booking.promoCode = undefined
    booking.referrer = undefined
    await booking.save()
    return booking
}