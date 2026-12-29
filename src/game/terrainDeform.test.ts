import assert from 'node:assert/strict';
import test from 'node:test';
import { DEFORM_RESOLUTION, DEFORM_WORLD_SIZE, TerrainDeformField } from './terrainDeform';

test('fresh deformation field is neutral everywhere', () => {
  const field = new TerrainDeformField(DEFORM_WORLD_SIZE, 128);
  assert.equal(field.sampleHeightDelta(0, 0), 0);
  assert.equal(field.sampleHeightDelta(12, -18), 0);
  assert.equal(field.sampleHeightDelta(999, -999), 0);
  assert.equal(field.consumeDirty(), true);
  assert.equal(field.consumeDirty(), false);
});

test('bullet crater carves depression at center, raises rim lip, and scorches soil', () => {
  const field = new TerrainDeformField(DEFORM_WORLD_SIZE, DEFORM_RESOLUTION);
  field.consumeDirty();

  field.stampCrater(2, 10, 1.2, 0.9, 0.85);
  assert.equal(field.hasDirty(), true);

  const centerDelta = field.sampleHeightDelta(2, 10);
  assert.ok(centerDelta < -0.15, `expected deep crater depression, got ${centerDelta}`);

  const rimDelta = field.sampleHeightDelta(2 + 1.5, 10);
  assert.ok(rimDelta > 0.02, `expected raised crater rim, got ${rimDelta}`);

  const { ix, iz } = field.worldToTexel(2, 10);
  const centerTex = field.getTexel(ix, iz);
  assert.ok(centerTex.g > 150, `expected compacted soil darkening, got ${centerTex.g}`);
  assert.ok(centerTex.b > 120, `expected gunpowder scorch tint, got ${centerTex.b}`);
});

test('bootprint and hoofprint carve negative depressions and hoofprint is deeper', () => {
  const field = new TerrainDeformField(DEFORM_WORLD_SIZE, DEFORM_RESOLUTION);
  field.stampBootprint(0, 0, 0, 0.7);
  field.stampHoofprint(5, 0, 0, 1.0);

  const bootDepth = field.sampleHeightDelta(0, 0);
  const hoofDepth = field.sampleHeightDelta(5, 0);
  assert.ok(bootDepth < -0.02, `expected bootprint dip, got ${bootDepth}`);
  assert.ok(hoofDepth < bootDepth, `expected deeper hoofprint (${hoofDepth}) than boot (${bootDepth})`);
});

test('seedFrontierTrails carves twin wagon-wheel ruts down Main Street', () => {
  const field = new TerrainDeformField(DEFORM_WORLD_SIZE, DEFORM_RESOLUTION);
  field.seedFrontierTrails();

  const leftWheel = field.sampleHeightDelta(-0.45 - 0.86, 10);
  const rightWheel = field.sampleHeightDelta(-0.45 + 0.86, 10);
  const untouchedFar = field.sampleHeightDelta(-45, 45);
  assert.ok(leftWheel < -0.015, `expected left wagon rut dip, got ${leftWheel}`);
  assert.ok(rightWheel < -0.015, `expected right wagon rut dip, got ${rightWheel}`);
  assert.equal(untouchedFar, 0);
});

test('clear resets deformed field back to neutral and out-of-bounds stamps no-op', () => {
  const field = new TerrainDeformField(DEFORM_WORLD_SIZE, 128);
  field.stampCrater(0, 0, 1.5, 1.0, 1.0);
  assert.ok(field.sampleHeightDelta(0, 0) < -0.1);

  field.clear();
  assert.equal(field.sampleHeightDelta(0, 0), 0);

  field.consumeDirty();
  field.stampCrater(500, 500, 2.0, 1.0, 1.0);
  assert.equal(field.hasDirty(), false);
});
