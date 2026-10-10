// src/server/proxyRoutes.js - Electron bağımsız HTTP route'ları
// ctx: { getSettings, tempDir, appVersion, appPath,
//        cache (LRU), pool (BrowserPool), stats, emit(event, data), getPort }
const path = require('path');
const fs = require('fs');
const axios = require('axios');
const https = require('https');
const iconv = require('iconv-lite');
const archiver = require('archiver');
const {
  escapeHtml,
  parseWebUrl,
  isHostAllowed,
  createRateLimiter,
  isSafeTempName,
  isProxyAuthorized,
  resolveCorsOrigin,
  safeZipName,
  imageDedupKey
} = require('../security');

const keepAliveAgent = new https.Agent({
  maxSockets: 100,
  maxFreeSockets: 10,
  timeout: 60000,
  freeSocketTimeout: 30000,
  keepAlive: true
  // NOT: rejectUnauthorized bilinçli olarak true (varsayılan) - MITM koruması
});

function count(stats, route) {
  try {
    stats.requests.total += 1;
    stats.requests.byRoute[route] = (stats.requests.byRoute[route] || 0) + 1;
  } catch (_) {}
}

function fail(stats, route) {
  try {
    stats.errors.total += 1;
    const k = 'route:' + route;
    stats.errors.byKey[k] = (stats.errors.byKey[k] || 0) + 1;
  } catch (_) {}
}

