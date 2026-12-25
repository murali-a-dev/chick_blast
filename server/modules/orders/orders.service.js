import { getDb, FieldValue } from '../../config/firebase.js'
import {
  ORDER_STATUSES,
  ACTIVE_STATUSES,
  STATUS_TRANSITIONS,
  GST_RATE,
  CACHE_TTL,
} from '../../constants/index.js'
import { MemoryCache } from '../../utils/cache.js'
import { getTodayDate, serializeDoc } from '../../utils/firestore.js'
import { getAllItemsMap } from '../items/items.service.js'
import { getCouponByCodeFromDb, calculateCouponDiscount } from '../coupons/coupons.service.js'
import { appendOrderToMemoryCustomer } from '../customers/customers.service.js'
import { invalidateDashboardCache } from '../dashboard/dashboard.service.js'

const ordersCache = new MemoryCache(CACHE_TTL.ACTIVE_ORDERS_MS)
const CACHE_KEY_ACTIVE = 'orders:active'
const CACHE_KEY_PACKED = 'orders:packed'

// In-memory fallback stores for development mode
const memoryOrders = []
const memoryOrderCounters = {}

export function canTransition(from, to) {
  return STATUS_TRANSITIONS[from]?.includes(to) ?? false
}

export function invalidateOrdersCache() {
  ordersCache.delete(CACHE_KEY_ACTIVE)
  ordersCache.delete(CACHE_KEY_PACKED)
}

function serializeOrder(doc) {
  const base = serializeDoc(doc)
  delete base.mode
  delete base.orderType
  delete base.tableNo
  delete base.deliveryAddress
  return {
    ...base,
    customerName: base.customerName || base.customerDetails?.name || '',
    customerMobile: base.customerMobile || base.customerDetails?.mobile || '',
    customerDid: base.customerDid || base.customerDetails?.customerDid || '',
  }
}

export async function getNextOrderNo(db, orderDate) {
  if (!db) {
    memoryOrderCounters[orderDate] = (memoryOrderCounters[orderDate] || 0) + 1
    return memoryOrderCounters[orderDate]
  }

  const counterRef = db.collection('orderCounters').doc(orderDate)

  return db.runTransaction(async (transaction) => {
    const counterDoc = await transaction.get(counterRef)
    const orderNo = counterDoc.exists ? (counterDoc.data().lastOrderNo || 0) + 1 : 1
    transaction.set(counterRef, { lastOrderNo: orderNo }, { merge: true })
    return orderNo
  })
}

export async function createOrderInDb(orderData) {
  const db = getDb()
  const orderDate = getTodayDate()
  const isoNow = new Date().toISOString()

  const cName = (orderData.customerName || orderData.customerDetails?.name || '').trim()
  const cMobile = String(orderData.customerMobile || orderData.customerDetails?.mobile || '').replace(/\D/g, '')
  const cDid = orderData.customerDid || orderData.customerDetails?.customerDid || ''
  const discountCode = (orderData.discountCode || '').toUpperCase().trim()

  // Run counter increment, cached catalog lookup, and cached coupon lookup in parallel
  const [orderNo, catalogMap, coupon] = await Promise.all([
    getNextOrderNo(db, orderDate),
    getAllItemsMap().catch(() => new Map()),
    discountCode ? getCouponByCodeFromDb(discountCode) : Promise.resolve(null),
  ])

  const customId = `ord-${orderDate.replace(/-/g, '')}-${orderNo}`

  let itemTotal = 0
  const verifiedItems = (orderData.items || []).map((clientItem) => {
    const itemId = clientItem.itemId || clientItem.id
    const catalogItem = catalogMap.get(itemId)
    const qty = Math.max(1, parseInt(clientItem.quantity, 10) || 1)
    const canonicalPrice = catalogItem ? Number(catalogItem.price) : Number(clientItem.price || 0)
    const name = catalogItem?.name || clientItem.name || 'Item'
    const type = catalogItem?.type || clientItem.type || 'item'
    const label = catalogItem?.label || clientItem.label || 'Non-Veg'
    const imageUrl = catalogItem?.imageUrl || clientItem.imageUrl || ''

    let components = clientItem.components || []
    if (type === 'combo' && catalogItem?.comboItemIds?.length) {
      components = catalogItem.comboItemIds
        .map((cId) => catalogMap.get(cId)?.name)
        .filter(Boolean)
    }

    itemTotal += canonicalPrice * qty

    return {
      itemId,
      name,
      price: canonicalPrice,
      quantity: qty,
      type,
      label,
      imageUrl,
      components,
    }
  })

  const taxAmount = Math.round(itemTotal * GST_RATE * 100) / 100
  const deliveryFee = 0

  let discountAmount = 0
  if (coupon) {
    const { valid, discountAmount: calcDiscount } = calculateCouponDiscount(coupon, itemTotal)
    if (valid) {
      discountAmount = calcDiscount
    }
  }

  const grandTotal = Math.max(0, Math.round((itemTotal + taxAmount + deliveryFee - discountAmount) * 100) / 100)

  const orderResponse = {
    id: customId,
    orderNo,
    orderDate,
    customerName: cName,
    customerMobile: cMobile,
    customerDid: cDid,
    items: verifiedItems,
    itemTotal,
    taxAmount,
    deliveryFee,
    discountCode,
    discountAmount,
    totalAmount: grandTotal,
    status: ORDER_STATUSES.NEW,
    payment: null,
    createdAt: isoNow,
    updatedAt: isoNow,
  }

  if (!db) {
    memoryOrders.unshift(orderResponse)
    appendOrderToMemoryCustomer(cDid || cMobile, orderResponse)
    invalidateOrdersCache()
    invalidateDashboardCache()
    return orderResponse
  }

  const serverNow = FieldValue?.serverTimestamp ? FieldValue.serverTimestamp() : new Date()
  const firestorePayload = { ...orderResponse }
  delete firestorePayload.id

  await db.collection('orders').doc(customId).set({
    ...firestorePayload,
    createdAt: serverNow,
    updatedAt: serverNow,
  })

  invalidateOrdersCache()
  invalidateDashboardCache()

  return orderResponse
}

