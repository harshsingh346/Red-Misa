/**
 * Pure procedural PBR texture channel generators (no DOM / WebGL required).
 * Synthesizes seamless toroidal heightfields and converts them into
 * OpenGL tangent-space normal maps, calibrated roughness maps, cavity AO maps,
 * and metalness masks.
 */

export interface PbrChannelSet {
  size: number;
  normal: Uint8Array;    // RGBA8 tangent-space normal (NoColorSpace)
  roughness: Uint8Array; // RGBA8 linear roughness in RGB (NoColorSpace)
  ao: Uint8Array;        // RGBA8 linear ambient occlusion in RGB (NoColorSpace)
  metalness: Uint8Array; // RGBA8 linear metalness in RGB (NoColorSpace)
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function hash2D(ix: number, iy: number, period: number, seed: number): number {
  const x = ((ix % period) + period) % period;
  const y = ((iy % period) + period) % period;
  let h = (x * 374761393 + y * 668265263 + seed * 1442695041) | 0;
  h = ((h ^ (h >>> 13)) * 1274126177) | 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

function smoothstep(t: number): number {
  return t * t * (3 - 2 * t);
}

export function tileableValueNoise(u: number, v: number, freq: number, seed: number): number {
  const x = u * freq;
  const y = v * freq;
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const fx = smoothstep(x - x0);
  const fy = smoothstep(y - y0);
  const a = hash2D(x0, y0, freq, seed);
  const b = hash2D(x0 + 1, y0, freq, seed);
  const c = hash2D(x0, y0 + 1, freq, seed);
  const d = hash2D(x0 + 1, y0 + 1, freq, seed);
  return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
}

export function tileableFbm(
  u: number,
  v: number,
  baseFreq: number,
  octaves: number,
  seed: number,
): number {
  let sum = 0;
  let amp = 0.5;
  let norm = 0;
  let freq = baseFreq;
  for (let i = 0; i < octaves; i++) {
    sum += tileableValueNoise(u, v, freq, seed + i * 31) * amp;
    norm += amp;
    freq *= 2;
    amp *= 0.5;
  }
  return norm > 0 ? sum / norm : 0.5;
}

/**
 * Toroidally wrapping Sobel tangent-space normal map (+Y up, OpenGL convention).
 */
export function heightToNormalRGBA(
  heights: Float32Array,
  size: number,
  strength: number,
): Uint8Array {
  const out = new Uint8Array(size * size * 4);
  const sample = (x: number, y: number) => {
    const wx = ((x % size) + size) % size;
    const wy = ((y % size) + size) % size;
    return heights[wy * size + wx];
  };

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const tl = sample(x - 1, y - 1);
      const t = sample(x, y - 1);
      const tr = sample(x + 1, y - 1);
      const l = sample(x - 1, y);
      const r = sample(x + 1, y);
      const bl = sample(x - 1, y + 1);
      const b = sample(x, y + 1);
      const br = sample(x + 1, y + 1);

      const dX = tr + 2 * r + br - (tl + 2 * l + bl);
      const dY = bl + 2 * b + br - (tl + 2 * t + tr);

      let nx = -dX * strength;
      let ny = -dY * strength;
      let nz = 1.0;
      const len = Math.hypot(nx, ny, nz) || 1;
      nx /= len;
      ny /= len;
      nz /= len;

      const idx = (y * size + x) * 4;
      out[idx] = Math.round(clamp01(nx * 0.5 + 0.5) * 255);
      out[idx + 1] = Math.round(clamp01(ny * 0.5 + 0.5) * 255);
      out[idx + 2] = Math.round(clamp01(nz * 0.5 + 0.5) * 255);
      out[idx + 3] = 255;
    }
  }
  return out;
}

/**
 * Fast toroidal cavity ambient occlusion map from local neighborhood elevation.
 */
export function heightToAoRGBA(
  heights: Float32Array,
  size: number,
  radius: number,
  strength: number,
): Uint8Array {
  const out = new Uint8Array(size * size * 4);
  const dirs = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
    [1, 1],
    [-1, 1],
    [1, -1],
    [-1, -1],
  ];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const h0 = heights[y * size + x];
      let occ = 0;
      for (let d = 0; d < dirs.length; d++) {
        const sx = ((x + dirs[d][0] * radius) % size + size) % size;
        const sy = ((y + dirs[d][1] * radius) % size + size) % size;
        const delta = heights[sy * size + sx] - h0;
        if (delta > 0) occ += delta;
      }
      const ao = clamp01(1.0 - (occ / dirs.length) * strength);
      const byte = Math.round(ao * 255);
      const idx = (y * size + x) * 4;
      out[idx] = byte;
      out[idx + 1] = byte;
      out[idx + 2] = byte;
      out[idx + 3] = 255;
    }
  }
  return out;
}

