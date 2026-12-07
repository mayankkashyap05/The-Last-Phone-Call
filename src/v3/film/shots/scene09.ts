import * as THREE from 'three';
import { Shot } from '../types';
import { v, placeHero, look } from './kit';
import { FACES, blendFace } from '../../character/face';
import { applyStance, restArms, gripHand } from '../acting';
import { clamp, smoothstep } from '../../core/anim';
import { ROOM } from '../../world/room';

/**
 * SCENE 09 — 11:47, OUTGOING (40.0 – 45.0 s)
 *
 * Macro on the handset held low in his hand: an outgoing call, dated last
 * night. The screen is the only light on his fingers. The camera creeps a few
 * centimetres and the numbers have time to be read at 5 FPS.
 */
export const scene09: Shot = {
  id: 9,
  title: '11:47 — OUTGOING',
  intent:
    'Give the audience the evidence in a legible insert: same phone, same minute, but the call is going out — to last night.',
  camera: {
    pos: [
      [0, v(0.14, 1.46, -0.60)],
      [5, v(0.10, 1.44, -0.66)],
    ],
    target: [
      [0, v(0.04, 1.30, -0.96)],
      [5, v(0.04, 1.30, -0.96)],
    ],
    fov: [[0, 26], [5, 24]],
    focus: [[0, v(0.04, 1.30, -0.96)], [5, v(0.04, 1.30, -0.96)]],
    aperture: [[0, 0.9], [5, 0.8]],
  },
  lights: () => ({
    moon: 0.10,
    overhead: 0.02,
    lantern: 1.35,
    rim: 0.10,
    fill: 0.22,
    flicker: 0.04,
    ambient: 0.32,
  }),
  grade: { exposure: 1.0, saturation: 0.98, contrast: 0.26, bloom: 0.7, vignette: 0.4 },
  acting: (ctx) => {
    placeHero(ctx, 0.28, -1.26, 0.16);
    ctx.clock.setMinutes(47);
    ctx.phone.setMode('outgoing');

    applyStance(
      ctx.rig,
      {
        weightShift: 0.18,
        lean: 0.10,
        twist: -0.16,
        headYaw: 0.06,
        headPitch: 0.30,
        tension: 0.7,
        breath: 1.25,
      },
      ctx.abs
    );

    restArms(ctx.rig, 1, ctx.abs);
    // handset held low, angled toward his face
    const chest = ctx.rig.jointPos('RightHand', new THREE.Vector3());
    const hold = ctx.hero.localToWorld(new THREE.Vector3(-0.24, 1.30, 0.30));
    const p = chest.clone().lerp(hold, 0.9);
    ctx.phone.group.position.copy(p);
    ctx.phone.group.rotation.set(-0.95, 0.16, 0.24);
    const handTarget = p.clone().add(new THREE.Vector3(0.0, -0.02, -0.02)).sub(ctx.hero.position);
    ctx.rig.rot('RightArm', -0.55, 0.10, 0.62);
    ctx.rig.rot('RightForeArm', -1.15, 0.20, -0.45);
    ctx.rig.rot('RightHand', 0.1, 0.0, -0.2);
    gripHand(ctx.rig, 'Right', 0.6);
    void handTarget;

    ctx.face = blendFace(FACES.concerned, FACES.afraid, smoothstep(clamp((ctx.t - 1.0) / 2.4)));
    ctx.face.lidBase = 0.14;
    ctx.face.gazeX = -0.02;
    ctx.face.gazeY = -0.30;
    look(ctx, p.x, p.y, p.z);
    void ROOM;
  },
  subtitle: [
    {
      text: '11:47. Phone par outgoing call tha... tareekh kal raat ki.',
      t0: 0.35,
      t1: 4.95,
      highlight: ['outgoing', 'kal', 'raat'],
    },
  ],
};
