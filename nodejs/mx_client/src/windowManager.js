const { app, BrowserWindow, ipcMain, shell } = require('electron');
const path = require('path');
const { loadSettings } = require('./settingsManager');

let mainWindow = null;
let settingsWindow = null;

function createWindow() {
  const currentSettings = loadSettings();

  mainWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 800,
    minHeight: 600,
    show: false,
    frame: false,
    titleBarStyle: 'hidden',
    backgroundColor: '#f4f6fb',
    webPreferences: {
      preload: path.join(app.getAppPath(), 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    },
    icon: path.join(app.getAppPath(), 'mx.ico')
  });

  mainWindow.loadFile('index.html');

  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
    if (currentSettings.fullscreen) {
      mainWindow.maximize();
    }
  });

  mainWindow.on('close', (event) => {
    if (!global.isQuitting) {
      event.preventDefault();
      mainWindow.hide();
    }
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  return mainWindow;
}

function openSettingsWindow() {
  if (settingsWindow && !settingsWindow.isDestroyed()) {
    if (settingsWindow.isMinimized()) settingsWindow.restore();
    if (!settingsWindow.isVisible()) settingsWindow.show();
    settingsWindow.focus();
    return settingsWindow;
  }

  settingsWindow = new BrowserWindow({
    width: 860,
    height: 620,
    minWidth: 700,
    minHeight: 500,
    show: false,
    frame: false,
    titleBarStyle: 'hidden',
    backgroundColor: '#f4f6fb',
    modal: false,
    webPreferences: {
      preload: path.join(app.getAppPath(), 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    },
    icon: path.join(app.getAppPath(), 'mx.ico')
  });

  settingsWindow.loadFile('settings.html');

  settingsWindow.once('ready-to-show', () => {
    settingsWindow.show();
  });

  settingsWindow.on('closed', () => {
    settingsWindow = null;
  });

  return settingsWindow;
}

function getMainWindow() {
  return mainWindow;
}

function getSettingsWindow() {
  return settingsWindow;
}

function initWindowIPC() {
  ipcMain.on('pencere-kapat', () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.hide();
    } else {
      global.isQuitting = true;
      app.quit();
    }
  });
  
  ipcMain.on('pencere-minimize', () => {
    const win = BrowserWindow.getFocusedWindow();
    win?.minimize();
  });

  ipcMain.on('pencere-maximize', () => {
    const win = BrowserWindow.getFocusedWindow() || mainWindow;
    if (win?.isMaximized()) {
      win.unmaximize();
    } else {
      win?.maximize();
    }
  });

  ipcMain.on('pencere-kapat-aktif', () => {
    const win = BrowserWindow.getFocusedWindow();
    win?.close();
  });

  ipcMain.on('open-settings', () => {
    openSettingsWindow();
  });

  ipcMain.on('open-external', (event, url) => {
    shell.openExternal(url);
  });
}

module.exports = {
  createWindow,
  openSettingsWindow,
  getMainWindow,
  getSettingsWindow,
  initWindowIPC
};
