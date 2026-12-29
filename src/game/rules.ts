import {
  BestRecord,
  ColliderBox,
  ColliderCircle,
  WeaponId,
  WEAPONS,
} from './types';
import { WORLD_PLAY_RADIUS } from './worldData';

export const MAX_DEAD_EYE_MARKS = 6;
export const MAX_ATTACK_TOKENS = 3;

export const HONOR_MIN = -100;
export const HONOR_MAX = 100;

export function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function resolveCircleBoxCollision(
  x: number,
  z: number,
  radius: number,
  box: ColliderBox,
): { x: number; z: number; hit: boolean } {
  const minX = box.x - box.halfW;
  const maxX = box.x + box.halfW;
  const minZ = box.z - box.halfD;
  const maxZ = box.z + box.halfD;

  const closestX = clamp(x, minX, maxX);
  const closestZ = clamp(z, minZ, maxZ);

  const dx = x - closestX;
  const dz = z - closestZ;
  const distSq = dx * dx + dz * dz;

  if (distSq >= radius * radius) {
    return { x, z, hit: false };
  }

  if (distSq > 1e-8) {
    const dist = Math.sqrt(distSq);
    const push = radius - dist;
    return {
      x: x + (dx / dist) * push,
      z: z + (dz / dist) * push,
      hit: true,
    };
  }

  // Center inside box: push out along shallowest axis
  const left = Math.abs(x - minX);
  const right = Math.abs(maxX - x);
  const back = Math.abs(z - minZ);
  const front = Math.abs(maxZ - z);
  const m = Math.min(left, right, back, front);
  if (m === left) return { x: minX - radius, z, hit: true };
  if (m === right) return { x: maxX + radius, z, hit: true };
  if (m === back) return { x, z: minZ - radius, hit: true };
  return { x, z: maxZ + radius, hit: true };
}

export function resolveCircleCircleCollision(
  x: number,
  z: number,
  radius: number,
  obs: ColliderCircle,
): { x: number; z: number; hit: boolean } {
  const dx = x - obs.x;
  const dz = z - obs.z;
  const minDist = radius + obs.radius;
  const distSq = dx * dx + dz * dz;
  if (distSq >= minDist * minDist) {
    return { x, z, hit: false };
  }
  const dist = Math.sqrt(distSq);
  if (dist < 1e-6) {
    return { x: obs.x + minDist, z: obs.z, hit: true };
  }
  const push = minDist - dist;
  return {
    x: x + (dx / dist) * push,
    z: z + (dz / dist) * push,
    hit: true,
  };
}

export function resolveWorldCollisions(
  x: number,
  z: number,
  radius: number,
  boxes: ColliderBox[],
  circles: ColliderCircle[],
): { x: number; z: number } {
  let px = x;
  let pz = z;

  for (let i = 0; i < boxes.length; i++) {
    const res = resolveCircleBoxCollision(px, pz, radius, boxes[i]);
    px = res.x;
    pz = res.z;
  }

  for (let i = 0; i < circles.length; i++) {
    const res = resolveCircleCircleCollision(px, pz, radius, circles[i]);
    px = res.x;
    pz = res.z;
  }

  // Natural valley canyon boundary
  const r = Math.hypot(px, pz);
  const maxR = WORLD_PLAY_RADIUS - radius;
  if (r > maxR) {
    const scale = maxR / r;
    px *= scale;
    pz *= scale;
  }

  return { x: px, z: pz };
}

/**
 * Computes weapon shot damage including headshot multiplier and falloff.
 */
export function computeShotDamage(
  weaponId: WeaponId,
  distance: number,
  isHeadshot: boolean,
): number {
  const spec = WEAPONS[weaponId];
  if (distance > spec.range) return 0;
  const falloffStart = spec.range * 0.55;
  let falloff = 1.0;
  if (distance > falloffStart) {
    falloff = clamp(1 - (distance - falloffStart) / (spec.range - falloffStart) * 0.45, 0.55, 1.0);
  }
  const base = spec.damage * falloff;
  return Math.round(isHeadshot ? base * spec.headshotBonus : base);
}

/**
 * Manages Dead Eye mark queue obeying weapon magazine capacity.
 */
export function addDeadEyeMark(
  currentMarks: string[],
  enemyId: string,
  ammoRemaining: number,
): string[] {
  const maxAllowed = Math.min(MAX_DEAD_EYE_MARKS, ammoRemaining);
  if (currentMarks.length >= maxAllowed) return currentMarks;
  // Allow stacking multiple marks on the same tough boss/enemy if desired,
  // but cap to max 2 consecutive marks per target for balanced bursts
  const existingForTarget = currentMarks.filter((id) => id === enemyId).length;
  if (existingForTarget >= 2) return currentMarks;
  return [...currentMarks, enemyId];
}

