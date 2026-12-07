import * as THREE from 'three';
import { ROOM } from '../../world/room';
import { reachArm, gripHand, applyStance, restArms } from '../acting';
import type { ActContext } from '../types';
import { clamp, lerp, smoothstep } from '../../core/anim';

/** Shot-authoring helpers shared by all twelve scenes. */
export const v = (x: number, y: number, z: number) => ({ x, y, z });

export function placeHero(ctx: ActContext, x: number, z: number, rotY = 0) {
  ctx.hero.position.set(x, 0, z);
  ctx.hero.rotation.set(0, rotY, 0);
  ctx.hero.updateMatrixWorld(true);
}

/**
 * Put the phone against the character's right ear and solve the arm to it.
 * `lift` (0..1) blends between "phone flat on the desk" and "held at the ear";
 * the arm IK always follows the phone so contact is genuine at every value.
 */
export function phoneToEar(ctx: ActContext, lift: number, tiltY = 0.2) {
  const hero = ctx.hero;
  // all rig joint queries are in world space already
  const head = ctx.rig.jointPos('Head', new THREE.Vector3());
  const yaw = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), hero.rotation.y);
  const earLocal = new THREE.Vector3(0.090, 0.030, 0.018).applyQuaternion(yaw);
  const handLocal = new THREE.Vector3(0.098, -0.052, 0.052).applyQuaternion(yaw);

  const deskPos = new THREE.Vector3(0.60, ROOM.desk.top + 0.036, -2.16);
  const deskRot = new THREE.Euler(-Math.PI / 2, 0, 0.14);

  // ear target in world space
  const earTarget = head.clone().add(earLocal);
  // phone sits just outside the ear, screen towards the head
  const earWorld = earTarget.clone().addScaledVector(earLocal.clone().normalize(), 0.012);
  const deskWorld = deskPos;

  const p = deskWorld.clone().lerp(earWorld, smoothstep(lift));
  ctx.phone.group.position.copy(p);
  ctx.phone.group.rotation.set(
    lerp(deskRot.x, -1.30, lift),
    lerp(deskRot.y, tiltY + 0.10, lift),
    lerp(deskRot.z, 0.26, lift)
  );

  restArms(ctx.rig, 1, ctx.abs);
  if (lift > 0.01) {
    const target = earTarget.clone().add(handLocal);
    reachArm(ctx.rig, 'Left', target, new THREE.Vector3(1.4, -1.0, 0.35), 0.1);
    gripHand(ctx.rig, 'Left', 0.72);
  }
}

/** Keep the phone flat on the desk, screen up. */
export function phoneOnDesk(ctx: ActContext, x = 0.60, z = -2.16, yaw = 0.14) {
  ctx.phone.group.position.set(x, ROOM.desk.top + 0.036, z);
  ctx.phone.group.rotation.set(-Math.PI / 2, 0, yaw);
}

/** Camera-space helper: aim the head at a world point. */
export function look(ctx: ActContext, x: number, y: number, z: number) {
  ctx.lookAt = new THREE.Vector3(x, y, z);
}

/** Distance from the camera to the hero's eyes — handy for focus keys. */
export function heroFocus(ctx: ActContext) {
  const p = ctx.hero.position.clone();
  p.y = 1.52;
  return p;
}

export function lanternWorld(ctx: ActContext) {
  return ctx.lantern.group.getWorldPosition(new THREE.Vector3());
}
