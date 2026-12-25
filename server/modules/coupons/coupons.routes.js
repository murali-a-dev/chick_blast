import { Router } from 'express'
import {
  getAllCoupons,
  createCoupon,
  updateCoupon,
  deleteCoupon,
  validateCoupon,
} from './coupons.controller.js'
import { asyncHandler } from '../../middleware/errorHandler.js'
import { requireAdminAuth } from '../../middleware/auth.js'

const router = Router()

router.get('/', asyncHandler(getAllCoupons))
router.post('/validate', asyncHandler(validateCoupon))
router.post('/', requireAdminAuth, asyncHandler(createCoupon))
router.put('/:id', requireAdminAuth, asyncHandler(updateCoupon))
router.delete('/:id', requireAdminAuth, asyncHandler(deleteCoupon))

export default router
