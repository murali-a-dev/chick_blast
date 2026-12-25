export function toIsoString(val) {
  if (val && typeof val.toDate === 'function') {
    return val.toDate().toISOString()
  }
  if (typeof val === 'string' && val) {
    return val
  }
  if (val instanceof Date) {
    return val.toISOString()
  }
  return new Date().toISOString()
}

export function serializeDoc(doc) {
  const data = doc.data()
  return {
    id: doc.id,
    ...data,
    createdAt: toIsoString(data.createdAt ?? data.CreatedAt),
    updatedAt: toIsoString(data.updatedAt ?? data.UpdatedAt),
  }
}

export function getTodayDate() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date())
}
