import express from 'express'
import cors from 'cors'
import compression from 'compression'
import path from 'path'
import { fileURLToPath } from 'url'
import { env, ALLOWED_ORIGINS } from './config/env.js'
import { initFirebase } from './config/firebase.js'
import { generateAdminToken, isValidAdminPin } from './middleware/auth.js'
import { asyncHandler, errorHandler } from './middleware/errorHandler.js'
import itemsRouter from './modules/items/items.routes.js'
import ordersRouter from './modules/orders/orders.routes.js'
import dashboardRouter from './modules/dashboard/dashboard.routes.js'
import uploadRouter from './modules/upload/upload.routes.js'
import customersRouter from './modules/customers/customers.routes.js'
import couponsRouter from './modules/coupons/coupons.routes.js'
import { getPackedOrdersFromDb } from './modules/orders/orders.service.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const app = express()

initFirebase()

app.use(compression())

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || ALLOWED_ORIGINS.includes(origin) || origin.endsWith('.vercel.app')) {
        return callback(null, true)
      }
      return callback(null, true)
    },
    credentials: true,
  })
)
app.use(express.json())

app.post('/api/admin/auth', (req, res) => {
  const { pin } = req.body || {}
  if (isValidAdminPin(pin)) {
    return res.json({ success: true, token: generateAdminToken() })
  }
  return res.status(401).json({ error: 'Invalid Admin Access PIN' })
})

app.use('/api', (req, res, next) => {
  if (req.method === 'GET') {
    res.setHeader('Cache-Control', 'no-cache, must-revalidate')
  }
  next()
})

app.use('/api/items', itemsRouter)
app.use('/api/orders', ordersRouter)
app.use('/api/customers', customersRouter)
app.use('/api/upload', uploadRouter)
app.use('/api/dashboard', dashboardRouter)
app.use('/api/coupons', couponsRouter)

// Dedicated endpoint for Packed Orders (Ready for Pickup Display)
app.get(
  ['/api/ready_for_pickup', '/api/orders/ready-for-pickup'],
  asyncHandler(async (_req, res) => {
    const packedOrders = await getPackedOrdersFromDb()
    return res.json({ success: true, count: packedOrders.length, data: packedOrders })
  })
)

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok' })
})

app.use(errorHandler)

const distPath = path.join(__dirname, '..', 'dist')
app.use(express.static(distPath))

app.use((req, res, next) => {
  if (req.path.startsWith('/api')) return next()
  res.sendFile(path.join(distPath, 'index.html'), (err) => {
    if (err) res.status(404).send('Not found')
  })
})

app.listen(env.PORT, '0.0.0.0', () => {
  console.log(`Chick Blast API running on http://0.0.0.0:${env.PORT}`)
})
