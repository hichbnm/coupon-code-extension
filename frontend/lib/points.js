// points.js — points-with-dollars formatting + earn estimate.
// Pure module: no chrome/window/document access at import time so Node can require() it.
// 1 point = $0.01. Every points display must also show dollars: "N points ($D.DD)".
// Wrapped in an IIFE: classic content scripts share one global scope, so top-level
// declarations would collide across lib files.
(function () {

const REDEEM_THRESHOLD = 500;

function pointsToDollars(points) {
  const dollars = (Number(points) || 0) / 100;
  return '$' + dollars.toFixed(2);
}

function formatPoints(points) {
  const p = Math.round(Number(points) || 0);
  return p.toLocaleString('en-US') + ' points (' + pointsToDollars(p) + ')';
}

function estimateEarn({ cartTotal = 0, rate = 0, activationReward = 0 } = {}) {
  const cashbackPoints = Math.round((Number(cartTotal) || 0) * (Number(rate) || 0) * 100);
  const points = cashbackPoints + Math.round(Number(activationReward) || 0);
  return { points, dollars: pointsToDollars(points) };
}

const api = { formatPoints, pointsToDollars, estimateEarn, REDEEM_THRESHOLD };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
if (typeof window !== 'undefined') window.__CE = Object.assign(window.__CE || {}, { points: api });

})();
