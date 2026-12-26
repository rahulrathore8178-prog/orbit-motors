import { connectDb, disconnectDb } from '../db.js'
import { seedCarsIfEmpty } from '../shared/services/seedCars.js'
import { migratePricing } from '../shared/services/pricing.js'

await connectDb()
await seedCarsIfEmpty()
await migratePricing()
console.log('Catalog seeded')
await disconnectDb()