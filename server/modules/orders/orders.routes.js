import { Router } from 'express'
import {
  createOrderController,
  getActiveOrdersController,
  getOrdersController,
  getOrderByIdController,
  updateOrderStatusController,
  deliverOrderController,
} from './orders.controller.js'
import { asyncHandler } from '../../middleware/errorHandler.js'
import { requireAdminAuth } from '../../middleware/auth.js'

const router = Router()

router.post('/', asyncHandler(createOrderController))
router.get('/refresh', requireAdminAuth, asyncHandler(getActiveOrdersController))
router.get('/', requireAdminAuth, asyncHandler(getOrdersController))
router.get('/:id', asyncHandler(getOrderByIdController))
router.patch('/:id/status', requireAdminAuth, asyncHandler(updateOrderStatusController))
router.patch('/:id/deliver', requireAdminAuth, asyncHandler(deliverOrderController))

export default router
