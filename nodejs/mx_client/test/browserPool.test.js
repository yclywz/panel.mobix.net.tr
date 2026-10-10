// test/browserPool.test.js (sahte browser ile - gerçek chromium açılmaz)
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { BrowserPool } = require('../src/browserPool');

function fakeBrowser(log) {
  return {
    connected: true,
    isConnected() { return this.connected; },
    async newPage() {
      log.pages += 1;
      return {
        async setUserAgent() {},
        async goto() {},
        async evaluate() {},
        async content() { return '<html>ok</html>'; },
        async close() { log.closedPages += 1; }
      };
    },
    async close() { log.browserClosed += 1; this.connected = false; }
  };
}

test('render HTML döndürür ve sayfayı kapatır', async () => {
  const log = { pages: 0, closedPages: 0, browserClosed: 0 };
  const pool = new BrowserPool({ launchFn: async () => fakeBrowser(log), idleMs: 0 });
  const html = await pool.render('https://ornek.com');
  assert.equal(html, '<html>ok</html>');
  assert.equal(log.pages, 1);
  assert.equal(log.closedPages, 1);
  assert.equal(pool.stats.renders, 1);
  await pool.close();
});

test('eşzamanlı renderlar sıraya girer (tek browser)', async () => {
  const log = { pages: 0, closedPages: 0, browserClosed: 0 };
  let launches = 0;
  const pool = new BrowserPool({
    launchFn: async () => { launches += 1; return fakeBrowser(log); },
    idleMs: 0
  });
  const [a, b, c] = await Promise.all([
    pool.render('https://a.com'), pool.render('https://b.com'), pool.render('https://c.com')
  ]);
  assert.equal(a, '<html>ok</html>');
  assert.equal(c, '<html>ok</html>');
  assert.equal(launches, 1); // tek browser paylaşıldı
  await pool.close();
});

test('launch hatası dostça mesajla 30sn cachelenir', async () => {
  let calls = 0;
  const pool = new BrowserPool({
    launchFn: async () => { calls += 1; throw new Error('no chrome'); },
    idleMs: 0
  });
  await assert.rejects(pool.render('https://a.com'), /browser başlatılamadı/);
  await assert.rejects(pool.render('https://a.com'), /geçici kapalı/);
  assert.equal(calls, 1);
  await pool.close();
});
