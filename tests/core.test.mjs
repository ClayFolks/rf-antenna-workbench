// Made by Farbod Yekta.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import * as E from '../web/engine.js';
const require = createRequire(import.meta.url);
const License = require('../web/license-core.js');

test('L-match networks bring the load to Z0', () => {
  for (const Z of [{ re: 25, im: -40 }, { re: 100, im: 50 }, { re: 10, im: 30 }]) {
    const s = E.lMatch(Z, 50, 1e9);
    assert.ok(s.length >= 1);
    for (const sol of s) { const end = sol.trace.at(-1); assert.ok(Math.abs(end.re - 50) < 1 && Math.abs(end.im) < 1); }
  }
});
test('Friis free-space path loss', () => {
  assert.ok(Math.abs(E.fsplDb(5, 2400) - 114.02) < 0.05);
});
test('phased array peak follows steering angle', () => {
  const p = { kind: 'array', elements: 8, spacing: 0.5, steerDeg: 20, yagiSpacing: 0.25 };
  const pk = E.patternPeak(p);
  assert.ok(Math.abs(E.pattern(p, 20 * Math.PI / 180) / pk - 1) < 0.02);
});
test('license keys', () => {
  assert.ok(License.validate(License.buildKey('RFW', 'ABCDEFGH'), 'rf-antenna-workbench').ok);
  assert.equal(License.validate(License.buildKey('HCS', 'ABCDEFGH'), 'rf-antenna-workbench').ok, false);
});
