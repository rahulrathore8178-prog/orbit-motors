import * as leaveService from '../services/leaveService.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/response.js';

export const createLeave = asyncHandler(async (req, res) => {
  const leave = await leaveService.createLeave(req.serviceman, req.body);
  sendSuccess(res, { leave }, 'Leave scheduled', 201);
});

export const listLeaves = asyncHandler(async (req, res) => {
  const leaves = await leaveService.listLeaves(req.serviceman._id, req.query.status);
  sendSuccess(res, { leaves });
});

export const cancelLeave = asyncHandler(async (req, res) => {
  const leave = await leaveService.cancelLeave(req.serviceman, req.params.leaveId);
  sendSuccess(res, { leave, serviceman: req.serviceman }, 'Leave cancelled');
});
