const { autoUpdater } = require('electron-updater');
const { app, ipcMain } = require('electron');
const windowManager = require('./windowManager');
const { showNotification } = require('./trayManager');

function sendUpdateStatus(data) {
  const mainWindow = windowManager.getMainWindow();
  const settingsWindow = windowManager.getSettingsWindow();
  
  [mainWindow, settingsWindow].forEach(win => {
    if (win && !win.isDestroyed()) {
      try { win.webContents.send('update-status', data); } catch (_) { }
    }
  });
}

function initAutoUpdater() {
  if (!app.isPackaged) {
    console.log('[updater] Gelistirme ortami, guncelleme atlandi.');
    return;
  }

  autoUpdater.autoDownload = false;        
  autoUpdater.autoInstallOnAppQuit = true; 
  autoUpdater.allowDowngrade = false;

  autoUpdater.on('checking-for-update', () => {
    console.log('[updater] Guncelleme kontrol ediliyor...');
    sendUpdateStatus({ type: 'checking' });
  });

  autoUpdater.on('update-available', (info) => {
    console.log(`[updater] Guncelleme mevcut: v${info.version}`);
    sendUpdateStatus({ type: 'available', version: info.version, releaseDate: info.releaseDate });
    showNotification(
      'Güncelleme Mevcut!',
      `Mobixsys v${info.version} hazir. Ayarlar > Hakkinda bolumunden indirin.`,
      'info'
    );
  });

  autoUpdater.on('update-not-available', (info) => {
    console.log('[updater] Uygulama guncel.');
    sendUpdateStatus({ type: 'up-to-date', version: info.version });
  });

  autoUpdater.on('download-progress', (progress) => {
    const pct = Math.round(progress.percent);
    const speed = Math.round(progress.bytesPerSecond / 1024); // KB/s
    sendUpdateStatus({ type: 'downloading', percent: pct, speed });
  });

  autoUpdater.on('update-downloaded', (info) => {
    console.log(`[updater] Indirildi: v${info.version}`);
    sendUpdateStatus({ type: 'downloaded', version: info.version });
    showNotification(
      'İndirme Tamamlandı',
      `v${info.version} yuklenmeye hazir. Uygulama kapandiginda kurulum baslar.`,
      'info'
    );
  });

  autoUpdater.on('error', (err) => {
    const msg = err.message || 'Bilinmeyen hata';
    console.warn('[updater] Hata:', msg);
    sendUpdateStatus({ type: 'error', message: msg });
  });

  setTimeout(() => {
    try { autoUpdater.checkForUpdates(); } catch (e) {
      console.warn('[updater] checkForUpdates hatasi:', e.message);
    }
  }, 10000);

  ipcMain.on('check-for-updates', () => {
    autoUpdater.checkForUpdates().catch(err => {
      console.warn('[updater] manual checkForUpdates hatasi:', err.message);
    });
  });

  ipcMain.on('download-update', () => {
    autoUpdater.downloadUpdate().catch(err => {
      console.warn('[updater] manual downloadUpdate hatasi:', err.message);
    });
  });

  ipcMain.on('install-update', () => {
    autoUpdater.quitAndInstall();
  });
}

module.exports = {
  initAutoUpdater
};
