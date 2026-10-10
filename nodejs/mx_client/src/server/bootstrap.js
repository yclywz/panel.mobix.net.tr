// src/server/bootstrap.js - Yerel sunucuyu (HTTP + Socket.IO) ayağa kaldırır
// Electron bağımsızdır: hem main process'ten hem utilityProcess'ten kullanılabilir.
const express = require('express');
const { createServer } = require('http');
const { registerProxyRoutes } = require('./proxyRoutes');
const { initSocketService } = require('./socketService');
const { LRUCache } = require('../lruCache');
const { BrowserPool } = require('../browserPool');

function createStats() {
  return {
    startedAt: Date.now(),
    requests: { total: 0, byRoute: {} },
    errors: { total: 0, byKey: {} },
    sockets: { connections: 0, total: 0, messagesIn: 0 },
    cacheHits: 0
  };
}

function listenOn(server, port, host) {
  return new Promise((resolve, reject) => {
    const onError = (err) => {
      server.removeListener('listening', onListening);
      reject(err);
    };
    const onListening = () => {
      server.removeListener('error', onError);
      resolve();
    };
    server.once('error', onError);
    server.once('listening', onListening);
    server.listen(port, host || '127.0.0.1');
  });
}

async function startLocalServer(opts) {
  const current = { ...(opts.settings || {}) };
  const stats = createStats();
  const cache = new LRUCache({ max: 500, ttlMs: 30 * 60 * 1000 });
  const pool = new BrowserPool({});
  const getSettings = () => current;
  // Son HTTP olayları (halka tampon, Veri Akışı + Son Siteler için)
  const recent = [];
  let eventId = 0;
  function logEvent(route, text, ok = true, ms = null) {
    try {
      eventId += 1;
      recent.unshift({ id: eventId, t: Date.now(), route, text: String(text || '').slice(0, 140), ok: !!ok, ms });
      if (recent.length > 50) recent.length = 50;
    } catch (_) {}
  }

  let boundPort = 0;
  const ctx = {
    getSettings,
    tempDir: opts.tempDir,
    appVersion: opts.appVersion,
    appPath: opts.appPath,
    inspectorScript: opts.inspectorScript || '',
    cache,
    pool,
    stats,
    getPort: () => boundPort,
    logEvent,
    clearCache() {
      try {
        const n = cache.size;
        cache.clear();
        logEvent('cache', `Önbellek temizlendi (${n} kayıt)`, true);
        return n;
      } catch (_) {
        return 0;
      }
    },
    async warmPool() {
      await pool._getBrowser();
      logEvent('pool', 'Tarayıcı uyandırıldı', true);
    },
    async closePool() {
      await pool.close();
      logEvent('pool', 'Tarayıcı kapatıldı', true);
    },
    emit: (event, data) => {
      try {
        handle.broadcast(event, data);
      } catch (_) {}
    }
  };

  const expressApp = express();
  const { limiters } = registerProxyRoutes(expressApp, ctx);
  const httpServer = createServer(expressApp);
  const { io, broadcast } = initSocketService(httpServer, {
    getSettings,
    stats,
    events: opts.events || {}
  });

  // Port çakışırsa sonraki boş portu dene (en fazla 20)
  // host: varsayılan 127.0.0.1 (yalnızca yerel); webapp 0.0.0.0 ile dinler
  const bindHost = opts.host || '127.0.0.1';
  const wanted = Number(current.port) || 34561;
  let lastErr = null;
  for (let p = wanted; p < wanted + 20; p++) {
    try {
      // eslint-disable-next-line no-await-in-loop
      await listenOn(httpServer, p, bindHost);
      boundPort = p;
      lastErr = null;
      break;
    } catch (e) {
      lastErr = e;
      if (e.code !== 'EADDRINUSE') throw e;
    }
  }
  if (!boundPort) throw lastErr || new Error('Port bulunamadı');

  if (boundPort !== wanted) {
    console.warn(`⚠️ Port ${wanted} kullanımda, ${boundPort} kullanılıyor.`);
  }
  console.log(`🚀 Proxy & Express Server çalışıyor → http://${bindHost}:${boundPort}`);

  const handle = {
    httpServer,
    io,
    stats,
    cache,
    pool,
    getRecent: () => recent.slice(0, 50),
    clearCache: () => ctx.clearCache(),
    warmPool: () => ctx.warmPool(),
    closePool: () => ctx.closePool(),
    getPort: () => boundPort,
    broadcast: (event, data) => broadcast(event, data),
    updateSettings(patch) {
      Object.assign(current, patch || {});
    },
    getSettings: () => ({ ...current }),
    async close() {
      limiters.forEach((l) => {
        try {
          l.stop();
        } catch (_) {}
      });
      try {
        await pool.close();
      } catch (_) {}
      try {
        io.close();
      } catch (_) {}
      await new Promise((resolve) => {
        try {
          httpServer.close(() => resolve());
        } catch (_) {
          resolve();
        }
      });
    }
  };

  return handle;
}

module.exports = { startLocalServer, createStats };
