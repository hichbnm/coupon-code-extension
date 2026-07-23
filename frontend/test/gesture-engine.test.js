const test = require('node:test');
const assert = require('node:assert');
const { GestureEngine } = require('../lib/gesture-engine.js');

function mk() {
  let injectCount = 0;
  const e = new GestureEngine({ onInject: () => injectCount++ });
  return { e, calls: () => injectCount };
}
const cart = [{ name: 'Shoe', price: 50 }];

test('injects only after click AND benefit', () => {
  const { e, calls } = mk();
  e.show({ merchant: 'shop.com', cartItems: cart });
  assert.strictEqual(e.state, 'SHOWN');
  e.clickApply();
  assert.strictEqual(calls(), 0); // benefit not yet realized
  e.benefitRealized({ applied: true, discount: 3 });
  assert.strictEqual(calls(), 1);
  assert.strictEqual(e.injected, true);
});

test('never injects on close', () => {
  const { e, calls } = mk();
  e.show({ merchant: 'shop.com', cartItems: cart });
  e.clickApply();
  e.close();
  e.benefitRealized({ applied: true, discount: 3 });
  assert.strictEqual(calls(), 0);
  assert.strictEqual(e.state, 'CLOSED');
});

test('no benefit means no injection', () => {
  const { e, calls } = mk();
  e.show({ merchant: 'shop.com', cartItems: cart });
  e.clickApply();
  e.benefitRealized({ applied: false, discount: 0 });
  assert.strictEqual(calls(), 0);
});

test('injects at most once', () => {
  const { e, calls } = mk();
  e.show({ merchant: 'shop.com', cartItems: cart });
  e.clickApply();
  e.benefitRealized({ applied: true, discount: 3 });
  e.benefitRealized({ applied: true, discount: 3 });
  assert.strictEqual(calls(), 1);
});

test('cart change clears activation and requires fresh click', () => {
  const { e, calls } = mk();
  e.show({ merchant: 'shop.com', cartItems: cart });
  e.clickApply();
  e.updateCart({ merchant: 'shop.com', cartItems: [{ name: 'Shoe', price: 40 }] });
  assert.strictEqual(e.state, 'IDLE');
  e.benefitRealized({ applied: true, discount: 3 }); // no click since clear
  assert.strictEqual(calls(), 0);
});

test('store change clears activation', () => {
  const { e } = mk();
  e.show({ merchant: 'shop.com', cartItems: cart });
  e.clickApply();
  e.updateCart({ merchant: 'other.com', cartItems: cart });
  assert.strictEqual(e.state, 'IDLE');
});
