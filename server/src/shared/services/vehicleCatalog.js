import { CarCategory } from '../models/CarCategory.js'
import { CarModel } from '../models/CarModel.js'

const activeCategories = async () =>
    new Map((await CarCategory.find({ active: true }).sort({ sortOrder: 1 }).lean()).map((c) => [c.key, c]))

const view = (m, category) => ({
    id: m.modelId,
    brandId: m.brandId,
    name: m.modelName,
    label: `${m.brandName} ${m.modelName}`,
    category: m.category.toUpperCase(),
    categoryLabel: category.label,
    riderPayout: category.riderPayout,
})

async function findViews(filter, limit = 0) {
    const categories = await activeCategories()
    const cars = await CarModel.find({ ...filter, active: true, category: { $in: [...categories.keys()] } })
        .sort({ brandName: 1, modelName: 1 }).limit(limit).lean()
    return { categories, models: cars.map((m) => view(m, categories.get(m.category))) }
}

export const listCategories = async () =>
    [...(await activeCategories()).values()].map(({ key, label }) => ({ key, label }))

export const listBrands = () => CarModel.aggregate([
    { $match: { active: true } },
    { $group: { _id: '$brandId', name: { $first: '$brandName' }, modelCount: { $sum: 1 } } },
    { $sort: { name: 1 } },
    { $project: { _id: 0, id: '$_id', name: 1, modelCount: 1 } },
])

export async function brandModels(brandId) {
    const { categories, models } = await findViews({ brandId: brandId.toUpperCase() })
    if (!models.length) return null
    const used = new Set(models.map((m) => m.category))
    return {
        brand: { id: brandId.toUpperCase(), name: models[0].label.slice(0, -models[0].name.length - 1) },
        categories: [...categories.values()]
            .filter((c) => used.has(c.key.toUpperCase()))
            .map((c) => ({ id: c.key.toUpperCase(), label: c.label })),
        models,
    }
}

export async function searchCars(q) {
    const words = q.toLowerCase().trim().split(/\s+/).filter(Boolean)
    if (!words.length) return []
    const $and = words.map((w) => ({ searchText: { $regex: w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') } }))
    return (await findViews({ $and }, 20)).models
}

export async function resolveCatalogVehicle(brandId, modelId) {
    const id = String(modelId).trim()
    const car = await CarModel.findOne({
        active: true,
        $or: [
            { brandId: String(brandId).trim().toUpperCase(), modelId: id.toUpperCase() },
            { slug: id.toLowerCase() }, // cars saved with the old hardcoded ids
        ],
    }).lean()
    const category = car && await CarCategory.findOne({ key: car.category, active: true }).lean()
    if (!category) return null
    return {
        id: `${car.brandId}-${car.modelId}`.toLowerCase(),
        brandId: car.brandId,
        modelId: car.modelId,
        label: `${car.brandName} ${car.modelName}`,
        category: category.key,
        categoryLabel: category.label,
        riderPayout: category.riderPayout,
    }
}