function fillGrayRGBA(values: Float32Array, size: number): Uint8Array {
  const out = new Uint8Array(size * size * 4);
  for (let i = 0; i < size * size; i++) {
    const byte = Math.round(clamp01(values[i]) * 255);
    const idx = i * 4;
    out[idx] = byte;
    out[idx + 1] = byte;
    out[idx + 2] = byte;
    out[idx + 3] = 255;
  }
  return out;
}

export function buildWoodPbrSet(size = 256, withIronPlates = false): PbrChannelSet {
  const h = new Float32Array(size * size);
  const rough = new Float32Array(size * size);
  const metal = new Float32Array(size * size);
  const planks = 8;
  const plankH = size / planks;

  for (let y = 0; y < size; y++) {
    const v = y / size;
    const plankIdx = Math.floor(y / plankH);
    const localY = (y % plankH) / plankH;
    const seamOffset = Math.floor(hash2D(plankIdx, 3, 16, 41) * size);
    const bevel = Math.min(localY, 1 - localY) < 0.08
      ? Math.min(localY, 1 - localY) / 0.08
      : 1.0;
    const isRowPlate = withIronPlates && (Math.floor(y / (size / 4)) % 2 === 1);

    for (let x = 0; x < size; x++) {
      const u = x / size;
      const i = y * size + x;
      const buttDist = Math.min(
        Math.abs(x - seamOffset),
        size - Math.abs(x - seamOffset),
      );
      const buttGroove = buttDist < 2.2 ? buttDist / 2.2 : 1.0;
      const grain = tileableFbm(u, v * 4, 8, 3, 11 + plankIdx * 7);
      const fineFiber = tileableValueNoise(u, v * 8, 32, 91 + plankIdx);
      const rustMask = withIronPlates
        ? clamp01((tileableFbm(u, v, 6, 3, 137) - 0.54) * 3.8)
        : 0;

      if (isRowPlate) {
        // Riveted sheet-iron siding band for Boomtown biome
        const plateLocalY = (y % (size / 4)) / (size / 4);
        const plateBevel = Math.min(plateLocalY, 1 - plateLocalY) < 0.09
          ? Math.min(plateLocalY, 1 - plateLocalY) / 0.09
          : 1.0;
        const rx = ((x + 14) % 32) - 16;
        const ry1 = plateLocalY * 64 - 10;
        const ry2 = plateLocalY * 64 - 54;
        const rivetDist = Math.min(Math.hypot(rx, ry1), Math.hypot(rx, ry2));
        const rivetBump = rivetDist < 3.6 ? Math.cos((rivetDist / 3.6) * Math.PI * 0.5) * 0.42 : 0;
        const pit = tileableFbm(u, v, 16, 3, 211);
        h[i] = clamp01(0.55 * plateBevel + pit * 0.16 + rivetBump);
        rough[i] = clamp01(0.42 + pit * 0.24 + rustMask * 0.42);
        metal[i] = clamp01((0.82 - rustMask * 0.68) * plateBevel);
      } else {
        // Weathered timber plank with fiber grain & nail dimples
        const hVal = (0.28 + grain * 0.36 + fineFiber * 0.16) * bevel * buttGroove;
        const isNail = (buttDist > 4 && buttDist < 7) && (localY > 0.16 && localY < 0.24 || localY > 0.76 && localY < 0.84);
        h[i] = isNail ? hVal * 0.45 : hVal;
        rough[i] = clamp01(0.72 + (1 - bevel) * 0.18 + (1 - grain) * 0.16);
        metal[i] = isNail ? 0.65 : 0.0;
      }
    }
  }

  return {
    size,
    normal: heightToNormalRGBA(h, size, withIronPlates ? 2.6 : 2.1),
    roughness: fillGrayRGBA(rough, size),
    ao: heightToAoRGBA(h, size, 3, 2.0),
    metalness: fillGrayRGBA(metal, size),
  };
}

export function buildGroundPbrSet(size = 256): PbrChannelSet {
  const h = new Float32Array(size * size);
  const rough = new Float32Array(size * size);
  const metal = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const i = y * size + x;
      const macro = tileableFbm(u, v, 8, 4, 73);
      const gravel = tileableValueNoise(u, v, 32, 109);
      const pebble = Math.max(0, tileableValueNoise(u, v, 64, 179) - 0.62) * 2.5;
      h[i] = clamp01(macro * 0.56 + gravel * 0.26 + pebble * 0.24);
      // Quartz flecks catch crisp low sunlight glints; dusty hollows stay matte
      rough[i] = clamp01(0.84 + (1 - macro) * 0.14 - pebble * 0.22);
      metal[i] = 0;
    }
  }

  return {
    size,
    normal: heightToNormalRGBA(h, size, 2.4),
    roughness: fillGrayRGBA(rough, size),
    ao: heightToAoRGBA(h, size, 2, 1.8),
    metalness: fillGrayRGBA(metal, size),
  };
}

