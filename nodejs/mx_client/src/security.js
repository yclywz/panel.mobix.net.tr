// src/security.js - Electron bağımsız güvenlik yardımcıları (test edilebilir)

/** HTML escape (XSS koruması) */
function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** URL'nin http/https olup olmadığını ve host'unu döndürür */
function parseWebUrl(raw) {
  if (!raw || typeof raw !== 'string' || !raw.trim()) {
    return { ok: false, error: 'URL gerekli' };
  }
  const t = raw.trim();
  // Önce olduğu gibi dene: şemalı ama http(s) değilse kesin reddet
  try {
    const u = new URL(t);
    if (u.protocol === 'http:' || u.protocol === 'https:') {
      return { ok: true, url: u.href, host: u.hostname.toLowerCase() };
    }
    return { ok: false, error: 'Sadece http/https desteklenir' };
  } catch (_) {
    // Şemasız host (örn. "site.com/sayfa") - https varsay
  }
  try {
    const u = new URL('https://' + t);
    return { ok: true, url: u.href, host: u.hostname.toLowerCase() };
  } catch (_) {
    return { ok: false, error: 'Geçersiz URL' };
  }
}

/**
 * Domain allowlist kontrolü.
 * - allowlist boş ise: { allowed: true, open: true } (açık mod - logda uyarı verilir)
 * - dolu ise: tam eşleşme veya alt-domain eşleşmesi gerekir.
 */
function isHostAllowed(hostname, allowlist) {
  const list = (Array.isArray(allowlist) ? allowlist : [])
    .map((d) => String(d || '').trim().toLowerCase().replace(/\.$/, ''))
    .filter(Boolean);
  if (list.length === 0) return { allowed: true, open: true };
  const host = String(hostname || '').toLowerCase();
  for (const entry of list) {
    if (host === entry || host.endsWith('.' + entry)) return { allowed: true, open: false };
  }
  return { allowed: false, open: false };
}

/** Basit in-memory kayan pencereli rate limiter (bağımlılıksız) */
function createRateLimiter({ windowMs = 60000, max = 60 } = {}) {
  const hits = new Map(); // ip -> { count, resetAt }
  const timer = setInterval(() => {
    const now = Date.now();
    for (const [ip, rec] of hits) {
      if (rec.resetAt <= now) hits.delete(ip);
    }
  }, Math.min(windowMs, 60000));
  if (timer.unref) timer.unref();

  function middleware(req, res, next) {
    const now = Date.now();
    const ip = req.ip || req.socket?.remoteAddress || 'unknown';
    let rec = hits.get(ip);
    if (!rec || rec.resetAt <= now) {
      rec = { count: 0, resetAt: now + windowMs };
      hits.set(ip, rec);
    }
    rec.count += 1;
    res.set('X-RateLimit-Limit', String(max));
    res.set('X-RateLimit-Remaining', String(Math.max(0, max - rec.count)));
    if (rec.count > max) {
      return res.status(429).json({ error: 'rate-limit: çok fazla istek, biraz bekleyin' });
    }
    next();
  }
  middleware.stop = () => clearInterval(timer);
  middleware.reset = () => hits.clear();
  return middleware;
}

/** shell.openExternal / harici açma için şema beyaz listesi */
function isOpenableUrl(raw) {
  if (!raw || typeof raw !== 'string') return false;
  try {
    const u = new URL(raw.trim());
    return u.protocol === 'http:' || u.protocol === 'https:' || u.protocol === 'mobixsys:';
  } catch (_) {
    return false;
  }
}

/** Geçici dosya adı güvenliği: dizin dışına çıkışı engelle */
function isSafeTempName(name) {
  if (!name || typeof name !== 'string') return false;
  if (name.includes('/') || name.includes('\\') || name.includes('..')) return false;
  if (name.length > 128) return false;
  return /^[\w.\-]+$/.test(name);
}

/** Proxy token kontrolü: token tanımlı değilse açık geçiş (uyarı logu caller'da) */
function isProxyAuthorized(req, settings) {
  const token = (settings && settings.proxyToken || '').trim();
  if (!token) return { authorized: true, open: true };
  const got = (req.query && (req.query.token || req.query.url_token)) ||
    req.headers['x-proxy-token'] || req.headers['x-socket-token'] || '';
  if (String(got) === token) return { authorized: true, open: false };
  // Socket.IO handshake auth'u express req üzerinde query olarak gelir
  try {
    if (req.query && String(req.query.token) === token) return { authorized: true, open: false };
  } catch (_) {}
  return { authorized: false, open: false };
}

/** CORS origin kararı: liste boşsa açık (*), doluysa sadece listedekiler */
function resolveCorsOrigin(req, settings) {
  const list = (settings && Array.isArray(settings.corsOrigins) ? settings.corsOrigins : [])
    .map((d) => String(d || '').trim().toLowerCase()).filter(Boolean);
  if (list.length === 0) return '*';
  const origin = String(req.headers.origin || '').toLowerCase();
  try {
    const host = new URL(origin).hostname.toLowerCase();
    for (const entry of list) {
      const e = entry.replace(/^https?:\/\//, '').split('/')[0];
      if (host === e || host.endsWith('.' + e)) return req.headers.origin;
    }
  } catch (_) {}
  return false;
}

/** ZIP için güvenli + benzersiz dosya adı */
function safeZipName(url, idx, used) {
  let base = 'image';
  try {
    const u = new URL(String(url));
    base = (u.pathname.split('/').pop() || 'image').split('.')[0] || 'image';
  } catch (_) {}
  base = String(base).toLowerCase().replace(/[^a-z0-9_-]+/g, '-').slice(0, 40) || 'image';
  let ext = '.jpg';
  try {
    const m = String(url).split('?')[0].match(/\.(jpe?g|png|webp|avif|gif|bmp)$/i);
    if (m) ext = '.' + m[1].toLowerCase().replace('jpeg', 'jpg');
  } catch (_) {}
  let name = `${String(idx + 1).padStart(2, '0')}-${base}${ext}`;
  let n = 1;
  while (used.has(name)) {
    n += 1;
    name = `${String(idx + 1).padStart(2, '0')}-${base}-${n}${ext}`;
  }
  used.add(name);
  return name;
}

/** Görsel dedup anahtarı: klasör + dosya + boyut (aynı isimli farklı resimler ezilmez) */
function imageDedupKey(src, width, height) {
  try {
    const u = new URL(String(src));
    let file = (u.pathname.split('/').pop() || '').toLowerCase();
    file = file.replace(/^\d+x-?\d+x-/i, '').replace(/^\d+x\d+-/i, '').replace(/-\d+x\d+(?=\.[a-z]+$)/i, '');
    const dir = u.pathname.split('/').slice(0, -1).join('/').toLowerCase();
    const size = `${width || 0}x${height || 0}`;
    if (file && file.includes('.')) return `${u.hostname}${dir}/${file}|${size}`;
    return String(src).split('?')[0] + '|' + size;
  } catch (_) {
    return String(src) + '|' + (width || 0) + 'x' + (height || 0);
  }
}

module.exports = {
  escapeHtml,
  parseWebUrl,
  isHostAllowed,
  createRateLimiter,
  isOpenableUrl,
  isSafeTempName,
  isProxyAuthorized,
  resolveCorsOrigin,
  safeZipName,
  imageDedupKey
};
