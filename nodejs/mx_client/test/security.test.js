// test/security.test.js
const { test } = require('node:test');
const assert = require('node:assert/strict');
const {
  escapeHtml,
  parseWebUrl,
  isHostAllowed,
  createRateLimiter,
  isOpenableUrl,
  isSafeTempName
} = require('../src/security');

test('escapeHtml özel karakterleri kaçırır', () => {
  assert.equal(escapeHtml('<script>alert("x")</script>'),
    '&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;');
  assert.equal(escapeHtml("a'b&c"), 'a&#39;b&amp;c');
  assert.equal(escapeHtml(null), '');
});

test('parseWebUrl http/https kabul eder, diğerlerini reddeder', () => {
  const ok = parseWebUrl('example.com/sayfa');
  assert.equal(ok.ok, true);
  assert.equal(ok.host, 'example.com');
  assert.ok(ok.url.startsWith('https://'));

  assert.equal(parseWebUrl('file:///etc/passwd').ok, false);
  assert.equal(parseWebUrl('').ok, false);
  assert.equal(parseWebUrl('javascript:alert(1)').ok, false);
});

test('isHostAllowed: boş liste açık mod, dolu liste eşleşme ister', () => {
  assert.deepEqual(isHostAllowed('x.com', []).allowed, true);
  assert.deepEqual(isHostAllowed('x.com', []).open, true);
  const gate = isHostAllowed('a.com', ['ornek.com']);
  assert.equal(gate.allowed, false);
  assert.equal(isHostAllowed('magaza.ornek.com', ['ornek.com']).allowed, true);
  assert.equal(isHostAllowed('ornek.com.evil.com', ['ornek.com']).allowed, false);
  assert.equal(isHostAllowed('ORNEK.COM', ['ornek.com']).allowed, true);
});

test('createRateLimiter limiti aşınca 429 döner', () => {
  const mkRes = () => ({
    statusCode: 0,
    status(c) { this.statusCode = c; return this; },
    json(o) { return this; },
    set() { return this; }
  });
  const lim = createRateLimiter({ windowMs: 60000, max: 3 });
  const req = { ip: '127.0.0.1', socket: {} };
  let passed = 0;
  for (let i = 0; i < 5; i++) {
    const res = mkRes();
    let next = false;
    lim(req, res, () => { next = true; });
    if (next) passed++;
    else assert.equal(res.statusCode, 429);
  }
  assert.equal(passed, 3);
  lim.stop();
});

test('isOpenableUrl yalnızca http/https/mobixsys kabul eder', () => {
  assert.equal(isOpenableUrl('https://ornek.com'), true);
  assert.equal(isOpenableUrl('http://localhost:34561/x'), true);
  assert.equal(isOpenableUrl('mobixsys://auth?x=1'), true);
  assert.equal(isOpenableUrl('javascript:alert(1)'), false);
  assert.equal(isOpenableUrl('file:///etc/passwd'), false);
  assert.equal(isOpenableUrl(''), false);
});

test('isSafeTempName dizin kaçışını engeller', () => {
  assert.equal(isSafeTempName('123456789.jpg'), true);
  assert.equal(isSafeTempName('file_abc.png'), true);
  assert.equal(isSafeTempName('../x.jpg'), false);
  assert.equal(isSafeTempName('a/b.jpg'), false);
  assert.equal(isSafeTempName('a\\b.jpg'), false);
  assert.equal(isSafeTempName('a;b.jpg'), false);
});
