import { getDb, FieldValue } from '../../config/firebase.js'
import { CACHE_TTL } from '../../constants/index.js'
import { MemoryCache } from '../../utils/cache.js'
import { toIsoString } from '../../utils/firestore.js'

const customerCache = new MemoryCache(CACHE_TTL.CUSTOMERS_MS)
const memoryCustomers = []

function serializeCustomer(doc) {
  const data = doc.data()
  const did = doc.id
  const cleanName = data.name || data.Name || ''
  const cleanMobile = data.mobile || data.MobileNo || ''
  const legacyHistory = data.orderHistory || data['Order history'] || []

  return {
    id: did,
    did,
    name: cleanName,
    Name: cleanName,
    mobile: cleanMobile,
    MobileNo: cleanMobile,
    orderHistory: legacyHistory,
    createdAt: toIsoString(data.createdAt ?? data.CreatedAt),
    updatedAt: toIsoString(data.updatedAt ?? data.UpdatedAt),
  }
}

export function invalidateCustomerCache(mobileOrDid) {
  if (!mobileOrDid) return
  customerCache.delete(`cust:${mobileOrDid}`)
  const clean = String(mobileOrDid).replace(/\D/g, '')
  if (clean) customerCache.delete(`cust:${clean}`)
}

export async function checkCustomerExists(mobileNo) {
  const cleanMobile = String(mobileNo || '').replace(/\D/g, '')
  const cached = customerCache.get(`cust:${cleanMobile}`)
  if (cached) {
    return { exists: true, customer: cached }
  }

  const db = getDb()
  if (!db) {
    const found = memoryCustomers.find((c) => (c.mobile || c.MobileNo) === cleanMobile)
    return { exists: Boolean(found), customer: found || null }
  }

  let snapshot = await db.collection('customers').where('mobile', '==', cleanMobile).limit(1).get()
  if (snapshot.empty) {
    snapshot = await db.collection('customers').where('MobileNo', '==', cleanMobile).limit(1).get()
  }

  if (snapshot.empty) {
    return { exists: false, customer: null }
  }

  const customer = serializeCustomer(snapshot.docs[0])
  customerCache.set(`cust:${cleanMobile}`, customer)
  return { exists: true, customer }
}

export async function createCustomerInDb({ name, mobileNo }) {
  const cleanMobile = String(mobileNo || '').replace(/\D/g, '')
  const cleanName = String(name || '').trim()
  const db = getDb()
  const isoNow = new Date().toISOString()

  if (!db) {
    const existingIdx = memoryCustomers.findIndex((c) => (c.mobile || c.MobileNo) === cleanMobile)
    if (existingIdx >= 0) {
      memoryCustomers[existingIdx] = {
        ...memoryCustomers[existingIdx],
        name: cleanName,
        Name: cleanName,
        updatedAt: isoNow,
      }
      invalidateCustomerCache(cleanMobile)
      return memoryCustomers[existingIdx]
    }
    const did = `cst_${Date.now().toString(36)}_${Math.random().toString(36).substring(2, 7)}`
    const customerObj = {
      id: did,
      did,
      name: cleanName,
      Name: cleanName,
      mobile: cleanMobile,
      MobileNo: cleanMobile,
      orderHistory: [],
      createdAt: isoNow,
      updatedAt: isoNow,
    }
    memoryCustomers.push(customerObj)
    return customerObj
  }

  const existing = await checkCustomerExists(cleanMobile)
  if (existing.exists && existing.customer) {
    const existingDid = existing.customer.did || existing.customer.id
    await db.collection('customers').doc(existingDid).set(
      {
        name: cleanName,
        mobile: cleanMobile,
        updatedAt: FieldValue?.serverTimestamp ? FieldValue.serverTimestamp() : new Date(),
      },
      { merge: true }
    )
    invalidateCustomerCache(cleanMobile)
    invalidateCustomerCache(existingDid)
    return { ...existing.customer, name: cleanName, Name: cleanName, updatedAt: isoNow }
  }

  const newDocRef = db.collection('customers').doc()
  const did = newDocRef.id
  const now = FieldValue?.serverTimestamp ? FieldValue.serverTimestamp() : new Date()

  await newDocRef.set({
    did,
    name: cleanName,
    mobile: cleanMobile,
    createdAt: now,
    updatedAt: now,
  })

  const customer = {
    id: did,
    did,
    name: cleanName,
    Name: cleanName,
    mobile: cleanMobile,
    MobileNo: cleanMobile,
    orderHistory: [],
    createdAt: isoNow,
    updatedAt: isoNow,
  }
  customerCache.set(`cust:${cleanMobile}`, customer)
  return customer
}

