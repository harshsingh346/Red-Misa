import assert from 'node:assert/strict';
import test from 'node:test';
import {
  boulderRockDisplacement,
  buildSandDisplacementData,
  DEFAULT_DISPLACEMENT_SETTINGS,
  mesaRockDisplacement,
  normalizeDisplacementPatch,
  sandRippleDisplacement,
} from './displacement';

test('sandRippleDisplacement wraps seamlessly across UV boundaries', () => {
  for (let i = 0; i < 8; i++) {
    const t = i / 8;
    const left = sandRippleDisplacement(0, t);
    const right = sandRippleDisplacement(1, t);
    assert.ok(Math.abs(left - right) < 1e-6, `u seam mismatch at t=${t}: ${left} vs ${right}`);

    const bottom = sandRippleDisplacement(t, 0);
    const top = sandRippleDisplacement(t, 1);
    assert.ok(Math.abs(bottom - top) < 1e-6, `v seam mismatch at t=${t}: ${bottom} vs ${top}`);
  }
});

test('buildSandDisplacementData emits bounded non-flat centered relief values', () => {
  const data = buildSandDisplacementData(64);
  assert.equal(data.length, 64 * 64 * 4);
  let minR = 255;
  let maxR = 0;
  for (let i = 0; i < data.length; i += 4) {
    if (data[i] < minR) minR = data[i];
    if (data[i] > maxR) maxR = data[i];
    assert.equal(data[i + 3], 255);
  }
  assert.ok(minR < 90 && maxR > 165, `expected pronounced sand ripple range, got ${minR}..${maxR}`);
});

test('mesaRockDisplacement creates varied stratified overhangs bounded to [-1, 1]', () => {
  const vals: number[] = [];
  for (let i = 0; i < 12; i++) {
    const h = mesaRockDisplacement((i / 12) * Math.PI * 2, 0.2 + (i % 5) * 0.14, 1.5);
    assert.ok(h >= -1 && h <= 1, `out of range mesa height: ${h}`);
    vals.push(h);
  }
  const spread = Math.max(...vals) - Math.min(...vals);
  assert.ok(spread > 0.45, `expected pronounced sedimentary strata spread, got ${spread}`);
});

test('boulderRockDisplacement varies across unit sphere and stays bounded', () => {
  const a = boulderRockDisplacement(1, 0, 0, 0.4);
  const b = boulderRockDisplacement(0, 1, 0, 0.4);
  const c = boulderRockDisplacement(-0.6, 0.5, 0.62, 0.4);
  assert.ok(a >= -1 && a <= 1 && b >= -1 && b <= 1 && c >= -1 && c <= 1);
  assert.ok(Math.abs(a - b) > 0.05 || Math.abs(b - c) > 0.05);
});

test('normalizeDisplacementPatch clamps strength and ripples safely', () => {
  const clamped = normalizeDisplacementPatch(DEFAULT_DISPLACEMENT_SETTINGS, {
    strength: 9,
    ripples: -3,
    mode: 'height',
    panelOpen: true,
  });
  assert.equal(clamped.strength, 2.5);
  assert.equal(clamped.ripples, 0);
  assert.equal(clamped.mode, 'height');
  assert.equal(clamped.panelOpen, true);
});
