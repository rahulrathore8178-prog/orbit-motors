import * as servicemanService from '../services/servicemanService.js';
import * as shiftService from '../services/shiftService.js';
import { getDashboard } from '../services/dashboardServices.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/response.js';

export const getMe = asyncHandler(async (req, res) => sendSuccess(res, { serviceman: req.serviceman }));

export const updateMe = asyncHandler(async (req, res) => {
  const serviceman = await servicemanService.updateProfile(req.serviceman, req.body);
  sendSuccess(res, { serviceman }, 'Profile updated');
});

export const setPhoto = asyncHandler(async (req, res) => {
  const serviceman = await servicemanService.setPhoto(req.serviceman, req.file);
  sendSuccess(res, { serviceman }, 'Photo updated');
});

export const removePhoto = asyncHandler(async (req, res) => {
  const serviceman = await servicemanService.removePhoto(req.serviceman);
  sendSuccess(res, { serviceman }, 'Photo removed');
});

export const dashboard = asyncHandler(async (req, res) => sendSuccess(res, await getDashboard(req.serviceman._id)));

export const listShiftRequests = asyncHandler(async (req, res) => sendSuccess(res, await shiftService.listShiftRequests(req.serviceman)));

export const createShiftRequest = asyncHandler(async (req, res) => {
  await shiftService.createShiftRequest(req.serviceman, req.body);
  sendSuccess(res, await shiftService.listShiftRequests(req.serviceman), 'Application sent', 201);
});

export const withdrawShiftRequest = asyncHandler(async (req, res) => {
  await shiftService.withdrawShiftRequest(req.serviceman, req.params.requestId);
  sendSuccess(res, await shiftService.listShiftRequests(req.serviceman), 'Application withdrawn');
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