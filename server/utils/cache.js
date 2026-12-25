/**
 * Lightweight in-memory TTL cache with prefix invalidation.
 */
export class MemoryCache {
  constructor(defaultTtlMs = 30000) {
    this.defaultTtlMs = defaultTtlMs
    this.store = new Map()
  }

  get(key) {
    const entry = this.store.get(key)
    if (!entry) return null
    if (Date.now() > entry.expiresAt) {
      this.store.delete(key)
      return null
    }
    return entry.value
  }

  set(key, value, ttlMs = this.defaultTtlMs) {
    this.store.set(key, {
      value,
      expiresAt: Date.now() + ttlMs,
    })
    return value
  }

  delete(key) {
    this.store.delete(key)
  }

  invalidatePrefix(prefix) {
    for (const key of this.store.keys()) {
      if (key.startsWith(prefix)) {
        this.store.delete(key)
      }
    }
  }

  clear() {
    this.store.clear()
  }
}
