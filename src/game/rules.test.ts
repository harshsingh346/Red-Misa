import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addDeadEyeMark,
  adjustHonor,
  applyDamage,
  canAcquireAttackToken,
  computeCameraPullIn,
  computeShotDamage,
  isPlayerDefeated,
  mergeBestRecord,
  resolveWorldCollisions,
} from './rules';
import {
  BOUNTY_CONTRACTS,
  WEAPONS,
} from './types';
import {
  groundHeightAt,
  HORSE_SPAWN,
  PLAYER_SPAWN,
  STATIC_COLLIDERS,
  WORLD_PLAY_RADIUS,
} from './worldData';

test('player and horse spawn on flat unobstructed main street', () => {
  assert.equal(groundHeightAt(PLAYER_SPAWN.x, PLAYER_SPAWN.z), 0);
  const resolved = resolveWorldCollisions(
    PLAYER_SPAWN.x,
    PLAYER_SPAWN.z,
    0.5,
    STATIC_COLLIDERS.boxes,
    STATIC_COLLIDERS.circles,
  );
  assert.equal(resolved.x, PLAYER_SPAWN.x);
  assert.equal(resolved.z, PLAYER_SPAWN.z);

  const horseResolved = resolveWorldCollisions(
    HORSE_SPAWN.x,
    HORSE_SPAWN.z,
    0.85,
    STATIC_COLLIDERS.boxes,
    STATIC_COLLIDERS.circles,
  );
  assert.equal(horseResolved.x, HORSE_SPAWN.x);
  assert.equal(horseResolved.z, HORSE_SPAWN.z);
});

test('collision solver pushes player out of buildings and valley rim', () => {
  const saloon = STATIC_COLLIDERS.boxes.find((b) => b.id === 'saloon');
  assert.ok(saloon);
  const inside = resolveWorldCollisions(saloon.x, saloon.z, 0.6, STATIC_COLLIDERS.boxes, []);
  const outsideDistX = Math.abs(inside.x - saloon.x);
  const outsideDistZ = Math.abs(inside.z - saloon.z);
  assert.ok(outsideDistX >= saloon.halfW || outsideDistZ >= saloon.halfD);

  const rim = resolveWorldCollisions(200, 0, 1.0, [], []);
  assert.ok(Math.hypot(rim.x, rim.z) <= WORLD_PLAY_RADIUS - 0.99);
});

test('weapon damage respects range falloff and headshot bonus', () => {
  const revBodyClose = computeShotDamage('revolver', 15, false);
  const revHeadClose = computeShotDamage('revolver', 15, true);
  assert.equal(revBodyClose, WEAPONS.revolver.damage);
  assert.ok(revHeadClose > revBodyClose);
  assert.equal(computeShotDamage('revolver', WEAPONS.revolver.range + 5, false), 0);

  const repFar = computeShotDamage('repeater', WEAPONS.repeater.range - 2, false);
  assert.ok(repFar > 0 && repFar < WEAPONS.repeater.damage);
});

test('Dead Eye mark queue respects ammo count and per-target cap', () => {
  let marks: string[] = [];
  marks = addDeadEyeMark(marks, 'e1', 3);
  marks = addDeadEyeMark(marks, 'e1', 3);
  marks = addDeadEyeMark(marks, 'e1', 3); // capped at 2 per target
  assert.deepEqual(marks, ['e1', 'e1']);

  marks = addDeadEyeMark(marks, 'e2', 3);
  marks = addDeadEyeMark(marks, 'e3', 3); // capped by ammoRemaining=3
  assert.deepEqual(marks, ['e1', 'e1', 'e2']);
});

test('attack token arbiter limits simultaneous attackers', () => {
  const owners = new Set<string>();
  assert.equal(canAcquireAttackToken(owners, 'a', 2), true);
  assert.equal(canAcquireAttackToken(owners, 'b', 2), true);
  assert.equal(canAcquireAttackToken(owners, 'c', 2), false);
  assert.equal(canAcquireAttackToken(owners, 'a', 2), true);
  owners.delete('a');
  assert.equal(canAcquireAttackToken(owners, 'c', 2), true);
});

test('damage and honor math remain properly clamped and lethal', () => {
  assert.equal(isPlayerDefeated(applyDamage(20, 35)), true);
  assert.equal(applyDamage(20, 35), 0);
  assert.equal(isPlayerDefeated(1), false);
  assert.equal(adjustHonor(95, 20), 100);
  assert.equal(adjustHonor(-95, -20), -100);
});

test('camera pull-in shortens ray when building intervenes', () => {
  const saloon = STATIC_COLLIDERS.boxes.find((b) => b.id === 'saloon');
  assert.ok(saloon);
  const blocked = computeCameraPullIn(0, saloon.z, -25, saloon.z, [saloon]);
  assert.ok(blocked < 0.7 && blocked >= 0.25);

  const clear = computeCameraPullIn(0, 20, 0, 26, [saloon]);
  assert.equal(clear, 1.0);
});

test('best record updates accurately on victory and defeat', () => {
  const initial = { bestCash: 50, bestKills: 4, bestTimeSec: 120 };
  const afterLoss = mergeBestRecord(initial, 90, 7, 60, false);
  assert.equal(afterLoss.bestCash, 90);
  assert.equal(afterLoss.bestKills, 7);
  assert.equal(afterLoss.bestTimeSec, 120);

  const afterWin = mergeBestRecord(afterLoss, 245, 15, 88, true);
  assert.equal(afterWin.bestCash, 245);
  assert.equal(afterWin.bestKills, 15);
  assert.equal(afterWin.bestTimeSec, 88);
});

test('all bounty contracts define reachable valid enemies', () => {
  assert.equal(BOUNTY_CONTRACTS.length, 3);
  for (const c of BOUNTY_CONTRACTS) {
    assert.ok(c.enemies.length >= 4);
    assert.ok(c.reward > 0);
    assert.ok(Math.hypot(c.centerX, c.centerZ) < WORLD_PLAY_RADIUS - 10);
  }
});
