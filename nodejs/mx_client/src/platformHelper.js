// src/platformHelper.js - Windows + Linux ortak yardımcıları
const path = require('path');
const fs = require('fs');

const isWindows = process.platform === 'win32';
const isLinux = process.platform === 'linux';
const isMac = process.platform === 'darwin';

/**
 * Uygulama baz yolu (dev'de __dirname'nin bir üstü, packaged'da resources/app).
 * app.getAppPath() yerine geçmez, sadece app hazır değilken test için.
 */
function getBasePath(app) {
  try {
    if (app && typeof app.getAppPath === 'function') return app.getAppPath();
  } catch (_) {}
  return path.join(__dirname, '..');
}

/**
 * Platforma uygun pencere/tray ikonu:
 *  - Windows: mx.ico
 *  - Linux:   mx.png (Tray ve BrowserWindow .ico'yu sevmez)
 *  - fallback: ilk bulunan dosya, yoksa null
 */
function getIconPath(app) {
  const base = getBasePath(app);
  const candidates = isWindows
    ? ['mx.ico', 'mx.png', 'assets/icon.png']
    : ['mx.png', 'assets/icon.png', 'mx.ico'];
  for (const c of candidates) {
    const p = path.join(base, c);
    try {
      if (fs.existsSync(p)) return p;
    } catch (_) {}
  }
  return null;
}

/** Tray balonu sadece Windows'ta var. Linux'ta Notification kullanılmalı. */
function supportsBalloon() {
  return isWindows;
}

/**
 * Otomatik başlatma - platform güvenli.
 * Linux'ta path/args parametreleri yoksayılır, sadece openAtLogin kullanılır.
 */
function applyAutoStart(app, openAtLogin) {
  try {
    if (isWindows || isMac) {
      app.setLoginItemSettings({
        openAtLogin: !!openAtLogin,
        name: 'Mobixsys',
        path: app.getPath('exe'),
        args: app.isPackaged ? [] : [app.getAppPath()]
      });
    } else {
      // Linux: electron .desktop üzerinden yönetir, ek parametre verme
      app.setLoginItemSettings({ openAtLogin: !!openAtLogin });
    }
  } catch (e) {
    console.warn('[platform] setLoginItemSettings hatası:', e.message);
  }
}

function getLoginItemStatus(app) {
  try {
    if (isWindows || isMac) {
      const s = app.getLoginItemSettings({
        name: 'Mobixsys',
        path: app.getPath('exe'),
        args: app.isPackaged ? [] : [app.getAppPath()]
      });
      return { enabled: !!s.openAtLogin, executableWillLaunchAtLogin: !!s.openAtLogin };
    }
    const s = app.getLoginItemSettings();
    return { enabled: !!s.openAtLogin, executableWillLaunchAtLogin: !!s.openAtLogin };
  } catch (e) {
    return { enabled: false, executableWillLaunchAtLogin: false };
  }
}

/** electron-updater Linux'ta sadece AppImage ile çalışır (deb/rpm'de çalışmaz). */
function supportsAutoUpdate(app) {
  if (!app.isPackaged) return false;
  if (isLinux) {
    // AppImage ise güncelleme desteklenir, deb ise desteklenmez
    return !!process.env.APPIMAGE;
  }
  return true;
}

module.exports = {
  isWindows,
  isLinux,
  isMac,
  getIconPath,
  supportsBalloon,
  applyAutoStart,
  getLoginItemStatus,
  supportsAutoUpdate
};
