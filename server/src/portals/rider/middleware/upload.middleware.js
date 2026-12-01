import multer from 'multer';
import { ApiError } from '../utils/ApiError.js';

const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

// Photo stays in memory (max 8 MB) and is handed to the storage provider by the service.
// Frontend sends multipart/form-data with the file in field "photo".
export const uploadPhoto = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 8 * 1024 * 1024, files: 1 },
  fileFilter: (req, file, cb) =>
    ALLOWED_TYPES.includes(file.mimetype)
      ? cb(null, true)
      : cb(new ApiError(400, 'Only JPEG, PNG or WebP images are allowed')),
}).single('photo');
