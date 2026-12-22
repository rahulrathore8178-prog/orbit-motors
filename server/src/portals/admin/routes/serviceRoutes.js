import { Router } from 'express'
import { addService, listServices, removeService, updateService } from '../controllers/serviceController.js'

const router = Router()

router.get('/', listServices)
router.post('/', addService)
router.patch('/:key', updateService)
router.delete('/:key', removeService)

export default router