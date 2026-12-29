import test from 'node:test';
import assert from 'node:assert/strict';
import { computeGaitPose, didCrossFootstep } from './gait';

test('idle pose has zero hip swing, knee bend, and bounce', () => {
  const pose = computeGaitPose(1.2, 0, 6.0, false);
  assert.equal(pose.bodyBobY, 0);
  assert.equal(pose.leftHipX, 0);
  assert.equal(pose.rightHipX, 0);
  assert.equal(pose.leftKneeX, 0);
  assert.equal(pose.rightKneeX, 0);
});

test('walking legs swing in anti-phase and bend knees backward only', () => {
  for (let i = 0; i < 16; i++) {
    const phase = (i / 16) * Math.PI * 2;
    const pose = computeGaitPose(phase, 6.0, 6.0, false);
    assert.ok(Math.abs(pose.leftHipX + pose.rightHipX) < 1e-6);
    assert.ok(pose.leftKneeX <= 0);
    assert.ok(pose.rightKneeX <= 0);
    assert.ok(pose.leftElbowX >= 0);
    assert.ok(pose.rightElbowX >= 0);
    assert.ok(pose.bodyBobY >= 0);
  }
});

test('sprinting increases stride amplitude, knee lift, and forward lean', () => {
  const walk = computeGaitPose(Math.PI * 0.5, 5.5, 6.0, false);
  const sprint = computeGaitPose(Math.PI * 0.5, 10.0, 6.0, false);
  assert.ok(Math.abs(sprint.leftHipX) > Math.abs(walk.leftHipX));
  assert.ok(sprint.bodyPitch < walk.bodyPitch); // more negative = further forward lean
  assert.ok(sprint.coatTailX < walk.coatTailX); // stronger backward coat trail
  assert.ok(sprint.bodyBobY > walk.bodyBobY);
});

test('aiming stabilizes weapon arm forward while left arm still counter-swings', () => {
  const pose = computeGaitPose(Math.PI * 0.5, 6.0, 6.0, true);
  assert.ok(pose.rightShoulderX > 1.4);
  assert.ok(pose.leftShoulderX < -0.2);
});

test('footstep detector alternates left and right heel strikes cleanly', () => {
  assert.equal(didCrossFootstep(0.1, 0.4), null);
  assert.equal(didCrossFootstep(3.0, 3.2), 'right');
  assert.equal(didCrossFootstep(6.2, 6.4), 'left');
  assert.equal(didCrossFootstep(2.0, 1.5), null);
});
