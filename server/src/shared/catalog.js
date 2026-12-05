import { Service } from './models/Service.js'
import { Car } from './models/Car.js'

const SERVICES_BASE = [
  { key: 'express', name: 'Express Exterior', price: 299, duration: 25, blurb: 'Exterior rinse + hand dry', includes: ['Foam exterior wash', 'Hand dry finish', 'Tyre rinse'], icon: 'Zap' },
  { key: 'deep', name: 'Deep Clean', price: 799, duration: 60, blurb: 'Exterior, wheels, interior vacuum, dashboard', includes: ['Everything in Express', 'Wheel & arch scrub', 'Interior vacuum', 'Dashboard wipe'], icon: 'Droplet', popular: true },
  { key: 'interior', name: 'Interior Refresh', price: 499, duration: 40, blurb: 'Vacuum, surfaces, glass', includes: ['Deep vacuum', 'Surface wipe-down', 'Streak-free glass'], icon: 'Armchair' },
  { key: 'premium', name: 'Premium Detail', price: 1499, duration: 90, blurb: 'Full detailing, wax, tire shine', includes: ['Everything in Deep Clean', 'Hand wax finish', 'Tyre shine', 'Engine bay wipe'], icon: 'Gem' },
]

const RIDER_INSTRUCTIONS = {
  "express": [
    "Confirm the car and plate with the customer",
    "Foam-wash the exterior top to bottom",
    "Rinse the tyres",
    "Hand-dry the paint and glass"
  ],
  "deep": [
    "Confirm the car and plate with the customer",
    "Foam-wash the exterior and scrub the wheels and arches",
    "Vacuum seats, mats and boot",
    "Wipe the dashboard and door panels",
    "Hand-dry and check every panel before the after photos"
  ],
  "interior": [
    "Confirm the car and plate with the customer",
    "Deep vacuum seats, mats and boot",
    "Wipe all interior surfaces",
    "Clean the glass streak-free"
  ],
  "premium": [
    "Confirm the car and plate with the customer",
    "Complete the full Deep Clean steps",
    "Apply hand wax and buff to a finish",
    "Apply tyre shine",
    "Wipe the engine bay",
    "Final walk-around with the customer in mind"
  ]
}

const SERVICES = SERVICES_BASE.map((svc) => ({ ...svc, riderInstructions: RIDER_INSTRUCTIONS[svc.key] ?? [] }))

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
  // Older databases: give services that predate rider checklists a starting one (admin can edit it afterwards).
  await Promise.all(
    Object.entries(RIDER_INSTRUCTIONS).map(([key, riderInstructions]) =>
      Service.updateOne({ key, riderInstructions: { $exists: false } }, { $set: { riderInstructions } }),
    ),
  )
}