export interface GaitPose {
  bodyBobY: number;
  bodyPitch: number;
  bodyRoll: number;
  bodyYaw: number;
  headPitch: number;
  headYaw: number;
  leftHipX: number;
  rightHipX: number;
  leftKneeX: number;
  rightKneeX: number;
  leftShoulderX: number;
  rightShoulderX: number;
  leftElbowX: number;
  rightElbowX: number;
  coatTailX: number;
  coatTailZ: number;
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

/**
 * Computes an anatomically grounded bipedal walk / jog / sprint pose
 * for a rig facing -Z (Three.js right-handed coordinates):
 * - hipX / shoulderX > 0 swings limb FORWARD (-Z)
 * - kneeX <= 0 bends shin BACKWARD (+Z)
 * - elbowX >= 0 bends forearm FORWARD (-Z)
 * - bodyPitch < 0 leans torso FORWARD (-Z)
 */
export function computeGaitPose(
  phase: number,
  speed: number,
  refWalkSpeed = 6.0,
  isAiming = false,
): GaitPose {
  const amp = clamp01(speed / Math.max(0.1, refWalkSpeed));
  const sprintBlend = clamp01((speed - refWalkSpeed * 0.9) / Math.max(0.1, refWalkSpeed * 0.7));

  if (amp < 0.01) {
    return {
      bodyBobY: 0,
      bodyPitch: 0,
      bodyRoll: 0,
      bodyYaw: 0,
      headPitch: 0,
      headYaw: 0,
      leftHipX: 0,
      rightHipX: 0,
      leftKneeX: 0,
      rightKneeX: 0,
      leftShoulderX: 0,
      rightShoulderX: isAiming ? 1.5 : 0.45,
      leftElbowX: 0.14,
      rightElbowX: isAiming ? 0.08 : 0.42,
      coatTailX: -0.05,
      coatTailZ: 0,
    };
  }

  const s = Math.sin(phase);
  const hipAmp = (0.58 + sprintBlend * 0.34) * amp;

  const leftHipX = s * hipAmp;
  const rightHipX = -s * hipAmp;

  // Knee bends backward (negative X) mainly when leg swings forward / recovers
  const leftSwing = Math.max(0, Math.sin(phase - 0.55));
  const rightSwing = Math.max(0, Math.sin(phase + Math.PI - 0.55));
  const kneeAmp = (0.68 + sprintBlend * 0.46) * amp;
  const leftKneeX = -leftSwing * kneeAmp;
  const rightKneeX = -rightSwing * kneeAmp;

  // Double-frequency vertical bounce (peaks mid-stride)
  const bodyBobY = Math.abs(Math.sin(phase)) * (0.065 + sprintBlend * 0.045) * amp;
  // Forward lean increases from calm frontier walk to aggressive sprint
  const bodyPitch = -(0.04 + sprintBlend * 0.16) * amp;
  // Subtle hip-driven roll & counter-rotating shoulders
  const bodyRoll = s * (0.042 + sprintBlend * 0.025) * amp;
  const bodyYaw = -s * (0.085 + sprintBlend * 0.055) * amp;

  // Head counter-rotates slightly to stabilize gaze forward
  const headPitch = -bodyPitch * 0.65 + Math.abs(Math.sin(phase)) * 0.02 * amp;
  const headYaw = -bodyYaw * 0.72;

  // Left arm swings opposite left leg
  const armAmp = (0.52 + sprintBlend * 0.35) * amp;
  const leftShoulderX = -s * armAmp;
  const leftElbowX = 0.22 + (Math.max(0, -s) * 0.45 + sprintBlend * 0.55) * amp;

  // Right arm either holds gun aimed steady or swings subtly at hip carry
  const rightShoulderX = isAiming ? 1.5 + Math.sin(phase * 2) * 0.025 * amp : 0.48 + s * armAmp * 0.45;
  const rightElbowX = isAiming ? 0.08 : 0.42 + Math.max(0, s) * 0.28 * amp;

  // Duster coat tail trails backward & sways with stride
  const coatTailX = -(0.12 + sprintBlend * 0.34 + Math.abs(s) * 0.1) * amp;
  const coatTailZ = s * 0.06 * amp;

  return {
    bodyBobY,
    bodyPitch,
    bodyRoll,
    bodyYaw,
    headPitch,
    headYaw,
    leftHipX,
    rightHipX,
    leftKneeX,
    rightKneeX,
    leftShoulderX,
    rightShoulderX,
    leftElbowX,
    rightElbowX,
    coatTailX,
    coatTailZ,
  };
}

/**
 * Returns which boot just struck the dirt when stride phase crosses multiples of PI.
 */
export function didCrossFootstep(
  prevPhase: number,
  nextPhase: number,
): 'left' | 'right' | null {
  if (nextPhase <= prevPhase) return null;
  const prevStep = Math.floor(prevPhase / Math.PI);
  const nextStep = Math.floor(nextPhase / Math.PI);
  if (nextStep > prevStep) {
    return nextStep % 2 === 0 ? 'left' : 'right';
  }
  return null;
}
