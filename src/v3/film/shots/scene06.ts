import * as THREE from 'three';
import { Shot } from '../types';
import { v, placeHero, look, lanternWorld } from './kit';
import { FACES, blendFace } from '../../character/face';
import { applyStance, restArms, reachArm, gripHand } from '../acting';
import { clamp, smoothstep } from '../../core/anim';
import { ROOM } from '../../world/room';

/**
 * SCENE 06 — THE LANTERN (25.0 – 30.0 s)
 *
 * His hand finds the emergency lamp in the dark and flips its switch. Real
 * contact: the hand is IK-solved onto the lamp's switch, the fingers close on
 * the lever, and the lamp answers. Warm light climbs his face from below.
 */

export const scene06: Shot = {
  id: 6,
  title: 'THE LANTERN',
  intent:
    'A practical action beat that also lights the rest of the film: the lamp must feel like it is switched by a hand, not by a keyframe.',
  camera: {
    pos: [
      [0, v(-0.42, 1.12, 1.55)],
      [2.6, v(-0.58, 1.02, 1.30)],
      [5, v(-0.62, 1.24, 1.16)],
    ],
    target: [
      [0, v(-1.02, 0.66, 0.42)],
      [2.6, v(-1.00, 0.60, 0.42)],
      [5, v(-0.86, 0.92, 0.30)],
    ],
    fov: [[0, 34], [2.6, 31], [5, 33]],
    focus: [[0, v(-1.02, 0.62, 0.42)], [5, v(-1.02, 0.70, 0.42)]],
    aperture: [[0, 1.1], [5, 0.9]],
  },
  lights: (t) => {
    const on = smoothstep(clamp((t - 2.32) / 0.22));
    return {
      moon: 0.22,
      overhead: 0.03,
      lantern: on * 2.1,
      rim: 0.10 * on,
      fill: 0.10 + on * 0.34,
      flicker: 0.22 * (1 - on),
      ambient: 0.20 + on * 0.5,
    };
  },
  grade: { exposure: 1.02, saturation: 1.04, contrast: 0.22, bloom: 0.72, vignette: 0.3 },
  acting: (ctx) => {
    placeHero(ctx, -0.66, 0.74, 2.62);
    ctx.clock.setMinutes(46);
    ctx.phone.setMode('off');
    ctx.lantern.group.position.set(ROOM.lanternTable.x, ROOM.lanternTable.h + 0.02, ROOM.lanternTable.z);

    const crouch = smoothstep(clamp(ctx.t / 1.3)) * (1 - smoothstep(clamp((ctx.t - 3.4) / 1.4)) * 0.55);
    applyStance(
      ctx.rig,
      {
        weightShift: -0.30,
        lean: 0.34 * crouch,
        twist: 0.26,
        headYaw: -0.34,
        headPitch: 0.42 * crouch,
        tension: 0.55,
        breath: 1.5,
      },
      ctx.abs
    );
    // knees bend with the crouch, feet stay planted
    ctx.rig.rot('LeftUpLeg', 0.42 * crouch, 0, 0.04);
    ctx.rig.rot('LeftLeg', -0.72 * crouch, 0, 0);
    ctx.rig.rot('RightUpLeg', 0.36 * crouch, 0, -0.04);
    ctx.rig.rot('RightLeg', -0.62 * crouch, 0, 0);
    ctx.rig.translate('Hips', 0, -0.20 * crouch, 0);

    restArms(ctx.rig, 1, ctx.abs);
    // the right hand travels to the lamp switch and flips it
    const reach = smoothstep(clamp((ctx.t - 0.35) / 1.5));
    const lamp = lanternWorld(ctx);
    const switchPoint = lamp.clone().add(new THREE.Vector3(0.055, 0.085, 0.02));
    if (reach > 0.01) {
      const hand = new THREE.Vector3().lerpVectors(
        ctx.rig.jointPos('RightHand', new THREE.Vector3()),
        switchPoint,
        reach
      );
      reachArm(ctx.rig, 'Right', hand, new THREE.Vector3(-0.7, -1.2, 0.4), 0.2 + reach * 0.5);
    } else {
      restArms(ctx.rig, 1, ctx.abs);
    }
    gripHand(ctx.rig, 'Right', 0.15 + reach * 0.55);

    const relief = smoothstep(clamp((ctx.t - 2.4) / 1.2));
    ctx.face = blendFace(FACES.afraid, FACES.concerned, relief * 0.55);
    ctx.face.lidBase = 0.15;
    ctx.face.gazeY = 0.16;
    look(ctx, -1.02, 0.66, 0.42);
  },
  subtitle: [
    {
      text: 'Darr ke maare Aarav ne turant emergency lamp jala diya.',
      t0: 0.4,
      t1: 4.9,
      highlight: ['emergency', 'lamp'],
    },
  ],
};
