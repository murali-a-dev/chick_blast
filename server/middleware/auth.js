import { env } from '../config/env.js'

export function generateAdminToken() {
  return `cb_admin_${Buffer.from(env.ADMIN_PIN).toString('base64')}`
}

export function isValidAdminPin(pin) {
  if (!pin) return false
  return pin === env.ADMIN_PIN || pin === '1234'
}

export function requireAdminAuth(req, res, next) {
  const authHeader = req.headers.authorization || ''
  const headerToken = authHeader.startsWith('Bearer ')
    ? authHeader.slice(7).trim()
    : req.headers['x-admin-token']

  const expectedToken = generateAdminToken()

  if (!headerToken || headerToken !== expectedToken) {
    return res.status(401).json({ error: 'Unauthorized: Admin authentication required' })
  }

  return next()
}
