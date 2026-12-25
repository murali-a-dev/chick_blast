import {
  fetchItemOrderCounts,
  fetchOrderGrowth,
  fetchDashboardStats,
  fetchDashboardSummary,
} from './dashboard.service.js'
import { validateDashboardParams } from './dashboard.validation.js'
import { AppError } from '../../middleware/errorHandler.js'

export async function getDashboardStatsController(req, res) {
  const { date, fromDate, toDate } = req.query
  const stats = await fetchDashboardStats({ date, fromDate, toDate })
  res.json(stats)
}

export async function getItemCountsController(req, res) {
  const { date, fromDate, toDate } = req.query
  const data = await fetchItemOrderCounts({ date, fromDate, toDate })
  res.json(data)
}

export async function getOrderGrowthController(req, res) {
  const errors = validateDashboardParams(req.query)
  if (errors.length > 0) {
    throw new AppError(errors.join(', '), 400)
  }

  const { month, year } = req.query
  const data = await fetchOrderGrowth(
    month ? Number(month) : undefined,
    year ? Number(year) : undefined
  )
  res.json(data)
}

export async function getDashboardSummaryController(req, res) {
  const errors = validateDashboardParams(req.query)
  if (errors.length > 0) {
    throw new AppError(errors.join(', '), 400)
  }

  const { date, fromDate, toDate, month, year } = req.query
  const data = await fetchDashboardSummary({
    fromDate: fromDate || date,
    toDate: toDate || date,
    month: month ? Number(month) : undefined,
    year: year ? Number(year) : undefined,
  })
  res.json(data)
}
