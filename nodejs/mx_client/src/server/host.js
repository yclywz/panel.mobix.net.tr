// src/server/host.js - Main process tarafı: child'ı yönetir, çökerse canlandırır
const { utilityProcess } = require('electron');

const MAX_RESTARTS = 3;
const READY_TIMEOUT_MS = 20000;

function unwrap(msg) {
  // Electron sürümler arası fark: bazıları MessageEvent sarar
  if (
    msg &&
    typeof msg === 'object' &&
    'data' in msg &&
    ('target' in msg || 'ports' in msg)
  ) {
    return msg.data;
  }
  return msg;
}

function createServerHost({ modulePath }) {
  let child = null;
  let events = {};
  let lastInit = null;
  let lastSnapshot = null;
  let stopIntentional = false;
  let restarts = 0;
  let pending = null; // { resolve, reject, timer }

  function settlePending(err, port) {
    if (!pending) return;
    const p = pending;
    pending = null;
    try {
      clearTimeout(p.timer);
    } catch (_) {}
    if (err) p.reject(err);
    else p.resolve(port);
  }

  function onChildMessage(raw) {
    const m = unwrap(raw);
    if (!m || typeof m !== 'object') return;
    if (m.type === 'ready') {
      restarts = 0;
      lastSnapshot = { port: m.port, stats: null, pool: null, cacheSize: 0 };
      settlePending(null, m.port);
      try {
        if (events.onReady) events.onReady(m.port);
      } catch (_) {}
    } else if (m.type === 'init-error') {
      settlePending(new Error(m.message || 'child init hatası'));
    } else if (m.type === 'stats') {
      lastSnapshot = m.snapshot;
    } else if (m.type === 'action-result') {
      try {
        if (events.onAction) events.onAction({ action: m.action, ok: m.ok, cleared: m.cleared, message: m.message });
      } catch (_) {}
    } else if (m.type === 'socket-connect') {
      try {
        if (events.onConnect) events.onConnect({ id: m.id });
      } catch (_) {}
    } else if (m.type === 'socket-disconnect') {
      try {
        if (events.onDisconnect) events.onDisconnect({ id: m.id });
      } catch (_) {}
    } else if (m.type === 'web-data') {
      try {
        if (events.onWebData) events.onWebData(m.data || {}, m.socketId);
      } catch (_) {}
    }
  }

  function onChildExit() {
    settlePending(new Error('sunucu süreci başlatılamadan kapandı'));
    if (stopIntentional) return;
    if (restarts >= MAX_RESTARTS) {
      try {
        if (events.onDead) events.onDead();
      } catch (_) {}
      return;
    }
    restarts += 1;
    try {
      if (events.onRestart) events.onRestart(restarts);
    } catch (_) {}
    setTimeout(() => {
      if (!stopIntentional) boot().catch(() => {});
    }, 2000);
  }

  function boot() {
    return new Promise((resolve, reject) => {
      try {
        child = utilityProcess.fork(modulePath, [], { stdio: 'inherit' });
      } catch (e) {
        reject(e);
        return;
      }
      pending = {
        resolve,
        reject,
        timer: setTimeout(() => settlePending(new Error('sunucu ready zaman aşımı')), READY_TIMEOUT_MS)
      };
      child.on('message', onChildMessage);
      child.on('exit', onChildExit);
      try {
        child.postMessage({ type: 'init', ...lastInit });
      } catch (e) {
        settlePending(e);
      }
    });
  }

  return {
    async start(init, ev) {
      events = ev || {};
      lastInit = init;
      stopIntentional = false;
      restarts = 0;
      const port = await boot();
      return port;
    },
    broadcast(event, data) {
      try {
        if (child) child.postMessage({ type: 'broadcast', event, data });
      } catch (_) {}
    },
    updateSettings(saved) {
      try {
        if (child) child.postMessage({ type: 'update-settings', settings: saved });
      } catch (_) {}
    },
    getInfo() {
      return {
        port: lastSnapshot ? lastSnapshot.port : 0,
        alive: !!child,
        restarts,
        stats: lastSnapshot && lastSnapshot.stats ? lastSnapshot.stats : null,
        pool: lastSnapshot ? lastSnapshot.pool : null,
        cacheSize: lastSnapshot ? lastSnapshot.cacheSize : 0,
        recent: lastSnapshot && lastSnapshot.recent ? lastSnapshot.recent : []
      };
    },
    sendAction(type) {
      try {
        if (child) child.postMessage({ type });
      } catch (_) {}
    },
    async stop() {
      stopIntentional = true;
      try {
        if (child) child.postMessage({ type: 'shutdown' });
      } catch (_) {}
      await new Promise((r) => setTimeout(r, 800));
      try {
        if (child) child.kill();
      } catch (_) {}
      child = null;
    }
  };
}

module.exports = { createServerHost };
