export type OutfitVariant = 'drifter' | 'marshal' | 'desperado';
export type HorseVariant = 'copper' | 'appaloosa' | 'obsidian';
export type WeaponFinish = 'blued' | 'gilded' | 'silver';
export type BiomeVariant = 'red_mesa' | 'ghost_town' | 'boomtown';

export interface AssetSwapSettings {
  panelOpen: boolean;
  outfit: OutfitVariant;
  horse: HorseVariant;
  weaponFinish: WeaponFinish;
  biome: BiomeVariant;
}

export const OUTFIT_ORDER: OutfitVariant[] = ['drifter', 'marshal', 'desperado'];
export const HORSE_ORDER: HorseVariant[] = ['copper', 'appaloosa', 'obsidian'];
export const WEAPON_FINISH_ORDER: WeaponFinish[] = ['blued', 'gilded', 'silver'];
export const BIOME_ORDER: BiomeVariant[] = ['red_mesa', 'ghost_town', 'boomtown'];

export const DEFAULT_ASSET_SWAP: AssetSwapSettings = {
  panelOpen: false,
  outfit: 'drifter',
  horse: 'copper',
  weaponFinish: 'blued',
  biome: 'red_mesa',
};

export interface OutfitSpec {
  id: OutfitVariant;
  label: string;
  coatColor: number;
  shirtColor: number;
  hatColor: number;
  bandanaColor: number;
  trouserColor: number;
  leatherColor: number;
  trimColor: number;
  silhouette: 'duster' | 'marshal' | 'poncho';
  hatStyle: 'stetson' | 'flatcrown' | 'sombrero';
  hasBadge: boolean;
}

export interface HorseSpec {
  id: HorseVariant;
  label: string;
  coatColor: number;
  hairColor: number;
  blanketColor: number;
  leatherColor: number;
  metalColor: number;
  hoofColor: number;
  coatRoughness: number;
  usesSpottedMap: boolean;
  tallCrestMane: boolean;
}

export interface WeaponFinishSpec {
  id: WeaponFinish;
  label: string;
  metalColor: number;
  metalness: number;
  roughness: number;
  accentColor: number;
  accentMetalness: number;
  accentRoughness: number;
  gripColor: number;
  gripRoughness: number;
  hasScopeRail: boolean;
}

export interface BiomeSpec {
  id: BiomeVariant;
  label: string;
  wallTint: number;
  woodStyle: 'warm' | 'bleached' | 'iron';
  roofColor: number;
  rockColor: number;
  rockRoughness: number;
  rockMetalness: number;
  shrubPalette: number[];
  vegetationSet: 'desert' | 'deadwood' | 'timber';
  windowEmissive: number;
}

export const OUTFIT_SPECS: Record<OutfitVariant, OutfitSpec> = {
  drifter: {
    id: 'drifter',
    label: 'Drifter',
    coatColor: 0x5c3c24,
    shirtColor: 0x38586e,
    hatColor: 0x3b2618,
    bandanaColor: 0x9c2c24,
    trouserColor: 0x2c2925,
    leatherColor: 0x3b2416,
    trimColor: 0xc99c4a,
    silhouette: 'duster',
    hatStyle: 'stetson',
    hasBadge: false,
  },
  marshal: {
    id: 'marshal',
    label: 'Marshal',
    coatColor: 0x202b3a,
    shirtColor: 0xe3dccb,
    hatColor: 0x24262b,
    bandanaColor: 0xc89b44,
    trouserColor: 0x1d2229,
    leatherColor: 0x261a12,
    trimColor: 0xf2c95c,
    silhouette: 'marshal',
    hatStyle: 'flatcrown',
    hasBadge: true,
  },
  desperado: {
    id: 'desperado',
    label: 'Desperado',
    coatColor: 0x8f2820,
    shirtColor: 0xd9c7a8,
    hatColor: 0x261d17,
    bandanaColor: 0x1c1714,
    trouserColor: 0x211a16,
    leatherColor: 0x452616,
    trimColor: 0xe0b254,
    silhouette: 'poncho',
    hatStyle: 'sombrero',
    hasBadge: false,
  },
};

export const HORSE_SPECS: Record<HorseVariant, HorseSpec> = {
  copper: {
    id: 'copper',
    label: 'Copper',
    coatColor: 0x733a1e,
    hairColor: 0x22140d,
    blanketColor: 0x8d2b24,
    leatherColor: 0x452613,
    metalColor: 0xc89a47,
    hoofColor: 0x1c1714,
    coatRoughness: 0.72,
    usesSpottedMap: false,
    tallCrestMane: false,
  },
  appaloosa: {
    id: 'appaloosa',
    label: 'Appaloosa',
    coatColor: 0xf0ebe2,
    hairColor: 0x5c534c,
    blanketColor: 0x256d73,
    leatherColor: 0x6b3e22,
    metalColor: 0xd6dbe0,
    hoofColor: 0x403830,
    coatRoughness: 0.78,
    usesSpottedMap: true,
    tallCrestMane: true,
  },
  obsidian: {
    id: 'obsidian',
    label: 'Obsidian',
    coatColor: 0x1b1c20,
    hairColor: 0x0e0e11,
    blanketColor: 0x3b2833,
    leatherColor: 0x211a17,
    metalColor: 0xe2b14f,
    hoofColor: 0x101012,
    coatRoughness: 0.42,
    usesSpottedMap: false,
    tallCrestMane: true,
  },
};

