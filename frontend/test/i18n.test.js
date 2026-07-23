const test = require('node:test');
const assert = require('node:assert');
const { pickLocale, t, SUPPORTED } = require('../lib/i18n.js');

test('pickLocale matches base language', () => {
  assert.strictEqual(pickLocale('es-MX'), 'es');
  assert.strictEqual(pickLocale('fr'), 'fr');
  assert.strictEqual(pickLocale('ja'), 'en'); // unsupported -> en
});

test('t interpolates vars', () => {
  const s = t('headlineCount', 'en', { count: '236,823' });
  assert.ok(s.includes('236,823'), 'should contain the count');
});

test('t falls back to en for missing locale key', () => {
  const s = t('disclosure', 'ja');
  assert.strictEqual(s, t('disclosure', 'en'));
});

test('disclosure line is the exact policy phrase in en', () => {
  assert.ok(t('disclosure', 'en').includes('merchants may pay us affiliate commissions'));
});

test('SUPPORTED lists six locales', () => {
  assert.deepStrictEqual(SUPPORTED, ['en', 'es', 'fr', 'de', 'pt', 'it']);
});
