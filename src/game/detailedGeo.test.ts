import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  buildBatwingDoorGeometry,
  buildCooperedBarrelGeometry,
  buildCowboyHatGeometry,
  buildGnarledBranchGeometry,
  buildLanternBodyGeometry,
  buildRibbedCactusArm,
  buildRibbedCactusColumn,
  buildScallopedPineTier,
  buildSteppedParapetGeometry,
} from './detailedGeo';

function assertValidGeometry(geo: THREE.BufferGeometry, minVerts: number) {
  const pos = geo.getAttribute('position');
  assert.ok(pos, 'missing position attribute');
  assert.ok(pos.count >= minVerts, `expected >= ${minVerts} verts, got ${pos.count}`);
  for (let i = 0; i < pos.array.length; i++) {
    assert.ok(Number.isFinite(pos.array[i]), `non-finite position at index ${i}`);
  }
  const normal = geo.getAttribute('normal');
  assert.ok(normal, 'missing computed normals');
  assert.equal(normal.count, pos.count);
  for (let i = 0; i < normal.array.length; i++) {
    assert.ok(Number.isFinite(normal.array[i]), `non-finite normal at index ${i}`);
  }
  geo.dispose();
}

test('buildCooperedBarrelGeometry builds valid bulged lathe profile', () => {
  const geo = buildCooperedBarrelGeometry(0.94, 0.3, 0.39, 16);
  geo.computeBoundingBox();
  const bb = geo.boundingBox!;
  assert.ok(bb.max.x > 0.38, 'expected bulge radius > 0.38');
  assert.ok(Math.abs(bb.max.y - bb.min.y - 0.94) < 0.01);
  assertValidGeometry(geo, 120);
});

test('buildRibbedCactusColumn and arm build fluted organic meshes', () => {
  const col = buildRibbedCactusColumn(3.4, 0.29, 0.24, 9, 0.19, 10);
  col.computeBoundingBox();
  assert.ok(col.boundingBox!.max.x > 0.3);
  assertValidGeometry(col, 180);

  const armL = buildRibbedCactusArm(-1, 0.9, 1.3, 0.16, 8);
  assertValidGeometry(armL, 120);
});

test('buildScallopedPineTier creates layered drooping lobes', () => {
  const tier = buildScallopedPineTier(2.1, 2.7, 7, 28);
  tier.computeBoundingBox();
  assert.ok(tier.boundingBox!.max.x > 2.2, 'lobes should flare past base radius');
  assertValidGeometry(tier, 80);
});

test('buildCowboyHatGeometry produces distinct silhouettes per style', () => {
  const stetson = buildCowboyHatGeometry('stetson');
  const flatcrown = buildCowboyHatGeometry('flatcrown');
  const sombrero = buildCowboyHatGeometry('sombrero');
  stetson.computeBoundingBox();
  sombrero.computeBoundingBox();
  assert.ok(sombrero.boundingBox!.max.x > stetson.boundingBox!.max.x);
  assertValidGeometry(stetson, 180);
  assertValidGeometry(flatcrown, 140);
  assertValidGeometry(sombrero, 180);
});

test('extruded western parapet, batwing doors, gnarled branch, and lantern are valid', () => {
  assertValidGeometry(buildSteppedParapetGeometry(8.0, 2.0, 0.56, 'arched'), 60);
  assertValidGeometry(buildSteppedParapetGeometry(7.0, 1.4, 0.56, 'stepped'), 40);
  assertValidGeometry(buildBatwingDoorGeometry(0.78, 1.24), 40);
  assertValidGeometry(
    buildGnarledBranchGeometry(
      [
        [0, 0, 0],
        [0.4, 1.2, 0.1],
        [-0.2, 2.4, 0.05],
      ],
      0.24,
    ),
    60,
  );
  assertValidGeometry(buildLanternBodyGeometry(), 60);
});
