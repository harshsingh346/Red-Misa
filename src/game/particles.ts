export type ParticleKind = 'spark' | 'smoke' | 'debris' | 'dust' | 'ember';

export interface ParticleState {
  active: boolean;
  kind: ParticleKind;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
  rz: number;
  avx: number;
  avy: number;
  avz: number;
  life: number;
  maxLife: number;
  startScale: number;
  endScale: number;
  startR: number;
  startG: number;
  startB: number;
  endR: number;
  endG: number;
  endB: number;
  gravity: number;
  drag: number;
  bounce: number;
  stretch: number;
}

export function createEmptyParticle(kind: ParticleKind = 'spark'): ParticleState {
  return {
    active: false,
    kind,
    x: 0,
    y: -50,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    rx: 0,
    ry: 0,
    rz: 0,
    avx: 0,
    avy: 0,
    avz: 0,
    life: 0,
    maxLife: 1,
    startScale: 1,
    endScale: 0,
    startR: 1,
    startG: 1,
    startB: 1,
    endR: 1,
    endG: 1,
    endB: 1,
    gravity: 0,
    drag: 0,
    bounce: 0,
    stretch: 0,
  };
}

export function hexToRgbNorm(hex: number): [number, number, number] {
  return [((hex >> 16) & 255) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255];
}

/**
 * Advances one particle with drag, gravity, spin, and ground-plane bounce.
 * Returns true while alive, false once expired.
 */
export function stepParticle(p: ParticleState, dt: number, groundY: number): boolean {
  if (!p.active) return false;
  p.life -= dt;
  if (p.life <= 0) {
    p.active = false;
    return false;
  }

  // Exponential air drag
  if (p.drag > 0) {
    const damp = Math.exp(-p.drag * dt);
    p.vx *= damp;
    p.vy *= damp;
    p.vz *= damp;
  }

  p.vy -= p.gravity * dt;
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  p.z += p.vz * dt;

  // Ground collision bounce with tangential dust friction
  const minY = groundY + 0.04;
  if (p.bounce > 0 && p.y < minY) {
    p.y = minY;
    if (p.vy < -0.35) {
      p.vy = -p.vy * p.bounce;
      p.vx *= 0.68;
      p.vz *= 0.68;
      p.avx *= 0.72;
      p.avy *= 0.72;
      p.avz *= 0.72;
    } else {
      p.vy = 0;
      p.vx *= 0.78;
      p.vz *= 0.78;
    }
  }

  p.rx += p.avx * dt;
  p.ry += p.avy * dt;
  p.rz += p.avz * dt;
  return true;
}

/**
 * Returns normalized age in [0, 1] (0 = freshly spawned, 1 = expired).
 */
export function particleProgress(p: ParticleState): number {
  if (p.maxLife <= 0) return 1;
  return Math.max(0, Math.min(1, 1 - p.life / p.maxLife));
}

/**
 * Smooth scale evolution: smoke/dust billow up then settle; sparks/debris taper crisply.
 */
export function sampleParticleScale(p: ParticleState): number {
  const t = particleProgress(p);
  if (p.kind === 'smoke' || p.kind === 'dust') {
    const expand = p.startScale + (p.endScale - p.startScale) * Math.pow(t, 0.55);
    // Gentle fade-out shrink near end of life so transparent puffs never pop harshly
    const fadeTail = t > 0.65 ? 1 - ((t - 0.65) / 0.35) * 0.85 : 1;
    return Math.max(0, expand * fadeTail);
  }
  return Math.max(0, p.startScale + (p.endScale - p.startScale) * Math.pow(t, 1.35));
}

/**
 * Writes interpolated RGB color ramp for current age into `out`.
 */
export function sampleParticleRgb(p: ParticleState, out: { r: number; g: number; b: number }): void {
  const t = particleProgress(p);
  out.r = p.startR + (p.endR - p.startR) * t;
  out.g = p.startG + (p.endG - p.startG) * t;
  out.b = p.startB + (p.endB - p.startB) * t;
}
