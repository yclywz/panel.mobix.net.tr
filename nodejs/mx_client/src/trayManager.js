const { app, Tray, Menu, nativeImage, ipcMain, Notification } = require('electron');
const path = require('path');
const fs = require('fs');
const windowManager = require('./windowManager');
const { getIconPath, supportsBalloon } = require('./platformHelper');

let tray = null;

function ensureVisibleWindow() {
  let win = windowManager.getMainWindow();
  if (!win || win.isDestroyed()) {
    try {
      win = windowManager.createWindow();
    } catch (e) {
      console.warn('[tray] pencere açılamadı:', e.message);
      return null;
    }
  }
  if (win.isMinimized()) win.restore();
  win.show();
  win.focus();
  return win;
}

function showNotification(baslik, mesaj, tip = 'info', sure = 5000) {
  // Linux/macOS: sistem bildirimi kullan (displayBalloon sadece Windows)
  if (!supportsBalloon()) {
    try {
      if (Notification.isSupported()) {
        new Notification({ title: baslik, body: mesaj }).show();
      }
    } catch (e) {
      console.warn('[bildirim] Notification hatası:', e.message);
    }
    return;
  }
  if (!tray || tray.isDestroyed()) return;
  try {
    const ikonMap = { info: 'info', warning: 'warning', error: 'error' };
    tray.displayBalloon({
      title: baslik,
      content: mesaj,
      iconType: ikonMap[tip] || 'info',
      noSound: false,
      respectQuietTime: true,
      largeIcon: false
    });
  } catch (e) {
    console.warn('[bildirim] displayBalloon hatası:', e.message);
  }
}

function initTray() {
  const iconPath = getIconPath(app);
  const fallbackIcon = nativeImage.createFromDataURL('data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAYAAAAf8/9hAAAAAXNSR0IArs4c6QAAAARnQU1BAACxjwv8YQUAAAAJcEhZcwAAEnQAABJ0Ad5mH3gAAAAkSURBVDhPYxgFowA2wEhcjAyYkEUYGMlkM0x1NMIoGAWjYHwAADYpAB4xH7t+AAAAAElFTkSuQmCC');
  let trayIconToUse = fallbackIcon;
  if (iconPath && fs.existsSync(iconPath)) {
    // Linux'ta 16x16'ya küçültülmüş ikon tray'de daha düzgün görünür
    try {
      const img = nativeImage.createFromPath(iconPath);
      trayIconToUse = process.platform === 'linux' ? img.resize({ width: 32, height: 32 }) : img;
      if (trayIconToUse.isEmpty()) trayIconToUse = fallbackIcon;
    } catch (_) {
      trayIconToUse = iconPath;
    }
  }

  try {
    tray = new Tray(trayIconToUse);
    const contextMenu = Menu.buildFromTemplate([
      { label: 'Mobixsys', enabled: false },
      { type: 'separator' },
      { label: 'Göster', click: () => ensureVisibleWindow() },
      { label: 'Ayarlar', click: () => windowManager.openSettingsWindow() },
      { type: 'separator' },
      { label: 'Çıkış', click: () => { global.isQuitting = true; app.quit(); } }
    ]);

    tray.setToolTip('Mobixsys');
    tray.setContextMenu(contextMenu);

    tray.on('click', () => {
      const win = windowManager.getMainWindow();
      if (!win || win.isDestroyed()) {
        ensureVisibleWindow();
        return;
      }
        if (win.isVisible()) {
          if (win.isFocused()) {
            win.hide();
          } else {
            win.focus();
          }
        } else {
          win.show();
          win.focus();
        }
    });

    ipcMain.on('show-notification', (event, { baslik, mesaj, tip }) => {
      showNotification(baslik || 'Mobixsys', mesaj || '', tip || 'info');
    });

  } catch (error) {
    console.error('[tray] başlatma hatası:', error.message);
  }
}

module.exports = {
  initTray,
  showNotification
};
