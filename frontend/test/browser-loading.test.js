// Regression test for the "Identifier 'api' has already been declared" bug.
// Chrome loads content scripts / popup classic scripts in ONE shared scope, unlike
// Node's require(). This simulates that: run all lib files + overlay.js in a single
// vm context and assert they coexist and register on window.__CE.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const FILES = [
  '../lib/points.js',
  '../lib/gesture-engine.js',
  '../lib/i18n.js',
  '../overlay/overlay.js',
];

test('all lib scripts load together in one shared scope (like Chrome)', () => {
  const windowObj = {};
  const ctx = vm.createContext({ window: windowObj });
  for (const rel of FILES) {
    const file = path.join(__dirname, rel);
    const code = fs.readFileSync(file, 'utf8');
    // Throws on redeclaration collisions — exactly what Chrome hit.
    vm.runInContext(code, ctx, { filename: rel });
  }
  assert.ok(windowObj.__CE, 'window.__CE should exist');
  assert.ok(windowObj.__CE.points, 'points module registered');
  assert.ok(windowObj.__CE.GestureEngine, 'GestureEngine registered');
  assert.ok(windowObj.__CE.i18n, 'i18n registered');
  assert.ok(windowObj.__CE.Overlay, 'Overlay registered');
  // sanity: the modules actually work in that scope
  assert.strictEqual(windowObj.__CE.points.formatPoints(46), '46 points ($0.46)');
  assert.strictEqual(windowObj.__CE.i18n.pickLocale('es-MX'), 'es');
});
