import { createApp } from './app.js'
import { connectDb } from './db.js'
import { config } from './config/index.js'
import { registerNotificationListeners } from './portals/rider/services/notificationService.js'
import { backfillStages } from './shared/services/stageServices.js'
import { migrateRiderData } from './shared/services/migrate.js'
import { runLeaveSweep } from './portals/rider/services/leaveService.js'
import { runServiceSweep } from './shared/services/serviceAlerts.js'
import { seedCarsIfEmpty } from './shared/services/seedCars.js'
import { migratePricing } from './shared/services/pricing.js'
import { seedSlotsIfEmpty } from './shared/services/slots.js'

try {
  await connectDb()
} catch (err) {
  console.error(`Could not connect to MongoDB at ${config.mongoUri.replace(/\/\/[^@/]*@/, '//***@')}\n${err.message}`)
  console.error('Start one with "npm run db" (embedded) or set MONGODB_URI (e.g. Atlas).')
  process.exit(1)
}

await seedCarsIfEmpty()
await seedSlotsIfEmpty()
await migratePricing()
await backfillStages() // bookings made before service stages existed
await migrateRiderData() // shifts and payouts for older riders and jobs

registerNotificationListeners()
// Every minute: start leaves whose time has come, finish leaves that ended.
setInterval(() => runLeaveSweep().catch((err) => console.error('Leave sweep failed', err)), 60_000).unref()

setInterval(() => runServiceSweep().catch((err) => console.error('Service sweep failed', err)), 60_000).unref()

createApp().listen(config.port, () => console.log(`API listening on http://localhost:${config.port}`))