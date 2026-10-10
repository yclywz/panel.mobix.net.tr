// main.js - Mobix Client Entrance (Windows + Linux)
require('./src/logger'); // Initializes electron-log and overrides console
const { app, ipcMain } = require('electron');
const path = require('path');
const fs = require('fs');
const axios = require('axios');

const { loadSettings, initSettingsIPC, onSettingsSaved } = require('./src/settingsManager');
const windowManager = require('./src/windowManager');
const trayManager = require('./src/trayManager');
const updater = require('./src/updater');
const tempManager = require('./src/tempManager');
const { createServerHost } = require('./src/server/host');
const { parseWebUrl, isHostAllowed } = require('./src/security');

// Beklenmeyen hatalarda sessizce ölme - logla
process.on('uncaughtException', (err) => {
  console.error('[fatal] uncaughtException:', err && err.stack ? err.stack : err);
});
process.on('unhandledRejection', (reason) => {
  console.error('[fatal] unhandledRejection:', reason);
});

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

let serverHandle = null;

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

function getServerInfo() {
  const s = loadSettings();
  const info = serverHandle ? serverHandle.getInfo() : null;
  const st = (info && info.stats) || {
    startedAt: Date.now(),
    requests: { total: 0, byRoute: {} },
    errors: { total: 0, byKey: {} },
    sockets: { connections: 0, total: 0, messagesIn: 0 }
  };
  return {
    port: (info && info.port) || (s.port || 34561),
    wantedPort: s.port || 34561,
    version: app.getVersion(),
    uptime: process.uptime(),
    alive: info ? info.alive : false,
    restarts: (info && info.restarts) || 0,
    serverStartedAt: st.startedAt || null,
    connections: (st.sockets && st.sockets.connections) || 0,
    totalConnections: (st.sockets && st.sockets.total) || 0,
    messagesIn: (st.sockets && st.sockets.messagesIn) || 0,
    requests: (st.requests && st.requests.total) || 0,
    byRoute: (st.requests && st.requests.byRoute) || {},
    errors: (st.errors && st.errors.total) || 0,
    byKey: (st.errors && st.errors.byKey) || {},
    pool: (info && info.pool) || { renders: 0, browserAlive: false },
    cacheSize: (info && info.cacheSize) || 0,
    cacheHits: (st && st.cacheHits) || 0,
    recent: (info && Array.isArray(info.recent)) ? info.recent.slice(0, 50) : [],
    settings: {
      allowedDomains: Array.isArray(s.allowedDomains) ? s.allowedDomains.length : 0,
      tokenSet: !!(s.proxyToken && s.proxyToken.trim()),
      corsOrigins: Array.isArray(s.corsOrigins) ? s.corsOrigins.length : 0,
      proxyTimeout: s.proxyTimeout || 30,
      minImageWidth: s.minImageWidth || 100,
      maxImageMB: Math.round((s.maxImageBytes || 5000000) / 1000000),
      zipMaxCount: s.zipMaxCount || 100,
      zipMaxMB: Math.round((s.zipMaxBytes || 200 * 1024 * 1024) / 1024 / 1024),
      uploadOn: !!(s.uploadEndpoint && s.uploadEndpoint.trim())
    }
  };
}

function registerLocalApi() {
  ipcMain.handle('get-server-info', () => getServerInfo());

  ipcMain.handle('server-action', async (event, action) => {
    try {
      if (action === 'open-logs') {
        const { shell } = require('electron');
        const logDir = require('path').dirname(require('electron-log').transports.file.getFile().path);
        await shell.openPath(logDir);
        return { ok: true };
      }
      if (['clear-cache', 'pool-warm', 'pool-close'].includes(action)) {
        if (serverHandle) serverHandle.sendAction(action);
        return { ok: true, sent: true };
      }
      return { ok: false, message: 'bilinmeyen aksiyon' };
    } catch (e) {
      return { ok: false, message: e.message };
    }
  });

  ipcMain.on('elektrona-gonder', (event, data) => {
    try {
      if (serverHandle) serverHandle.broadcast('elektron-mesaj', data);
    } catch (_) {}
  });

  ipcMain.handle('download-image', async (e, url) => {
    const parsed = parseWebUrl(url);
    if (!parsed.ok) throw new Error(parsed.error);
    const s = loadSettings();
    const gate = isHostAllowed(parsed.host, s.allowedDomains);
    if (!gate.allowed) throw new Error('Bu domain için indirme izni yok');
    const ext = path.extname(parsed.url.split('?')[0]).slice(0, 8) || '.jpg';
    const name = Date.now() + ext;
    const savePath = path.join(app.getPath('temp'), name);

    const res = await axios({
      url: parsed.url,
      method: 'GET',
      responseType: 'stream',
      timeout: Math.max(5, Math.min(120, s.proxyTimeout || 30)) * 1000
    });

    await new Promise((resolve, reject) => {
      const writer = fs.createWriteStream(savePath);
      res.data.pipe(writer);
      writer.on('finish', resolve);
      writer.on('error', reject);
    });
    return name;
  });
}

