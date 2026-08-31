const { Server } = require('socket.io');

function initSocketServer(httpServer) {
  const io = new Server(httpServer, {
    cors: {
      origin: '*', // İzin verilecek domainler
      methods: ['GET', 'POST']
    },
    maxHttpBufferSize: 1e8 // 100 MB maks boyut
  });

  io.on('connection', (socket) => {
    console.log(`✅ Yeni bağlantı: ${socket.id}`);

    socket.on('upload-images', async (payload) => {
      console.log(`📩 [${socket.id}] resim yükleme isteği:`, payload.images?.length, 'adet');
      try {
        const formData = new FormData();
        
        payload.images.forEach(img => {
          const base64Data = img.data.split(',')[1];
          const buffer = Buffer.from(base64Data, 'base64');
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
      console.log('📩 Gelen veri (webden-veri):', data);
      // Standalone versiyonda Electron penceresi olmadığı için 
      // veriyi arayüze göndermek yerine sadece konsola yazdırıyoruz.
      // İsteğe bağlı olarak başka bir veritabanına vs kaydedilebilir.

      socket.emit('electron-cevap', {
        success: true,
        mesaj: 'Veri sunucuya başarıyla ulaştı ✓',
        zaman: new Date().toLocaleTimeString('tr-TR')
      });
    });

    socket.on('disconnect', (reason) => {
      console.log(`❌ Bağlantı kesildi: ${socket.id} - ${reason}`);
    });

  });

  return io;
}

module.exports = {
  initSocketServer
};
