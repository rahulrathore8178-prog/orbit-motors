import { Router } from 'express'
import { Notification } from '../models/Notification.js'
import { asyncHandler } from '../utils/http.js'

export function notificationRoutes(scope, wrap = (data) => data) {
    const router = Router()
    router.get('/', asyncHandler(async (req, res) => {
        const [items, unread] = await Promise.all([
            Notification.find(scope(req)).sort({ createdAt: -1 }).limit(30).lean(),
            Notification.countDocuments({ ...scope(req), readAt: null }),
        ])
        res.json(wrap({ items, unread }))
    }))
    router.post('/:id/read', asyncHandler(async (req, res) => {
        await Notification.updateOne({ ...scope(req), _id: req.params.id }, { readAt: new Date() })
        res.json(wrap({}))
    }))
    return router
}