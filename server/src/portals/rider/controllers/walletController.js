import * as walletService from '../services/walletService.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/response.js';

export const getWallet = asyncHandler(async (req, res) => {
    sendSuccess(res, { wallet: await walletService.getWallet(req.serviceman._id) });
});

export const requestWithdrawal = asyncHandler(async (req, res) => {
    await walletService.requestWithdrawal(req.serviceman._id, req.body.amount);
    sendSuccess(res, { wallet: await walletService.getWallet(req.serviceman._id) }, 'Withdrawal request submitted', 201);
});