const test = require('node:test');
const assert = require('node:assert');
const { formatPoints, pointsToDollars, estimateEarn, REDEEM_THRESHOLD } = require('../lib/points.js');

test('formatPoints shows points and dollars', () => {
  assert.strictEqual(formatPoints(46), '46 points ($0.46)');
  assert.strictEqual(formatPoints(0), '0 points ($0.00)');
  assert.strictEqual(formatPoints(1500), '1,500 points ($15.00)');
});

test('pointsToDollars formats cents as dollars', () => {
  assert.strictEqual(pointsToDollars(46), '$0.46');
  assert.strictEqual(pointsToDollars(500), '$5.00');
});

test('estimateEarn adds cashback points and activation reward', () => {
  const r = estimateEarn({ cartTotal: 10, rate: 0.05, activationReward: 5 });
  // 10*0.05 = $0.50 => 50 pts, + 5 = 55
  assert.strictEqual(r.points, 55);
  assert.strictEqual(r.dollars, '$0.55');
});

test('REDEEM_THRESHOLD is 500', () => {
  assert.strictEqual(REDEEM_THRESHOLD, 500);
});
