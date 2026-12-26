import { Router } from 'express'
import { addCar, addCategory, listCars, listCategories, moveCars, removeCar, removeCategory, updateCar, updateCategory } from '../controllers/carController.js'

const router = Router()

router.get('/categories', listCategories)
router.post('/categories', addCategory)
router.patch('/categories/:key', updateCategory)
router.delete('/categories/:key', removeCategory)

router.get('/cars', listCars)
router.post('/cars', addCar)
router.post('/cars/move', moveCars)
router.patch('/cars/:id', updateCar)
router.delete('/cars/:id', removeCar)

export default router