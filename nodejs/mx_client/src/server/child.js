// src/server/child.js - utilityProcess içinde çalışan yerel sunucu
// Electron bağımsızdır; parent ile process.parentPort üzerinden konuşur.
const { startLocalServer } = require('./bootstrap');

const port = process.parentPort;
let handle = null;
let statsTimer = null;

function post(msg) {
  try {
    if (port) port.postMessage(msg);
  } catch (_) {}
}

function snapshot() {
  if (!handle) return null;
  let recent = [];
  try {
    recent = (handle.getRecent ? handle.getRecent() : []).slice(0, 50);
  } catch (_) {}
  return {
    port: handle.getPort(),
    stats: handle.stats,
    pool: handle.pool.stats,
    cacheSize: handle.cache.size,
    recent
  };
}

async function init(cfg) {
  handle = await startLocalServer({
    settings: cfg.settings || {},
    tempDir: cfg.tempDir,
    appVersion: cfg.appVersion,
    appPath: cfg.appPath,
    inspectorScript: cfg.inspectorScript || '',
    events: {
      onConnect: (info) => post({ type: 'socket-connect', ...info }),
      onDisconnect: (info) => post({ type: 'socket-disconnect', ...info }),
      onWebData: (data, socketId) => post({ type: 'web-data', data, socketId })
    }
  });
  post({ type: 'ready', port: handle.getPort() });
  if (statsTimer) clearInterval(statsTimer);
  statsTimer = setInterval(() => post({ type: 'stats', snapshot: snapshot() }), 5000);
  if (statsTimer.unref) statsTimer.unref();
}

async function shutdown() {
  try {
    if (statsTimer) clearInterval(statsTimer);
  } catch (_) {}
  try {
    if (handle) await handle.close();
  } catch (_) {}
  try {
    process.exit(0);
  } catch (_) {}
}

if (port) {
  port.on('message', (e) => {
    const m = e && e.data !== undefined ? e.data : e;
    if (!m || typeof m !== 'object') return;
    if (m.type === 'init') {
      init(m).catch((err) => post({ type: 'init-error', message: String((err && err.message) || err) }));
    } else if (m.type === 'update-settings') {
      try {
        if (handle) handle.updateSettings(m.settings || {});
      } catch (_) {}
    } else if (m.type === 'broadcast') {
      try {
        if (handle) handle.broadcast(m.event, m.data);
      } catch (_) {}
    } else if (m.type === 'clear-cache') {
      try {
        const n = handle ? handle.clearCache() : 0;
        post({ type: 'action-result', action: 'clear-cache', ok: true, cleared: n });
      } catch (e) {
        post({ type: 'action-result', action: 'clear-cache', ok: false, message: String((e && e.message) || e) });
      }
    } else if (m.type === 'pool-warm') {
      try {
        if (handle && handle.warmPool) handle.warmPool().then(
          () => post({ type: 'action-result', action: 'pool-warm', ok: true }),
          (e) => post({ type: 'action-result', action: 'pool-warm', ok: false, message: String((e && e.message) || e) })
        );
        else post({ type: 'action-result', action: 'pool-warm', ok: false, message: 'havuz yok' });
      } catch (e) {
        post({ type: 'action-result', action: 'pool-warm', ok: false, message: String((e && e.message) || e) });
      }
    } else if (m.type === 'pool-close') {
      try {
        if (handle && handle.closePool) handle.closePool().then(
          () => post({ type: 'action-result', action: 'pool-close', ok: true }),
          (e) => post({ type: 'action-result', action: 'pool-close', ok: false, message: String((e && e.message) || e) })
        );
        else post({ type: 'action-result', action: 'pool-close', ok: false, message: 'havuz yok' });
      } catch (e) {
        post({ type: 'action-result', action: 'pool-close', ok: false, message: String((e && e.message) || e) });
      }
    } else if (m.type === 'shutdown') {
      shutdown();
    }
  });
} else {
  console.error('[child] parentPort yok - utilityProcess dışında çalıştırılamaz');
}
