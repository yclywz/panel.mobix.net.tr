const { initProxyServer, setIo } = require('./src/proxyServer');
const { initSocketServer } = require('./src/socketManager');
const fs = require('fs');
const path = require('path');

// Portu ortam değişkeninden veya varsayılan 34562'den al
const PORT = process.env.PORT || 34562;

// Inspector script içeriğini oku (varsa)
function getInspectorScript() {
  const p = path.join(__dirname, 'js', 'inspector.js');
  try {
    if (fs.existsSync(p)) {
      console.log('[inspector] Bulundu:', p);
      return fs.readFileSync(p, 'utf-8');
    }
  } catch (_) {}
  console.log('[inspector] Bulunamadi, enjeksiyon atlandi.');
  return '';
}

const inspectorScript = getInspectorScript();

// 1. Sunucu servislerini başlat
const httpServer = initProxyServer(PORT, inspectorScript);

// 2. Socket.IO sunucusunu başlat
const io = initSocketServer(httpServer);
setIo(io);

console.log('--- mx_webapp Standalone Sunucusu Başlatıldı ---');
