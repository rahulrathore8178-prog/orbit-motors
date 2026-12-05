import { Brand } from '../models/brand.js'

export const CATEGORIES = [
    { id: 'hatchback', label: 'Hatchback', multiplier: 1 },
    { id: 'sedan', label: 'Sedan', multiplier: 1.2 },
    { id: 'suv', label: 'SUV', multiplier: 1.4 },
    { id: 'muv', label: 'MUV', multiplier: 1.5 },
]

const byId = Object.fromEntries(CATEGORIES.map((c) => [c.id, c]))
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '')

// [model name, category]
const RAW = {
    'Maruti Suzuki': [
        ['Alto K10', 'hatchback'], ['WagonR', 'hatchback'], ['Swift', 'hatchback'], ['Baleno', 'hatchback'],
        ['Dzire', 'sedan'], ['Fronx', 'suv'], ['Brezza', 'suv'], ['Grand Vitara', 'suv'],
        ['Ertiga', 'muv'], ['XL6', 'muv'],
    ],
    Hyundai: [
        ['Grand i10 Nios', 'hatchback'], ['i20', 'hatchback'], ['Aura', 'sedan'], ['Verna', 'sedan'],
        ['Exter', 'suv'], ['Venue', 'suv'], ['Creta', 'suv'], ['Alcazar', 'suv'],
    ],
    Toyota: [
        ['Glanza', 'hatchback'], ['Camry', 'sedan'], ['Urban Cruiser Hyryder', 'suv'], ['Fortuner', 'suv'],
        ['Innova Crysta', 'muv'], ['Innova Hycross', 'muv'],
    ],
    Tata: [
        ['Tiago', 'hatchback'], ['Altroz', 'hatchback'], ['Tigor', 'sedan'], ['Punch', 'suv'],
        ['Nexon', 'suv'], ['Harrier', 'suv'], ['Safari', 'suv'],
    ],
    Mahindra: [
        ['XUV 3XO', 'suv'], ['Thar', 'suv'], ['Scorpio-N', 'suv'], ['XUV700', 'suv'],
        ['Bolero', 'suv'], ['Marazzo', 'muv'],
    ],
    Honda: [['Amaze', 'sedan'], ['City', 'sedan'], ['Elevate', 'suv']],
    Kia: [['Sonet', 'suv'], ['Seltos', 'suv'], ['Carens', 'muv']],
}

export const BRANDS = Object.entries(RAW).map(([name, models]) => {
    const id = slug(name)
    return {
        id,
        name,
        models: models.map(([modelName, category]) => ({
            id: `${id}-${slug(modelName)}`,
            brandId: id,
            name: modelName,
            label: `${name} ${modelName}`,
            category,
            categoryLabel: byId[category].label,
            multiplier: byId[category].multiplier,
        })),
    }
})

export const findBrand = (brandId) => BRANDS.find((b) => b.id === brandId)
export const findModel = (modelId) => BRANDS.flatMap((b) => b.models).find((m) => m.id === modelId)

// Returns the model only if it belongs to the given brand, else null.
export const resolveVehicle = (brandId, modelId) => {
    const m = findModel(modelId)
    return m && m.brandId === brandId ? m : null
}

export async function resolveCatalogVehicle(brandId, modelId) {
    const brand = await Brand.findOne({ brandId: String(brandId).trim().toUpperCase() })
        .select('brandId brandName models')
        .lean()
    const model = brand?.models.find((item) => item.modelId === String(modelId).trim().toUpperCase())

    if (!brand || !model) return resolveVehicle(brandId, modelId)

    const category = byId[model.categoryId.toLowerCase()]
    if (!category) return null

    return {
        id: `${brand.brandId.toLowerCase()}-${model.modelId.toLowerCase()}`,
        brandId: brand.brandId,
        modelId: model.modelId,
        label: `${brand.brandName} ${model.modelName}`,
        category: category.id,
        categoryLabel: category.label,
        multiplier: category.multiplier,
    }
}