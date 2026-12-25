import { Router } from 'express'
import {
  getItemCountsController,
  getOrderGrowthController,
  getDashboardStatsController,
  getDashboardSummaryController,
} from './dashboard.controller.js'
import { asyncHandler } from '../../middleware/errorHandler.js'
import { requireAdminAuth } from '../../middleware/auth.js'

const router = Router()

router.use(requireAdminAuth)

router.get('/summary', asyncHandler(getDashboardSummaryController))
router.get('/stats', asyncHandler(getDashboardStatsController))
router.get('/item-counts', asyncHandler(getItemCountsController))
router.get('/order-growth', asyncHandler(getOrderGrowthController))

export default router
