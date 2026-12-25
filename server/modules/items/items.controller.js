import {
  fetchItems,
  fetchAllItemsAdmin,
  createItemInDb,
  updateItemInDb,
  deleteItemInDb,
} from './items.service.js'
import { validateCreateItem, validateUpdateItem } from './items.validation.js'
import { AppError } from '../../middleware/errorHandler.js'

export async function getItemsController(req, res) {
  const { type, includeInactive } = req.query
  const items = await fetchItems({ type, includeInactive })
  res.json(items)
}

export async function getAllItemsAdminController(_req, res) {
  const items = await fetchAllItemsAdmin()
  res.json(items)
}

export async function createItemController(req, res) {
  const errors = validateCreateItem(req.body)
  if (errors.length > 0) {
    throw new AppError(errors.join(', '), 400)
  }

  const createdItem = await createItemInDb(req.body)
  res.status(201).json(createdItem)
}

export async function updateItemController(req, res) {
  const errors = validateUpdateItem(req.body)
  if (errors.length > 0) {
    throw new AppError(errors.join(', '), 400)
  }

  const updatedItem = await updateItemInDb(req.params.id, req.body)
  if (!updatedItem) {
    throw new AppError('Item not found', 404)
  }
  res.json(updatedItem)
}

export async function deleteItemController(req, res) {
  const success = await deleteItemInDb(req.params.id)
  if (!success) {
    throw new AppError('Item not found', 404)
  }
  res.json({ success: true })
}
