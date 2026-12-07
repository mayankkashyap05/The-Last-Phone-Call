import * as THREE from 'three';
import { clamp, lerp, breathAt, smoothstep } from '../core/anim';
import type { Rig } from '../character/rig';
import type { Aarav } from '../character/aarav';
import type { ActContext } from './types';
import type { ShadowJoint } from '../entity/shadow';

/**
 * Shared performance library: standing posture, phone-at-ear grip, reaching,
 * and the entity's projected silhouette. Keeping these here means every shot
 * inherits the same body mechanics instead of re-inventing them.
 */

export interface Stance {
  weightShift?: number;   // -1 .. 1 (onto left/right foot)
  lean?: number;          // forward/back
  twist?: number;         // torso yaw
  shoulderDrop?: number;
  armsRest?: number;
  breath?: number;
  tension?: number;
  headPitch?: number;
  headYaw?: number;
  headRoll?: number;
}

export function applyStance(rig: Rig, s: Stance, t: number) {
  const ws = s.weightShift ?? 0;
  const lean = s.lean ?? 0;
  const twist = s.twist ?? 0;
  const br = breathAt(t) * (s.breath ?? 1);
  const tension = s.tension ?? 0.2;

  // hips: weight shift + a small counter-rotation
  rig.rot('Hips', lean * 0.10, twist * 0.22 + ws * 0.03, -ws * 0.045);
  rig.translate('Hips', ws * 0.018, -Math.abs(ws) * 0.006 + Math.sin(t * 0.4) * 0.001, 0);

  // spine chain: breathing + lean + twist distributed
  rig.rot('Spine', lean * 0.16 + br * 0.008, twist * 0.22, ws * 0.03);
  rig.rot('Spine1', lean * 0.18 + br * 0.012, twist * 0.24, ws * 0.02);
  rig.rot('Spine2', lean * 0.16 + br * 0.014, twist * 0.18, ws * 0.012);

  // shoulders: relax down and forward, with tension raising them slightly
  rig.rot('LeftShoulder', -0.02, 0, -0.06 - (s.shoulderDrop ?? 0) * 0.2 + tension * 0.10);
  rig.rot('RightShoulder', -0.02, 0, 0.06 + (s.shoulderDrop ?? 0) * 0.2 - tension * 0.10);

  // neck + head: head leads the body slightly
  rig.rot('Neck', (s.headPitch ?? 0) * 0.45, (s.headYaw ?? 0) * 0.45, (s.headRoll ?? 0) * 0.4);
  rig.rot('Neck1', (s.headPitch ?? 0) * 0.3, (s.headYaw ?? 0) * 0.3, (s.headRoll ?? 0) * 0.3);
  rig.rot('Head', (s.headPitch ?? 0) * 0.35, (s.headYaw ?? 0) * 0.35, (s.headRoll ?? 0) * 0.35);

  // legs: relaxed knees, feet planted
  rig.rot('LeftUpLeg', 0.02 + ws * 0.02, 0, 0.03);
  rig.rot('RightUpLeg', 0.02 - ws * 0.02, 0, -0.03);
  rig.rot('LeftLeg', 0.03, 0, 0);
  rig.rot('RightLeg', 0.03, 0, 0);
}

/** Arms hanging naturally at the sides (A-pose correction). */
export function restArms(rig: Rig, amber: number, t: number) {
  const sway = Math.sin(t * 0.9) * 0.015;
  rig.rot('LeftArm', -0.10, 0.12, -1.34 + sway);
  rig.rot('LeftForeArm1', 0, 0, 0);
  rig.rot('LeftForeArm', -0.18, 0.16, 0.10);
  rig.rot('RightArm', -0.10, -0.12, 1.34 - sway);
  rig.rot('RightForeArm', -0.18, -0.16, -0.10);
  rig.rot('LeftHand', 0, 0, 0.06);
  rig.rot('RightHand', 0, 0, -0.06);
}

/** Curl one hand's fingers to a grip amount. */
export function gripHand(rig: Rig, side: 'Left' | 'Right', amount: number) {
  const fingers = ['Index', 'Middle', 'Ring', 'Pinky'];
  const sign = side === 'Right' ? -1 : 1;
  for (const f of fingers) {
    for (let seg = 1; seg <= 3; seg++) {
      rig.rot(`${side}Hand${f}${seg}`, 0, 0, sign * amount * (0.5 + 0.18 * seg));
    }
  }
  for (let i = 1; i <= 3; i++) {
    rig.rot(`${side}HandThumb${i}`, 0, sign * 0.2 * amount, sign * amount * 0.35);
  }
}

/**
 * Places the right hand on a phone held to the right ear.
 * The phone transform is authored by the shot; the arm follows it via IK so
 * contact is always real rather than approximated by hand.
 */
export function armToPhone(aarav: Aarav, phoneWorld: THREE.Vector3, earOffset: THREE.Vector3) {
  const rig = aarav.rig;
  const target = earOffset.clone();
  const pole = new THREE.Vector3(-1.5, -0.9, 0.25);
  rig.solveArm('RightArm', 'RightForeArm', 'RightHand', target, pole);
  gripHand(rig, 'Right', 0.85);
}

