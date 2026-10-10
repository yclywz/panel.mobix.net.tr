// src/browserPool.js - Tek browser + seri sayfa kullanımı (puppeteer tembelliği)
// Ağır dynamic render'ları sıraya dizer, boşta kalan browser'ı kapatır.
function defaultLaunch() {
  let puppeteer;
  try {
    puppeteer = require('puppeteer');
  } catch (e) {
    throw new Error('puppeteer kurulu değil, dynamic mod kullanılamaz');
  }
  return puppeteer.launch({
    headless: 'new',
    args: [
      '--no-sandbox',
      '--disable-setuid-sandbox',
      '--disable-dev-shm-usage',
      '--disable-gpu'
    ]
  });
}

class BrowserPool {
  constructor({ launchFn = defaultLaunch, idleMs = 60000, userAgent } = {}) {
    this.launchFn = launchFn;
    this.idleMs = idleMs;
    this.userAgent =
      userAgent ||
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';
    this.browser = null;
    this.chain = Promise.resolve(); // dynamic render kuyruğu (mutex)
    this.idleTimer = null;
    this.launchErrorUntil = 0;
    this.renders = 0;
  }

  _touchIdle() {
    if (this.idleTimer) clearTimeout(this.idleTimer);
    if (this.idleMs > 0) {
      this.idleTimer = setTimeout(() => this.close().catch(() => {}), this.idleMs);
      if (this.idleTimer.unref) this.idleTimer.unref();
    }
  }

  async _getBrowser() {
    if (this.browser) {
      try {
        if (this.browser.isConnected && !this.browser.isConnected()) throw new Error('kopuk');
      } catch (_) {
        this.browser = null;
      }
    }
    if (!this.browser) {
      if (Date.now() < this.launchErrorUntil) {
        throw new Error('browser kısa süre önce başlatılamadı, dynamic mod geçici kapalı');
      }
      try {
        this.browser = await this.launchFn();
      } catch (e) {
        this.launchErrorUntil = Date.now() + 30000;
        throw new Error('browser başlatılamadı: ' + (e.message || e));
      }
    }
    this._touchIdle();
    return this.browser;
  }

  /** URL'yi headless sayfada render edip HTML döndürür (istekler sıraya girer) */
  render(url, { timeout = 30000 } = {}) {
    const job = this.chain.then(() => this._renderOnce(url, timeout));
    // Kuyruk hatası zinciri kırmasın
    this.chain = job.catch(() => {});
    return job;
  }

  async _renderOnce(url, timeout) {
    const browser = await this._getBrowser();
    const page = await browser.newPage();
    try {
      await page.setUserAgent(this.userAgent);
      await page.goto(url, { waitUntil: 'networkidle2', timeout });
      await page.evaluate(async () => {
        await new Promise((resolve) => {
          let totalHeight = 0;
          const distance = 300;
          const timer = setInterval(() => {
            const scrollHeight = document.body.scrollHeight;
            window.scrollBy(0, distance);
            totalHeight += distance;
            if (totalHeight >= scrollHeight - window.innerHeight || totalHeight > 10000) {
              clearInterval(timer);
              resolve();
            }
          }, 100);
        });
      });
      const html = await page.content();
      this.renders += 1;
      return html;
    } finally {
      try {
        await page.close();
      } catch (_) {}
      this._touchIdle();
    }
  }

  async close() {
    if (this.idleTimer) {
      clearTimeout(this.idleTimer);
      this.idleTimer = null;
    }
    if (this.browser) {
      try {
        await this.browser.close();
      } catch (_) {}
      this.browser = null;
    }
  }

  get stats() {
    return { renders: this.renders, browserAlive: !!this.browser };
  }
}

module.exports = { BrowserPool };
