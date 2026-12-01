import { Service } from './models/Service.js'
import { Car } from './models/Car.js'

const SERVICES = [
  { key: 'express', name: 'Express Exterior', price: 299, duration: 25, blurb: 'Exterior rinse + hand dry', includes: ['Foam exterior wash', 'Hand dry finish', 'Tyre rinse'], icon: 'Zap' },
  { key: 'deep', name: 'Deep Clean', price: 799, duration: 60, blurb: 'Exterior, wheels, interior vacuum, dashboard', includes: ['Everything in Express', 'Wheel & arch scrub', 'Interior vacuum', 'Dashboard wipe'], icon: 'Droplet', popular: true },
  { key: 'interior', name: 'Interior Refresh', price: 499, duration: 40, blurb: 'Vacuum, surfaces, glass', includes: ['Deep vacuum', 'Surface wipe-down', 'Streak-free glass'], icon: 'Armchair' },
  { key: 'premium', name: 'Premium Detail', price: 1499, duration: 90, blurb: 'Full detailing, wax, tire shine', includes: ['Everything in Deep Clean', 'Hand wax finish', 'Tyre shine', 'Engine bay wipe'], icon: 'Gem' },
]

const CARS = [
  { key: 'creta', label: 'Hyundai Creta', type: 'SUV', multiplier: 1.0 },
  { key: 'swift', label: 'Maruti Swift', type: 'Hatchback', multiplier: 0.85 },
  { key: 'city', label: 'Honda City', type: 'Sedan', multiplier: 0.95 },
  { key: 'fortuner', label: 'Toyota Fortuner', type: 'Large SUV', multiplier: 1.25 },
  { key: 'nexon', label: 'Tata Nexon EV', type: 'Compact SUV', multiplier: 0.95 },
]

const upsertAll = (Model, docs) =>
  Model.bulkWrite(docs.map((d) => ({ updateOne: { filter: { key: d.key }, update: { $set: d }, upsert: true } })))

export async function seedCatalog() {
  await Promise.all([upsertAll(Service, SERVICES), upsertAll(Car, CARS)])
}

export async function seedIfEmpty() {
  const [services, cars] = await Promise.all([Service.countDocuments(), Car.countDocuments()])
  if (!services || !cars) await seedCatalog()
}
