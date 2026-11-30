import { createApp } from './app.js'
import { connectDb } from './db.js'
import { seedIfEmpty } from './catalog.js'
import { config } from './config.js'

try {
  await connectDb()
} catch (err) {
  console.error(`Could not connect to MongoDB at ${config.mongoUri}\n${err.message}`)
  console.error('Start one with "npm run db" (embedded) or set MONGODB_URI (e.g. Atlas).')
  process.exit(1)
}

await seedIfEmpty()
createApp().listen(config.port, () => console.log(`API listening on http://localhost:${config.port}`))
