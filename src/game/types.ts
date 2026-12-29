export type { DisplacementMode, DisplacementSettings } from './displacement';
export type {
  AssetSwapSettings,
  BiomeVariant,
  HorseVariant,
  OutfitVariant,
  WeaponFinish,
} from './assetSwap';
export type GameState = 'title' | 'playing' | 'paused' | 'victory' | 'gameover';

export type WeaponId = 'revolver' | 'repeater';

export type TimeOfDay = 'golden' | 'noon' | 'midnight';

export type DepthPalette = 'grayscale' | 'thermal';

export interface DepthSettings {
  enabled: boolean;
  near: number;
  far: number;
  invert: boolean;
  palette: DepthPalette;
}

export type BanditArchetype = 'drifter' | 'gunslinger' | 'sharpshooter';

export interface WeaponSpec {
  id: WeaponId;
  name: string;
  role: string;
  magSize: number;
  damage: number;
  headshotBonus: number;
  fireCooldown: number;
  reloadTime: number;
  range: number;
  spread: number;
  recoilKick: number;
  knockback: number;
}

export const WEAPONS: Record<WeaponId, WeaponSpec> = {
  revolver: {
    id: 'revolver',
    name: 'Cattleman Revolver',
    role: 'Fast Fan-Fire',
    magSize: 6,
    damage: 38,
    headshotBonus: 1.85,
    fireCooldown: 0.24,
    reloadTime: 1.15,
    range: 75,
    spread: 0.008,
    recoilKick: 0.032,
    knockback: 5.5,
  },
  repeater: {
    id: 'repeater',
    name: 'Evans Repeater',
    role: 'Long-Range Precision',
    magSize: 8,
    damage: 54,
    headshotBonus: 2.0,
    fireCooldown: 0.42,
    reloadTime: 1.55,
    range: 120,
    spread: 0.003,
    recoilKick: 0.048,
    knockback: 8.5,
  },
};

export interface BountyContractSpec {
  id: number;
  name: string;
  locationName: string;
  targetDescription: string;
  reward: number;
  centerX: number;
  centerZ: number;
  enemies: Array<{
    archetype: BanditArchetype;
    dx: number;
    dz: number;
    name?: string;
    hpScale?: number;
  }>;
}

export const BOUNTY_CONTRACTS: BountyContractSpec[] = [
  {
    id: 1,
    name: 'Blackwood Brothers',
    locationName: 'East Outlaw Camp',
    targetDescription: 'Clear the four raiders camped east of Deadwood Gulch.',
    reward: 50,
    centerX: 34,
    centerZ: -12,
    enemies: [
      { archetype: 'drifter', dx: -4, dz: 5 },
      { archetype: 'gunslinger', dx: 4, dz: 3 },
      { archetype: 'drifter', dx: 6, dz: -4 },
      { archetype: 'gunslinger', dx: -3, dz: -5, name: 'Jesse Blackwood', hpScale: 1.25 },
    ],
  },
  {
    id: 2,
    name: 'Coyote Ridge Ambush',
    locationName: 'Red Rock Canyon',
    targetDescription: 'Flush out the canyon gunslingers past the water tower.',
    reward: 75,
    centerX: -12,
    centerZ: -46,
    enemies: [
      { archetype: 'drifter', dx: -7, dz: 7 },
      { archetype: 'gunslinger', dx: 5, dz: 6 },
      { archetype: 'drifter', dx: -2, dz: -3 },
      { archetype: 'gunslinger', dx: 7, dz: -4 },
      { archetype: 'sharpshooter', dx: -6, dz: -9, name: 'Caleb Pike', hpScale: 1.35 },
    ],
  },
  {
    id: 3,
    name: 'The Crimson Posse',
    locationName: 'Railroad Depot',
    targetDescription: 'Take down Dutchman Vance and his gang at the depot.',
    reward: 120,
    centerX: 40,
    centerZ: -46,
    enemies: [
      { archetype: 'drifter', dx: -8, dz: 8 },
      { archetype: 'gunslinger', dx: 4, dz: 9 },
      { archetype: 'drifter', dx: 9, dz: -2 },
      { archetype: 'gunslinger', dx: -5, dz: -4 },
      { archetype: 'sharpshooter', dx: 7, dz: -9 },
      { archetype: 'sharpshooter', dx: -1, dz: -10, name: 'Dutchman Vance', hpScale: 1.85 },
    ],
  },
];

export interface ColliderBox {
  id: string;
  x: number;
  z: number;
  halfW: number;
  halfD: number;
  height: number;
}

export interface ColliderCircle {
  id: string;
  x: number;
  z: number;
  radius: number;
  height: number;
}

export interface DeadEyeMarkScreen {
  enemyId: string;
  screenX: number;
  screenY: number;
  order: number;
}

export interface HudEnemyBlip {
  id: string;
  x: number;
  z: number;
  archetype: BanditArchetype;
  telegraphing: boolean;
}

export interface HudLootBlip {
  id: string;
  x: number;
  z: number;
  kind: 'cash' | 'tonic';
}

export interface HudBanner {
  title: string;
  subtitle: string;
  tone: 'neutral' | 'gold' | 'crimson';
  expiresAt: number;
}

export interface BestRecord {
  bestCash: number;
  bestKills: number;
  bestTimeSec: number | null;
}

export interface RunSummary {
  outcome: 'victory' | 'gameover';
  cash: number;
  kills: number;
  contractsCleared: number;
  totalContracts: number;
  honor: number;
  elapsedSec: number;
  bestCash: number;
  bestKills: number;
}

export interface HudSnapshot {
  gameState: GameState;
  health: number;
  maxHealth: number;
  healthGhost: number;
  stamina: number;
  maxStamina: number;
  deadEye: number;
  maxDeadEye: number;
  deadEyeActive: boolean;
  deadEyeMarksCount: number;
  deadEyeMarks: DeadEyeMarkScreen[];
  weaponId: WeaponId;
  ammo: number;
  magSize: number;
  reloading: boolean;
  reloadProgress: number;
  tonics: number;
  cash: number;
  kills: number;
  honor: number;
  wanted: number;
  mounted: boolean;
  horseSpeed: number;
  horseWhistleCooldown: number;
  contractIndex: number;
  contractName: string;
  contractLocation: string;
  contractReward: number;
  enemiesRemaining: number;
  totalEnemiesInContract: number;
  timeOfDay: TimeOfDay;
  muted: boolean;
  contextPrompt: string | null;
  playerX: number;
  playerZ: number;
  playerYaw: number;
  horseX: number;
  horseZ: number;
  bountyX: number;
  bountyZ: number;
  enemyBlips: HudEnemyBlip[];
  lootBlips: HudLootBlip[];
  hitMarkerAlpha: number;
  hitMarkerKill: boolean;
  reticleSpread: number;
  damageFlash: number;
  banner: HudBanner | null;
  runSummary: RunSummary | null;
  bestRecord: BestRecord;
  elapsedSec: number;
  pointerLocked: boolean;
  isBossVisible: boolean;
  bossName: string;
  bossHpPct: number;
  depthMap: DepthSettings;
  displacement: import('./displacement').DisplacementSettings;
  assetSwap: import('./assetSwap').AssetSwapSettings;
}
