import app from './app.js';
import { connectDB } from './src/config/db.js';
import { env } from './src/config/env.js';
import { registerNotificationListeners } from './src/services/notificationService.js';
import { runLeaveSweep } from './src/services/leaveService.js';

const start = async () => {
    await connectDB();
    registerNotificationListeners();

    // Every minute: start leaves whose time has come, finish leaves that ended.
    setInterval(() => runLeaveSweep().catch((err) => console.error('Leave sweep failed', err)), 60_000).unref();

    app.listen(env.port, () => console.log(`Orbit Motors API running on port ${env.port} (${env.nodeEnv})`));
};

start().catch((err) => {
    console.error('Failed to start server:', err);
    process.exit(1);
});
