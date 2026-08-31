const express = require('express');
const { createServer } = require('http');
const path = require('path');
const axios = require('axios');
const https = require('https');
const iconv = require('iconv-lite');
const fs = require('fs');
const { app, ipcMain } = require('electron');
const archiver = require('archiver');
let puppeteer;
try {
  puppeteer = require('puppeteer');
} catch(e) {}

let ioInstance = null;

function setIo(io) {
  ioInstance = io;
}

const IMAGE_CACHE = new Map();

const keepAliveAgent = new https.Agent({
    maxSockets: 100,
    maxFreeSockets: 10,
    timeout: 60000,
    freeSocketTimeout: 30000,
    rejectUnauthorized: false,
    keepAlive: true
});

function initProxyServer(PORT, inspectorScript) {
  const expressApp = express();
  const httpServer = createServer(expressApp);

  expressApp.use(express.json({ limit: '50mb' }));

  expressApp.use((req, res, next) => {
    res.set('Access-Control-Allow-Origin', '*');
    res.set('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.set('Access-Control-Allow-Headers', '*');
    if (req.method === 'OPTIONS') return res.sendStatus(200);
    next();
  });

  expressApp.use(express.static(app.getAppPath()));

  expressApp.get('/health', (req, res) => {
    res.json({ status: 'ok', uptime: process.uptime() });
  });

  expressApp.get('/proxy', async (req, res) => {
    let url = req.query.url;
    let mode = req.query.mode || 'static';
    if (!url) return res.status(400).json({ error: 'URL parametresi gerekli' });
    if (!/^https?:\/\//.test(url)) url = 'https://' + url;

    try {
      let html = '';
      let baseUrl = new URL(url).origin;
      let contentType = 'text/html';

      if (mode === 'dynamic' && puppeteer) {
        console.log(`🌐 Proxy (Dynamic/Puppeteer): ${url}`);
        const browser = await puppeteer.launch({
          headless: 'new',
          args: ['--no-sandbox', '--disable-setuid-sandbox']
        });
        const page = await browser.newPage();
        await page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36');

        await page.goto(url, { waitUntil: 'networkidle2', timeout: 30000 });

        // Auto-scroll to trigger lazy loading
        await page.evaluate(async () => {
          await new Promise((resolve) => {
            let totalHeight = 0;
            const distance = 300;
            const timer = setInterval(() => {
              const scrollHeight = document.body.scrollHeight;
              window.scrollBy(0, distance);
              totalHeight += distance;
              if(totalHeight >= scrollHeight - window.innerHeight || totalHeight > 10000){
                clearInterval(timer);
                resolve();
              }
            }, 100);
          });
        });

        html = await page.content();
        await browser.close();

      } else {
        const response = await axios.get(url, {
        timeout: 30000,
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
      } // End of else block for axios

      if (/<head([^>]*)>/i.test(html)) {
        html = html.replace(/<head([^>]*)>/i, `<head$1><base href="${baseUrl}/">`);
      } else {
        html = `<base href="${baseUrl}/">` + html;
      }

      html = html.replace(/<meta[^>]*http-equiv=["']?X-Frame-Options["']?[^>]*>/gi, '');
      html = html.replace(/<meta[^>]*http-equiv=["']?Content-Security-Policy["']?[^>]*>/gi, '');

      if (inspectorScript) {
        const scriptTag = `<script>${inspectorScript}<\/script>`;
        html = /<\/body>/i.test(html)
          ? html.replace(/<\/body>/i, scriptTag + '</body>')
          : html + scriptTag;
      }

      html = html.replace(/<meta[^>]*charset=["']?[^"'>]+["']?[^>]*>/gi, '<meta charset="utf-8">');

      res.set('Content-Type', 'text/html; charset=utf-8');
      res.set('X-Frame-Options', 'ALLOWALL');
      res.removeHeader('Content-Security-Policy');
      res.send(html);

      console.log(`🌐 Proxy: ${url}`);
    } catch (error) {
      console.error('Proxy hatası:', error.message);
      const statusCode = error.response?.status || 502;
      const errorHtml = `<!DOCTYPE html>
<html lang="tr"><head><meta charset="UTF-8"><title>Hata</title>
<style>body{font-family:sans-serif;background:#1e1e2d;color:#fff;display:flex;align-items:center;justify-content:center;height:100vh;margin:0}
.card{background:#2b2b40;padding:40px;border-radius:16px;text-align:center;max-width:500px;border-top:4px solid #f1416c}
h2{color:#f1416c}p{color:#a1a5b7}code{background:#151521;padding:8px;border-radius:6px;color:#50cd89;display:block;margin-top:10px;word-break:break-all}</style>
</head><body><div class="card">
<div style="font-size:48px">🔌</div>
<h2>Hata ${statusCode}</h2>
<p>Hedef site yüklenemedi.</p>
<code>${error.message}</code>
</div>
<script>if(window.parent){window.parent.postMessage({type:'sitebot-proxy-error',status:${statusCode},message:'${error.message}'},'*')}</script>
</body></html>`;
      res.status(statusCode).set('Content-Type', 'text/html; charset=utf-8').send(errorHtml);
    }
  });

  expressApp.post('/verify-images', async (req, res) => {
    const { images, minWidth = 100, maxBytes = 5000000 } = req.body;
    if (!Array.isArray(images)) return res.status(400).json({ error: 'images array required' });

    let sizeOf;
    try {
      const mod = require('image-size');
      sizeOf = mod.imageSize || mod.default || mod;
    } catch (e) {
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

        if (IMAGE_CACHE.has(url)) {
          const cached = IMAGE_CACHE.get(url);
          if (cached.error) throw new Error('Cached: ' + cached.error);
          if (cached.width >= minWidth) return { src: url, ...cached, alt: altText, checked: true };
          throw new Error(`Cached: Küçük resim (${cached.width}px)`);
        }

        const response = await axios({
          method: 'get', url,
          responseType: 'stream',
          timeout: 8000,
          headers: { 'User-Agent': 'Mozilla/5.0', 'Connection': 'keep-alive' },
          httpsAgent: keepAliveAgent
        });

        if (response.status !== 200) throw new Error('HTTP ' + response.status);

        const ct = response.headers['content-type'] || '';
        if (!ct.startsWith('image/')) throw new Error('image/ değil: ' + ct);

        return new Promise((resolve, reject) => {
          let buffer = Buffer.alloc(0);
          let done = false;

          response.data.on('data', (chunk) => {
            if (done) return;
            buffer = Buffer.concat([buffer, chunk]);
            if (buffer.length > maxBytes) {
              done = true;
              response.data.destroy();
              return reject(new Error('Resim çok büyük'));
            }
            try {
              const dim = sizeOf(buffer);
              if (dim) {
                // Sadece geçerli büyüklükteyse erken çıkış yap.
                // Eğer küçük bir boyut (örn: 160px EXIF thumbnail) okuduysa,
                // stream'in devam etmesine izin ver.
                if (dim.width >= minWidth) {
                  done = true;
                  response.data.destroy();
                  IMAGE_CACHE.set(url, { width: dim.width, height: dim.height });
                  resolve({ src: url, width: dim.width, height: dim.height, alt: altText, checked: true });
                }
              }
            } catch (_) { }
          });

          response.data.on('end', () => {
            if (done) return;
            try {
              const dim = sizeOf(buffer);
              IMAGE_CACHE.set(url, { width: dim.width, height: dim.height });
              dim.width >= minWidth
                ? resolve({ src: url, width: dim.width, height: dim.height, alt: altText, checked: true })
                : reject(new Error(`Küçük: ${dim.width}px`));
            } catch (e) { reject(new Error('Format parse hatası')); }
          });
          response.data.on('error', (err) => { if (!done) reject(err); });
        });
      }));

      for (const r of results) {
        if (r.status === 'fulfilled' && r.value) validImages.push(r.value);
        else if (r.status === 'rejected') failedImages.push(r.reason?.message || 'Bilinmeyen hata');

        processedCount++;
        if (ioInstance) {
          ioInstance.emit('verify-progress', { processed: processedCount, total: totalCount });
        }
      }
    }

    console.log(`🖼️  verify-images → Toplam: ${images.length} | Geçerli: ${validImages.length} | Elenen: ${failedImages.length}`);
    res.json({ success: validImages, failed: failedImages });
  });

  expressApp.get('/proxy-image', async (req, res) => {
    const { url } = req.query;
    if (!url) return res.status(400).json({ error: 'URL parametresi gerekli' });
    try {
      const response = await axios({
        method: 'get',
        url: url,
        responseType: 'stream',
        timeout: 10000,
        headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' },
        httpsAgent: keepAliveAgent
      });
      res.set('Access-Control-Allow-Origin', '*');
      res.set('Content-Type', response.headers['content-type'] || 'image/jpeg');
      response.data.pipe(res);
    } catch (error) {
      console.error(`proxy-image error: ${url}`, error.message);
      res.status(500).send('Resim yüklenemedi');
    }
  });

  expressApp.post('/download-zip', async (req, res) => {
    const { images } = req.body;
    if (!Array.isArray(images) || images.length === 0) return res.status(400).json({ error: 'images array required' });

    res.set('Content-Type', 'application/zip');
    res.set('Content-Disposition', `attachment; filename="images-${Date.now()}.zip"`);

    const archive = new archiver.ZipArchive({ zlib: { level: 9 } });
    archive.on('error', (err) => res.status(500).send({ error: err.message }));

    archive.pipe(res);

    for (let i = 0; i < images.length; i++) {
      const url = images[i];
      try {
        const response = await axios({
          url,
          method: 'GET',
          responseType: 'stream',
          httpsAgent: keepAliveAgent
        });
        const ext = path.extname(url.split('?')[0]) || '.jpg';
        archive.append(response.data, { name: `image_${i + 1}${ext}` });
      } catch (err) {
        console.error(`ZIP resim indirilemedi: ${url}`, err.message);
      }
    }
    await archive.finalize();
  });

  ipcMain.handle('download-image', async (e, url) => {
    const name = Date.now() + path.extname(url.split('?')[0]);
    const savePath = path.join(app.getPath('temp'), name);

    const res = await axios({
      url,
      method: 'GET',
      responseType: 'stream',
      httpsAgent: keepAliveAgent
    });

    await new Promise((resolve, reject) => {
      const writer = fs.createWriteStream(savePath);
      res.data.pipe(writer);
      writer.on('finish', resolve);
      writer.on('error', reject);
    });
    return name;
  });

  expressApp.get('/electron-file/*', async (req, res) => {
    const param = req.params[0];
    if (/^https?:\/\//i.test(param)) {
      const remoteUrl = param;
      try {
        const response = await axios({
          method: 'GET',
          url: remoteUrl,
          responseType: 'stream',
          timeout: 15000,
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
        response.data.on('error', (err) => {
          console.error('[electron-file] Stream hatası:', err.message);
          if (!res.headersSent) res.sendStatus(502);
        });
      } catch (err) {
        console.error('[electron-file] İndirme hatası:', err.message);
        res.status(502).json({ error: err.message });
      }
    } else {
      const filePath = path.join(app.getPath('temp'), param);
      if (!fs.existsSync(filePath)) return res.sendStatus(404);
      res.sendFile(filePath);
    }
  });

  httpServer.listen(PORT, () => {
    console.log(`🚀 Proxy & Express Server çalışıyor → http://localhost:${PORT}`);
  });

  httpServer.on('error', (err) => {
    if (err.code === 'EADDRINUSE') {
      console.error(`⚠️ Port ${PORT} kullanımda! Farklı port denenecek...`);
      httpServer.listen(PORT + 1);
    }
  });

  return httpServer;
}

module.exports = {
  initProxyServer,
  setIo
};
