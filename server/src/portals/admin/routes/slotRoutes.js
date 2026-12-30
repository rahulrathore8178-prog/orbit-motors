import { Router } from 'express'
import { z } from 'zod'
import { CITIES } from '../../../config/index.js'
import { asyncHandler } from '../../../shared/utils/http.js'
import { withLock } from '../../../shared/utils/lock.js'
import {
    addSlot,
    copySlotRules,
    getSlotTable,
    removeSlot,
    resetSlotRules,
    saveSlotRule,
} from '../../../shared/services/slots.js'

const router = Router()

const city = z.enum(CITIES)
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/)
const date = z.union([z.literal(''), isoDate]).default('') // '' = daily default
const minutes = z.number().int().min(0).max(1440).multipleOf(5)

const target = z.object({ city, date })
const ruleBody = z.object({
    city,
    date,
    slotKey: z.string().min(1),
    capacity: z.number().int().min(0).max(50).optional(),
    paused: z.boolean().optional(),
}).strict()
const slotBody = z.object({ start: minutes, end: minutes }).strict()
const copyBody = z.object({
    city,
    date,
    toCities: z.array(city).max(CITIES.length).default([]),
    toDates: z.array(isoDate).max(31).default([]),
}).strict()

const sendTable = async (res, { city, date }) =>
    res.json({ city, date, slots: await getSlotTable(city, date) })

router.get('/', asyncHandler(async (req, res) => sendTable(res, target.parse(req.query))))

router.put('/rule', asyncHandler(async (req, res) => {
    const input = ruleBody.parse(req.body)
    await withLock('slots', () => saveSlotRule(input))
    await sendTable(res, input)
}))

router.delete('/rules', asyncHandler(async (req, res) => {
    const input = target.parse(req.query)
    await resetSlotRules(input.city, input.date)
    await sendTable(res, input)
}))

router.post('/copy', asyncHandler(async (req, res) => {
    const input = copyBody.parse(req.body)
    await withLock('slots', () => copySlotRules(input))
    await sendTable(res, input)
}))

router.post('/', asyncHandler(async (req, res) => {
    const { start, end } = slotBody.parse(req.body)
    await withLock('slots', () => addSlot(start, end))
    res.status(201).json({ ok: true })
}))

router.delete('/:key', asyncHandler(async (req, res) => {
    await withLock('slots', () => removeSlot(req.params.key))
    res.json({ ok: true })
}))

export default router