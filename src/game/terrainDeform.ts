export const DEFORM_WORLD_SIZE = 128; // covers [-64, +64] around Deadwood Gulch & camps
export const DEFORM_RESOLUTION = 512; // 0.25m per texel
export const DEFORM_HEIGHT_SCALE = 0.76; // maps [0..1] centered at 0.5 -> [-0.38m..+0.38m]

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function clampByte(v: number): number {
  return Math.max(0, Math.min(255, Math.round(v)));
}

/**
 * Pure CPU height/compaction/scorch deformation field uploaded to a GPU DataTexture.
 * Channels (RGBA8):
 *   R: height displacement (128 = neutral, <128 = carved depression, >128 = raised rim)
 *   G: soil compaction / damp darkening (0 = untouched dry sand, 255 = deep packed subsoil)
 *   B: scorch / gunpowder burn (0 = none, 255 = charred crater)
 *   A: 255
 */
export class TerrainDeformField {
  public readonly worldSize: number;
  public readonly resolution: number;
  public readonly minX: number;
  public readonly minZ: number;
  public readonly texelSize: number;
  public readonly data: Uint8Array;
  private dirty = true;

  constructor(worldSize = DEFORM_WORLD_SIZE, resolution = DEFORM_RESOLUTION) {
    this.worldSize = worldSize;
    this.resolution = resolution;
    this.minX = -worldSize * 0.5;
    this.minZ = -worldSize * 0.5;
    this.texelSize = worldSize / (resolution - 1);
    this.data = new Uint8Array(resolution * resolution * 4);
    this.clear();
  }

  public clear(): void {
    const n = this.resolution * this.resolution;
    for (let i = 0; i < n; i++) {
      const o = i * 4;
      this.data[o] = 128;
      this.data[o + 1] = 0;
      this.data[o + 2] = 0;
      this.data[o + 3] = 255;
    }
    this.dirty = true;
  }

  public hasDirty(): boolean {
    return this.dirty;
  }

  public consumeDirty(): boolean {
    if (!this.dirty) return false;
    this.dirty = false;
    return true;
  }

  public isInBounds(x: number, z: number): boolean {
    return (
      x >= this.minX &&
      x <= this.minX + this.worldSize &&
      z >= this.minZ &&
      z <= this.minZ + this.worldSize
    );
  }

  /**
   * Returns vertical displacement in world meters at (x, z) using bilinear filtering.
   */
  public sampleHeightDelta(x: number, z: number): number {
    if (!this.isInBounds(x, z)) return 0;
    const fx = ((x - this.minX) / this.worldSize) * (this.resolution - 1);
    const fz = ((z - this.minZ) / this.worldSize) * (this.resolution - 1);
    const x0 = Math.floor(fx);
    const z0 = Math.floor(fz);
    const x1 = Math.min(this.resolution - 1, x0 + 1);
    const z1 = Math.min(this.resolution - 1, z0 + 1);
    const tx = fx - x0;
    const tz = fz - z0;

    const h00 = this.data[(z0 * this.resolution + x0) * 4];
    const h10 = this.data[(z0 * this.resolution + x1) * 4];
    const h01 = this.data[(z1 * this.resolution + x0) * 4];
    const h11 = this.data[(z1 * this.resolution + x1) * 4];

    const h0 = h00 + (h10 - h00) * tx;
    const h1 = h01 + (h11 - h01) * tx;
    const h = h0 + (h1 - h0) * tz;
    return ((h - 128) / 255) * DEFORM_HEIGHT_SCALE;
  }

  public getTexel(ix: number, iz: number): { r: number; g: number; b: number } {
    const cx = Math.max(0, Math.min(this.resolution - 1, ix));
    const cz = Math.max(0, Math.min(this.resolution - 1, iz));
    const o = (cz * this.resolution + cx) * 4;
    return { r: this.data[o], g: this.data[o + 1], b: this.data[o + 2] };
  }

  public worldToTexel(x: number, z: number): { ix: number; iz: number } {
    return {
      ix: Math.round(((x - this.minX) / this.worldSize) * (this.resolution - 1)),
      iz: Math.round(((z - this.minZ) / this.worldSize) * (this.resolution - 1)),
    };
  }

  private applyBrush(
    cx: number,
    cz: number,
    radius: number,
    fn: (wx: number, wz: number, dist: number, offset: number) => void,
  ): void {
    const pad = radius + this.texelSize;
    if (
      cx + pad < this.minX ||
      cx - pad > this.minX + this.worldSize ||
      cz + pad < this.minZ ||
      cz - pad > this.minZ + this.worldSize
    ) {
      return;
    }

    const res = this.resolution;
    const ixMin = Math.max(0, Math.floor(((cx - pad - this.minX) / this.worldSize) * (res - 1)));
    const ixMax = Math.min(res - 1, Math.ceil(((cx + pad - this.minX) / this.worldSize) * (res - 1)));
    const izMin = Math.max(0, Math.floor(((cz - pad - this.minZ) / this.worldSize) * (res - 1)));
    const izMax = Math.min(res - 1, Math.ceil(((cz + pad - this.minZ) / this.worldSize) * (res - 1)));

    for (let iz = izMin; iz <= izMax; iz++) {
      const wz = this.minZ + iz * this.texelSize;
      const dz = wz - cz;
      const rowOffset = iz * res;
      for (let ix = ixMin; ix <= ixMax; ix++) {
        const wx = this.minX + ix * this.texelSize;
        const dx = wx - cx;
        const dist = Math.hypot(dx, dz);
        if (dist > radius) continue;
        fn(dx, dz, dist, (rowOffset + ix) * 4);
      }
    }
    this.dirty = true;
  }

