import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildFabricPbrSet,
  buildGroundPbrSet,
  buildLeatherPbrSet,
  buildMetalPbrSet,
  buildRockPbrSet,
  buildWoodPbrSet,
  heightToAoRGBA,
  heightToNormalRGBA,
  PbrChannelSet,
  tileableFbm,
} from './pbrMaps';

function assertValidPbrSet(set: PbrChannelSet, label: string, expectMetallic: boolean) {
  const expectedLen = set.size * set.size * 4;
  assert.equal(set.normal.length, expectedLen, `${label} normal size mismatch`);
  assert.equal(set.roughness.length, expectedLen, `${label} roughness size mismatch`);
  assert.equal(set.ao.length, expectedLen, `${label} ao size mismatch`);
  assert.equal(set.metalness.length, expectedLen, `${label} metalness size mismatch`);

  let minR = 255;
  let maxR = 0;
  let maxM = 0;
  let normalTiltSum = 0;

  for (let i = 0; i < set.size * set.size; i++) {
    const idx = i * 4;
    const nx = (set.normal[idx] / 255) * 2 - 1;
    const ny = (set.normal[idx + 1] / 255) * 2 - 1;
    const nz = (set.normal[idx + 2] / 255) * 2 - 1;
    const mag = Math.hypot(nx, ny, nz);
    assert.ok(mag > 0.9 && mag < 1.1, `${label} normal not unit length at ${i}: ${mag}`);
    assert.ok(nz > 0, `${label} normal points inward at ${i}`);
    normalTiltSum += Math.hypot(nx, ny);

    const r = set.roughness[idx];
    if (r < minR) minR = r;
    if (r > maxR) maxR = r;

    const m = set.metalness[idx];
    if (m > maxM) maxM = m;
  }

  assert.ok(normalTiltSum / (set.size * set.size) > 0.02, `${label} normal map appears flat`);
  assert.ok(maxR > minR + 18, `${label} roughness map lacks micro-variation (${minR}..${maxR})`);
  if (expectMetallic) {
    assert.ok(maxM > 160, `${label} expected metallic pixels, got max ${maxM}`);
  }
}

test('tileableFbm wraps seamlessly across [0, 1] boundaries', () => {
  for (let k = 0; k < 10; k++) {
    const v = k / 10;
    assert.ok(Math.abs(tileableFbm(0, v, 8, 3, 19) - tileableFbm(1, v, 8, 3, 19)) < 1e-6);
    assert.ok(Math.abs(tileableFbm(v, 0, 8, 3, 19) - tileableFbm(v, 1, 8, 3, 19)) < 1e-6);
  }
});

test('heightToNormalRGBA and heightToAoRGBA handle flat and crater heights', () => {
  const size = 16;
  const h = new Float32Array(size * size);
  h.fill(0.5);
  h[8 * size + 8] = 0.0; // sharp pit
  const norm = heightToNormalRGBA(h, size, 2.0);
  const ao = heightToAoRGBA(h, size, 1, 2.0);
  // Center pit should be darker in AO than flat corner
  assert.ok(ao[(8 * size + 8) * 4] < ao[0]);
  // Right neighbor of pit slopes down-left -> nx < 0 -> R < 128
  assert.ok(norm[(8 * size + 9) * 4] < 120);
});

test('all frontier PBR material sets produce valid normals, roughness, AO, and metalness', () => {
  assertValidPbrSet(buildWoodPbrSet(64, false), 'wood', false);
  assertValidPbrSet(buildWoodPbrSet(64, true), 'ironTimber', true);
  assertValidPbrSet(buildGroundPbrSet(64), 'ground', false);
  assertValidPbrSet(buildRockPbrSet(64), 'rock', false);
  assertValidPbrSet(buildFabricPbrSet(64), 'fabric', false);
  assertValidPbrSet(buildLeatherPbrSet(64), 'leather', false);
  assertValidPbrSet(buildMetalPbrSet(64), 'metal', true);
});
