import { Router } from 'express'
import {
  getItemsController,
  getAllItemsAdminController,
  createItemController,
  updateItemController,
  deleteItemController,
} from './items.controller.js'
import { asyncHandler } from '../../middleware/errorHandler.js'
import { requireAdminAuth } from '../../middleware/auth.js'

const router = Router()

router.get('/', asyncHandler(getItemsController))
router.get('/all', requireAdminAuth, asyncHandler(getAllItemsAdminController))
router.post('/', requireAdminAuth, asyncHandler(createItemController))
router.put('/:id', requireAdminAuth, asyncHandler(updateItemController))
router.delete('/:id', requireAdminAuth, asyncHandler(deleteItemController))

export default router