  /**
   * Oriented bootprint trench with subtle pushed-out sand rim along edges.
   */
  public stampBootprint(x: number, z: number, yaw: number, intensity = 0.7): void {
    const amp = clamp(intensity, 0.25, 1.35);
    const cosY = Math.cos(yaw);
    const sinY = Math.sin(yaw);
    // Forward direction is (-sinY, -cosY)
    const maxR = 0.72;
    this.applyBrush(x, z, maxR, (dx, dz, _dist, o) => {
      // Transform world delta into boot local coords (lx: right, lz: forward)
      const lx = dx * cosY - dz * sinY;
      const lz = -dx * sinY - dz * cosY;
      // Elongated capsule profile sized for crisp third-person readability on 0.25m grid
      const rx = lx / 0.27;
      const rz = lz / 0.43;
      const d = Math.hypot(rx, rz);
      if (d > 1.55) return;

      if (d < 0.96) {
        const carve = Math.cos((d / 0.96) * (Math.PI * 0.5));
        const deltaH = -48 * amp * carve * carve;
        this.data[o] = clampByte(Math.min(this.data[o], 128 + deltaH));
        this.data[o + 1] = clampByte(Math.max(this.data[o + 1], 175 * amp * carve));
      } else {
        // Subtle raised dirt rim displaced outside the sole
        const t = (d - 0.96) / (1.55 - 0.96);
        const rim = Math.sin(t * Math.PI);
        const boost = 18 * amp * rim;
        this.data[o] = clampByte(this.data[o] + boost * 0.6);
        this.data[o + 1] = clampByte(Math.max(this.data[o + 1], 44 * amp * rim));
      }
    });
  }

  /**
   * Bold horse hoofprint divot with kicked-back displaced sand berm.
   */
  public stampHoofprint(x: number, z: number, yaw: number, intensity = 1.0): void {
    const amp = clamp(intensity, 0.35, 1.4);
    const cosY = Math.cos(yaw);
    const sinY = Math.sin(yaw);
    const maxR = 0.88;
    this.applyBrush(x, z, maxR, (dx, dz, _dist, o) => {
      const lx = dx * cosY - dz * sinY;
      const lz = -dx * sinY - dz * cosY;
      const d = Math.hypot(lx / 0.34, lz / 0.38);
      if (d > 1.75) return;

      if (d < 0.95) {
        // Slightly deeper toward front horseshoe rim
        const frontBias = clamp(0.75 + lz * 0.85, 0.5, 1.25);
        const carve = Math.cos((d / 0.95) * (Math.PI * 0.5));
        const target = 128 - 64 * amp * carve * frontBias;
        this.data[o] = clampByte(Math.min(this.data[o], target));
        this.data[o + 1] = clampByte(Math.max(this.data[o + 1], 205 * amp * carve));
      } else {
        const t = (d - 0.95) / 0.8;
        const ridge = Math.sin(t * Math.PI);
        // Stronger mound kicked backwards behind hoof (lz < 0)
        const rearBias = lz < 0 ? 1.55 : 0.7;
        this.data[o] = clampByte(this.data[o] + 22 * amp * ridge * rearBias * 0.55);
        this.data[o + 1] = clampByte(Math.max(this.data[o + 1], 55 * amp * ridge));
      }
    });
  }

  /**
   * Concave bullet / explosion crater with raised annular sand rim & optional gunpowder scorch.
   */
  public stampCrater(
    x: number,
    z: number,
    radius = 1.1,
    depth = 0.72,
    scorch = 0.75,
  ): void {
    const outerR = radius * 1.65;
    const dScale = clamp(depth, 0.15, 1.6);
    const sScale = clamp(scorch, 0, 1);

    this.applyBrush(x, z, outerR, (dx, dz, dist, o) => {
      const nd = dist / radius;
      // Subtle organic jagged rim
      const ang = Math.atan2(dz, dx);
      const jitter = 1 + Math.sin(ang * 5.0 + x * 1.7) * 0.08 + Math.cos(ang * 3.0 - z * 1.3) * 0.05;
      const jd = nd / jitter;

      if (jd < 0.95) {
        const u = jd / 0.95;
        const bowl = Math.cos(u * (Math.PI * 0.5));
        const deltaH = -96 * dScale * bowl * bowl;
        const target = 128 + deltaH;
        this.data[o] = clampByte(Math.min(this.data[o], target));
        this.data[o + 1] = clampByte(Math.max(this.data[o + 1], 215 * dScale * bowl));
        if (sScale > 0) {
          this.data[o + 2] = clampByte(Math.max(this.data[o + 2], 210 * sScale * bowl * bowl));
        }
      } else if (jd < 1.62) {
        const t = (jd - 0.95) / (1.62 - 0.95);
        const rim = Math.sin(t * Math.PI);
        const raise = 48 * dScale * rim;
        this.data[o] = clampByte(Math.max(this.data[o], 128 + raise * 0.85));
        this.data[o + 1] = clampByte(Math.max(this.data[o + 1], 75 * dScale * rim));
        if (sScale > 0) {
          this.data[o + 2] = clampByte(Math.max(this.data[o + 2], 65 * sScale * rim));
        }
      }
    });
  }

