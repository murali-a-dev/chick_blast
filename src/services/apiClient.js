const BASE = import.meta.env.VITE_API_URL
  ? `${import.meta.env.VITE_API_URL.replace(/\/$/, '')}/api`
  : '/api'

let activeRequests = 0
const listeners = new Set()

export const apiLoadingEmitter = {
  subscribe(fn) {
    listeners.add(fn)
    fn(activeRequests)
    return () => listeners.delete(fn)
  },
  emit() {
    listeners.forEach((fn) => fn(activeRequests))
  },
}

function startRequest() {
  activeRequests++
  apiLoadingEmitter.emit()
}

function endRequest() {
  activeRequests = Math.max(0, activeRequests - 1)
  apiLoadingEmitter.emit()
}

export function getAdminToken() {
  return sessionStorage.getItem('cb_admin_token') || ''
}

export function setAdminToken(token) {
  if (token) {
    sessionStorage.setItem('cb_admin_token', token)
  } else {
    sessionStorage.removeItem('cb_admin_token')
  }
}

export async function request(url, options = {}) {
  const { silent = false, headers = {}, ...fetchOptions } = options
  const adminToken = getAdminToken()

  if (!silent) startRequest()
  try {
    const res = await fetch(`${BASE}${url}`, {
      headers: {
        'Content-Type': 'application/json',
        ...(adminToken ? { Authorization: `Bearer ${adminToken}` } : {}),
        ...headers,
      },
      ...fetchOptions,
    })

    const data = await res.json().catch(() => ({}))

    if (!res.ok) {
      if (res.status === 401 && adminToken) {
        setAdminToken('')
      }
      throw new Error(data.error || data.message || 'Request failed')
    }

    return data
  } finally {
    if (!silent) endRequest()
  }
}

export async function uploadFormData(url, formData) {
  const adminToken = getAdminToken()
  startRequest()
  try {
    const res = await fetch(`${BASE}${url}`, {
      method: 'POST',
      headers: adminToken ? { Authorization: `Bearer ${adminToken}` } : {},
      body: formData,
    })

    const data = await res.json().catch(() => ({}))
    if (!res.ok) {
      if (res.status === 401 && adminToken) {
        setAdminToken('')
      }
      throw new Error(data.error || data.message || 'Upload failed')
    }
    return data
  } finally {
    endRequest()
  }
}
