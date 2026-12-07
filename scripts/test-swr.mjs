/**
 * Unit tests for the stale-while-revalidate decision (src/lib/cache/swr.ts). Plain node, no packages.
 * Run: node --experimental-strip-types scripts/test-swr.mjs
 */
import assert from 'node:assert/strict';
import { MAX_STALE_MS, RefreshGuard, buildOf, decide, staleType } from '../src/lib/cache/swr.ts';

let n = 0;
const t = (name, fn) => { fn(); n++; console.log('ok  ', name); };
const NOW = 1_800_000_000_000;
const copy = (o = {}) => ({ status: 200, version: 'abc1234.5', storedAt: NOW - 60_000, contentType: 'text/html; charset=utf-8', ...o });

t('buildOf', () => {
  assert.equal(buildOf('abc1234'), 'abc1234');
  assert.equal(buildOf('abc1234.17'), 'abc1234');
  assert.equal(buildOf('abc1234.t29000000'), 'abc1234');
  assert.equal(buildOf(''), '');
});
t('same version is fresh', () => assert.equal(decide(copy(), 'abc1234.5', NOW), 'fresh'));
t('same version is fresh even when old or a 404', () => {
  assert.equal(decide(copy({ status: 404, storedAt: NOW - 3 * MAX_STALE_MS }), 'abc1234.5', NOW), 'fresh');
});
t('older catalogue version, same build, young 200 html is stale', () => assert.equal(decide(copy(), 'abc1234.6', NOW), 'stale'));
t('stale for xml and plain text', () => {
  assert.equal(decide(copy({ contentType: 'application/xml; charset=utf-8' }), 'abc1234.6', NOW), 'stale');
  assert.equal(decide(copy({ contentType: 'text/plain; charset=utf-8' }), 'abc1234.6', NOW), 'stale');
});
t('JSON is never stale', () => assert.equal(decide(copy({ contentType: 'application/json' }), 'abc1234.6', NOW), 'miss'));
t('redirects and 404 are never stale', () => {
  for (const status of [301, 308, 404]) assert.equal(decide(copy({ status }), 'abc1234.6', NOW), 'miss');
});
t('a different build (deploy) is never stale', () => {
  assert.equal(decide(copy({ version: 'old9999.5' }), 'abc1234.5', NOW), 'miss');
  assert.equal(decide(copy({ version: 'old9999' }), 'abc1234', NOW), 'miss');
  assert.equal(decide(copy({ version: 'abc1234' }), 'abc12345.1', NOW), 'miss'); // prefix is not equal
});
t('age bound: exactly 24 h still ok, one ms more is a miss', () => {
  assert.equal(decide(copy({ storedAt: NOW - MAX_STALE_MS }), 'abc1234.6', NOW), 'stale');
  assert.equal(decide(copy({ storedAt: NOW - MAX_STALE_MS - 1 }), 'abc1234.6', NOW), 'miss');
});
t('missing or damaged headers are a miss', () => {
  assert.equal(decide(copy({ version: '' }), 'abc1234.6', NOW), 'miss');
  assert.equal(decide(copy({ storedAt: NaN }), 'abc1234.6', NOW), 'miss');
  assert.equal(decide(copy({ storedAt: NOW + 5_000 }), 'abc1234.6', NOW), 'miss'); // from the future
});
t('a copy from a LATER catalogue version is "newer" (not refreshed, not overwritten)', () => {
  assert.equal(decide(copy({ version: 'abc1234.9' }), 'abc1234.6', NOW), 'newer');
  assert.equal(decide(copy({ version: 'abc1234.10' }), 'abc1234.9', NOW), 'newer'); // numeric, not text, order
  assert.equal(decide(copy({ version: 'abc1234.9' }), 'abc1234.10', NOW), 'stale');
});
t('unknown order (t<minute> fallback) is treated as stale, still bounded', () => {
  assert.equal(decide(copy({ version: 'abc1234.t100' }), 'abc1234.7', NOW), 'stale');
  assert.equal(decide(copy({ version: 'abc1234.t100', storedAt: NOW - MAX_STALE_MS - 1 }), 'abc1234.7', NOW), 'miss');
});
t('staleType', () => {
  assert.ok(staleType('text/html; charset=utf-8') && staleType('application/xml') && staleType('text/xml') && staleType('text/plain'));
  assert.ok(!staleType('application/json') && !staleType('image/webp') && !staleType(''));
});
t('RefreshGuard: one refresh per key, others skip', () => {
  const g = new RefreshGuard(30_000);
  assert.equal(g.begin('a', 0), true);
  for (let i = 0; i < 20; i++) assert.equal(g.begin('a', 100 + i), false);
  assert.equal(g.begin('b', 100), true); // other URL independent
  g.end('a', true);
  assert.equal(g.begin('a', 200), true);
});
t('RefreshGuard: failed refresh blocks retries for ttl, then allows; dead entries expire', () => {
  const g = new RefreshGuard(30_000);
  assert.equal(g.begin('a', 0), true);
  g.end('a', false);
  assert.equal(g.begin('a', 29_999), false);
  assert.equal(g.begin('a', 30_000), true);
  assert.equal(g.begin('x', 0), true); // never ended (cancelled): dies after ttl
  assert.equal(g.begin('x', 31_000), true);
});
console.log(`\n${n} tests passed`);