export async function updateCustomerInDb(idOrDid, updateData) {
  const db = getDb()
  const cleanName = (updateData.name || updateData.Name || '').trim()
  const isoNow = new Date().toISOString()

  if (!db) {
    const customer = memoryCustomers.find(
      (c) =>
        c.did === idOrDid ||
        c.id === idOrDid ||
        (c.mobile || c.MobileNo) === idOrDid.replace(/\D/g, '')
    )
    if (!customer) throw new Error('Customer not found')
    if (cleanName) {
      customer.name = cleanName
      customer.Name = cleanName
    }
    customer.updatedAt = isoNow
    invalidateCustomerCache(customer.mobile)
    return customer
  }

  let docRef = null
  const directDoc = await db.collection('customers').doc(idOrDid).get()
  if (directDoc.exists) {
    docRef = directDoc.ref
  } else {
    const cleanMobile = idOrDid.replace(/\D/g, '')
    if (cleanMobile.length === 10) {
      const snapshot = await db.collection('customers').where('mobile', '==', cleanMobile).limit(1).get()
      if (!snapshot.empty) docRef = snapshot.docs[0].ref
    }
  }

  if (!docRef) throw new Error('Customer not found')

  const payload = {
    updatedAt: FieldValue?.serverTimestamp ? FieldValue.serverTimestamp() : new Date(),
  }
  if (cleanName) {
    payload.name = cleanName
  }

  await docRef.update(payload)
  const updatedDoc = await docRef.get()
  const serialized = serializeCustomer(updatedDoc)
  invalidateCustomerCache(serialized.mobile)
  invalidateCustomerCache(serialized.did)
  return serialized
}

export async function fetchCustomerProfile(mobileOrDid) {
  const raw = String(mobileOrDid || '').trim()
  const cleanMobile = raw.replace(/\D/g, '')
  const cacheKey = `cust:${cleanMobile.length === 10 ? cleanMobile : raw}`
  const cached = customerCache.get(cacheKey)
  if (cached) return cached

  const db = getDb()
  if (!db) {
    return (
      memoryCustomers.find(
        (c) => c.did === raw || c.id === raw || (c.mobile || c.MobileNo) === cleanMobile
      ) || null
    )
  }

  // Skip direct doc lookup if the input is clearly a 10-digit phone number
  if (cleanMobile.length !== 10 && raw) {
    const directDoc = await db.collection('customers').doc(raw).get()
    if (directDoc.exists) {
      const cust = serializeCustomer(directDoc)
      customerCache.set(cacheKey, cust)
      return cust
    }
  }

  if (cleanMobile) {
    let snapshot = await db.collection('customers').where('mobile', '==', cleanMobile).limit(1).get()
    if (snapshot.empty) {
      snapshot = await db.collection('customers').where('MobileNo', '==', cleanMobile).limit(1).get()
    }
    if (!snapshot.empty) {
      const cust = serializeCustomer(snapshot.docs[0])
      customerCache.set(cacheKey, cust)
      return cust
    }
  }

  return null
}

export async function fetchCustomerOrders(mobileOrDid, existingCustomer = null) {
  const raw = String(mobileOrDid || '').trim()
  const cleanMobile = raw.replace(/\D/g, '')
  const db = getDb()

  if (!db) {
    const customer =
      existingCustomer ||
      memoryCustomers.find(
        (c) => c.did === raw || c.id === raw || (c.mobile || c.MobileNo) === cleanMobile
      )
    return customer?.orderHistory || []
  }

  const customer = existingCustomer || (await fetchCustomerProfile(raw))
  const customerDid = customer?.did || customer?.id || (cleanMobile.length !== 10 ? raw : null)
  const embeddedHistory = Array.isArray(customer?.orderHistory) ? customer.orderHistory : []

  const queries = []
  if (customerDid) {
    queries.push(db.collection('orders').where('customerDid', '==', customerDid).get())
    queries.push(db.collection('orders').where('customerDetails.customerDid', '==', customerDid).get())
  }
  if (cleanMobile.length === 10) {
    queries.push(db.collection('orders').where('customerMobile', '==', cleanMobile).get())
  }

  const snapshots = await Promise.all(queries)
  const map = new Map()

  for (const snap of snapshots) {
    for (const doc of snap.docs) {
      if (!map.has(doc.id)) {
        const data = doc.data()
        map.set(doc.id, {
          id: doc.id,
          ...data,
          createdAt: toIsoString(data.createdAt ?? data.CreatedAt),
          updatedAt: toIsoString(data.updatedAt ?? data.UpdatedAt),
        })
      }
    }
  }

  // Merge any legacy embedded history entries not already in orders collection
  for (const o of embeddedHistory) {
    const orderId = o.id || o.orderId
    if (orderId && !map.has(orderId)) {
      map.set(orderId, o)
    }
  }

  return Array.from(map.values()).sort(
    (a, b) => new Date(b.createdAt || b.CreatedAt || 0) - new Date(a.createdAt || a.CreatedAt || 0)
  )
}

export async function appendOrderToMemoryCustomer(customerMobileOrDid, orderSummary) {
  const cleanMobile = String(customerMobileOrDid || '').replace(/\D/g, '')
  const customer = memoryCustomers.find(
    (c) =>
      c.did === customerMobileOrDid ||
      c.id === customerMobileOrDid ||
      (c.mobile || c.MobileNo) === cleanMobile
  )
  if (customer) {
    if (!customer.orderHistory) customer.orderHistory = []
    customer.orderHistory.unshift(orderSummary)
  }
}
