// src/server/socketService.js - Electron bağımsız Socket.IO servisi
// ctx: { getSettings, stats,
//        events: { onConnect({id}), onDisconnect({id}), onWebData(data, socketId) } }
const { Server } = require('socket.io');

function initSocketService(httpServer, ctx) {
  const getOrigins = () => {
    const list = (ctx.getSettings() && Array.isArray(ctx.getSettings().corsOrigins) ? ctx.getSettings().corsOrigins : []).filter(Boolean);
    return list.length === 0 ? '*' : list;
  };
  const io = new Server(httpServer, {
    cors: {
      origin: getOrigins(),
      methods: ['GET', 'POST']
    },
    maxHttpBufferSize: 1e8 // 100 MB
  });

  io.use((socket, next) => {
    try {
      const s = ctx.getSettings();
      const token = (s.proxyToken || '').trim();
      if (!token) return next();
      const got = (socket.handshake.auth && socket.handshake.auth.token) || socket.handshake.query.token || '';
      if (String(got) === token) return next();
      return next(new Error('yetkisiz: socket token gerekli'));
    } catch (_) {
      return next();
    }
  });

  io.on('connection', (socket) => {
    console.log(`✅ Yeni bağlantı: ${socket.id}`);
    ctx.stats.sockets.connections += 1;
    ctx.stats.sockets.total += 1;

    try {
      if (ctx.events && ctx.events.onConnect) ctx.events.onConnect({ id: socket.id });
    } catch (_) {}

    socket.on('upload-images', async (payload) => {
      console.log(`📩 [${socket.id}] resim yükleme isteği:`, payload && payload.images?.length, 'adet');
      const s = ctx.getSettings();
      const remoteUrl = (s.uploadEndpoint || '').trim();
      if (!remoteUrl) {
        return socket.emit('upload-response', {
          success: false,
          error: 'Yükleme endpointi tanımlı değil (Ayarlar → Sunucu → Yükleme Endpoint)'
        });
      }
      try {
        const formData = new FormData();

        (payload.images || []).forEach((img) => {
          const base64Data = String(img.data || '').split(',')[1];
          if (!base64Data) return;
          const buffer = Buffer.from(base64Data, 'base64');
          const blob = new Blob([buffer], { type: img.type });
          formData.append('files', blob, img.name);
        });

        console.log('📤 Uzak sunucuya paket (FormData) iletiliyor:', remoteUrl);

        const response = await fetch(remoteUrl, {
          method: 'POST',
          body: formData
        });

        if (!response.ok) {
          throw new Error('HTTP ' + response.status);
        }

        const data = await response.json();
        console.log('✅ Uzak sunucu cevabı alındı.');
        socket.emit('upload-response', { success: true, data });
      } catch (err) {
        ctx.stats.errors.total += 1;
        console.error('Upload Error:', err.message);
        socket.emit('upload-response', { success: false, error: err.message });
      }
    });

    socket.on('webden-veri', (data) => {
      ctx.stats.sockets.messagesIn += 1;
      console.log('📩 Gelen veri:', data);
      try {
        if (ctx.events && ctx.events.onWebData) ctx.events.onWebData(data || {}, socket.id);
      } catch (_) {}
      socket.emit('electron-cevap', {
        success: true,
        mesaj: 'Veri başarıyla alındı ✓',
        zaman: new Date().toLocaleTimeString('tr-TR')
      });
    });

    socket.on('disconnect', (reason) => {
      console.log(`❌ Bağlantı kesildi: ${socket.id} - ${reason}`);
      ctx.stats.sockets.connections = Math.max(0, ctx.stats.sockets.connections - 1);
      try {
        if (ctx.events && ctx.events.onDisconnect) ctx.events.onDisconnect({ id: socket.id });
      } catch (_) {}
    });
  });

  return {
    io,
    broadcast(event, data) {
      try {
        io.emit(event, data);
      } catch (_) {}
    }
  };
}

module.exports = { initSocketService };
