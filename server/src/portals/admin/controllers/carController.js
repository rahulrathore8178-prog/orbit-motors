import { isValidObjectId } from 'mongoose'
import { z } from 'zod'
import { CarCategory } from '../../../shared/models/CarCategory.js'
import { CarModel, slug } from '../../../shared/models/CarModel.js'
import { Service } from '../../../shared/models/Service.js'
import { asyncHandler, HttpError } from '../../../shared/utils/http.js'

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const toId = (s) => slug(s).replace(/-/g, '_').toUpperCase()
const name = z.string().trim().min(1).max(40).regex(/[a-z0-9]/i, 'Use letters or numbers')

const categoryFields = z.object({
    label: name,
    riderPayout: z.number().int().min(0).max(10000),
    sortOrder: z.number().int().min(0).max(1000),
    active: z.boolean(),
}).partial().strict()

const categoryView = (c, cars = 0) => ({ key: c.key, label: c.label, riderPayout: c.riderPayout, sortOrder: c.sortOrder, active: c.active, cars })
const carView = (c) => ({ id: String(c._id), brandName: c.brandName, modelName: c.modelName, category: c.category, active: c.active })

async function assertCategory(key) {
    if (!(await CarCategory.exists({ key }))) throw new HttpError(400, 'Unknown category')
}

async function findCar(id) {
    const car = isValidObjectId(id) && (await CarModel.findById(id))
    if (!car) throw new HttpError(404, 'Car not found')
    return car
}

export const listCategories = asyncHandler(async (_req, res) => {
    const [categories, counts] = await Promise.all([
        CarCategory.find().sort({ sortOrder: 1 }).lean(),
        CarModel.aggregate([{ $group: { _id: '$category', n: { $sum: 1 } } }]),
    ])
    const byKey = new Map(counts.map((c) => [c._id, c.n]))
    res.json(categories.map((c) => categoryView(c, byKey.get(c.key))))
})

export const addCategory = asyncHandler(async (req, res) => {
    const data = categoryFields.required({ label: true, riderPayout: true }).parse(req.body)
    const key = slug(data.label)
    if (await CarCategory.exists({ key })) throw new HttpError(409, 'That category already exists')
    const last = await CarCategory.findOne().sort({ sortOrder: -1 }).lean()
    const category = await CarCategory.create({ sortOrder: (last?.sortOrder ?? 0) + 1, ...data, key })
    res.status(201).json(categoryView(category))
})

export const updateCategory = asyncHandler(async (req, res) => {
    const patch = categoryFields.parse(req.body)
    const category = await CarCategory.findOneAndUpdate({ key: req.params.key }, { $set: patch }, { returnDocument: 'after' }).lean()
    if (!category) throw new HttpError(404, 'Category not found')
    res.json(categoryView(category, await CarModel.countDocuments({ category: category.key })))
})

export const removeCategory = asyncHandler(async (req, res) => {
    const { key } = req.params
    if (await CarModel.exists({ category: key })) throw new HttpError(409, 'Move its cars to another category first')
    const { deletedCount } = await CarCategory.deleteOne({ key })
    if (!deletedCount) throw new HttpError(404, 'Category not found')
    for (const s of await Service.find({ [`prices.${key}`]: { $exists: true } }).lean()) {
        const { [key]: _gone, ...prices } = s.prices
        const left = Object.values(prices)
        await Service.updateOne({ _id: s._id }, { prices, ...(left.length && { price: Math.min(...left) }) })
    }
    res.json({ ok: true })
})

export const listCars = asyncHandler(async (req, res) => {
    const { q, category, page } = z.object({
        q: z.string().trim().max(50).default(''),
        category: z.string().max(40).default(''),
        page: z.coerce.number().int().min(1).default(1),
    }).parse(req.query)
    const words = q.toLowerCase().split(/\s+/).filter(Boolean)
    const filter = {
        ...(category && { category }),
        ...(words.length && { $and: words.map((w) => ({ searchText: { $regex: escapeRegex(w) } })) }),
    }
    const [items, total] = await Promise.all([
        CarModel.find(filter).sort({ brandName: 1, modelName: 1 }).skip((page - 1) * 30).limit(30).lean(),
        CarModel.countDocuments(filter),
    ])
    res.json({ items: items.map(carView), total, pages: Math.max(1, Math.ceil(total / 30)) })
})

export const addCar = asyncHandler(async (req, res) => {
    const data = z.object({ brandName: name, modelName: name, category: z.string() }).strict().parse(req.body)
    await assertCategory(data.category)
    // Reuse the brand if it already exists ("maruti suzuki" must not become a second brand).
    const brand = await CarModel.findOne({ brandName: new RegExp(`^${escapeRegex(data.brandName)}$`, 'i') }).lean()
    const brandId = brand?.brandId ?? toId(data.brandName)
    const modelId = toId(data.modelName)
    if (await CarModel.exists({ brandId, modelId })) throw new HttpError(409, 'That car already exists')
    const car = await CarModel.create({ ...data, brandName: brand?.brandName ?? data.brandName, brandId, modelId })
    res.status(201).json(carView(car))
})

export const updateCar = asyncHandler(async (req, res) => {
    const patch = z.object({ modelName: name, category: z.string(), active: z.boolean() }).partial().strict().parse(req.body)
    if (patch.category) await assertCategory(patch.category)
    const car = await findCar(req.params.id)
    await car.set(patch).save() // save() keeps the search text up to date
    res.json(carView(car))
})

export const moveCars = asyncHandler(async (req, res) => {
    const { ids, category } = z.object({
        ids: z.array(z.string().refine(isValidObjectId, 'Invalid car')).min(1).max(100),
        category: z.string(),
    }).parse(req.body)
    await assertCategory(category)
    await CarModel.updateMany({ _id: { $in: ids } }, { category })
    res.json({ ok: true })
})

export const removeCar = asyncHandler(async (req, res) => {
    await (await findCar(req.params.id)).deleteOne()
    res.json({ ok: true })
})