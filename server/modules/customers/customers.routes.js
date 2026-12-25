import { Router } from 'express'
import {
  checkCustomerController,
  verifyOtpController,
  getCustomerProfileController,
  updateCustomerProfileController,
  getCustomerOrdersController,
} from './customers.controller.js'
import { asyncHandler } from '../../middleware/errorHandler.js'

const router = Router()

router.post('/check', asyncHandler(checkCustomerController))
router.post('/verify-otp', asyncHandler(verifyOtpController))
router.get('/profile/:mobileNo', asyncHandler(getCustomerProfileController))
router.put('/:id', asyncHandler(updateCustomerProfileController))
router.patch('/:id', asyncHandler(updateCustomerProfileController))
router.get('/:mobileNo/orders', asyncHandler(getCustomerOrdersController))

export default router