/** Reaching arm solved with IK toward a world-space target (character space). */
export function reachArm(rig: Rig, side: 'Left' | 'Right', target: THREE.Vector3, pole: THREE.Vector3, grip = 0.15) {
  const upper = side === 'Left' ? 'LeftArm' : 'RightArm';
  const lower = side === 'Left' ? 'LeftForeArm' : 'RightForeArm';
  const hand = side === 'Left' ? 'LeftHand' : 'RightHand';
  rig.solveArm(upper, lower, hand, target, pole);
  gripHand(rig, side, grip);
}

/**
 * The entity's 3D skeleton (posed in the room, ~0.5 m off the wall), which the
 * shadow projector then flattens onto the wall from the lantern's position.
 */
export function entitySkeleton(
  base: THREE.Vector3,
  o: { armRaise: number; headTilt: number; grab: number; reach: number; scale: number; phase: number; time: number }
): { segments: ShadowJoint[]; head: { pos: THREE.Vector3; r: number; tilt: number } } {
  const s = o.scale;
  const sway = Math.sin(o.time * 0.7 + o.phase) * 0.012;
  const j = (x: number, y: number, z = 0) => new THREE.Vector3(base.x + x * s + sway, base.y + y * s, base.z + z * s);

  const hips = j(0, 0.95);
  const chest = j(0.02, 1.42);
  const neck = j(0.02, 1.55);
  const head = j(0.03, 1.68);
  const shoulderL = j(0.22, 1.47);
  const shoulderR = j(-0.22, 1.47);

  // elbow: raised progressively; the entity raises its arm without the hero moving
  const raise = clamp(o.armRaise);
  const elbowR = j(-0.34 - raise * 0.30, 1.22 + raise * 0.42, 0.02);
  const wristR = j(
    -0.42 - raise * 0.34 - o.reach * 0.16,
    1.02 + raise * 0.72 + o.reach * 0.10,
    0.03
  );
  const palmR = wristR.clone().add(new THREE.Vector3(-0.05 * s, -0.1 - raise * 0.03, 0));
  const elbowL = j(0.30, 1.20, -0.02);
  const wristL = j(0.40, 0.96, 0.02);
  const palmL = wristL.clone().add(new THREE.Vector3(0.04 * s, -0.09 * s, 0));

  const segments: ShadowJoint[] = [
    { a: hips, b: chest, r: 0.115 },
    { a: chest, b: neck, r: 0.075 },
    { a: neck, b: head, r: 0.052 },
    { a: chest, b: shoulderL, r: 0.062 },
    { a: chest, b: shoulderR, r: 0.062 },
    { a: shoulderL, b: elbowL, r: 0.045 },
    { a: elbowL, b: wristL, r: 0.038 },
    { a: wristL, b: palmL, r: 0.030 },
    { a: shoulderR, b: elbowR, r: 0.048 },
    { a: elbowR, b: wristR, r: 0.036 },
    { a: wristR, b: palmR, r: 0.030 },
    // hips to legs (the entity is cut off at the shins by the bed / frame)
    { a: hips, b: j(-0.12, 0.5), r: 0.075 },
    { a: hips, b: j(0.12, 0.5), r: 0.075 },
  ];

  // long articulated fingers — the entity's horror signature
  const fingerRoots = [
    [-0.030, -0.005], [-0.010, -0.012], [0.010, -0.010], [0.028, -0.004],
  ];
  const spread = 0.012;
  for (let f = 0; f < 4; f++) {
    const [fx, fy] = fingerRoots[f];
    const root = palmR.clone().add(new THREE.Vector3(fx * s, fy * s, 0));
    const dir = new THREE.Vector3(-0.28 - f * 0.06, -1.0, 0).normalize();
    const len = 0.085 * s;
    const mid = root.clone().addScaledVector(dir, len);
    const tipDir = dir.clone().applyAxisAngle(new THREE.Vector3(0, 0, 1), (o.grab * 0.9 + 0.15) * (f - 1.5) * 0.12);
    const tip = mid.clone().addScaledVector(tipDir, len * 0.9);
    segments.push({ a: root, b: mid, r: 0.011 });
    segments.push({ a: mid, b: tip, r: 0.009 });
  }
  // thumb
  {
    const root = palmR.clone().add(new THREE.Vector3(0.030 * s, 0.006 * s, 0));
    const dir = new THREE.Vector3(-0.9, -0.35, 0).normalize();
    const mid = root.clone().addScaledVector(dir, 0.075 * s);
    const tip = mid.clone().add(new THREE.Vector3(-0.02 * s, -0.05 * s, 0));
    segments.push({ a: root, b: mid, r: 0.011 });
    segments.push({ a: mid, b: tip, r: 0.009 });
  }

  return {
    segments,
    head: { pos: head, r: 0.115 * s, tilt: o.headTilt },
  };
}
