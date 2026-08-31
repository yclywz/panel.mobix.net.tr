// main.js - Refactored Mobix Client Entrance
require('./src/logger'); // Initializes electron-log and overrides console
const { app } = require('electron');
const path = require('path');
const fs = require('fs');

const { loadSettings, initSettingsIPC } = require('./src/settingsManager');
const windowManager = require('./src/windowManager');
const trayManager = require('./src/trayManager');
const updater = require('./src/updater');
const tempManager = require('./src/tempManager');
const { initProxyServer, setIo } = require('./src/proxyServer');
const { initSocketServer } = require('./src/socketManager');

const gotTheLock = app.requestSingleInstanceLock();
if (!gotTheLock) {
  app.quit();
} else {
  app.on('second-instance', (event, commandLine) => {
    const win = windowManager.getMainWindow();
    if (win) {
      if (win.isMinimized()) win.restore();
      win.show();
      win.focus();
    }
  });
}

function getInspectorScript() {
  const candidates = [
    path.join(process.resourcesPath || '', 'js', 'inspector.js'),
    path.join(__dirname, 'js', 'inspector.js'),
  ];
  for (const p of candidates) {
    try {
      if (fs.existsSync(p)) {
        console.log('[inspector] Bulundu:', p);
        return fs.readFileSync(p, 'utf-8');
      }
    } catch (_) { }
  }
  console.warn('[inspector] Bulunamadi, enjeksiyon atlandi.');
  return '';
}

global.isQuitting = false;
app.on('before-quit', () => {
  global.isQuitting = true;
  tempManager.cleanupTempFiles();
});

app.whenReady().then(() => {
  console.log('--- Mobix Client Başlatılıyor ---');

  if (process.defaultApp) {
    app.setAsDefaultProtocolClient('mobixsys', process.execPath, [path.resolve(process.argv[1])]);
  } else {
    app.setAsDefaultProtocolClient('mobixsys');
  }

  // 1. Ayarları ve IPC'yi Başlat
  const settings = loadSettings();
  initSettingsIPC();
  windowManager.initWindowIPC();

  // 2. Başlangıçta temp temizliği
  tempManager.cleanupTempFiles();

  // 3. Sunucu servislerini başlat
  const inspectorScript = getInspectorScript();
  const PORT = settings.port || 34561;
  const httpServer = initProxyServer(PORT, inspectorScript);
  const io = initSocketServer(httpServer);
  setIo(io);

  // 4. Arayüzleri Başlat
  windowManager.createWindow();
  trayManager.initTray();

  // 5. Otomatik Güncelleyici
  updater.initAutoUpdater();

  // Startup ayarını uygula
  app.setLoginItemSettings({
    openAtLogin: settings.startWithWindows,
    name: 'Mobixsys',
    path: app.getPath('exe'),
    args: app.isPackaged ? [] : [app.getAppPath()]
  });
});

app.on('window-all-closed', () => {
  // Arkaplanda proxy sunucusunun devam etmesi için app.quit() çağrılmıyor
});

app.on('activate', () => {
  const win = windowManager.getMainWindow();
  if (!win) {
    windowManager.createWindow();
  } else {
    win.show();
  }
});
