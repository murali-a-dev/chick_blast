import { getDb } from '../../config/firebase.js'
import { ORDER_STATUSES, ACTIVE_STATUSES, CACHE_TTL } from '../../constants/index.js'
import { MemoryCache } from '../../utils/cache.js'
import { getTodayDate } from '../../utils/firestore.js'

const dashboardCache = new MemoryCache(CACHE_TTL.DASHBOARD_MS)

export function invalidateDashboardCache() {
  dashboardCache.clear()
}

/**
 * Fetch and cache orders for a date range so stats and item-counts share a single Firestore query.
 */
async function getOrdersInRangeCached(db, fromDate, toDate) {
  const rangeKey = `range:${fromDate}:${toDate}`
  const cached = dashboardCache.get(rangeKey)
  if (cached) return cached

  let query = db.collection('orders')
  if (fromDate === toDate) {
    query = query.where('orderDate', '==', fromDate)
  } else {
    query = query.where('orderDate', '>=', fromDate).where('orderDate', '<=', toDate)
  }

  const snapshot = await query.get()
  const docs = snapshot.docs.map((doc) => doc.data())
  return dashboardCache.set(rangeKey, docs)
}

function computeStatsFromDocs(rangeDocs, activeOrdersCount) {
  let totalRevenue = 0
  let totalOrders = 0
  let deliveredOrdersCount = 0
  let cancelledOrdersCount = 0

  for (const data of rangeDocs) {
    if (data.status === ORDER_STATUSES.CANCELLED) {
      cancelledOrdersCount++
      continue
    }
    totalOrders++
    totalRevenue += Number(data.totalAmount || 0)
    if (data.status === ORDER_STATUSES.DELIVERED) {
      deliveredOrdersCount++
    }
  }

  const averageOrderValue = totalOrders > 0 ? Math.round((totalRevenue / totalOrders) * 100) / 100 : 0

  return {
    totalRevenue: Math.round(totalRevenue * 100) / 100,
    totalOrders,
    averageOrderValue,
    activeOrders: activeOrdersCount,
    activeOrdersCount,
    deliveredOrdersCount,
    cancelledOrdersCount,
  }
}

function computeItemCountsFromDocs(rangeDocs) {
  const counts = {}
  for (const order of rangeDocs) {
    if (order.status === ORDER_STATUSES.CANCELLED) continue
    if (!Array.isArray(order.items)) continue
    for (const item of order.items) {
      counts[item.name] = (counts[item.name] || 0) + (item.quantity || 1)
    }
  }

  return Object.entries(counts)
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count)
}

export async function fetchItemOrderCounts(opts) {
  const db = getDb()
  let fromDate = getTodayDate()
  let toDate = getTodayDate()

  if (typeof opts === 'string' && opts) {
    fromDate = opts
    toDate = opts
  } else if (opts && typeof opts === 'object') {
    if (opts.fromDate) fromDate = opts.fromDate
    if (opts.toDate) toDate = opts.toDate
    if (opts.date && !opts.fromDate && !opts.toDate) {
      fromDate = opts.date
      toDate = opts.date
    }
  }

  const cacheKey = `counts:${fromDate}:${toDate}`
  const cached = dashboardCache.get(cacheKey)
  if (cached) return cached

  if (!db) return []

  const rangeDocs = await getOrdersInRangeCached(db, fromDate, toDate)
  const result = computeItemCountsFromDocs(rangeDocs)
  return dashboardCache.set(cacheKey, result)
}

export async function fetchOrderGrowth(month, year) {
  const db = getDb()
  const targetMonth = month || new Date().getMonth() + 1
  const targetYear = year || new Date().getFullYear()
  const monthStr = String(targetMonth).padStart(2, '0')
  const fromDate = `${targetYear}-${monthStr}-01`
  const lastDay = new Date(targetYear, targetMonth, 0).getDate()
  const toDate = `${targetYear}-${monthStr}-${String(lastDay).padStart(2, '0')}`

  const cacheKey = `growth:${targetYear}:${targetMonth}`
  const cached = dashboardCache.get(cacheKey)
  if (cached) return cached

  if (!db) {
    const result = []
    for (let d = 1; d <= lastDay; d++) {
      const dateStr = `${targetYear}-${monthStr}-${String(d).padStart(2, '0')}`
      result.push({ date: dateStr, count: 0 })
    }
    return result
  }

  const snapshot = await db
    .collection('orders')
    .where('orderDate', '>=', fromDate)
    .where('orderDate', '<=', toDate)
    .get()

  const dayCounts = {}
  snapshot.docs.forEach((doc) => {
    const order = doc.data()
    if (order.status === ORDER_STATUSES.CANCELLED) return
    const day = order.orderDate
    dayCounts[day] = (dayCounts[day] || 0) + 1
  })

  const result = []
  for (let d = 1; d <= lastDay; d++) {
    const dateStr = `${targetYear}-${monthStr}-${String(d).padStart(2, '0')}`
    result.push({ date: dateStr, count: dayCounts[dateStr] || 0 })
  }

  return dashboardCache.set(cacheKey, result)
}

export async function fetchDashboardStats(opts = {}) {
  const db = getDb()
  const today = getTodayDate()
  const fromDate = opts.fromDate || opts.date || today
  const toDate = opts.toDate || opts.date || today

  const cacheKey = `stats:${fromDate}:${toDate}`
  const cached = dashboardCache.get(cacheKey)
  if (cached) return cached

  if (!db) {
    const result = {
      totalRevenue: 0,
      totalOrders: 0,
      averageOrderValue: 0,
      activeOrders: 0,
      activeOrdersCount: 0,
      deliveredOrdersCount: 0,
      cancelledOrdersCount: 0,
    }
    return dashboardCache.set(cacheKey, result)
  }

  const [rangeDocs, activeSnapshot] = await Promise.all([
    getOrdersInRangeCached(db, fromDate, toDate),
    db.collection('orders').where('status', 'in', ACTIVE_STATUSES).get(),
  ])

  const result = computeStatsFromDocs(rangeDocs, activeSnapshot.size)
  return dashboardCache.set(cacheKey, result)
}

/**
 * Combined dashboard summary endpoint: returns stats, itemCounts, and orderGrowth in one round-trip.
 */
export async function fetchDashboardSummary({ fromDate, toDate, month, year } = {}) {
  const db = getDb()
  const today = getTodayDate()
  const start = fromDate || today
  const end = toDate || today

  if (!db) {
    const [stats, itemCounts, orderGrowth] = await Promise.all([
      fetchDashboardStats({ fromDate: start, toDate: end }),
      fetchItemOrderCounts({ fromDate: start, toDate: end }),
      fetchOrderGrowth(month, year),
    ])
    return { stats, itemCounts, orderGrowth }
  }

  const [rangeDocs, activeSnapshot, orderGrowth] = await Promise.all([
    getOrdersInRangeCached(db, start, end),
    db.collection('orders').where('status', 'in', ACTIVE_STATUSES).get(),
    fetchOrderGrowth(month, year),
  ])

  const stats = computeStatsFromDocs(rangeDocs, activeSnapshot.size)
  const itemCounts = computeItemCountsFromDocs(rangeDocs)

  return { stats, itemCounts, orderGrowth }
}
