// server.js - mx_webapp: istemci kurmadan web üzerinden kullanım
// mx_client çekirdeğini (proxy/verify/zip/socket/inspector) aynen yeniden kullanır,
// yalnızca Electron olmadan 0.0.0.0 üzerinde dinler. Tüm ayarlar ENV ile verilir.
//
// Gerekli ENV:
//   PROXY_TOKEN   (zorunlu)  Tüm korumalı uçlar + socket için token
// İsteğe bağlı: PORT, BIND_HOST, CORS_ORIGINS, ALLOWED_DOMAINS, DATA_DIR,
//   PROXY_TIMEOUT, MIN_IMAGE_WIDTH, MAX_IMAGE_BYTES, ZIP_MAX_COUNT,
//   ZIP_MAX_MB, UPLOAD_ENDPOINT
const path = require('path');
const fs = require('fs');
const os = require('os');
const { startLocalServer } = require('../mx_client/src/server/bootstrap');

function splitList(v) {
  return String(v || '').split(',').map((s) => s.trim()).filter(Boolean);
}

function num(v, fallback, min, max) {
  const n = Number(v);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

async function main() {
  const token = String(process.env.PROXY_TOKEN || '').trim();
  if (!token) {
    console.error('❌ PROXY_TOKEN zorunlu (güvenlik: tokensız herkese açık proxy çalışmaz).');
    console.error('   Örnek: PROXY_TOKEN=$(openssl rand -hex 24) npm start');
    process.exit(1);
  }

  const port = num(process.env.PORT, 34562, 1, 65535);
  const dataDir = process.env.DATA_DIR || path.join(os.tmpdir(), 'mx-webapp-data');
  const tempDir = path.join(dataDir, 'tmp');
  fs.mkdirSync(tempDir, { recursive: true });

  const settings = {
    port,
    proxyTimeout: num(process.env.PROXY_TIMEOUT, 30, 5, 120),
    minImageWidth: num(process.env.MIN_IMAGE_WIDTH, 100, 10, 2000),
    maxImageBytes: num(process.env.MAX_IMAGE_BYTES, 5 * 1000000, 1, 50 * 1000000),
    allowedDomains: splitList(process.env.ALLOWED_DOMAINS),
    uploadEndpoint: String(process.env.UPLOAD_ENDPOINT || '').trim(),
    proxyToken: token,
    corsOrigins: splitList(process.env.CORS_ORIGINS),
    zipMaxCount: num(process.env.ZIP_MAX_COUNT, 100, 1, 500),
    zipMaxBytes: num(process.env.ZIP_MAX_MB, 200, 10, 1024) * 1024 * 1024
  };

  // Inspector: önce güncel mx_client kopyası, yoksa yerel fallback
  let inspectorScript = '';
  const candidates = [
    path.join(__dirname, '..', 'mx_client', 'js', 'inspector.js'),
    path.join(__dirname, 'js', 'inspector.js')
  ];
  for (const p of candidates) {
    try {
      if (fs.existsSync(p)) {
        inspectorScript = fs.readFileSync(p, 'utf-8');
        console.log('[inspector] Kullanılıyor:', p);
        break;
      }
    } catch (_) {}
  }
  if (!inspectorScript) console.warn('[inspector] Bulunamadı, enjeksiyon atlandı.');

  const handle = await startLocalServer({
    settings,
    tempDir,
    appVersion: require('./package.json').version,
    appPath: null,
    inspectorScript,
    host: process.env.BIND_HOST || '0.0.0.0'
  });

  if ((settings.corsOrigins || []).length === 0) {
    console.warn('⚠️ CORS_ORIGINS boş → tüm originler kabul ediliyor. Üretimde panel domainini yazın.');
  }
  if ((settings.allowedDomains || []).length === 0) {
    console.warn('⚠️ ALLOWED_DOMAINS boş → token bilen her hedefe proxy yapabilir (tasarlanan model).');
  }
  console.log(`--- mx_webapp hazır (port ${handle.getPort()}, data ${dataDir}) ---`);

  const shutdown = async () => {
    console.log('\nKapatılıyor...');
    try {
      await handle.close();
    } catch (_) {}
    process.exit(0);
  };
  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}

main().catch((e) => {
  console.error('❌ Başlatılamadı:', (e && e.message) || e);
  process.exit(1);
});
