// test/lruCache.test.js
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { LRUCache } = require('../src/lruCache');

test('set/get/has temel akışı', () => {
  const c = new LRUCache({ max: 10 });
  assert.equal(c.get('a'), undefined);
  c.set('a', 1);
  assert.equal(c.get('a'), 1);
  assert.equal(c.has('a'), true);
  assert.equal(c.size, 1);
});

test('kapasite aşımında en eski atılır (LRU)', () => {
  const c = new LRUCache({ max: 3 });
  c.set('a', 1); c.set('b', 2); c.set('c', 3);
  c.get('a'); // 'a' tazelenir
  c.set('d', 4); // 'b' atılmalı
  assert.equal(c.has('b'), false);
  assert.equal(c.has('a'), true);
  assert.equal(c.has('d'), true);
});

test('TTL dolan kayıt okunmaz', () => {
  let now = 1000;
  const c = new LRUCache({ max: 10, ttlMs: 100, now: () => now });
  c.set('a', 1);
  now += 50;
  assert.equal(c.get('a'), 1);
  now += 100;
  assert.equal(c.get('a'), undefined);
  assert.equal(c.has('a'), false);
});

test('prune süresi dolanları temizler', () => {
  let now = 0;
  const c = new LRUCache({ max: 10, ttlMs: 10, now: () => now });
  c.set('a', 1); c.set('b', 2);
  now += 100;
  assert.equal(c.prune(), 0);
});
