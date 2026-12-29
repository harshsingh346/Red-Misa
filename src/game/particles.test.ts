import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createEmptyParticle,
  hexToRgbNorm,
  particleProgress,
  sampleParticleRgb,
  sampleParticleScale,
  stepParticle,
} from './particles';

test('stepParticle applies gravity, drag, bounce on ground, and expires cleanly', () => {
  const p = createEmptyParticle('debris');
  p.active = true;
  p.x = 0;
  p.y = 0.2;
  p.z = 0;
  p.vx = 4;
  p.vy = -5;
  p.vz = 0;
  p.gravity = 12;
  p.drag = 0.5;
  p.bounce = 0.45;
  p.life = 0.25;
  p.maxLife = 0.25;

  const alive = stepParticle(p, 0.1, 0);
  assert.equal(alive, true);
  assert.ok(p.y >= 0.04, `expected bounce above ground, got ${p.y}`);
  assert.ok(p.vy > 0, `expected upward rebound velocity after bounce, got ${p.vy}`);
  assert.ok(p.vx < 4, `expected drag/friction reduction, got ${p.vx}`);

  const aliveAfter = stepParticle(p, 0.3, 0);
  assert.equal(aliveAfter, false);
  assert.equal(p.active, false);
});

test('smoke particles expand early then softly shrink near end of life', () => {
  const p = createEmptyParticle('smoke');
  p.active = true;
  p.startScale = 0.4;
  p.endScale = 2.0;
  p.maxLife = 1.0;

  p.life = 0.95;
  const early = sampleParticleScale(p);
  p.life = 0.5;
  const mid = sampleParticleScale(p);
  p.life = 0.02;
  const late = sampleParticleScale(p);

  assert.ok(mid > early, `expected smoke to billow outward (${early} -> ${mid})`);
  assert.ok(late < mid, `expected smoke tail shrink (${mid} -> ${late})`);
});

test('sampleParticleRgb smoothly cools spark ramp from hot gold to ember red', () => {
  const p = createEmptyParticle('spark');
  const [sr, sg, sb] = hexToRgbNorm(0xfff0aa);
  const [er, eg, eb] = hexToRgbNorm(0xc83214);
  p.startR = sr;
  p.startG = sg;
  p.startB = sb;
  p.endR = er;
  p.endG = eg;
  p.endB = eb;
  p.maxLife = 1.0;
  p.life = 0.5;

  const out = { r: 0, g: 0, b: 0 };
  sampleParticleRgb(p, out);
  assert.ok(Math.abs(particleProgress(p) - 0.5) < 1e-6);
  assert.ok(out.r > er && out.r < sr);
  assert.ok(out.g > eg && out.g < sg);
  assert.ok(out.b > eb && out.b < sb);
});