  /**
   * Broad slumped torso divot when an outlaw falls onto the sand.
   */
  public stampBodyImpact(x: number, z: number, yaw: number): void {
    const cosY = Math.cos(yaw);
    const sinY = Math.sin(yaw);
    this.applyBrush(x, z, 1.45, (dx, dz, _dist, o) => {
      const lx = dx * cosY - dz * sinY;
      const lz = -dx * sinY - dz * cosY;
      const d = Math.hypot(lx / 0.52, lz / 0.88);
      if (d > 1.5) return;

      if (d < 0.95) {
        const bowl = Math.cos((d / 0.95) * (Math.PI * 0.5));
        const target = 128 - 44 * bowl * bowl;
        this.data[o] = clampByte(Math.min(this.data[o], target));
        this.data[o + 1] = clampByte(Math.max(this.data[o + 1], 140 * bowl));
      } else {
        const t = (d - 0.95) / 0.55;
        const rim = Math.sin(t * Math.PI);
        this.data[o] = clampByte(Math.max(this.data[o], 128 + 20 * rim));
      }
    });
  }

  /**
   * Carves twin wagon-wheel ruts along a road segment.
   */
  public stampWagonRut(x: number, z: number, yaw: number, halfTrack = 0.86, depth = 0.62): void {
    const cosY = Math.cos(yaw);
    const sinY = Math.sin(yaw);
    const maxR = halfTrack + 0.78;
    const dScale = clamp(depth, 0.15, 1.0);

    this.applyBrush(x, z, maxR, (dx, dz, _dist, o) => {
      const lx = dx * cosY - dz * sinY;
      const lz = -dx * sinY - dz * cosY;
      if (Math.abs(lz) > 0.78) return;
      const alongFade = 1 - Math.abs(lz) / 0.78;
      const wheelDist = Math.abs(Math.abs(lx) - halfTrack);
      if (wheelDist > 0.62) return;

      if (wheelDist < 0.34) {
        const groove = Math.cos((wheelDist / 0.34) * (Math.PI * 0.5));
        const target = 128 - 46 * dScale * groove * alongFade;
        this.data[o] = clampByte(Math.min(this.data[o], target));
        this.data[o + 1] = clampByte(Math.max(this.data[o + 1], 138 * dScale * groove * alongFade));
      } else {
        const t = (wheelDist - 0.34) / 0.28;
        const ridge = Math.sin(t * Math.PI) * alongFade;
        this.data[o] = clampByte(Math.max(this.data[o], 128 + 20 * dScale * ridge));
      }
    });
  }

  /**
   * Seeds natural weathered wagon ruts down Deadwood Gulch main street and hooves near Copper.
   */
  public seedFrontierTrails(): void {
    // Main Street twin wagon-wheel ruts running cleanly down Deadwood Gulch
    for (let z = 30; z >= -34; z -= 0.55) {
      const driftX = z < -10 ? ((z + 10) / 24) * -2.2 : 0;
      const yaw = z < -10 ? 0.09 : 0;
      this.stampWagonRut(driftX - 0.45, z, yaw, 0.86, 0.68);
    }

    // Subtle trail leading toward East Outlaw Camp
    for (let x = 2; x <= 28; x += 0.85) {
      const z = -4.2 - (x / 28) * 6.2;
      this.stampWagonRut(x, z, -Math.PI * 0.5 + 0.22, 0.74, 0.36);
    }

    // Weathered hoofprints approaching Copper's hitching post
    for (let i = 0; i < 6; i++) {
      const z = 23.2 - i * 0.95;
      const side = i % 2 === 0 ? -0.35 : 0.35;
      this.stampHoofprint(3.4 + side, z, -0.15, 0.68);
    }

    // Subtle boot approach behind player spawn so ground deformation reads immediately
    for (let i = 0; i < 4; i++) {
      const z = 23.6 - i * 0.78;
      const side = i % 2 === 0 ? -0.17 : 0.17;
      this.stampBootprint(side, z, 0, 0.8);
    }
  }
}
