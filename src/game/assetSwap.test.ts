import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ASSET_SWAP_PRESETS,
  BIOME_ORDER,
  BIOME_SPECS,
  cycleVariant,
  DEFAULT_ASSET_SWAP,
  HORSE_ORDER,
  HORSE_SPECS,
  nextAssetPreset,
  normalizeAssetSwapPatch,
  OUTFIT_ORDER,
  OUTFIT_SPECS,
  WEAPON_FINISH_ORDER,
  WEAPON_FINISH_SPECS,
} from './assetSwap';

test('default asset swap matches Red Mesa classic baseline', () => {
  assert.equal(DEFAULT_ASSET_SWAP.panelOpen, false);
  assert.equal(DEFAULT_ASSET_SWAP.outfit, 'drifter');
  assert.equal(DEFAULT_ASSET_SWAP.horse, 'copper');
  assert.equal(DEFAULT_ASSET_SWAP.weaponFinish, 'blued');
  assert.equal(DEFAULT_ASSET_SWAP.biome, 'red_mesa');
});

test('normalizeAssetSwapPatch ignores invalid enum values and applies valid updates', () => {
  const next = normalizeAssetSwapPatch(DEFAULT_ASSET_SWAP, {
    panelOpen: true,
    outfit: 'marshal',
    horse: 'unicorn' as never,
    weaponFinish: 'gilded',
    biome: 'ghost_town',
  });
  assert.equal(next.panelOpen, true);
  assert.equal(next.outfit, 'marshal');
  assert.equal(next.horse, 'copper');
  assert.equal(next.weaponFinish, 'gilded');
  assert.equal(next.biome, 'ghost_town');
});

test('cycleVariant wraps around cleanly and handles unknown current value', () => {
  assert.equal(cycleVariant(OUTFIT_ORDER, 'drifter'), 'marshal');
  assert.equal(cycleVariant(OUTFIT_ORDER, 'desperado'), 'drifter');
  assert.equal(cycleVariant(BIOME_ORDER, 'missing' as never), 'red_mesa');
});

test('nextAssetPreset advances sequentially through all curated presets', () => {
  const p1 = nextAssetPreset(DEFAULT_ASSET_SWAP);
  assert.equal(p1.outfit, ASSET_SWAP_PRESETS[1].outfit);
  assert.equal(p1.biome, 'ghost_town');

  const p2 = nextAssetPreset(p1);
  assert.equal(p2.outfit, ASSET_SWAP_PRESETS[2].outfit);
  assert.equal(p2.biome, 'boomtown');

  const p3 = nextAssetPreset(p2);
  assert.equal(p3.outfit, ASSET_SWAP_PRESETS[0].outfit);
  assert.equal(p3.biome, 'red_mesa');
});

test('all variant specs provide distinct silhouettes and valid color palettes', () => {
  OUTFIT_ORDER.forEach((id) => {
    const spec = OUTFIT_SPECS[id];
    assert.ok(spec.label.length > 0);
    assert.ok(spec.coatColor >= 0 && spec.coatColor <= 0xffffff);
  });
  assert.equal(OUTFIT_SPECS.marshal.hasBadge, true);
  assert.equal(OUTFIT_SPECS.desperado.silhouette, 'poncho');
  assert.equal(OUTFIT_SPECS.desperado.hatStyle, 'sombrero');

  HORSE_ORDER.forEach((id) => {
    const spec = HORSE_SPECS[id];
    assert.ok(spec.coatRoughness >= 0 && spec.coatRoughness <= 1);
  });
  assert.equal(HORSE_SPECS.appaloosa.usesSpottedMap, true);

  WEAPON_FINISH_ORDER.forEach((id) => {
    const spec = WEAPON_FINISH_SPECS[id];
    assert.ok(spec.metalness >= 0.7);
  });
  assert.equal(WEAPON_FINISH_SPECS.gilded.hasScopeRail, true);

  BIOME_ORDER.forEach((id) => {
    const spec = BIOME_SPECS[id];
    assert.ok(spec.shrubPalette.length >= 4);
  });
  assert.notEqual(BIOME_SPECS.red_mesa.vegetationSet, BIOME_SPECS.ghost_town.vegetationSet);
  assert.notEqual(BIOME_SPECS.ghost_town.vegetationSet, BIOME_SPECS.boomtown.vegetationSet);
});
