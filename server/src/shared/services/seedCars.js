import { readFile } from 'node:fs/promises'
import { CarCategory } from '../models/CarCategory.js'
import { CarModel } from '../models/CarModel.js'
import { Brand } from '../models/brand.js'
import { payoutFor } from '../utils/shifts.js'

const CATEGORIES = ['Hatchback', 'Sedan', 'SUV', 'MUV', 'Premium']
const PREMIUM = { BMW: ['3 Series', '5 Series', 'X1'], 'Mercedes-Benz': ['C-Class', 'E-Class', 'GLA'], Audi: ['A4', 'A6', 'Q3'] }
const toId = (s) => s.toUpperCase().replace(/[^A-Z0-9]+/g, '_')

/** Runs only on an empty collection, so admin edits are never overwritten. */
export async function seedCarsIfEmpty() {
    if (await CarModel.exists({})) return
    await CarCategory.bulkWrite(CATEGORIES.map((label, i) => ({
        updateOne: { filter: { key: label.toLowerCase() }, update: { $setOnInsert: { label, sortOrder: i + 1, riderPayout: payoutFor(label) } }, upsert: true },
    })))

    const file = JSON.parse(await readFile(new URL('../../../vehicles.json', import.meta.url), 'utf-8'))
    const premium = Object.entries(PREMIUM).map(([brandName, names]) => ({
        brandId: toId(brandName), brandName,
        models: names.map((n) => ({ modelId: toId(n), modelName: n, categoryId: 'PREMIUM' })),
    }))
    const cars = new Map()
    // Database brands come last, so your existing data wins over the file.
    for (const b of [...file, ...premium, ...(await Brand.find().lean())]) {
        for (const m of b.models) {
            cars.set(`${b.brandId}|${m.modelId}`, {
                brandId: b.brandId, brandName: b.brandName, modelId: m.modelId,
                modelName: m.modelName, category: m.categoryId.toLowerCase(),
            })
        }
    }
    await CarModel.create([...cars.values()])
    console.log(`[seed] ${cars.size} cars added`)
}