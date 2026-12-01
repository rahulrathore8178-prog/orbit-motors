import * as servicemanService from '../services/servicemanService.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/response.js';

export const getMe = asyncHandler(async (req, res) => sendSuccess(res, { serviceman: req.serviceman }));

export const updateMe = asyncHandler(async (req, res) => {
  const serviceman = await servicemanService.updateProfile(req.serviceman, req.body);
  sendSuccess(res, { serviceman }, 'Profile updated');
});

export const updateStatus = asyncHandler(async (req, res) => {
  const serviceman = await servicemanService.setStatus(req.serviceman, req.body.status);
  sendSuccess(res, { serviceman }, `You are now ${serviceman.displayStatus}`);
});

export const updateLocation = asyncHandler(async (req, res) => {
  await servicemanService.updateLocation(req.serviceman, req.body);
  sendSuccess(res, null, 'Location updated');
});

export const setEmergencyContact = asyncHandler(async (req, res) => {
  const serviceman = await servicemanService.setEmergencyContact(req.serviceman, req.body);
  sendSuccess(res, { emergencyContact: serviceman.emergencyContact }, 'Emergency contact saved');
});

export const clearEmergencyContact = asyncHandler(async (req, res) => {
  await servicemanService.clearEmergencyContact(req.serviceman);
  sendSuccess(res, null, 'Emergency contact removed');
});
