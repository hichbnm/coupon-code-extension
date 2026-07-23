// Verifies the free-gift money math against the COMPILED output. Run after `npm run build`.
const test = require('node:test');
const assert = require('node:assert');
const { pointsToDollars, dollarLabel, withDollars } = require('../../dist/app/modules/freegift/freegift.utils.js');

test('pointsToDollars: 1 pt = $0.01', () => {
  assert.strictEqual(pointsToDollars(0), 0);
  assert.strictEqual(pointsToDollars(46), 0.46);
  assert.strictEqual(pointsToDollars(500), 5); // $5 floor
  assert.strictEqual(pointsToDollars(1500), 15);
});

test('dollarLabel formats two decimals', () => {
  assert.strictEqual(dollarLabel(46), '$0.46');
  assert.strictEqual(dollarLabel(500), '$5.00');
});

test('withDollars decorates pointsCost', () => {
  const d = withDollars({ title: 'X', pointsCost: 900 });
  assert.strictEqual(d.dollarValue, 9);
  assert.strictEqual(d.dollarLabel, '$9.00');
});

test('withDollars decorates pointsSpent (redemption)', () => {
  const d = withDollars({ pointsSpent: 500 });
  assert.strictEqual(d.dollarValue, 5);
  assert.strictEqual(d.dollarLabel, '$5.00');
});
