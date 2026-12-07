import { Shot } from '../types';
import { v, placeHero, look } from './kit';
import { FACES, blendFace } from '../../character/face';
import { applyStance, restArms, reachArm, gripHand } from '../acting';
import { clamp, smoothstep } from '../../core/anim';
import { ROOM } from '../../world/room';
import * as THREE from 'three';

/**
 * SCENE 08 — THE WRIST (35.0 – 40.0 s)
 *
 * He tries to kill the light. His hand reaches the switch, and then simply
 * will not close. On the wall behind it the shadow's hand arrives first and
 * closes around the silhouette of his wrist — the one moment where the film
 * puts the two silhouettes in the same plane.
 */
export const scene08: Shot = {
  id: 8,
  title: 'THE WRIST',
  intent:
    'A physical impossibility shot in one held take: reach, freeze, and the shadow hand closing on the wrist exactly at the contact frame.',
  camera: {
    pos: [
      [0, v(0.20, 1.52, -2.30)],
      [5, v(0.28, 1.50, -2.38)],
    ],
    target: [
      [0, v(1.52, 1.16, -2.62)],
      [5, v(1.56, 1.14, -2.64)],
    ],
    fov: [[0, 44], [5, 42]],
    focus: [[0, v(1.55, 1.18, -2.64)], [5, v(1.58, 1.16, -2.66)]],
    aperture: [[0, 0.6], [5, 0.75]],
  },
  lights: () => ({
    moon: 0.10,
    overhead: 0.02,
    lantern: 1.75,
    rim: 0.14,
    fill: 0.26,
    flicker: 0.05,
    ambient: 0.38,
  }),
  grade: { exposure: 1.0, saturation: 0.96, contrast: 0.27, bloom: 0.62, vignette: 0.36 },
  acting: (ctx) => {
    placeHero(ctx, 1.14, -2.16, Math.PI + 0.14);
    ctx.clock.setMinutes(46);
    ctx.phone.setMode('off');

    applyStance(
      ctx.rig,
      {
        weightShift: 0.34,
        lean: 0.12,
        twist: -0.30,
        headYaw: -0.42,
        headPitch: -0.06,
        tension: 0.85,
        breath: 1.6,
      },
      ctx.abs
    );

    restArms(ctx.rig, 1, ctx.abs);
    // the reach, and the freeze: the hand arrives at 1.5 s and cannot go on
    const reach = smoothstep(clamp(ctx.t / 1.5));
    const freeze = smoothstep(clamp((ctx.t - 2.0) / 0.9));
    const sw = new THREE.Vector3(ROOM.switch.x, ROOM.switch.y, ROOM.switch.z + 0.055);
    const restHand = ctx.rig.jointPos('RightHand', new THREE.Vector3());
    const target = restHand.clone().lerp(sw, reach * 0.94);
    target.x += Math.sin(ctx.abs * 22) * 0.0015 * freeze;
    reachArm(ctx.rig, 'Right', target, new THREE.Vector3(-0.2, -0.9, 0.8), 0.25);
    gripHand(ctx.rig, 'Right', 0.18 + reach * 0.30 - freeze * 0.22);

    // the shadow arrives, reaches past him and closes on his wrist
    const grip = smoothstep(clamp((ctx.t - 2.15) / 1.15));
    ctx.entity.visible = smoothstep(clamp((ctx.t - 1.1) / 1.0)) * 0.95;
    ctx.entity.offsetX = 0.22;
    ctx.entity.offsetZ = -2.36;
    ctx.entity.scale = 1.02;
    ctx.entity.armRaise = 0.35;
    ctx.entity.reach = grip;
    ctx.entity.grab = clamp((ctx.t - 2.7) / 0.6);
    ctx.entity.headTilt = 0.1;
    ctx.entity.phase = ctx.abs;

    ctx.face = blendFace(FACES.afraid, FACES.terrified, smoothstep(clamp((ctx.t - 1.8) / 2.0)));
    ctx.face.lidBase = 0.17;
    ctx.face.gazeX = -0.12;
    ctx.face.gazeY = -0.02;
    look(ctx, ROOM.switch.x, ROOM.switch.y, ROOM.switch.z);
  },
  subtitle: [
    {
      text: 'Usne switch band karna chaha. Uska haath ruk gaya.',
      t0: 0.5,
      t1: 4.9,
      highlight: ['haath', 'ruk', 'gaya'],
    },
  ],
};
