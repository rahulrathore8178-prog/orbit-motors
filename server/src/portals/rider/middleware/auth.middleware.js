import { Serviceman } from '../../../shared/models/Serviceman.js';
import { syncLeavesFor } from '../services/leaveService.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { verifyAccessToken } from '../utils/token.js';

// Put on any route that needs a logged-in serviceman. Gives you req.serviceman.
export const protect = asyncHandler(async (req, res, next) => {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : null;
    if (!token) throw new ApiError(401, 'Authentication required');

    let payload;
    try {
        payload = verifyAccessToken(token);
    } catch {
        throw new ApiError(401, 'Invalid or expired token');
    }

    await syncLeavesFor(payload.sub); // start/finish leaves BEFORE loading, so status is never stale
    const serviceman = await Serviceman.findById(payload.sub);
    if (!serviceman) throw new ApiError(401, 'Account not found');
    if (serviceman.isSuspended) throw new ApiError(403, 'Your account is suspended. Contact your manager.');

    req.serviceman = serviceman;
    next();
});
