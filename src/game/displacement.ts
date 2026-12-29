export type DisplacementMode = 'lit' | 'height';

export interface DisplacementSettings {
  panelOpen: boolean;
  strength: number; // 0.0 to 2.5 (default 1.0)
  ripples: number; // 0.0 to 2.0 (default 1.0)
  mode: DisplacementMode;
}

export const DEFAULT_DISPLACEMENT_SETTINGS: DisplacementSettings = {
  panelOpen: false,
  strength: 1.0,
  ripples: 1.0,
  mode: 'lit',
};

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function clampByte(v: number): number {
  return Math.max(0, Math.min(255, Math.round(v)));
}

export function normalizeDisplacementPatch(
  current: DisplacementSettings,
  patch: Partial<DisplacementSettings>,
): DisplacementSettings {
  return {
    panelOpen: patch.panelOpen ?? current.panelOpen,
    strength: clamp(patch.strength ?? current.strength, 0, 2.5),
    ripples: clamp(patch.ripples ?? current.ripples, 0, 2.0),
    mode: patch.mode === 'height' || patch.mode === 'lit' ? patch.mode : current.mode,
  };
}

/**
 * Tileable wind-blown desert sand ripple & dune micro-height in [-1, 1].
 * Uses integer multiples of 2*PI so edges wrap seamlessly across the desert.
 */
export function sandRippleDisplacement(u: number, v: number): number {
  const TAU = Math.PI * 2;
  const a = u * TAU;
  const b = v * TAU;

  // Asymmetric wind-carved sand ripples (sharper crests, wider troughs)
  const warp = Math.sin(a * 2 + b) * 0.45 + Math.cos(a - b * 2) * 0.35;
  const primaryPhase = b * 7 + a * 2 + warp;
  const primary = Math.sin(primaryPhase) + 0.28 * Math.sin(primaryPhase * 2 - 0.5);

  // Subtle cross-wind dune swells
  const swell = Math.sin(a * 2 - b * 1) * 0.38 + Math.cos(a * 1 + b * 3) * 0.22;

  // Fine wind-sorted grit & pebble ridges
  const grit =
    Math.sin(a * 11 + b * 9) * 0.14 +
    Math.cos(a * 17 - b * 13) * 0.1;

  return clamp((primary * 0.48 + swell * 0.4 + grit) * 0.92, -1, 1);
}

/**
 * Builds a seamless RGBA8 DataTexture containing procedural wind-carved sand
 * displacement (R = centered height at 128, G = ripple crest mask).
 */
export function buildSandDisplacementData(size = 256): Uint8Array {
  const data = new Uint8Array(size * size * 4);
  for (let iy = 0; iy < size; iy++) {
    const v = iy / size;
    for (let ix = 0; ix < size; ix++) {
      const u = ix / size;
      const h = sandRippleDisplacement(u, v); // [-1, 1]
      const crest = clamp(h * 0.75 + 0.25, 0, 1);
      const o = (iy * size + ix) * 4;
      data[o] = clampByte(128 + h * 118);
      data[o + 1] = clampByte(crest * 255);
      data[o + 2] = 128;
      data[o + 3] = 255;
    }
  }
  return data;
}

/**
 * Stratified sedimentary red-rock cliff displacement in [-1, 1] for mesa spires.
 * Combines horizontal sandstone ledges, stepped overhangs, and vertical erosion flutes.
 */
export function mesaRockDisplacement(angle: number, yNorm: number, seed: number): number {
  const strata =
    Math.sin(yNorm * Math.PI * 6.5 + seed * 1.1 + Math.sin(angle * 3.0) * 0.65) * 0.36 +
    Math.sin(yNorm * Math.PI * 14.0 - seed * 0.7 + Math.cos(angle * 5.0) * 0.4) * 0.18;

  // Gentle terrace shaping for natural sandstone ledges without harsh uniform rings
  const stepped = Math.sign(strata) * Math.pow(Math.abs(strata), 0.85);

  // Vertical wind-carved canyon flutes & buttresses around circumference
  const flutes =
    Math.sin(angle * 5.0 + seed) * 0.42 +
    Math.cos(angle * 9.0 - seed * 1.7 + yNorm * 2.1) * 0.28 +
    Math.sin(angle * 13.0 + yNorm * 4.4) * 0.15;

  // Taper slightly near top cap & base skirt so spires seat naturally into terrain
  const capFade = Math.sin(clamp(yNorm, 0, 1) * Math.PI);
  const edgeWeight = 0.28 + 0.72 * Math.pow(capFade, 0.45);

  return clamp((stepped * 0.46 + flutes * 0.64) * edgeWeight, -1, 1);
}

/**
 * Layered angular sandstone displacement in [-1, 1] for tactical cover boulders.
 */
export function boulderRockDisplacement(
  nx: number,
  ny: number,
  nz: number,
  seed: number,
): number {
  const strata = Math.sin(ny * 9.0 + nx * 1.8 + seed) * 0.42;
  const ridge =
    Math.cos(nx * 4.6 - nz * 3.8 + seed * 1.3) * 0.35 +
    Math.sin(nz * 6.2 + ny * 3.5 - seed * 0.9) * 0.24;
  const micro = Math.sin((nx + ny - nz) * 11.5 + seed * 2.1) * 0.14;
  return clamp((strata + ridge + micro) * 0.9, -1, 1);
}
