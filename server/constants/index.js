export const ORDER_STATUSES = {
  NEW: 'new',
  PREPARING: 'preparing',
  PACKED: 'packed',
  DELIVERED: 'delivered',
  CANCELLED: 'cancelled',
}

export const ACTIVE_STATUSES = [
  ORDER_STATUSES.NEW,
  ORDER_STATUSES.PREPARING,
  ORDER_STATUSES.PACKED,
]

export const STATUS_TRANSITIONS = {
  [ORDER_STATUSES.NEW]: [ORDER_STATUSES.PREPARING, ORDER_STATUSES.CANCELLED],
  [ORDER_STATUSES.PREPARING]: [ORDER_STATUSES.PACKED, ORDER_STATUSES.CANCELLED],
  [ORDER_STATUSES.PACKED]: [ORDER_STATUSES.DELIVERED, ORDER_STATUSES.CANCELLED],
}

export const GST_RATE = 0.05

export const CACHE_TTL = {
  ITEMS_MS: 60 * 1000,          // 1 minute (invalidated on writes)
  COUPONS_MS: 60 * 1000,        // 1 minute (invalidated on writes)
  ACTIVE_ORDERS_MS: 3 * 1000,   // 3 seconds (invalidated on writes)
  PACKED_ORDERS_MS: 3 * 1000,   // 3 seconds (invalidated on writes)
  DASHBOARD_MS: 30 * 1000,      // 30 seconds (invalidated on order writes)
  CUSTOMERS_MS: 15 * 1000,      // 15 seconds (invalidated on customer writes)
}

export const DEMO_OTP = '1234'
