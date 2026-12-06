import { toPoint } from '../../../shared/models/pointSchema.js';
import { Serviceman } from '../../../shared/models/Serviceman.js';
import { ApiError } from '../utils/ApiError.js';
import { storage } from './storage/index.js';

export const updateProfile = async (serviceman, { name }) => {
  if (name !== undefined) serviceman.name = name;
  return serviceman.save();
};

// Location is only shared while a job is running. Only the latest point is kept.
export const updateLocation = async (serviceman, { latitude, longitude }) => {
  if (!serviceman.currentJob) throw new ApiError(409, 'Location is shared only during a job');
  await Serviceman.updateOne(
    { _id: serviceman._id },
    { $set: { location: toPoint(latitude, longitude), locationUpdatedAt: new Date() } }
  );
};

const EXTENSIONS = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };

export const setPhoto = async (serviceman, file) => {
  if (!file) throw new ApiError(400, 'Choose a photo first');
  const previous = serviceman.photo?.fileId;
  serviceman.photo = await storage.upload({
    buffer: file.buffer,
    mimeType: file.mimetype,
    folder: `riders/${serviceman.staffId}`,
    filename: `profile-${Date.now()}.${EXTENSIONS[file.mimetype]}`,
  });
  await serviceman.save();
  if (previous) await storage.remove(previous).catch(() => { });
  return serviceman;
};

export const removePhoto = async (serviceman) => {
  const previous = serviceman.photo?.fileId;
  serviceman.photo = undefined;
  await serviceman.save();
  if (previous) await storage.remove(previous).catch(() => { });
  return serviceman;
};

export const setEmergencyContact = async (serviceman, contact) => {
  serviceman.emergencyContact = contact;
  return serviceman.save();
};

export const clearEmergencyContact = async (serviceman) => {
  serviceman.emergencyContact = undefined;
  return serviceman.save();
};