export function buildRockPbrSet(size = 256): PbrChannelSet {
  const h = new Float32Array(size * size);
  const rough = new Float32Array(size * size);
  const metal = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const i = y * size + x;
      const warp = tileableFbm(u, v, 4, 3, 55) * 0.08;
      const strata = Math.sin((v + warp) * Math.PI * 16) * 0.5 + 0.5;
      const fracture = Math.abs(tileableFbm(u, v, 8, 3, 127) - 0.5) * 2.0;
      const grit = tileableValueNoise(u, v, 32, 199);
      const crack = fracture < 0.11 ? fracture / 0.11 : 1.0;
      h[i] = clamp01((strata * 0.52 + grit * 0.28 + 0.2) * (0.45 + 0.55 * crack));
      rough[i] = clamp01(0.76 + (1 - strata) * 0.18 + (1 - crack) * 0.06);
      metal[i] = 0;
    }
  }

  return {
    size,
    normal: heightToNormalRGBA(h, size, 3.2),
    roughness: fillGrayRGBA(rough, size),
    ao: heightToAoRGBA(h, size, 3, 2.2),
    metalness: fillGrayRGBA(metal, size),
  };
}

export function buildFabricPbrSet(size = 128): PbrChannelSet {
  const h = new Float32Array(size * size);
  const rough = new Float32Array(size * size);
  const metal = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const i = y * size + x;
      const warp = Math.sin(u * Math.PI * 48) * 0.5 + 0.5;
      const weft = Math.sin(v * Math.PI * 48) * 0.5 + 0.5;
      const checker = ((Math.floor(u * 24) + Math.floor(v * 24)) & 1) === 0 ? warp : weft;
      const lint = tileableValueNoise(u, v, 16, 223) * 0.18;
      h[i] = clamp01(checker * 0.72 + (warp * weft) * 0.15 + lint);
      rough[i] = clamp01(0.84 + (1 - checker) * 0.14);
      metal[i] = 0;
    }
  }

  return {
    size,
    normal: heightToNormalRGBA(h, size, 1.45),
    roughness: fillGrayRGBA(rough, size),
    ao: heightToAoRGBA(h, size, 1, 1.4),
    metalness: fillGrayRGBA(metal, size),
  };
}

export function buildLeatherPbrSet(size = 128): PbrChannelSet {
  const h = new Float32Array(size * size);
  const rough = new Float32Array(size * size);
  const metal = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const i = y * size + x;
      const pebble = tileableFbm(u, v, 16, 3, 251);
      const crease = tileableValueNoise(u, v, 8, 277);
      const cell = Math.pow(Math.sin(pebble * Math.PI), 0.7);
      h[i] = clamp01(cell * 0.68 + crease * 0.32);
      // Worn leather crowns catch warm specular; pores stay matte
      rough[i] = clamp01(0.42 + (1 - cell) * 0.32 + (1 - crease) * 0.08);
      metal[i] = 0;
    }
  }

  return {
    size,
    normal: heightToNormalRGBA(h, size, 1.55),
    roughness: fillGrayRGBA(rough, size),
    ao: heightToAoRGBA(h, size, 2, 1.5),
    metalness: fillGrayRGBA(metal, size),
  };
}

export function buildMetalPbrSet(size = 128): PbrChannelSet {
  const h = new Float32Array(size * size);
  const rough = new Float32Array(size * size);
  const metal = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const i = y * size + x;
      const hammer = tileableFbm(u, v, 8, 3, 307);
      const brush = tileableValueNoise(u, v * 4, 24, 331);
      const scratch = Math.max(0, tileableValueNoise(u * 2, v, 32, 353) - 0.86) * 5.0;
      h[i] = clamp01(hammer * 0.55 + brush * 0.32 - scratch * 0.25);
      rough[i] = clamp01(0.24 + (1 - hammer) * 0.28 + scratch * 0.2);
      metal[i] = clamp01(0.84 - scratch * 0.16);
    }
  }

  return {
    size,
    normal: heightToNormalRGBA(h, size, 1.3),
    roughness: fillGrayRGBA(rough, size),
    ao: heightToAoRGBA(h, size, 1, 1.2),
    metalness: fillGrayRGBA(metal, size),
  };
}
