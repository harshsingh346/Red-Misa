import { ColliderBox, ColliderCircle } from './types';

export const WORLD_PLAY_RADIUS = 88;
export const WORLD_TERRAIN_SIZE = 320;

export const PLAYER_SPAWN = { x: 0, z: 20, yaw: 0 };
export const HORSE_SPAWN = { x: 3.4, z: 17.5, yaw: -0.15 };

export const CAMPFIRE_POS = { x: -24, z: 26 };
export const BOUNTY_BOARD_POS = { x: 8.1, z: 5.5 };
export const WATER_TOWER_POS = { x: -11, z: -26 };
export const DEPOT_POS = { x: 40, z: -50 };

export interface RoadSegment {
  points: Array<{ x: number; z: number }>;
  width: number;
}

export const ROADS: RoadSegment[] = [
  // Main Street through Deadwood Gulch
  {
    width: 9.2,
    points: [
      { x: 0, z: 34 },
      { x: 0, z: 18 },
      { x: 0, z: 0 },
      { x: -1, z: -18 },
      { x: -4, z: -30 },
      { x: -11, z: -42 },
    ],
  },
  // Branch east to Blackwood Brothers Outlaw Camp
  {
    width: 6.2,
    points: [
      { x: 0, z: -4 },
      { x: 14, z: -6 },
      { x: 24, z: -9 },
      { x: 34, z: -12 },
    ],
  },
  // Branch northeast from camp to Railroad Depot
  {
    width: 5.4,
    points: [
      { x: 34, z: -12 },
      { x: 38, z: -26 },
      { x: 40, z: -40 },
      { x: 40, z: -48 },
    ],
  },
  // Ridge trail west from Main Street to Arthur's Campfire
  {
    width: 5.0,
    points: [
      { x: 0, z: 20 },
      { x: -11, z: 22 },
      { x: -21, z: 25 },
      { x: -25, z: 26 },
    ],
  },
  // Cross canyon trail from Coyote Ridge to Depot
  {
    width: 4.8,
    points: [
      { x: -10, z: -43 },
      { x: 8, z: -44 },
      { x: 24, z: -45 },
      { x: 38, z: -46 },
    ],
  },
];

export interface BuildingFootprint {
  id: string;
  kind: 'saloon' | 'sheriff' | 'store' | 'gunsmith' | 'depot';
  x: number;
  z: number;
  w: number;
  d: number;
  h: number;
  yaw: number;
  label: string;
}

export const BUILDINGS: BuildingFootprint[] = [
  {
    id: 'saloon',
    kind: 'saloon',
    x: -13.5,
    z: 2.5,
    w: 11,
    d: 9.5,
    h: 7.4,
    yaw: Math.PI / 2,
    label: 'SALOON',
  },
  {
    id: 'sheriff',
    kind: 'sheriff',
    x: 13.0,
    z: 2.0,
    w: 9.5,
    d: 8.5,
    h: 5.8,
    yaw: -Math.PI / 2,
    label: 'SHERIFF',
  },
  {
    id: 'store',
    kind: 'store',
    x: -13.0,
    z: -13.0,
    w: 9.5,
    d: 8.0,
    h: 6.2,
    yaw: Math.PI / 2,
    label: 'GENERAL STORE',
  },
  {
    id: 'gunsmith',
    kind: 'gunsmith',
    x: 13.0,
    z: -13.0,
    w: 9.2,
    d: 7.8,
    h: 5.6,
    yaw: -Math.PI / 2,
    label: 'GUNSMITH',
  },
  {
    id: 'depot',
    kind: 'depot',
    x: 42.0,
    z: -56.0,
    w: 14.0,
    d: 8.0,
    h: 5.8,
    yaw: 0,
    label: 'DEPOT',
  },
];

export const ROCK_FORMATIONS: Array<{ x: number; z: number; r: number; h: number }> = [
  // Cover rocks near Outlaw Camp
  { x: 26.5, z: -15.5, r: 1.9, h: 1.9 },
  { x: 38.5, z: -6.5, r: 2.2, h: 2.3 },
  { x: 39.5, z: -18.5, r: 2.4, h: 2.6 },
  // Cover rocks near Coyote Ridge
  { x: -18.5, z: -40.5, r: 2.3, h: 2.4 },
  { x: -5.0, z: -39.0, r: 1.8, h: 1.7 },
  { x: -16.5, z: -53.5, r: 3.1, h: 4.5 },
  { x: -3.5, z: -54.0, r: 2.8, h: 3.8 },
  // Cover rocks near Depot
  { x: 31.0, z: -43.5, r: 2.0, h: 2.0 },
  { x: 47.0, z: -42.5, r: 2.2, h: 2.1 },
  { x: 33.5, z: -51.0, r: 1.6, h: 1.6 },
  // Scenic boulders flanking roads
  { x: -21.0, z: 14.0, r: 2.5, h: 2.8 },
  { x: 24.5, z: 16.5, r: 2.8, h: 3.2 },
  { x: 18.0, z: -29.0, r: 2.4, h: 2.5 },
  { x: -28.0, z: -22.0, r: 3.2, h: 3.6 },
  { x: 12.0, z: 28.0, r: 2.6, h: 2.2 },
];

