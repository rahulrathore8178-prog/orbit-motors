import { SERVICEMAN_STATUS } from '../../../config/rider.js';
import { toPoint } from '../../../shared/models/pointSchema.js';
import { Serviceman } from '../../../shared/models/Serviceman.js';
import { ApiError } from '../utils/ApiError.js';

export const updateProfile = async (serviceman, { name, username }) => {
  if (name !== undefined) serviceman.name = name;
  if (username !== undefined) serviceman.username = username;
  return serviceman.save();
};

// Serviceman can only toggle active <-> inactive. "onleave" is controlled by the leave module.
export const setStatus = async (serviceman, nextStatus) => {
  if (serviceman.status === SERVICEMAN_STATUS.ONLEAVE) {
    throw new ApiError(409, 'You are on leave. Cancel your leave to change status.');
  }
  if (nextStatus === SERVICEMAN_STATUS.INACTIVE && serviceman.currentJob) {
    throw new ApiError(409, 'Finish your current job before going inactive.');
  }
  serviceman.status = nextStatus;
  if (nextStatus === SERVICEMAN_STATUS.INACTIVE) {
    // Tracking stops when the serviceman is off duty.
    serviceman.location = undefined;
    serviceman.locationUpdatedAt = undefined;
  }
  return serviceman.save();
};

// Called every few seconds by the app while active. Only the latest point is kept.
export const updateLocation = async (serviceman, { latitude, longitude }) => {
  if (serviceman.status !== SERVICEMAN_STATUS.ACTIVE) {
    throw new ApiError(409, 'Go active to share your location');
  }
  await Serviceman.updateOne(
    { _id: serviceman._id },
    { $set: { location: toPoint(latitude, longitude), locationUpdatedAt: new Date() } }
  );
};

export const setEmergencyContact = async (serviceman, contact) => {
  serviceman.emergencyContact = contact;
  return serviceman.save();
};

export const clearEmergencyContact = async (serviceman) => {
  serviceman.emergencyContact = undefined;
  return serviceman.save();
};
