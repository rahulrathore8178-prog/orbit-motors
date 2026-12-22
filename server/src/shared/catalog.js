import { Car } from './models/Car.js'

const CARS = [
  { key: 'creta', label: 'Hyundai Creta', type: 'SUV', multiplier: 1.0 },
  { key: 'swift', label: 'Maruti Swift', type: 'Hatchback', multiplier: 0.85 },
  { key: 'city', label: 'Honda City', type: 'Sedan', multiplier: 0.95 },
  { key: 'fortuner', label: 'Toyota Fortuner', type: 'Large SUV', multiplier: 1.25 },
  { key: 'nexon', label: 'Tata Nexon EV', type: 'Compact SUV', multiplier: 0.95 },
]

export async function seedCatalog() {
  await Car.bulkWrite(CARS.map((d) => ({ updateOne: { filter: { key: d.key }, update: { $set: d }, upsert: true } })))
}

export async function seedIfEmpty() {
  if (!(await Car.countDocuments())) await seedCatalog()
}