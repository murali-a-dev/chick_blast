import { request, uploadFormData } from './apiClient'

export { apiLoadingEmitter, getAdminToken, setAdminToken } from './apiClient'

export const itemsApi = {
  getAll: (params = {}) => {
    const query = new URLSearchParams(params).toString()
    return request(`/items${query ? `?${query}` : ''}`)
  },
  getAllAdmin: () => request('/items/all'),
  create: (data) => request('/items', { method: 'POST', body: JSON.stringify(data) }),
  update: (id, data) => request(`/items/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  delete: (id) => request(`/items/${id}`, { method: 'DELETE' }),
}

export const ordersApi = {
  create: (data) => request('/orders', { method: 'POST', body: JSON.stringify(data) }),
  refresh: (opts = {}) => request('/orders/refresh', { silent: Boolean(opts.silent) }),
  getAll: (params = {}) => {
    const query = new URLSearchParams(params).toString()
    return request(`/orders${query ? `?${query}` : ''}`)
  },
  getById: (id, opts = {}) => request(`/orders/${id}`, { silent: Boolean(opts.silent) }),
  updateStatus: (id, status) =>
    request(`/orders/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status }) }),
  deliver: (id, payment) =>
    request(`/orders/${id}/deliver`, { method: 'PATCH', body: JSON.stringify({ payment }) }),
}

export const customersApi = {
  check: (mobileNo) =>
    request('/customers/check', {
      method: 'POST',
      body: JSON.stringify({ mobileNo }),
    }),
  verifyOtp: ({ mobileNo, otp, name, isNewUser }) =>
    request('/customers/verify-otp', {
      method: 'POST',
      body: JSON.stringify({ mobileNo, otp, name, isNewUser }),
    }),
  getProfile: (mobileNo) => request(`/customers/profile/${mobileNo}`),
  updateProfile: (id, data) =>
    request(`/customers/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }),
  getOrderHistory: (mobileNo) => request(`/customers/${mobileNo}/orders`),
}

export const dashboardApi = {
  summary: ({ fromDate, toDate, month, year } = {}) => {
    const params = new URLSearchParams()
    if (fromDate) params.set('fromDate', fromDate)
    if (toDate) params.set('toDate', toDate)
    if (month) params.set('month', month)
    if (year) params.set('year', year)
    const query = params.toString()
    return request(`/dashboard/summary${query ? `?${query}` : ''}`)
  },
  stats: (dateOrParams) => {
    if (typeof dateOrParams === 'string') {
      const query = dateOrParams ? `?date=${dateOrParams}` : ''
      return request(`/dashboard/stats${query}`)
    }
    const params = new URLSearchParams()
    if (dateOrParams?.date) params.set('date', dateOrParams.date)
    if (dateOrParams?.fromDate) params.set('fromDate', dateOrParams.fromDate)
    if (dateOrParams?.toDate) params.set('toDate', dateOrParams.toDate)
    const query = params.toString()
    return request(`/dashboard/stats${query ? `?${query}` : ''}`)
  },
  itemCounts: (dateOrParams) => {
    if (typeof dateOrParams === 'string') {
      const query = dateOrParams ? `?date=${dateOrParams}` : ''
      return request(`/dashboard/item-counts${query}`)
    }
    const params = new URLSearchParams()
    if (dateOrParams?.date) params.set('date', dateOrParams.date)
    if (dateOrParams?.fromDate) params.set('fromDate', dateOrParams.fromDate)
    if (dateOrParams?.toDate) params.set('toDate', dateOrParams.toDate)
    const query = params.toString()
    return request(`/dashboard/item-counts${query ? `?${query}` : ''}`)
  },
  orderGrowth: (month, year) => {
    const params = new URLSearchParams()
    if (month) params.set('month', month)
    if (year) params.set('year', year)
    const query = params.toString()
    return request(`/dashboard/order-growth${query ? `?${query}` : ''}`)
  },
}

export const adminApi = {
  login: (pin) =>
    request('/admin/auth', {
      method: 'POST',
      body: JSON.stringify({ pin }),
    }),
}

export const couponsApi = {
  getAll: () => request('/coupons').then((res) => res?.data || res || []),
  create: (data) =>
    request('/coupons', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  update: (id, data) =>
    request(`/coupons/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }),
  delete: (id) =>
    request(`/coupons/${id}`, {
      method: 'DELETE',
    }),
  validate: (code, subtotal) =>
    request('/coupons/validate', {
      method: 'POST',
      body: JSON.stringify({ code, subtotal }),
    }),
}

export const readyForPickupApi = {
  getOrders: (opts = {}) =>
    request('/ready_for_pickup', { silent: Boolean(opts.silent) }).then((res) => res?.data || res || []),
}

export async function uploadImage(file) {
  const formData = new FormData()
  formData.append('image', file)
  const data = await uploadFormData('/upload', formData)
  return data.url
}
