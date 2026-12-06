import { SHIFT_REQUEST_STATUS, SHIFT_STARTS } from '../../../config/rider.js'
import { ShiftRequest } from '../../../shared/models/ShiftRequest.js'
import { addDays } from '../../../shared/utils/time.js'
import { istDate, shiftFor } from '../../../shared/utils/shifts.js'
import { ApiError } from '../utils/ApiError.js'

export async function listShiftRequests(serviceman) {
    const requests = await ShiftRequest.find({ serviceman: serviceman._id }).sort({ createdAt: -1 }).limit(10).lean()
    const next = serviceman.nextShift
    return {
        current: shiftFor(serviceman),
        upcoming: next?.from && next.from > istDate() ? { start: next.start, from: next.from } : null,
        options: SHIFT_STARTS,
        requests,
    }
}

export async function createShiftRequest(serviceman, { toStart, reason }) {
    // Compare against tomorrow's shift, so a change that is already approved can't be requested again.
    const planned = shiftFor(serviceman, addDays(istDate(), 1))
    if (toStart === planned) throw new ApiError(400, 'That is already your shift')
    try {
        await ShiftRequest.create({ serviceman: serviceman._id, fromStart: planned, toStart, reason })
    } catch (err) {
        if (err?.code === 11000) throw new ApiError(409, 'You already have an application waiting for approval')
        throw err
    }
}

export async function withdrawShiftRequest(serviceman, id) {
    const { deletedCount } = await ShiftRequest.deleteOne({ _id: id, serviceman: serviceman._id, status: SHIFT_REQUEST_STATUS.PENDING })
    if (!deletedCount) throw new ApiError(409, 'Only a pending application can be withdrawn')
}