const { app, Tray, Menu, nativeImage, ipcMain } = require('electron');
const path = require('path');
const fs = require('fs');
const windowManager = require('./windowManager');

let tray = null;

function showNotification(baslik, mesaj, tip = 'info', sure = 5000) {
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
  const iconPath = path.join(app.getAppPath(), 'mx.ico');
  const fallbackIcon = nativeImage.createFromDataURL('data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAYAAAAf8/9hAAAAAXNSR0IArs4c6QAAAARnQU1BAACxjwv8YQUAAAAJcEhZcwAAEnQAABJ0Ad5mH3gAAAAkSURBVDhPYxgFowA2wEhcjAyYkEUYGMlkM0x1NMIoGAWjYHwAADYpAB4xH7t+AAAAAElFTkSuQmCC');
  const trayIconToUse = fs.existsSync(iconPath) ? iconPath : fallbackIcon;

  try {
    tray = new Tray(trayIconToUse);
    const contextMenu = Menu.buildFromTemplate([
      { label: 'Mobixsys', enabled: false },
      { type: 'separator' },
      { label: 'Göster', click: () => { 
        const win = windowManager.getMainWindow();
        if (win) { win.show(); win.focus(); } 
      } },
      { label: 'Ayarlar', click: () => windowManager.openSettingsWindow() },
      { type: 'separator' },
      { label: 'Çıkış', click: () => { global.isQuitting = true; app.quit(); } }
    ]);

    tray.setToolTip('Mobixsys');
    tray.setContextMenu(contextMenu);

    tray.on('click', () => {
      const win = windowManager.getMainWindow();
      if (win) {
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