/**
 * Attack token arbiter preventing all enemies from firing simultaneously.
 */
export function canAcquireAttackToken(
  activeTokenOwners: Set<string>,
  enemyId: string,
  maxTokens: number = MAX_ATTACK_TOKENS,
): boolean {
  if (activeTokenOwners.has(enemyId)) return true;
  if (activeTokenOwners.size >= maxTokens) return false;
  activeTokenOwners.add(enemyId);
  return true;
}

export function adjustHonor(current: number, delta: number): number {
  return clamp(Math.round(current + delta), HONOR_MIN, HONOR_MAX);
}

export function isPlayerDefeated(health: number): boolean {
  return health <= 0;
}

export function applyDamage(health: number, amount: number): number {
  if (amount <= 0) return health;
  return Math.max(0, health - amount);
}

/**
 * Segment vs axis-aligned box test for line-of-sight and camera pull-in.
 */
export function segmentIntersectsBoxFraction(
  ax: number,
  az: number,
  bx: number,
  bz: number,
  box: ColliderBox,
): number | null {
  const dx = bx - ax;
  const dz = bz - az;
  const minX = box.x - box.halfW;
  const maxX = box.x + box.halfW;
  const minZ = box.z - box.halfD;
  const maxZ = box.z + box.halfD;

  let tMin = 0;
  let tMax = 1;

  if (Math.abs(dx) < 1e-8) {
    if (ax < minX || ax > maxX) return null;
  } else {
    const inv = 1 / dx;
    let t1 = (minX - ax) * inv;
    let t2 = (maxX - ax) * inv;
    if (t1 > t2) [t1, t2] = [t2, t1];
    tMin = Math.max(tMin, t1);
    tMax = Math.min(tMax, t2);
    if (tMin > tMax) return null;
  }

  if (Math.abs(dz) < 1e-8) {
    if (az < minZ || az > maxZ) return null;
  } else {
    const inv = 1 / dz;
    let t1 = (minZ - az) * inv;
    let t2 = (maxZ - az) * inv;
    if (t1 > t2) [t1, t2] = [t2, t1];
    tMin = Math.max(tMin, t1);
    tMax = Math.min(tMax, t2);
    if (tMin > tMax) return null;
  }

  return tMin;
}

export function computeCameraPullIn(
  originX: number,
  originZ: number,
  desiredX: number,
  desiredZ: number,
  boxes: ColliderBox[],
): number {
  let best = 1.0;
  for (let i = 0; i < boxes.length; i++) {
    const frac = segmentIntersectsBoxFraction(originX, originZ, desiredX, desiredZ, boxes[i]);
    if (frac !== null && frac < best) {
      best = Math.max(0.25, frac - 0.08);
    }
  }
  return best;
}

const STORAGE_KEY = 'red_mesa_1899_best_v1';

export function loadBestRecord(): BestRecord {
  try {
    if (typeof localStorage === 'undefined') {
      return { bestCash: 0, bestKills: 0, bestTimeSec: null };
    }
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { bestCash: 0, bestKills: 0, bestTimeSec: null };
    const parsed = JSON.parse(raw) as Partial<BestRecord>;
    return {
      bestCash: typeof parsed.bestCash === 'number' ? parsed.bestCash : 0,
      bestKills: typeof parsed.bestKills === 'number' ? parsed.bestKills : 0,
      bestTimeSec: typeof parsed.bestTimeSec === 'number' ? parsed.bestTimeSec : null,
    };
  } catch {
    return { bestCash: 0, bestKills: 0, bestTimeSec: null };
  }
}

export function mergeBestRecord(
  prev: BestRecord,
  cash: number,
  kills: number,
  elapsedSec: number,
  victory: boolean,
): BestRecord {
  return {
    bestCash: Math.max(prev.bestCash, cash),
    bestKills: Math.max(prev.bestKills, kills),
    bestTimeSec: victory
      ? prev.bestTimeSec === null
        ? Math.round(elapsedSec)
        : Math.min(prev.bestTimeSec, Math.round(elapsedSec))
      : prev.bestTimeSec,
  };
}

export function saveBestRecord(record: BestRecord): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(record));
    }
  } catch {
    // ignore storage errors in private/restricted sandboxes
  }
}
