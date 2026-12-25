import { getDb, FieldValue } from '../../config/firebase.js'
import { CACHE_TTL } from '../../constants/index.js'
import { MemoryCache } from '../../utils/cache.js'
import { serializeDoc } from '../../utils/firestore.js'

const couponsCache = new MemoryCache(CACHE_TTL.COUPONS_MS)
const CACHE_KEY_ALL = 'coupons:all'

// In-memory fallback coupons for development or when Firebase is in mock mode
let memoryCoupons = [
  {
    id: 'coupon-chick10',
    code: 'CHICK10',
    title: '10% Off on Crispy Treats',
    description: 'Get 10% discount on orders above ₹100 up to ₹100',
    discountType: 'percentage',
    discountValue: 10,
    minOrderAmount: 100,
    maxDiscount: 100,
    validTill: '2027-12-31',
    isActive: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'coupon-welcome50',
    code: 'WELCOME50',
    title: 'Welcome ₹50 Discount',
    description: 'Flat ₹50 off on orders above ₹199',
    discountType: 'flat',
    discountValue: 50,
    minOrderAmount: 199,
    maxDiscount: null,
    validTill: '2027-12-31',
    isActive: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'coupon-feast100',
    code: 'FEAST100',
    title: 'Mega Feast ₹100 Off',
    description: 'Flat ₹100 off on large orders above ₹499',
    discountType: 'flat',
    discountValue: 100,
    minOrderAmount: 499,
    maxDiscount: null,
    validTill: '2027-12-31',
    isActive: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'coupon-chickfree',
    code: 'CHICK15',
    title: '15% Off Celebration',
    description: 'Get 15% discount on orders above ₹250 up to ₹75',
    discountType: 'percentage',
    discountValue: 15,
    minOrderAmount: 250,
    maxDiscount: 75,
    validTill: '2027-12-31',
    isActive: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
]

export function invalidateCouponsCache() {
  couponsCache.delete(CACHE_KEY_ALL)
}

export async function getAllCouponsFromDb() {
  const cached = couponsCache.get(CACHE_KEY_ALL)
  if (cached) return cached

  const db = getDb()
  if (!db) {
    return couponsCache.set(CACHE_KEY_ALL, [...memoryCoupons])
  }

  try {
    let snapshot = await db.collection('coupons').get()
    if (snapshot.empty) {
      const batch = db.batch()
      for (const c of memoryCoupons) {
        const ref = db.collection('coupons').doc(c.id)
        batch.set(ref, {
          ...c,
          createdAt: FieldValue?.serverTimestamp ? FieldValue.serverTimestamp() : new Date(),
          updatedAt: FieldValue?.serverTimestamp ? FieldValue.serverTimestamp() : new Date(),
        })
      }
      await batch.commit()
      return couponsCache.set(CACHE_KEY_ALL, [...memoryCoupons])
    }

    const coupons = snapshot.docs.map(serializeDoc)
    return couponsCache.set(CACHE_KEY_ALL, coupons)
  } catch (err) {
    console.error('Error fetching coupons from Firestore:', err.message)
    return [...memoryCoupons]
  }
}

export async function getCouponByCodeFromDb(code) {
  if (!code) return null
  const cleanCode = String(code).toUpperCase().trim()
  const all = await getAllCouponsFromDb()
  return all.find((c) => c.code?.toUpperCase() === cleanCode) || null
}

export async function createCouponInDb(payload) {
  const db = getDb()
  const cleanCode = String(payload.code || '').toUpperCase().trim()
  const id = `coupon-${Date.now()}`
  const isoNow = new Date().toISOString()

  const newCoupon = {
    id,
    code: cleanCode,
    title: payload.title || `${cleanCode} Offer`,
    description: payload.description || '',
    discountType: payload.discountType === 'flat' ? 'flat' : 'percentage',
    discountValue: Number(payload.discountValue) || 0,
    minOrderAmount: Number(payload.minOrderAmount) || 0,
    maxDiscount: payload.maxDiscount ? Number(payload.maxDiscount) : null,
    validTill: payload.validTill || null,
    isActive: payload.isActive !== false,
    createdAt: isoNow,
    updatedAt: isoNow,
  }

  if (!db) {
    memoryCoupons.unshift(newCoupon)
    invalidateCouponsCache()
    return newCoupon
  }

  await db.collection('coupons').doc(id).set({
    ...newCoupon,
    createdAt: FieldValue?.serverTimestamp ? FieldValue.serverTimestamp() : new Date(),
    updatedAt: FieldValue?.serverTimestamp ? FieldValue.serverTimestamp() : new Date(),
  })
  invalidateCouponsCache()
  return newCoupon
}

export async function updateCouponInDb(id, updates) {
  const db = getDb()
  const isoNow = new Date().toISOString()
  const cleanUpdates = { ...updates, updatedAt: isoNow }
  delete cleanUpdates.id
  delete cleanUpdates.createdAt

  if (cleanUpdates.code) {
    cleanUpdates.code = String(cleanUpdates.code).toUpperCase().trim()
  }
  if (cleanUpdates.discountValue !== undefined) {
    cleanUpdates.discountValue = Number(cleanUpdates.discountValue)
  }
  if (cleanUpdates.minOrderAmount !== undefined) {
    cleanUpdates.minOrderAmount = Number(cleanUpdates.minOrderAmount)
  }
  if (cleanUpdates.maxDiscount !== undefined && cleanUpdates.maxDiscount !== null) {
    cleanUpdates.maxDiscount = Number(cleanUpdates.maxDiscount)
  }

  if (!db) {
    const idx = memoryCoupons.findIndex((c) => c.id === id)
    if (idx === -1) return null
    memoryCoupons[idx] = { ...memoryCoupons[idx], ...cleanUpdates }
    invalidateCouponsCache()
    return memoryCoupons[idx]
  }

  const docRef = db.collection('coupons').doc(id)
  const existingDoc = await docRef.get()
  if (!existingDoc.exists) return null

  await docRef.update({
    ...cleanUpdates,
    updatedAt: FieldValue?.serverTimestamp ? FieldValue.serverTimestamp() : new Date(),
  })
  invalidateCouponsCache()

  const updated = serializeDoc(existingDoc)
  return { ...updated, ...cleanUpdates, updatedAt: isoNow }
}

export async function deleteCouponInDb(id) {
  const db = getDb()
  if (!db) {
    const prevLen = memoryCoupons.length
    memoryCoupons = memoryCoupons.filter((c) => c.id !== id)
    invalidateCouponsCache()
    return memoryCoupons.length < prevLen
  }

  await db.collection('coupons').doc(id).delete()
  invalidateCouponsCache()
  return true
}

export function calculateCouponDiscount(coupon, subtotal) {
  if (!coupon || !coupon.isActive) return { valid: false, reason: 'This coupon is currently inactive', discountAmount: 0 }

  if (coupon.validTill) {
    const now = new Date()
    const expiry = new Date(coupon.validTill)
    expiry.setHours(23, 59, 59, 999)
    if (now > expiry) {
      return { valid: false, reason: 'This coupon has expired', discountAmount: 0 }
    }
  }

  const orderSubtotal = Number(subtotal) || 0
  if (coupon.minOrderAmount && orderSubtotal < coupon.minOrderAmount) {
    return {
      valid: false,
      reason: `Minimum order amount of ₹${coupon.minOrderAmount} required for this coupon`,
      discountAmount: 0,
    }
  }

  let discountAmount
  if (coupon.discountType === 'percentage') {
    const calculated = Math.round(orderSubtotal * (coupon.discountValue / 100) * 100) / 100
    discountAmount = coupon.maxDiscount ? Math.min(coupon.maxDiscount, calculated) : calculated
  } else {
    discountAmount = Math.min(orderSubtotal, coupon.discountValue)
  }

  return { valid: true, discountAmount }
}
