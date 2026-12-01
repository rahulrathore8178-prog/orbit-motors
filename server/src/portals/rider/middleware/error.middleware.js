import multer from 'multer';
import { ZodError } from 'zod';
import { isProd } from '../../../config/index.js';
import { ApiError } from '../utils/ApiError.js';

export const notFound = (req, res, next) => next(new ApiError(404, `Route not found: ${req.method} ${req.originalUrl}`));

// Every error in the app ends here and leaves in one shape: { success:false, message, details }
export const errorHandler = (err, req, res, next) => { // eslint-disable-line no-unused-vars
    let status = 500;
    let message = 'Something went wrong';
    let details;

    if (err instanceof ApiError) {
        ({ statusCode: status, message, details } = err);
    } else if (err instanceof ZodError) {
        status = 400;
        message = 'Validation failed';
        details = err.issues.map((i) => ({ field: i.path.join('.'), message: i.message }));
    } else if (err.code === 11000) {
        status = 409;
        message = `${Object.keys(err.keyPattern || {})[0] || 'value'} already exists`;
    } else if (err instanceof multer.MulterError) {
        status = 400;
        message = err.code === 'LIMIT_FILE_SIZE' ? 'Photo is too large (max 8 MB)' : err.message;
    } else if (err.name === 'CastError') {
        status = 400;
        message = 'Invalid id';
    }

    if (status === 500) console.error(err);
    res.status(status).json({
        success: false,
        message,
        ...(details && { details }),
        ...(!isProd && status === 500 && { stack: err.stack }),
    });
};
