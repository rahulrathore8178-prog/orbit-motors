import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import morgan from 'morgan';
import { env } from './src/config/env.js';
import { errorHandler, notFound } from './src/middleware/error.middleware.js';
import servicemanRoutes from './src/routes/index.js';
import { UPLOAD_ROOT } from './src/services/storage/localProvider.js';

const app = express();

app.set('trust proxy', 1); // correct client IP behind a proxy (needed for rate limiting)
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } })); // allow images to load in the app
app.use(
    cors({
        origin: env.clientOrigin === '*' ? true : env.clientOrigin.split(',').map((o) => o.trim()),
        credentials: true,
    })
);
app.use(express.json({ limit: '100kb' }));
if (!env.isProduction) app.use(morgan('dev'));

// Dev only: serve locally stored photos. Not needed once photos live in Google Drive.
if (env.storage.provider === 'local') app.use('/uploads', express.static(UPLOAD_ROOT));

app.get('/health', (req, res) => res.json({ status: 'ok', time: new Date().toISOString() }));
app.use('/api/v1/serviceman', servicemanRoutes);

app.use(notFound);
app.use(errorHandler);

export default app;
