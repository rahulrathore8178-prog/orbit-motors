import { Router } from 'express'
import { pipeline } from 'node:stream/promises'
import { drive } from '../portals/rider/services/storage/googleDriveProvider.js'

const router = Router()

router.get('/:fileId', async (req, res) => {
    const { fileId } = req.params
    try {
        const { data: meta } = await drive.files.get({ fileId, fields: 'mimeType,appProperties,trashed' })
        if (meta.trashed || meta.appProperties?.app !== 'orbit-motors') return res.sendStatus(404)
        const { data } = await drive.files.get({ fileId, alt: 'media' }, { responseType: 'stream' })
        res.set({
            'Content-Type': meta.mimeType,
            'Cache-Control': 'public, max-age=31536000, immutable',
            'Cross-Origin-Resource-Policy': 'cross-origin',
        })
        await pipeline(data, res)
    } catch (err) {
        console.error('Media fetch failed:', err.message)
        if (!res.headersSent) res.sendStatus(404)
    }
})

export default router