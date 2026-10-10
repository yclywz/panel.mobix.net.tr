const { app, ipcMain, BrowserWindow } = require('electron');
const path = require('path');
const fs = require('fs');

const SETTINGS_FILE = path.join(app.getPath('userData'), 'settings.json');

const DEFAULT_SETTINGS = {
  port: 34561,
  fullscreen: true,
  startWithWindows: false,
  minimizeToTray: true,
  proxyTimeout: 30,
  minImageWidth: 100,
  maxImageBytes: 5000000,
  theme: 'light',
  // Güvenlik: proxy'ye izinli domainler (boş = açık mod + uyarı logu)
  allowedDomains: [],
  // upload-images hedefi (boş = kapalı)
  uploadEndpoint: '',
  // Yerel API güvenliği (boş = açık mod; doluysa ?token= / x-proxy-token zorunlu)
  proxyToken: '',
  // CORS origin allowlist (boş = *; doluysa sadece listedekiler)
  corsOrigins: [],
  // ZIP koruması
  zipMaxCount: 100,
  zipMaxBytes: 200 * 1024 * 1024,
  // Profil senkron dosyası sürümü
  profilesVersion: 1
};

function ensureDefaults(settings) {
  if (!Array.isArray(settings.allowedDomains)) {
    settings.allowedDomains = [];
  }
  if (!Array.isArray(settings.corsOrigins)) {
    settings.corsOrigins = [];
  }
  if (typeof settings.proxyToken !== 'string') settings.proxyToken = '';
  if (!Number.isFinite(settings.zipMaxCount) || settings.zipMaxCount <= 0) settings.zipMaxCount = 100;
  if (!Number.isFinite(settings.zipMaxBytes) || settings.zipMaxBytes <= 0) settings.zipMaxBytes = 200 * 1024 * 1024;
  return settings;
}

function loadSettings() {
  try {
    if (fs.existsSync(SETTINGS_FILE)) {
      const raw = fs.readFileSync(SETTINGS_FILE, 'utf-8');
      const merged = { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
      // Eski sürümden kalan token alanlarını temizle
      delete merged.localToken;
      delete merged.socketAuth;
      delete merged.httpAuth;
      ensureDefaults(merged);
      return merged;
    }
  } catch (e) {
    console.error('[settings] Yükleme hatası:', e.message);
  }
  const fresh = ensureDefaults({ ...DEFAULT_SETTINGS });
  try {
    writeAtomically(fresh);
  } catch (_) {}
  return fresh;
}

/** Crash'te yarım dosya kalmasın: tmp'ye yaz + rename */
function writeAtomically(settings) {
  const tmp = SETTINGS_FILE + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(settings, null, 2), 'utf-8');
  fs.renameSync(tmp, SETTINGS_FILE);
}

function saveSettings(settings) {
  try {
    const merged = { ...loadSettings(), ...settings };
    delete merged.localToken;
    delete merged.socketAuth;
    delete merged.httpAuth;
    ensureDefaults(merged);
    writeAtomically(merged);
    return merged;
  } catch (e) {
    console.error('[settings] Kaydetme hatası:', e.message);
    return null;
  }
}

let saveListener = null;
/** Kaydetme sonrası çağrılacak dinleyici (örn. sunucuya canlı ayar aktarımı) */
function onSettingsSaved(fn) {
  saveListener = fn;
}

function initSettingsIPC() {
  ipcMain.handle('get-settings', () => {
    return loadSettings();
  });

  ipcMain.handle('save-settings', (event, newSettings) => {
    const saved = saveSettings(newSettings);
    if (!saved) return { success: false };

    // Startup ayarını güncelle (Windows + Linux uyumlu)
    const { applyAutoStart } = require('./platformHelper');
    applyAutoStart(app, saved.startWithWindows);

    // Sunucuya canlı aktar (port hariç - port için yeniden başlatma gerekir)
    try {
      if (saveListener) saveListener(saved);
    } catch (_) {}

    BrowserWindow.getAllWindows().forEach(win => {
      win.webContents.send('settings-updated', saved);
    });

    return { success: true, settings: saved };
  });

  ipcMain.handle('get-startup-status', () => {
    const { getLoginItemStatus } = require('./platformHelper');
    return getLoginItemStatus(app);
  });

  ipcMain.handle('get-app-info', () => {
    return {
      version: app.getVersion(),
      name: app.getName(),
      path: app.getPath('exe'),
      userData: app.getPath('userData'),
      platform: process.platform,
      arch: process.arch,
      electronVersion: process.versions.electron,
      nodeVersion: process.versions.node
    };
  });
}

module.exports = {
  loadSettings,
  saveSettings,
  onSettingsSaved,
  initSettingsIPC
};
