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

test('all supported locales are fully translated (no fallback to en)', () => {
  const keys = ['headlineCount', 'foundForCart', 'applyBtn', 'neverSuppress', 'pointsFooter', 'reopen', 'emailPrompt', 'seeFreeStuff', 'disclosure', 'bestPriceGuaranteed', 'youSaved', 'applyCoupons'];
  for (const loc of ['es', 'fr', 'de', 'pt', 'it']) {
    for (const k of keys) {
      const localized = t(k, loc);
      assert.notStrictEqual(localized, k, `${loc}.${k} missing`);
      assert.notStrictEqual(localized, t(k, 'en'), `${loc}.${k} should differ from en`);
    }
  }
});

test('youSaved interpolates amount and code', () => {
  const s = t('youSaved', 'en', { amount: '$5.00', code: 'SAVE5' });
  assert.ok(s.includes('$5.00') && s.includes('SAVE5'));
});

test('each locale disclosure conveys the affiliate-commission meaning', () => {
  assert.ok(/commission/i.test(t('disclosure', 'fr')));
  assert.ok(/Provision/i.test(t('disclosure', 'de')));
  assert.ok(/comiss/i.test(t('disclosure', 'pt')));
  assert.ok(/commission/i.test(t('disclosure', 'it')));
});