function registerProxyRoutes(expressApp, ctx) {
  const limProxy = createRateLimiter({ windowMs: 60000, max: 60 });
  const limImage = createRateLimiter({ windowMs: 60000, max: 300 });
  const limVerify = createRateLimiter({ windowMs: 60000, max: 30 });
  const limZip = createRateLimiter({ windowMs: 60000, max: 10 });
  const limFile = createRateLimiter({ windowMs: 60000, max: 120 });

  // nginx/Caddy arkası (webapp) için gerçek istemci IP'si; localhost dinlemede etkisiz
  expressApp.set('trust proxy', 1);
  expressApp.use(require('express').json({ limit: '50mb' }));

  expressApp.use((req, res, next) => {
    const origin = resolveCorsOrigin(req, ctx.getSettings());
    if (origin === false) return res.sendStatus(403);
    res.set('Access-Control-Allow-Origin', origin === '*' ? '*' : origin);
    res.set('Vary', 'Origin');
    res.set('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.set('Access-Control-Allow-Headers', '*, x-proxy-token, x-socket-token');
    if (req.method === 'OPTIONS') return res.sendStatus(200);
    next();
  });

  function checkAuth(req, res, route) {
    const gate = isProxyAuthorized(req, ctx.getSettings());
    if (!gate.authorized) {
      fail(ctx.stats, route);
      res.status(401).json({ error: 'yetkisiz: proxy token gerekli (Ayarlar → Sunucu)' });
      return false;
    }
    if (gate.open) {
      console.warn(`⚠️ [güvenlik] açık-mod ${route} isteği (proxyToken boş)`);
    }
    return true;
  }

  // Profil senkronu (dosya tabanlı, sürümlü)
  function profilesFile() {
    try {
      const dir = ctx.tempDir && ctx.tempDir !== '/tmp' ? require('path').dirname(ctx.tempDir) : require('os').tmpdir();
      return require('path').join(dir, 'mobix-profiles.json');
    } catch (_) {
      return require('path').join(require('os').tmpdir(), 'mobix-profiles.json');
    }
  }
  expressApp.get('/profiles', limFile, (req, res) => {
    count(ctx.stats, 'profiles-get');
    if (!checkAuth(req, res, 'profiles-get')) return;
    try {
      const f = profilesFile();
      if (!fs.existsSync(f)) return res.json({ version: 1, profiles: [] });
      const raw = JSON.parse(fs.readFileSync(f, 'utf-8'));
      res.json({ version: raw.version || 1, profiles: raw.profiles || [] });
    } catch (e) {
      res.status(500).json({ error: e.message });
    }
  });
  expressApp.post('/profiles', limFile, (req, res) => {
    count(ctx.stats, 'profiles-set');
    if (!checkAuth(req, res, 'profiles-set')) return;
    try {
      const { version = 1, profiles = [] } = req.body || {};
      if (!Array.isArray(profiles) || profiles.length > 500) return res.status(400).json({ error: 'profiles array (max 500) gerekli' });
      fs.writeFileSync(profilesFile(), JSON.stringify({ version, profiles, updatedAt: new Date().toISOString() }), 'utf-8');
      res.json({ success: true, count: profiles.length });
    } catch (e) {
      fail(ctx.stats, 'profiles-set');
      res.status(500).json({ error: e.message });
    }
  });

  // /health herkese açık (izleme) - auth'lu static'ten ÖNCE tanımlı olmalı
  expressApp.get('/health', (req, res) => {
    count(ctx.stats, 'health');
    res.json({
      status: 'ok',
      version: ctx.appVersion || '0.0.0',
      port: ctx.getPort(),
      uptime: process.uptime(),
      pool: ctx.pool ? ctx.pool.stats : undefined,
      cacheSize: ctx.cache ? ctx.cache.size : 0,
      stats: {
        requests: ctx.stats.requests.total,
        byRoute: ctx.stats.requests.byRoute,
        errors: ctx.stats.errors.total,
        sockets: ctx.stats.sockets
      }
    });
  });

  // Uygulama dosyaları
  if (ctx.appPath) expressApp.use(require('express').static(ctx.appPath));

  function checkTarget(rawUrl, res, route) {
    const parsed = parseWebUrl(rawUrl);
    if (!parsed.ok) {
      fail(ctx.stats, route);
      res.status(400).json({ error: parsed.error });
      return null;
    }
    const s = ctx.getSettings();
    const gate = isHostAllowed(parsed.host, s.allowedDomains);
    if (!gate.allowed) {
      fail(ctx.stats, route);
      res.status(403).json({ error: 'Bu domain için proxy izni yok (allowedDomains)' });
      return null;
    }
    if (gate.open) {
      // Açık modda her isteği loglama - güvenlik farkındalığı
      console.warn(`⚠️ [güvenlik] açık-mod proxy isteği → ${parsed.host} (allowedDomains boş)`);
    }
    return parsed;
  }

  expressApp.get('/proxy', limProxy, async (req, res) => {
    count(ctx.stats, 'proxy');
    if (!checkAuth(req, res, 'proxy')) return;
    const t0 = Date.now();
    const target = checkTarget(req.query.url, res, 'proxy');
    if (!target) return;
    const mode = req.query.mode || 'static';
    const s = ctx.getSettings();
    const timeoutMs = Math.max(5, Math.min(120, s.proxyTimeout || 30)) * 1000;

    try {
      let html = '';
      const baseUrl = new URL(target.url).origin;

      if (mode === 'dynamic' && ctx.pool) {
        console.log(`🌐 Proxy (Dynamic/Puppeteer): ${target.url}`);
        html = await ctx.pool.render(target.url, { timeout: timeoutMs });
      } else {
        const response = await axios.get(target.url, {
          timeout: timeoutMs,
          maxRedirects: 5,
          responseType: 'arraybuffer',
          headers: {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
            'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
            'Accept-Language': 'tr-TR,tr;q=0.9,en-US;q=0.8,en;q=0.7',
            'Accept-Encoding': 'gzip, deflate, br',
            'Cache-Control': 'no-cache',
            'Connection': 'keep-alive'
          },
          httpsAgent: keepAliveAgent
        });

        const contentType = response.headers['content-type'] || 'text/html';

        if (!contentType.includes('text/html') && !contentType.includes('application/xhtml')) {
          res.set('Content-Type', contentType);
          return res.send(Buffer.from(response.data));
        }

        let charset = 'utf-8';
        const charsetMatch = contentType.match(/charset=([^;]+)/i);
        if (charsetMatch) {
          charset = charsetMatch[1].toLowerCase().trim();
        } else {
          const headStr = response.data.toString('ascii').substring(0, 2000);
          const metaMatch = headStr.match(/<meta[^>]*charset=["']?([^"'>]+)/i);
          if (metaMatch) charset = metaMatch[1].toLowerCase().trim();
        }

        html = iconv.encodingExists(charset)
          ? iconv.decode(response.data, charset)
          : iconv.decode(response.data, 'utf-8');
      }

      if (/<head([^>]*)>/i.test(html)) {
        html = html.replace(/<head([^>]*)>/i, `<head$1><base href="${baseUrl}/">`);
      } else {
        html = `<base href="${baseUrl}/">` + html;
      }

      html = html.replace(/<meta[^>]*http-equiv=["']?X-Frame-Options["']?[^>]*>/gi, '');
      html = html.replace(/<meta[^>]*http-equiv=["']?Content-Security-Policy["']?[^>]*>/gi, '');

      if (ctx.inspectorScript) {
        const scriptTag = `<script>${ctx.inspectorScript}<\/script>`;
        html = /<\/body>/i.test(html)
          ? html.replace(/<\/body>/i, scriptTag + '</body>')
          : html + scriptTag;
      }

      html = html.replace(/<meta[^>]*charset=["']?[^"'>]+["']?[^>]*>/gi, '<meta charset="utf-8">');

      res.set('Content-Type', 'text/html; charset=utf-8');
      res.set('X-Frame-Options', 'ALLOWALL');
      res.removeHeader('Content-Security-Policy');
      res.send(html);

      console.log(`🌐 Proxy: ${target.url}`);
      if (ctx.logEvent) ctx.logEvent('proxy', `${target.host} (${mode})`, true, Date.now() - t0);
    } catch (error) {
      fail(ctx.stats, 'proxy');
      if (ctx.logEvent) ctx.logEvent('proxy', `${target ? target.host : '?'} hata`, false, Date.now() - t0);
      console.error('Proxy hatası:', error.message);
      const statusCode = error.response?.status || 502;
      const safeMsg = escapeHtml(error.message).replace(/'/g, "\\'");
      const errorHtml = `<!DOCTYPE html>
<html lang="tr"><head><meta charset="UTF-8"><title>Hata</title>
<style>body{font-family:sans-serif;background:#1e1e2d;color:#fff;display:flex;align-items:center;justify-content:center;height:100vh;margin:0}
.card{background:#2b2b40;padding:40px;border-radius:16px;text-align:center;max-width:500px;border-top:4px solid #f1416c}
h2{color:#f1416c}p{color:#a1a5b7}code{background:#151521;padding:8px;border-radius:6px;color:#50cd89;display:block;margin-top:10px;word-break:break-all}</style>
</head><body><div class="card">
<div style="font-size:48px">🔌</div>
<h2>Hata ${statusCode}</h2>
<p>Hedef site yüklenemedi.</p>
<code>${escapeHtml(error.message)}</code>
</div>
<script>if(window.parent){window.parent.postMessage({type:'sitebot-proxy-error',status:${statusCode},message:'${safeMsg}'},'*')}</script>
</body></html>`;
      res.status(statusCode).set('Content-Type', 'text/html; charset=utf-8').send(errorHtml);
    }
  });

  expressApp.post('/verify-images', limVerify, async (req, res) => {
    count(ctx.stats, 'verify-images');
    if (!checkAuth(req, res, 'verify-images')) return;
    const s = ctx.getSettings();
    const { images, minWidth = s.minImageWidth || 100, maxBytes = s.maxImageBytes || 5000000 } = req.body;
    if (!Array.isArray(images)) return res.status(400).json({ error: 'images array required' });
    if (images.length > 300) return res.status(400).json({ error: 'tek istekte en fazla 300 resim' });
    const t0 = Date.now();

    let sizeOf;
    try {
      const mod = require('image-size');
      sizeOf = mod.imageSize || mod.default || mod;
    } catch (e) {
      fail(ctx.stats, 'verify-images');
      return res.status(500).json({ error: 'image-size modülü bulunamadı' });
    }

    const validImages = [];
    const failedImages = [];
    const chunkArray = (arr, size) => Array.from({ length: Math.ceil(arr.length / size) }, (_, i) => arr.slice(i * size, i * size + size));

    let processedCount = 0;
    const totalCount = images.length;

    for (const batch of chunkArray(images, 10)) {
      const results = await Promise.allSettled(batch.map(async (img) => {
        const url = typeof img === 'object' ? img.src : img;
        const altText = typeof img === 'object' ? img.alt || '' : '';
        if (!url || url.startsWith('data:')) return;

        const cached = ctx.cache ? ctx.cache.get(url) : undefined;
        if (cached) {
          try { ctx.stats.cacheHits += 1; } catch (_) {}
          if (cached.width >= minWidth) return { src: url, ...cached, alt: altText, checked: true, cached: true };
          throw new Error(`Cached: Küçük resim (${cached.width}px)`);
        }

        // Erken eleme: HEAD/content-length büyükse hiç indirme
        try {
          const head = await axios({
            method: 'head', url,
            timeout: Math.min(8000, Math.max(5, Math.min(120, s.proxyTimeout || 30)) * 1000),
            headers: { 'User-Agent': 'Mozilla/5.0' },
            httpsAgent: keepAliveAgent,
            maxRedirects: 3,
            validateStatus: () => true
          });
          const len = parseInt(head.headers['content-length'] || '0', 10);
          if (len > maxBytes) throw new Error('Resim çok büyük (head)');
          const hct = head.headers['content-type'] || '';
          if (hct && !hct.startsWith('image/') && !hct.startsWith('application/octet-stream')) throw new Error('image/ değil: ' + hct);
        } catch (e) {
          if (e.message && (e.message.startsWith('Resim çok büyük') || e.message.startsWith('image/ değil'))) throw e;
          // HEAD desteklenmiyorsa GET'e devam et
        }

        const response = await axios({
          method: 'get', url,
          responseType: 'stream',
          timeout: Math.max(5, Math.min(120, s.proxyTimeout || 30)) * 1000,
          headers: { 'User-Agent': 'Mozilla/5.0', 'Connection': 'keep-alive' },
          httpsAgent: keepAliveAgent
        });

        if (response.status !== 200) {
          try { response.data && response.data.destroy(); } catch (_) {}
          throw new Error('HTTP ' + response.status);
        }

        const ct = response.headers['content-type'] || '';
        if (!ct.startsWith('image/')) {
          try { response.data.destroy(); } catch (_) {}
          throw new Error('image/ değil: ' + ct);
        }

        return new Promise((resolve, reject) => {
          let buffer = Buffer.alloc(0);
          let done = false;
          const finish = (fn, val) => {
            if (done) return;
            done = true;
            try { response.data.destroy(); } catch (_) {}
            fn(val);
          };

          response.data.on('data', (chunk) => {
            if (done) return;
            buffer = Buffer.concat([buffer, chunk]);
            if (buffer.length > maxBytes) {
              return finish(reject, new Error('Resim çok büyük'));
            }
            try {
              const dim = sizeOf(buffer);
              if (dim && dim.width >= minWidth) {
                if (ctx.cache) ctx.cache.set(url, { width: dim.width, height: dim.height });
                return finish(resolve, { src: url, width: dim.width, height: dim.height, alt: altText, checked: true });
              }
            } catch (_) { }
          });

          response.data.on('end', () => {
            if (done) return;
            try {
              const dim = sizeOf(buffer);
              if (ctx.cache) ctx.cache.set(url, { width: dim.width, height: dim.height });
              dim.width >= minWidth
                ? finish(resolve, { src: url, width: dim.width, height: dim.height, alt: altText, checked: true })
                : finish(reject, new Error(`Küçük: ${dim.width}px`));
            } catch (e) { finish(reject, new Error('Format parse hatası')); }
          });
          response.data.on('error', (err) => { finish(reject, err); });
        });
      }));

      for (const r of results) {
        if (r.status === 'fulfilled' && r.value) validImages.push(r.value);
        else if (r.status === 'rejected') failedImages.push(r.reason?.message || 'Bilinmeyen hata');

        processedCount++;
        if (ctx.emit) {
          ctx.emit('verify-progress', { processed: processedCount, total: totalCount });
        }
      }
    }

    console.log(`🖼️  verify-images → Toplam: ${images.length} | Geçerli: ${validImages.length} | Elenen: ${failedImages.length}`);
    if (ctx.logEvent) {
      const why = validImages.length < images.length && failedImages.length ? ` — ${String(failedImages[0]).slice(0, 60)}` : '';
      ctx.logEvent('verify-images', `${validImages.length}/${images.length} geçerli${why}`, validImages.length > 0, Date.now() - t0);
    }
    res.json({ success: validImages, failed: failedImages });
  });

  expressApp.get('/proxy-image', limImage, async (req, res) => {
    count(ctx.stats, 'proxy-image');
    if (!checkAuth(req, res, 'proxy-image')) return;
    const { url } = req.query;
    if (!url) return res.status(400).json({ error: 'URL parametresi gerekli' });
    const target = checkTarget(url, res, 'proxy-image');
    if (!target) return;
    try {
      const s = ctx.getSettings();
      const response = await axios({
        method: 'get',
        url: target.url,
        responseType: 'stream',
        timeout: Math.max(5, Math.min(120, s.proxyTimeout || 30)) * 1000,
        headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' },
        httpsAgent: keepAliveAgent
      });
      res.set('Access-Control-Allow-Origin', '*');
      res.set('Content-Type', response.headers['content-type'] || 'image/jpeg');
      response.data.pipe(res);
    } catch (error) {
      fail(ctx.stats, 'proxy-image');
      console.error(`proxy-image error: ${url}`, error.message);
      if (!res.headersSent) res.status(502).send('Resim yüklenemedi');
    }
  });

  expressApp.post('/download-zip', limZip, async (req, res) => {
    count(ctx.stats, 'download-zip');
    if (!checkAuth(req, res, 'download-zip')) return;
    const s = ctx.getSettings();
    const maxCount = Math.max(1, Math.min(500, s.zipMaxCount || 100));
    const maxTotal = Math.max(10 * 1024 * 1024, Math.min(1024 * 1024 * 1024, s.zipMaxBytes || 200 * 1024 * 1024));
    const { images } = req.body;
    if (!Array.isArray(images) || images.length === 0) return res.status(400).json({ error: 'images array required' });
    if (images.length > maxCount) return res.status(400).json({ error: `tek ZIP'te en fazla ${maxCount} resim` });

    res.set('Content-Type', 'application/zip');
    res.set('Content-Disposition', `attachment; filename="images-${Date.now()}.zip"`);

    const archive = archiver('zip', { zlib: { level: 9 } });
    archive.on('error', (err) => {
      fail(ctx.stats, 'download-zip');
      if (!res.headersSent) res.status(500).send({ error: err.message });
      else try { res.end(); } catch (_) {}
    });
    archive.on('warning', (err) => console.warn('[zip] uyarı:', err.message));

    archive.pipe(res);

    const used = new Set();
    let totalBytes = 0;
    for (let i = 0; i < images.length; i++) {
      const url = images[i];
      try {
        const response = await axios({
          url,
          method: 'GET',
          responseType: 'stream',
          timeout: Math.max(5, Math.min(120, s.proxyTimeout || 30)) * 1000,
          httpsAgent: keepAliveAgent
        });
        const name = safeZipName(url, i, used);
        let fileBytes = 0;
        response.data.on('data', (c) => {
          fileBytes += c.length;
          totalBytes += c.length;
          if (totalBytes > maxTotal) {
            try { response.data.destroy(new Error('ZIP toplam boyut aşımı')); } catch (_) {}
            try { archive.abort(); } catch (_) {}
          }
        });
        archive.append(response.data, { name });
        await new Promise((resolve) => {
          response.data.on('end', resolve);
          response.data.on('error', resolve);
          response.data.on('close', resolve);
        });
        if (totalBytes > maxTotal) break;
      } catch (err) {
        console.error(`ZIP resim indirilemedi: ${url}`, err.message);
      }
    }
    if (totalBytes > maxTotal) {
      fail(ctx.stats, 'download-zip');
      if (ctx.logEvent) ctx.logEvent('download-zip', 'boyut limiti aşıldı', false);
      if (!res.headersSent) return res.status(413).json({ error: 'ZIP toplam boyut limiti aşıldı' });
      try { res.end(); } catch (_) {}
      return;
    }
    try {
      await archive.finalize();
      if (ctx.logEvent) ctx.logEvent('download-zip', `${images.length} resim`, true);
    } catch (err) {
      fail(ctx.stats, 'download-zip');
      if (!res.headersSent) res.status(500).json({ error: err.message });
    }
  });

  const handleElectronFile = async (req, res) => {
    count(ctx.stats, 'electron-file');
    if (!checkAuth(req, res, 'electron-file')) return;
    // Yeni istemci: /electron-file?url=<encodeURIComponent(src)>
    // Eski istemci: /electron-file/<ham-url> (query'li URL'lerde kırılır, geriye uyumluluk için)
    let param = (req.query && req.query.url) || req.params[0] || '';
    if (typeof param !== 'string') param = String(param);
    // Express param'ı kısmen decode edebilir; tam URL'yi kurtarmaya çalış
    if (param.includes('%')) {
      try {
        const decoded = decodeURIComponent(param);
        // decode sonrası http(s) elde edildiyse onu kullan
        if (/^https?:\/\//i.test(decoded)) param = decoded;
      } catch (_) {}
    }
    if (/^https?:\/\//i.test(param)) {
      const target = checkTarget(param, res, 'electron-file');
      if (!target) return;
      const remoteUrl = target.url;
      try {
        const s = ctx.getSettings();
        const response = await axios({
          method: 'GET',
          url: remoteUrl,
          responseType: 'stream',
          timeout: Math.max(5, Math.min(120, s.proxyTimeout || 30)) * 1000,
          headers: {
            'User-Agent': 'Mozilla/5.0',
            'Referer': new URL(remoteUrl).origin,
            'Connection': 'keep-alive'
          },
          httpsAgent: keepAliveAgent
        });

        const contentType = response.headers['content-type'] || 'application/octet-stream';
        res.set('Content-Type', contentType);
        res.set('Access-Control-Allow-Origin', '*');

        const urlPath = new URL(remoteUrl).pathname;
        const fileName = path.basename(urlPath) || ('file_' + Date.now());
        res.set('Content-Disposition', `inline; filename="${fileName}"`);

        response.data.pipe(res);
        if (ctx.logEvent) {
          try {
            ctx.logEvent('electron-file', new URL(remoteUrl).hostname, true);
          } catch (_) {}
        }
        response.data.on('error', (err) => {
          console.error('[electron-file] Stream hatası:', err.message);
          if (!res.headersSent) res.sendStatus(502);
        });
      } catch (err) {
        fail(ctx.stats, 'electron-file');
        console.error('[electron-file] İndirme hatası:', err.message);
        if (!res.headersSent) res.status(502).json({ error: err.message });
      }
    } else {
      // Yerel temp dosyası - path traversal korumalı
      if (!isSafeTempName(param)) return res.sendStatus(400);
      const filePath = path.join(ctx.tempDir, param);
      if (!fs.existsSync(filePath)) return res.sendStatus(404);
      res.sendFile(filePath);
    }
  };
  // Query-string'li yeni kullanım + eski path'li kullanım (geriye uyumlu)
  expressApp.get('/electron-file', limFile, handleElectronFile);
  expressApp.get('/electron-file/*', limFile, handleElectronFile);

  return { limiters: [limProxy, limImage, limVerify, limZip, limFile] };
}

module.exports = { registerProxyRoutes };
