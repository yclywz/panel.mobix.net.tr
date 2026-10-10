// src/lruCache.js - TTL'li, sınırklı LRU önbellek (memory-leak koruması)
class LRUCache {
  constructor({ max = 500, ttlMs = 30 * 60 * 1000, now = () => Date.now() } = {}) {
    this.max = max;
    this.ttlMs = ttlMs;
    this.now = now;
    this.map = new Map(); // key -> { value, expiresAt }
  }

  _expired(rec, now) {
    return rec.expiresAt <= now;
  }

  get(key) {
    const rec = this.map.get(key);
    if (!rec) return undefined;
    if (this._expired(rec, this.now())) {
      this.map.delete(key);
      return undefined;
    }
    // LRU: en sona taşı
    this.map.delete(key);
    this.map.set(key, rec);
    return rec.value;
  }

  has(key) {
    return this.get(key) !== undefined;
  }

  set(key, value) {
    const now = this.now();
    if (this.map.has(key)) this.map.delete(key);
    this.map.set(key, { value, expiresAt: now + this.ttlMs });
    // Kapasite aşımı: en eskiyi at
    while (this.map.size > this.max) {
      const oldest = this.map.keys().next().value;
      this.map.delete(oldest);
    }
    return value;
  }

  delete(key) {
    return this.map.delete(key);
  }

  clear() {
    const n = this.map.size;
    this.map.clear();
    return n;
  }

  prune() {
    const now = this.now();
    for (const [key, rec] of this.map) {
      if (this._expired(rec, now)) this.map.delete(key);
    }
    return this.map.size;
  }

  get size() {
    return this.map.size;
  }
}

module.exports = { LRUCache };
