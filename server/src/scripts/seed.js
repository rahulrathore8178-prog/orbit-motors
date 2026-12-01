import { connectDb, disconnectDb } from '../db.js'
import { seedCatalog } from '../shared/catalog.js'

await connectDb()
await seedCatalog()
console.log('Catalog seeded')
await disconnectDb()