export const WEAPON_FINISH_SPECS: Record<WeaponFinish, WeaponFinishSpec> = {
  blued: {
    id: 'blued',
    label: 'Blued',
    metalColor: 0x3b3f44,
    metalness: 0.85,
    roughness: 0.28,
    accentColor: 0xc29345,
    accentMetalness: 0.88,
    accentRoughness: 0.26,
    gripColor: 0x52311c,
    gripRoughness: 0.72,
    hasScopeRail: false,
  },
  gilded: {
    id: 'gilded',
    label: 'Gilded',
    metalColor: 0xd8a846,
    metalness: 0.94,
    roughness: 0.16,
    accentColor: 0xf4dc8a,
    accentMetalness: 0.96,
    accentRoughness: 0.14,
    gripColor: 0xeee5d1,
    gripRoughness: 0.36,
    hasScopeRail: true,
  },
  silver: {
    id: 'silver',
    label: 'Silver',
    metalColor: 0xcdd4dc,
    metalness: 0.95,
    roughness: 0.18,
    accentColor: 0xb06c42,
    accentMetalness: 0.86,
    accentRoughness: 0.24,
    gripColor: 0x1c1917,
    gripRoughness: 0.48,
    hasScopeRail: true,
  },
};

export const BIOME_SPECS: Record<BiomeVariant, BiomeSpec> = {
  red_mesa: {
    id: 'red_mesa',
    label: 'Red Mesa',
    wallTint: 0xffffff,
    woodStyle: 'warm',
    roofColor: 0x3b2a1e,
    rockColor: 0xffffff,
    rockRoughness: 0.92,
    rockMetalness: 0.02,
    shrubPalette: [0x6e7342, 0x7c743e, 0x5c6638, 0x8a7244],
    vegetationSet: 'desert',
    windowEmissive: 0xffa83d,
  },
  ghost_town: {
    id: 'ghost_town',
    label: 'Ghost Town',
    wallTint: 0xd7d1c5,
    woodStyle: 'bleached',
    roofColor: 0x59534c,
    rockColor: 0xcbc2b5,
    rockRoughness: 0.96,
    rockMetalness: 0.01,
    shrubPalette: [0x9e9581, 0x8a8272, 0x787061, 0xb0a792],
    vegetationSet: 'deadwood',
    windowEmissive: 0x84b5c4,
  },
  boomtown: {
    id: 'boomtown',
    label: 'Boomtown',
    wallTint: 0xb39a85,
    woodStyle: 'iron',
    roofColor: 0x2c292b,
    rockColor: 0x626973,
    rockRoughness: 0.68,
    rockMetalness: 0.26,
    shrubPalette: [0x3d5934, 0x4b683b, 0x2e4629, 0x5a703e],
    vegetationSet: 'timber',
    windowEmissive: 0xff7b36,
  },
};

export interface AssetSwapPreset {
  name: string;
  outfit: OutfitVariant;
  horse: HorseVariant;
  weaponFinish: WeaponFinish;
  biome: BiomeVariant;
}

export const ASSET_SWAP_PRESETS: AssetSwapPreset[] = [
  {
    name: 'Red Mesa Classic',
    outfit: 'drifter',
    horse: 'copper',
    weaponFinish: 'blued',
    biome: 'red_mesa',
  },
  {
    name: 'Dust & Bones',
    outfit: 'desperado',
    horse: 'appaloosa',
    weaponFinish: 'silver',
    biome: 'ghost_town',
  },
  {
    name: 'Iron Lawman',
    outfit: 'marshal',
    horse: 'obsidian',
    weaponFinish: 'gilded',
    biome: 'boomtown',
  },
];

export function normalizeAssetSwapPatch(
  current: AssetSwapSettings,
  patch: Partial<AssetSwapSettings>,
): AssetSwapSettings {
  const nextOutfit =
    patch.outfit && OUTFIT_ORDER.includes(patch.outfit) ? patch.outfit : current.outfit;
  const nextHorse =
    patch.horse && HORSE_ORDER.includes(patch.horse) ? patch.horse : current.horse;
  const nextWeapon =
    patch.weaponFinish && WEAPON_FINISH_ORDER.includes(patch.weaponFinish)
      ? patch.weaponFinish
      : current.weaponFinish;
  const nextBiome =
    patch.biome && BIOME_ORDER.includes(patch.biome) ? patch.biome : current.biome;
  return {
    panelOpen: patch.panelOpen ?? current.panelOpen,
    outfit: nextOutfit,
    horse: nextHorse,
    weaponFinish: nextWeapon,
    biome: nextBiome,
  };
}

export function cycleVariant<T extends string>(order: T[], current: T): T {
  const idx = order.indexOf(current);
  if (idx < 0) return order[0];
  return order[(idx + 1) % order.length];
}

export function nextAssetPreset(current: AssetSwapSettings): AssetSwapSettings {
  const matchIdx = ASSET_SWAP_PRESETS.findIndex(
    (p) =>
      p.outfit === current.outfit &&
      p.horse === current.horse &&
      p.weaponFinish === current.weaponFinish &&
      p.biome === current.biome,
  );
  const next = ASSET_SWAP_PRESETS[(matchIdx + 1) % ASSET_SWAP_PRESETS.length];
  return {
    ...current,
    outfit: next.outfit,
    horse: next.horse,
    weaponFinish: next.weaponFinish,
    biome: next.biome,
  };
}
