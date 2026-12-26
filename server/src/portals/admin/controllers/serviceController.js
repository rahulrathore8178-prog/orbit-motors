import { z } from 'zod'
import { Service, PAUSE_REASONS } from '../../../shared/models/Service.js'
import { asyncHandler, HttpError } from '../../../shared/utils/http.js'

const view = ({ _id, __v, createdAt, updatedAt, ...rest }) => rest
const lines = (max) => z.array(z.string().trim().min(1).max(max)).max(20)

const fields = z
    .object({
        name: z.string().trim().min(2).max(60),
        category: z.string().trim().max(30),
        price: z.number().int().min(1).max(100000),
        prices: z.record(z.string(), z.number().int().min(1).max(100000))
            .refine((p) => Object.keys(p).length, 'Set a price for at least one category'),
        duration: z.number().int().min(5).max(480),
        blurb: z.string().trim().max(120),
        icon: z.string().trim().max(30),
        image: z.string().trim().max(500).refine((v) => !v || v.startsWith('https://'), 'Use an https link'),
        doorstepFee: z.object({ enabled: z.boolean(), amount: z.number().int().min(0).max(10000) }),
        sortOrder: z.number().int().min(0).max(1000),
        popular: z.boolean(),
        active: z.boolean(),
        pausedReason: z.enum(Object.keys(PAUSE_REASONS)).nullable(),
        includes: lines(120),
        riderInstructions: lines(160),
    })
    .partial()
    .strict()

const createSchema = fields.required({ name: true, prices: true, duration: true })
const withFromPrice = (data) => (data.prices ? { ...data, price: Math.min(...Object.values(data.prices)) } : data)

async function uniqueKey(name) {
    const base = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'service'
    let key = base
    for (let n = 2; await Service.exists({ key }); n++) key = `${base}-${n}`
    return key
}

export const listServices = asyncHandler(async (_req, res) => {
    const services = await Service.find().sort({ sortOrder: 1, price: 1 }).lean()
    res.json(services.map(view))
})

export const addService = asyncHandler(async (req, res) => {
    const data = withFromPrice(createSchema.parse(req.body))
    const service = await Service.create({ ...data, key: await uniqueKey(data.name) })
    res.status(201).json(view(service.toObject()))
})

export const updateService = asyncHandler(async (req, res) => {
    const patch = withFromPrice(fields.parse(req.body))
    if (!Object.keys(patch).length) throw new HttpError(400, 'Nothing to update')
    const service = await Service.findOneAndUpdate({ key: req.params.key }, { $set: patch }, { returnDocument: 'after' }).lean()
    if (!service) throw new HttpError(404, 'Service not found')
    res.json(view(service))
})

export const removeService = asyncHandler(async (req, res) => {
    const { deletedCount } = await Service.deleteOne({ key: req.params.key })
    if (!deletedCount) throw new HttpError(404, 'Service not found')
    res.json({ ok: true })
})