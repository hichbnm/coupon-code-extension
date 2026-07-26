// gesture-engine.js — "one gesture = one injection" state machine.
// Pure module: no chrome/window/document at import time so Node can require() it.
//
// Compliance rules enforced here:
//  - Affiliate injection fires ONLY after a user click (clickApply) AND a realized benefit.
//  - NEVER fires on close (X).
//  - Fires at most once per activation.
//  - Cart-item change or store change clears activation; a fresh click is required.
//
// States: IDLE -> SHOWN -> APPLYING -> INJECTED ; plus CLOSED and (via clear) back to IDLE.
// Wrapped in an IIFE: classic content scripts share one global scope, so top-level
// declarations would collide across lib files.
(function () {

class GestureEngine {
  constructor({ onInject } = {}) {
    this._onInject = typeof onInject === 'function' ? onInject : () => {};
    this._state = 'IDLE';
    this._injected = false;
    this._merchant = null;
    this._sig = null;
  }
  get state() { return this._state; }
  get injected() { return this._injected; }

  cartSignature(items) {
    return (items || [])
      .map(i => `${(i.name || '').trim()}:${Number(i.price) || 0}`)
      .sort()
      .join('|');
  }

  show({ merchant, cartItems }) {
    this._merchant = merchant;
    this._sig = this.cartSignature(cartItems);
    this._injected = false;
    this._state = 'SHOWN';
  }

  clickApply() {
    if (this._state !== 'SHOWN') return false;
    this._state = 'APPLYING';
    return true;
  }

  benefitRealized(benefit) {
    if (this._state !== 'APPLYING') return;
    const gotBenefit = !!(benefit && (benefit.applied || Number(benefit.discount) > 0));
    if (!gotBenefit) return;
    if (this._injected) return;
    this._state = 'INJECTED';
    this._injected = true;
    this._onInject();
  }

  close() {
    this._state = 'CLOSED';
  }

  updateCart({ merchant, cartItems }) {
    const sig = this.cartSignature(cartItems);
    if (merchant !== this._merchant || sig !== this._sig) {
      this._merchant = merchant;
      this._sig = sig;
      this._injected = false;
      this._state = 'IDLE';
    }
  }
}

const api = { GestureEngine };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
if (typeof window !== 'undefined') window.__CE = Object.assign(window.__CE || {}, { GestureEngine });

})();
