import {
  getAllCouponsFromDb,
  getCouponByCodeFromDb,
  createCouponInDb,
  updateCouponInDb,
  deleteCouponInDb,
  calculateCouponDiscount,
} from './coupons.service.js'
import { AppError } from '../../middleware/errorHandler.js'

export async function getAllCoupons(_req, res) {
  const coupons = await getAllCouponsFromDb()
  return res.json({ success: true, count: coupons.length, data: coupons })
}

export async function createCoupon(req, res) {
  const { code, discountValue } = req.body
  if (!code || !String(code).trim()) {
    throw new AppError('Coupon code is required', 400)
  }
  if (discountValue === undefined || isNaN(discountValue) || Number(discountValue) <= 0) {
    throw new AppError('Valid discount value is required', 400)
  }

  const existing = await getCouponByCodeFromDb(code)
  if (existing) {
    throw new AppError(`Coupon with code "${code.toUpperCase()}" already exists`, 400)
  }

  const coupon = await createCouponInDb(req.body)
  return res.status(201).json({ success: true, data: coupon })
}

export async function updateCoupon(req, res) {
  const updated = await updateCouponInDb(req.params.id, req.body)
  if (!updated) {
    throw new AppError('Coupon not found', 404)
  }
  return res.json({ success: true, data: updated })
}

export async function deleteCoupon(req, res) {
  await deleteCouponInDb(req.params.id)
  return res.json({ success: true, message: 'Coupon deleted successfully' })
}

export async function validateCoupon(req, res) {
  const { code, subtotal = 0 } = req.body
  if (!code || !String(code).trim()) {
    throw new AppError('Coupon code is required', 400)
  }

  const coupon = await getCouponByCodeFromDb(code)
  if (!coupon) {
    throw new AppError('Invalid coupon code', 404)
  }

  const result = calculateCouponDiscount(coupon, subtotal)
  if (!result.valid) {
    throw new AppError(result.reason, 400)
  }

  return res.json({
    success: true,
    data: {
      code: coupon.code,
      title: coupon.title,
      discountType: coupon.discountType,
      discountValue: coupon.discountValue,
      minOrderAmount: coupon.minOrderAmount,
      maxDiscount: coupon.maxDiscount,
      discountAmount: result.discountAmount,
    },
  })
}
