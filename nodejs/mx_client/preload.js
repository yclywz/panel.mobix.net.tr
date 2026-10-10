const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {

  // ── Pencere kontrolleri ──
  kapat:         () => ipcRenderer.send('pencere-kapat'),
  minimize:      () => ipcRenderer.send('pencere-minimize'),
  maximize:      () => ipcRenderer.send('pencere-maximize'),
  kapatAktif:    () => ipcRenderer.send('pencere-kapat-aktif'),

  // ── Web'den gelen veri ──
  onYeniVeri: (callback) => {
    ipcRenderer.on('yeni-veri', (event, data) => callback(data));
  },

  // ── Socket bağlantı durumu ──
  onBaglanti: (callback) => {
    ipcRenderer.on('socket-baglanti', (event, data) => callback(data));
  },

  onAyrildi: (callback) => {
    ipcRenderer.on('socket-ayrildi', (event, data) => callback(data));
  },

  // ── Electron'dan web'e mesaj gönder ──
  webeSend: (data) => ipcRenderer.send('elektrona-gonder', data),

  // ── Dinleyicileri temizle ──
  temizle: (kanal) => ipcRenderer.removeAllListeners(kanal),

  // ── Sunucu aksiyonları (önbellek/havuz/log) ──
  serverAction: (action) => ipcRenderer.invoke('server-action', action),
  onActionResult: (callback) => {
    ipcRenderer.on('action-result', (event, data) => callback(data));
  },

  // ── Resim indirme ──
  downloadImage: (url) => ipcRenderer.invoke('download-image', url),

  // ── Ayarlar yönetimi ──
  getSettings:     ()           => ipcRenderer.invoke('get-settings'),
  saveSettings:    (settings)   => ipcRenderer.invoke('save-settings', settings),
  getStartupStatus: ()          => ipcRenderer.invoke('get-startup-status'),
  getAppInfo:      ()           => ipcRenderer.invoke('get-app-info'),
  getServerInfo:   ()           => ipcRenderer.invoke('get-server-info'),

  // ── Ayarlar penceresi ──
  openSettings: () => ipcRenderer.send('open-settings'),

  // ── Ayarlar güncellenince ana pencereyi bildir ──
  onSettingsUpdated: (callback) => {
    ipcRenderer.on('settings-updated', (event, data) => callback(data));
  },

  // ── Dış link aç ──
  openExternal: (url) => ipcRenderer.send('open-external', url),

  // ── Sistem tepsisi bildirimi ──
  showNotification: (baslik, mesaj, tip = 'info') =>
    ipcRenderer.send('show-notification', { baslik, mesaj, tip }),

  // ── Güncelleme ──
  onUpdateStatus: (callback) => {
    ipcRenderer.on('update-status', (event, data) => callback(data));
  },
  checkForUpdates: () => ipcRenderer.send('check-for-updates'),
  downloadUpdate: () => ipcRenderer.send('download-update'),
  installUpdate: () => ipcRenderer.send('install-update'),


});
