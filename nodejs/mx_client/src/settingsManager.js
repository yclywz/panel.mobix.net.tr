const { app, ipcMain, BrowserWindow } = require('electron');
const path = require('path');
const fs = require('fs');

const SETTINGS_FILE = path.join(app.getPath('userData'), 'settings.json');

const DEFAULT_SETTINGS = {
  port: 34561,
  fullscreen: true,
  startWithWindows: false,
  minimizeToTray: false,
  proxyTimeout: 30,
  minImageWidth: 100,
  maxImageBytes: 5000000,
  theme: 'light',
  language: 'tr'
};

function loadSettings() {
  try {
    if (fs.existsSync(SETTINGS_FILE)) {
      const raw = fs.readFileSync(SETTINGS_FILE, 'utf-8');
      return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
    }
  } catch (e) {
    console.error('[settings] Yükleme hatası:', e.message);
  }
  return { ...DEFAULT_SETTINGS };
}

function saveSettings(settings) {
  try {
    const merged = { ...loadSettings(), ...settings };
    fs.writeFileSync(SETTINGS_FILE, JSON.stringify(merged, null, 2), 'utf-8');
    return merged;
  } catch (e) {
    console.error('[settings] Kaydetme hatası:', e.message);
    return null;
  }
}

function initSettingsIPC() {
  ipcMain.handle('get-settings', () => {
    return loadSettings();
  });

  ipcMain.handle('save-settings', (event, newSettings) => {
    const saved = saveSettings(newSettings);
    if (!saved) return { success: false };

    // Startup ayarını güncelle
    app.setLoginItemSettings({
      openAtLogin: saved.startWithWindows,
      name: 'Mobixsys',
      path: app.getPath('exe'),
      args: app.isPackaged ? [] : [app.getAppPath()]
    });

    BrowserWindow.getAllWindows().forEach(win => {
      win.webContents.send('settings-updated', saved);
    });

    return { success: true, settings: saved };
  });

  ipcMain.handle('get-startup-status', () => {
    const loginItem = app.getLoginItemSettings({
      name: 'Mobixsys',
      path: app.getPath('exe'),
      args: app.isPackaged ? [] : [app.getAppPath()]
    });
    return {
      enabled: loginItem.openAtLogin,
      executableWillLaunchAtLogin: loginItem.openAtLogin
    };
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
  initSettingsIPC
};
