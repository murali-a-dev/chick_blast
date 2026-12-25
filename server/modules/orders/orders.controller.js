import {
  createOrderInDb,
  fetchActiveOrders,
  fetchOrders,
  fetchOrderById,
  updateOrderStatusInDb,
  deliverOrderInDb,
} from './orders.service.js'
import {
  validateCreateOrder,
  validateOrderStatusUpdate,
  validateDeliverOrder,
} from './orders.validation.js'
import { AppError } from '../../middleware/errorHandler.js'

export async function createOrderController(req, res) {
  const errors = validateCreateOrder(req.body)
  if (errors.length > 0) {
    throw new AppError(errors.join(', '), 400)
  }

  const order = await createOrderInDb(req.body)
  res.status(201).json(order)
}

export async function getActiveOrdersController(_req, res) {
  const orders = await fetchActiveOrders()
  res.json(orders)
}

export async function getOrdersController(req, res) {
  const { fromDate, toDate, status } = req.query
  const orders = await fetchOrders({ fromDate, toDate, status })
  res.json(orders)
}

export async function getOrderByIdController(req, res) {
  const order = await fetchOrderById(req.params.id)
  if (!order) throw new AppError('Order not found', 404)
  res.json(order)
}

export async function updateOrderStatusController(req, res) {
  const errors = validateOrderStatusUpdate(req.body)
  if (errors.length > 0) {
    throw new AppError(errors.join(', '), 400)
  }

  try {
    const order = await updateOrderStatusInDb(req.params.id, req.body.status)
    res.json(order)
  } catch (err) {
    throw new AppError(err.message, 400)
  }
}

export async function deliverOrderController(req, res) {
  const errors = validateDeliverOrder(req.body)
  if (errors.length > 0) {
    throw new AppError(errors.join(', '), 400)
  }

  try {
    const order = await deliverOrderInDb(req.params.id, req.body.payment)
    res.json(order)
  } catch (err) {
    throw new AppError(err.message, 400)
  }
}