export const MESA_SPIRES: Array<{ x: number; z: number; rx: number; rz: number; h: number }> = [
  // Dramatic natural canyon perimeter surrounding the valley
  { x: -78, z: -72, rx: 28, rz: 22, h: 28 },
  { x: -24, z: -88, rx: 32, rz: 18, h: 34 },
  { x: 28, z: -90, rx: 28, rz: 18, h: 30 },
  { x: 84, z: -70, rx: 26, rz: 24, h: 26 },
  { x: 96, z: -12, rx: 22, rz: 32, h: 24 },
  { x: 90, z: 46, rx: 26, rz: 24, h: 22 },
  { x: 36, z: 86, rx: 30, rz: 20, h: 19 },
  { x: -24, z: 88, rx: 32, rz: 19, h: 21 },
  { x: -82, z: 54, rx: 26, rz: 26, h: 25 },
  { x: -94, z: -8, rx: 22, rz: 30, h: 29 },
  // Iconic mid-distance red rock buttresses
  { x: -48, z: -56, rx: 14, rz: 11, h: 17 },
  { x: 64, z: -28, rx: 12, rz: 10, h: 14 },
  { x: 60, z: 24, rx: 14, rz: 11, h: 13 },
  { x: -56, z: 18, rx: 13, rz: 11, h: 12 },
];

export function distanceToSegmentSq(
  px: number,
  pz: number,
  ax: number,
  az: number,
  bx: number,
  bz: number,
): number {
  const vx = bx - ax;
  const vz = bz - az;
  const wx = px - ax;
  const wz = pz - az;
  const lenSq = vx * vx + vz * vz;
  if (lenSq < 1e-6) return wx * wx + wz * wz;
  const t = Math.max(0, Math.min(1, (wx * vx + wz * vz) / lenSq));
  const cx = ax + vx * t;
  const cz = az + vz * t;
  const dx = px - cx;
  const dz = pz - cz;
  return dx * dx + dz * dz;
}

export function roadBlendAt(x: number, z: number): number {
  let best = 0;
  for (let i = 0; i < ROADS.length; i++) {
    const road = ROADS[i];
    const halfW = road.width * 0.5;
    for (let j = 0; j < road.points.length - 1; j++) {
      const a = road.points[j];
      const b = road.points[j + 1];
      const d = Math.sqrt(distanceToSegmentSq(x, z, a.x, a.z, b.x, b.z));
      if (d < halfW + 2.5) {
        const blend = 1 - Math.max(0, Math.min(1, (d - halfW * 0.55) / (halfW * 0.45 + 2.5)));
        if (blend > best) best = blend;
      }
    }
  }
  return best;
}

/**
 * Deterministic terrain height function shared between Three.js terrain mesh,
 * physics grounding, props, buildings, actors, and unit tests.
 */
export function groundHeightAt(x: number, z: number): number {
  // Keep Deadwood Gulch town center flat for clean building pads & gunfights
  const townDist = Math.hypot(x * 0.92, (z + 4) * 0.78);
  const townFlat = Math.max(0, Math.min(1, (townDist - 22) / 14));

  // Keep camp, outlaw camp, canyon floor & depot flat-ish
  const campFlat = Math.max(0, Math.min(1, (Math.hypot(x + 24, z - 26) - 9) / 10));
  const outlawFlat = Math.max(0, Math.min(1, (Math.hypot(x - 34, z + 12) - 11) / 10));
  const canyonFlat = Math.max(0, Math.min(1, (Math.hypot(x + 12, z + 46) - 12) / 10));
  const depotFlat = Math.max(0, Math.min(1, (Math.hypot(x - 40, z + 48) - 14) / 10));

  const flatMask = townFlat * campFlat * outlawFlat * canyonFlat * depotFlat;

  // Rolling desert hills
  const n1 = Math.sin(x * 0.045 + 0.6) * Math.cos(z * 0.04 - 0.3) * 1.9;
  const n2 = Math.sin(x * 0.095 - z * 0.07) * 0.65;
  const n3 = Math.cos((x + z) * 0.03) * 1.1;
  let h = (n1 + n2 + n3) * flatMask;

  // Gentle basin rise beyond playable radius into the outer mesas
  const radial = Math.hypot(x, z);
  if (radial > 74) {
    const t = Math.min(1.0, (radial - 74) / 70);
    h += t * t * 4.5;
  }

  // Softly flatten roads
  const road = roadBlendAt(x, z);
  if (road > 0.01) {
    h *= 1 - road * 0.75;
  }

  // Clamp subtle dips near origin
  if (townDist < 19) return 0;

  return Math.max(-0.6, h);
}

export function buildStaticColliders(): {
  boxes: ColliderBox[];
  circles: ColliderCircle[];
} {
  const boxes: ColliderBox[] = BUILDINGS.map((b) => {
    const rotated = Math.abs(Math.sin(b.yaw)) > 0.5;
    return {
      id: b.id,
      x: b.x,
      z: b.z,
      halfW: (rotated ? b.d : b.w) * 0.5 + 0.4,
      halfD: (rotated ? b.w : b.d) * 0.5 + 0.4,
      height: b.h,
    };
  });

  const circles: ColliderCircle[] = [
    ...ROCK_FORMATIONS.map((r, i) => ({
      id: `rock-${i}`,
      x: r.x,
      z: r.z,
      radius: r.r * 0.92,
      height: r.h,
    })),
    {
      id: 'water-tower',
      x: WATER_TOWER_POS.x,
      z: WATER_TOWER_POS.z,
      radius: 2.3,
      height: 15,
    },
    {
      id: 'campfire',
      x: CAMPFIRE_POS.x,
      z: CAMPFIRE_POS.z,
      radius: 1.0,
      height: 1.1,
    },
  ];

  return { boxes, circles };
}

export const STATIC_COLLIDERS = buildStaticColliders();
