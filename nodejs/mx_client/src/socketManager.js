const { Server } = require('socket.io');
const { ipcMain } = require('electron');
const windowManager = require('./windowManager');
const { showNotification } = require('./trayManager');

function initSocketServer(httpServer) {
  const io = new Server(httpServer, {
    cors: {
      origin: '*', // İzin verilecek domainler
      methods: ['GET', 'POST']
    },
    maxHttpBufferSize: 1e8 // 100 MB maks boyut, resim yüklemeleri için çok önemli!
  });

  io.on('connection', (socket) => {
    console.log(`✅ Yeni bağlantı: ${socket.id}`);

    const mainWindow = windowManager.getMainWindow();
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('socket-baglanti', {
        id: socket.id,
        zaman: new Date().toLocaleTimeString('tr-TR')
      });
    }

    socket.on('upload-images', async (payload) => {
      console.log(`📩 [${socket.id}] resim yükleme isteği:`, payload.images?.length, 'adet');
      try {
        const formData = new FormData();
        
        payload.images.forEach(img => {
          // data:image/png;base64,xxxxxxxx -> xxxxxxxx kısmını al
          const base64Data = img.data.split(',')[1];
          const buffer = Buffer.from(base64Data, 'base64');
          
          // Form-Data'ya Blob olarak ekle
          const blob = new Blob([buffer], { type: img.type });
          formData.append('files', blob, img.name);
        });

        // Uzak sunucu adresi (test API)
        const remoteUrl = 'https://httpbin.org/post';

        console.log('📤 Uzak sunucuya paket (FormData) iletiliyor:', remoteUrl);
        
        const response = await fetch(remoteUrl, {
          method: 'POST',
          body: formData
        });

        if (!response.ok) {
          throw new Error('HTTP ' + response.status);
        }

        const data = await response.json();
        console.log('✅ Uzak sunucu post cevabı alındı (Test verisi).');
        socket.emit('upload-response', { success: true, data });

      } catch (err) {
        console.error('Upload Error:', err.message);
        socket.emit('upload-response', { success: false, error: err.message });
      }
    });

    socket.on('webden-veri', (data) => {
      console.log('📩 Gelen veri:', data);

      if (!mainWindow || !mainWindow.isVisible() || !mainWindow.isFocused()) {
        const ozet = data.url || data.mesaj || data.type || 'Yeni veri alındı';
        showNotification('Veri Alındı', String(ozet).substring(0, 100), 'info');
      }

      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('yeni-veri', {
          ...data,
          socketId: socket.id,
          zaman: new Date().toLocaleTimeString('tr-TR')
        });
      }

      socket.emit('electron-cevap', {
        success: true,
        mesaj: 'Veri başarıyla alındı ✓',
        zaman: new Date().toLocaleTimeString('tr-TR')
      });
    });

    socket.on('disconnect', (reason) => {
      console.log(`❌ Bağlantı kesildi: ${socket.id} - ${reason}`);
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('socket-ayrildi', {
          id: socket.id,
          zaman: new Date().toLocaleTimeString('tr-TR')
        });
      }
    });

  });

  ipcMain.on('elektrona-gonder', (event, data) => {
    io.emit('elektron-mesaj', data);
  });

  return io;
}

module.exports = {
  initSocketServer
};
