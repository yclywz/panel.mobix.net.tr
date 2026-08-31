# Electron + Socket.IO + Alpine.js

## 📁 Dosyalar

| Dosya | Açıklama |
|-------|----------|
| `main.js` | Electron ana süreç + Socket.IO sunucu |
| `preload.js` | Güvenli IPC köprüsü |
| `index.html` | Electron penceresi (veri monitörü) |
| `web-sitesi.html` | Web sitenize eklenecek Alpine.js örneği |
| `package.json` | Proje yapılandırması |

## 🚀 Kurulum ve Çalıştırma

```bash
# Paketleri yükle
npm install

# Geliştirme modunda çalıştır
npm start

# Windows .exe oluştur
npm run build
```

## 📦 Build Sonrası

`dist/` klasöründe:
- `ElectronApp Setup 1.0.0.exe` → Windows kurulum dosyası

Kullanıcının makinesine sadece bu `.exe` kurulur.
**Node.js gerekmez!**

## 🔄 Veri Akışı

```
Web Sitesi (Alpine.js)
  socket.emit('webden-veri', { kullanici, mesaj, tip })
        ↓
  Socket.IO Server (Electron içinde - port 3456)
        ↓
  mainWindow.webContents.send('yeni-veri', data)  → Electron penceresi
  socket.emit('electron-cevap', { success, mesaj }) → Web sitesi
```

## ⚙️ Özelleştirme

- **Port değiştirmek için:** `main.js` içinde `const PORT = 3456;` satırını düzenleyin
- **Domain kısıtlamak için:** `cors: { origin: 'https://websiteniz.com' }`
- **Yeni event eklemek için:** `socket.on('yeni-event', ...)` ile main.js'e ekleyin
