const { app } = require('electron');
const path = require('path');
const fs = require('fs');

function cleanupTempFiles(maxAgeMs = 24 * 60 * 60 * 1000) { // Default 1 day
  const tempDir = app.getPath('temp');
  console.log('[tempManager] Geçici dosyalar temizleniyor...', tempDir);

  try {
    const files = fs.readdirSync(tempDir);
    const now = Date.now();
    let deletedCount = 0;

    files.forEach(file => {
      const filePath = path.join(tempDir, file);
      
      // Sadece uygulama tarafından oluşturulan veya muhtemel çöp dosyaları temizle.
      // Biz URL'den (sayı + uzantı) ya da 'file_' şeklindeki dosyaları oluşturuyoruz.
      if (!/^\d+\.\w+$/.test(file) && !file.startsWith('file_')) {
          return; 
      }

      try {
        const stats = fs.statSync(filePath);
        if (stats.isFile() && (now - stats.mtimeMs > maxAgeMs)) {
          fs.unlinkSync(filePath);
          deletedCount++;
        }
      } catch (e) {
        // yetki hatası vs. (görmezden gel)
      }
    });

    if (deletedCount > 0) {
      console.log(`[tempManager] ${deletedCount} adet eski geçici dosya başarıyla silindi.`);
    } else {
      console.log(`[tempManager] Silinecek eski dosya bulunamadı.`);
    }
  } catch (error) {
    console.error('[tempManager] Temp temizleme hatası:', error.message);
  }
}

module.exports = {
  cleanupTempFiles
};
