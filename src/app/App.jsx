import { lazy, Suspense } from 'react'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { CustomerProvider } from '../shared/context/CustomerContext'
import { CartProvider } from '../shared/context/CartContext'
import ApiLoader from '../shared/components/ApiLoader'
import Loader from '../shared/components/Loader'
import StorefrontLayout from '../features/storefront/layout/WebsiteLayout'
import Products from '../features/storefront/pages/Products'
import Cart from '../features/storefront/pages/Cart'
import OrderStatus from '../features/storefront/pages/OrderStatus'
import NotFound from '../features/storefront/pages/NotFound'

const AdminLayout = lazy(() => import('../features/admin/layout/AdminLayout'))
const Dashboard = lazy(() => import('../features/admin/pages/Dashboard'))
const LiveOrders = lazy(() => import('../features/admin/pages/LiveOrders'))
const OrderSummary = lazy(() => import('../features/admin/pages/OrderSummary'))
const Items = lazy(() => import('../features/admin/pages/Items'))
const ComboItems = lazy(() => import('../features/admin/pages/ComboItems'))
const Coupons = lazy(() => import('../features/admin/pages/Coupons'))
const ReadyForPickup = lazy(() => import('../features/storefront/pages/ReadyForPickup'))

export default function App() {
  return (
    <CustomerProvider>
      <CartProvider>
        <ApiLoader />
        <BrowserRouter>
          <Routes>
            <Route element={<StorefrontLayout />}>
              <Route index element={<Products />} />
              <Route path="cart" element={<Cart />} />
              <Route path="order-status" element={<OrderStatus />} />
              <Route path="*" element={<NotFound />} />
            </Route>

            {/* Dedicated Ready For Pickup Screen */}
            <Route
              path="/ready_for_pickup"
              element={
                <Suspense fallback={<Loader fullScreen size="lg" text="Loading Pickup Board..." subtext="Please wait a moment" />}>
                  <ReadyForPickup />
                </Suspense>
              }
            />
            <Route path="/ready-for-pickup" element={<Navigate to="/ready_for_pickup" replace />} />

            <Route
              path="/admin"
              element={
                <Suspense fallback={<Loader fullScreen size="lg" text="Loading Admin Portal..." subtext="Please wait a moment" />}>
                  <AdminLayout />
                </Suspense>
              }
            >
              <Route index element={<Dashboard />} />
              <Route path="live-orders" element={<LiveOrders />} />
              <Route path="order-summary" element={<OrderSummary />} />
              <Route path="items" element={<Items />} />
              <Route path="combo-items" element={<ComboItems />} />
              <Route path="coupons" element={<Coupons />} />
            </Route>
          </Routes>
        </BrowserRouter>
      </CartProvider>
    </CustomerProvider>
  )
}
