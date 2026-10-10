# Mobix Client — Electron + Socket.IO + Proxy

Windows ve Linux destekli masaüstü istemci. `localhost` üzerinde HTTP proxy + Socket.IO
sunucusu çalıştırır, harici web siteleri bu sunucuya bağlanarak veri gönderir/alır.

## 🚀 Kurulum ve Çalıştırma

```bash
npm install

# Windows
npm start

# Linux (masaüstü olan makinede; root/sandbox sorunu için)
npm run start:linux

# Testler
npm test
```

> ⚠️ `node_modules` platformlar arası kopyalanmaz! Her makinede `npm install` çalıştırın.
> (Windows'tan kopyalanan `node_modules` Linux'ta `electron.exe ENOENT` hatası verir.)

## 📦 Build

```bash
npm run build:win    # Windows (NSIS setup.exe)
npm run build:linux  # Linux (AppImage + .deb)
npm run build        # ikisi birden
```

CI (`.github/workflows/build.yml`) her push'ta test + iki platformda build alır.

## 🔄 Veri Akışı

```
Web Sitesi (harici)
  io('http://localhost:34561', { auth: { token: '...' } })
  socket.emit('webden-veri', { ... })
        ↓
  Socket.IO Server (Electron içinde, yalnızca 127.0.0.1)
        ↓
  mainWindow.webContents.send('yeni-veri', data) → Electron penceresi
  socket.emit('electron-cevap', { success, mesaj }) → Web sitesi
```

### Web sitesi bağlantı örneği

```html
<script src="https://cdn.socket.io/4.7.4/socket.io.min.js"></script>
<script>
  const socket = io('http://localhost:34561');
  socket.on('connect_error', (e) => console.error('bağlanamadı:', e.message));
  socket.emit('webden-veri', { url: location.href, mesaj: 'merhaba' });
  socket.on('electron-cevap', (d) => console.log(d));
</script>
```

### Proxy kullanımı

```js
// HTML proxy (static veya dynamic/puppeteer mod)
fetch('http://localhost:34561/proxy?url=https://hedef-site.com');
fetch('http://localhost:34561/proxy?url=...&mode=dynamic');

// Resim doğrulama
fetch('http://localhost:34561/verify-images', { method: 'POST', ... }); // POST { images, minWidth, maxBytes }
```

## 🔐 Güvenlik Modeli

| Katman | Nasıl |
|---|---|
| Domain allowlist | `allowedDomains` boşsa **açık mod** (logda uyarı); doluysa yalnızca listedekiler + alt-domainleri |
| Rate-limit | `/proxy` 60/dk, `/proxy-image` 120/dk, `/verify-images` 30/dk, `/download-zip` 10/dk |
| Yerel dinleme | Sunucu yalnızca `127.0.0.1` dinler (LAN'a kapalı) |
| XSS/path-traversal | Hata sayfaları escape'li, temp dosya adları doğrulanır |
| Sertifika | `rejectUnauthorized` açık (MITM koruması) |

## ⚙️ Ayarlar (`settings.json`)

| Anahtar | Varsayılan | Açıklama |
|---|---|---|
| `port` | `34561` | Sunucu portu (değişiklik için yeniden başlatma gerekir) |
| `allowedDomains` | `[]` | Proxy izinli domainler (boş = tümü) |
| `uploadEndpoint` | `''` | `upload-images` hedefi (boş = kapalı) |
| `proxyTimeout` | `30` | Hedef site zaman aşımı (sn) |
| `minImageWidth` / `maxImageBytes` | `100` / `5MB` | Resim doğrulama eşikleri |
| `minimizeToTray` | `true` | Kapalıysa kapatma uygulamadan çıkar |
| `fullscreen`, `theme`, `startWithWindows` | | Pencere/başlangıç davranışları |

## 🩺 İzleme

```bash
curl http://localhost:34561/health
# {"status":"ok","version":"1.0.0","port":34561,"uptime":...,"pool":{...},"cacheSize":...,"stats":{...}}
```

Dashboard (ana pencere) port, aktif bağlantı ve istek sayısını gösterir.

## 🧩 Mimari

```
main.js (Electron main)
  └─ src/server/bootstrap.js → startLocalServer()
       ├─ src/server/proxyRoutes.js  (HTTP: /proxy, /verify-images, /proxy-image,
       │                              /download-zip, /electron-file, /health)
       ├─ src/server/socketService.js (Socket.IO)
       ├─ src/security.js   (allowlist, rate-limit, escape, URL doğrulama)
       ├─ src/lruCache.js   (sınırlı resim önbelleği)
       └─ src/browserPool.js (tek Chromium + kuyruklu dynamic render)
```

Ağır sunucu işi `utilityProcess` içinde izole çalışır (`src/server/child.js` +
`src/server/host.js`); çökerse ana pencere etkilenmez, otomatik yeniden başlatılır.

## 🔄 Otomatik Güncelleme

`package.json` → `build.publish` alanına GitHub `owner/repo` girilmelidir.
Windows'ta NSIS, Linux'ta **AppImage** güncellenebilir (`.deb` desteklemez).