export async function fetchActiveOrders() {
  const cached = ordersCache.get(CACHE_KEY_ACTIVE)
  if (cached) return cached

  const db = getDb()

  if (!db) {
    const list = memoryOrders
      .filter((o) => ACTIVE_STATUSES.includes(o.status))
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    return ordersCache.set(CACHE_KEY_ACTIVE, list)
  }

  const snapshot = await db
    .collection('orders')
    .where('status', 'in', ACTIVE_STATUSES)
    .get()

  const orders = snapshot.docs
    .map(serializeOrder)
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))

  return ordersCache.set(CACHE_KEY_ACTIVE, orders)
}

export async function fetchOrders({ fromDate, toDate, status } = {}) {
  const db = getDb()

  if (!db) {
    let result = [...memoryOrders]
    if (fromDate) result = result.filter((o) => o.orderDate >= fromDate)
    if (toDate) result = result.filter((o) => o.orderDate <= toDate)
    if (status) result = result.filter((o) => o.status === status)
    return result.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
  }

  let query = db.collection('orders')
  if (fromDate) query = query.where('orderDate', '>=', fromDate)
  if (toDate) query = query.where('orderDate', '<=', toDate)
  if (status) query = query.where('status', '==', status)

  const snapshot = await query.get()
  return snapshot.docs
    .map(serializeOrder)
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
}

export async function fetchOrderById(id) {
  const db = getDb()

  if (!db) {
    return memoryOrders.find((o) => o.id === id) || null
  }

  const doc = await db.collection('orders').doc(id).get()
  if (!doc.exists) return null
  return serializeOrder(doc)
}

export async function updateOrderStatusInDb(id, newStatus) {
  const db = getDb()

  if (!db) {
    const order = memoryOrders.find((o) => o.id === id)
    if (!order) throw new Error('Order not found')
    if (!canTransition(order.status, newStatus)) {
      throw new Error(`Cannot transition from ${order.status} to ${newStatus}`)
    }
    order.status = newStatus
    order.updatedAt = new Date().toISOString()
    invalidateOrdersCache()
    invalidateDashboardCache()
    return order
  }

  const docRef = db.collection('orders').doc(id)
  const doc = await docRef.get()
  if (!doc.exists) throw new Error('Order not found')

  const currentData = serializeOrder(doc)
  if (!canTransition(currentData.status, newStatus)) {
    throw new Error(`Cannot transition from ${currentData.status} to ${newStatus}`)
  }

  const isoNow = new Date().toISOString()
  await docRef.update({
    status: newStatus,
    updatedAt: FieldValue?.serverTimestamp ? FieldValue.serverTimestamp() : new Date(),
  })

  invalidateOrdersCache()
  invalidateDashboardCache()

  return {
    ...currentData,
    status: newStatus,
    updatedAt: isoNow,
  }
}

export async function deliverOrderInDb(id, payment) {
  const db = getDb()

  if (!db) {
    const order = memoryOrders.find((o) => o.id === id)
    if (!order) throw new Error('Order not found')
    if (order.status !== ORDER_STATUSES.PACKED) {
      throw new Error('Order must be packed before delivery')
    }
    order.status = ORDER_STATUSES.DELIVERED
    order.payment = payment
    order.updatedAt = new Date().toISOString()
    invalidateOrdersCache()
    invalidateDashboardCache()
    return order
  }

  const docRef = db.collection('orders').doc(id)
  const doc = await docRef.get()
  if (!doc.exists) throw new Error('Order not found')

  const currentData = serializeOrder(doc)
  if (currentData.status !== ORDER_STATUSES.PACKED) {
    throw new Error('Order must be packed before delivery')
  }

  const isoNow = new Date().toISOString()
  await docRef.update({
    status: ORDER_STATUSES.DELIVERED,
    payment,
    updatedAt: FieldValue?.serverTimestamp ? FieldValue.serverTimestamp() : new Date(),
  })

  invalidateOrdersCache()
  invalidateDashboardCache()

  return {
    ...currentData,
    status: ORDER_STATUSES.DELIVERED,
    payment,
    updatedAt: isoNow,
  }
}

export async function getPackedOrdersFromDb() {
  const cached = ordersCache.get(CACHE_KEY_PACKED)
  if (cached) return cached

  const db = getDb()

  if (!db) {
    const list = memoryOrders
      .filter((o) => (o.status || '').toLowerCase() === ORDER_STATUSES.PACKED)
      .sort((a, b) => new Date(b.updatedAt || b.createdAt) - new Date(a.updatedAt || a.createdAt))
    return ordersCache.set(CACHE_KEY_PACKED, list, CACHE_TTL.PACKED_ORDERS_MS)
  }

  const snapshot = await db
    .collection('orders')
    .where('status', '==', ORDER_STATUSES.PACKED)
    .get()

  const list = snapshot.docs
    .map(serializeOrder)
    .sort((a, b) => new Date(b.updatedAt || b.createdAt) - new Date(a.updatedAt || a.createdAt))

  return ordersCache.set(CACHE_KEY_PACKED, list, CACHE_TTL.PACKED_ORDERS_MS)
}