global.isQuitting = false;
app.on('before-quit', () => {
  global.isQuitting = true;
  tempManager.cleanupTempFiles();
  try {
    if (serverHandle) serverHandle.stop();
  } catch (_) {}
});

app.whenReady().then(async () => {
  console.log('--- Mobix Client Başlatılıyor ---', process.platform, process.arch);

  try {
    if (process.defaultApp) {
      if (process.argv.length >= 2) {
        app.setAsDefaultProtocolClient('mobixsys', process.execPath, [path.resolve(process.argv[1])]);
      }
    } else {
      app.setAsDefaultProtocolClient('mobixsys');
    }
  } catch (e) {
    // Linux'ta .desktop dosyası yoksa hata verebilir, kritik değil
    console.warn('[protocol] setAsDefaultProtocolClient hatası:', e.message);
  }

  // 1. Ayarları ve IPC'yi Başlat
  const settings = loadSettings();
  initSettingsIPC();
  windowManager.initWindowIPC();
  registerLocalApi();

  // 2. Başlangıçta temp temizliği
  tempManager.cleanupTempFiles();

  // 3. Yerel sunucuyu başlat (utilityProcess içinde izole, yalnızca localhost)
  const inspectorScript = getInspectorScript();
  const serverEvents = {
    onConnect: ({ id }) => {
      const win = windowManager.getMainWindow();
      if (win && !win.isDestroyed()) {
        try {
          win.webContents.send('socket-baglanti', {
            id,
            zaman: new Date().toLocaleTimeString('tr-TR')
          });
        } catch (_) {}
      }
    },
    onDisconnect: ({ id }) => {
      const win = windowManager.getMainWindow();
      if (win && !win.isDestroyed()) {
        try {
          win.webContents.send('socket-ayrildi', {
            id,
            zaman: new Date().toLocaleTimeString('tr-TR')
          });
        } catch (_) {}
      }
    },
    onWebData: (data, socketId) => {
      const win = windowManager.getMainWindow();
      if (!win || !win.isVisible() || !win.isFocused()) {
        const ozet = data.url || data.mesaj || data.type || 'Yeni veri alındı';
        trayManager.showNotification('Veri Alındı', String(ozet).substring(0, 100), 'info');
      }
      if (win && !win.isDestroyed()) {
        try {
          win.webContents.send('yeni-veri', {
            ...data,
            socketId,
            zaman: new Date().toLocaleTimeString('tr-TR')
          });
        } catch (_) {}
      }
    },
    onAction: (result) => {
      const win = windowManager.getMainWindow();
      if (win && !win.isDestroyed()) {
        try {
          win.webContents.send('action-result', result);
        } catch (_) {}
      }
      const label = { 'clear-cache': 'Önbellek temizlendi', 'pool-warm': 'Tarayıcı uyandırıldı', 'pool-close': 'Tarayıcı kapatıldı' }[result.action] || result.action;
      trayManager.showNotification('Mobixsys', result.ok ? `✔ ${label}` : `✖ ${label}: ${result.message || ''}`, result.ok ? 'info' : 'error');
    },
    onRestart: (n) => {
      console.warn(`[server] Çocuk süreç yeniden başlatılıyor (deneme ${n})`);
      trayManager.showNotification('Mobixsys', 'Sunucu yeniden başlatılıyor...', 'warning');
    },
    onDead: () => {
      console.error('[server] Çocuk süreç 3 denemede ayağa kalkamadı');
      trayManager.showNotification('Mobixsys', 'Yerel sunucu başlatılamadı, logları kontrol edin', 'error');
    }
  };
  try {
    serverHandle = createServerHost({
      modulePath: path.join(__dirname, 'src', 'server', 'child.js')
    });
    await serverHandle.start(
      {
        settings,
        tempDir: app.getPath('temp'),
        appVersion: app.getVersion(),
        appPath: app.getAppPath(),
        inspectorScript
      },
      serverEvents
    );
    onSettingsSaved((saved) => {
      try {
        if (serverHandle) serverHandle.updateSettings(saved);
      } catch (_) {}
    });
  } catch (e) {
    console.error('[server] Yerel sunucu başlatılamadı:', e.message);
  }

  // 4. Arayüzleri Başlat
  windowManager.createWindow();
  trayManager.initTray();

  // 5. Otomatik Güncelleyici
  updater.initAutoUpdater();

  // Startup ayarını uygula (Windows + Linux uyumlu)
  const { applyAutoStart } = require('./src/platformHelper');
  applyAutoStart(app, settings.startWithWindows);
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
