import { connectDb, disconnectDb } from './db.js'
import { seedCatalog } from './catalog.js'

await connectDb()
await seedCatalog()
console.log('Catalog seeded')
await disconnectDb()
