import { Shot } from '../types';
import { v, placeHero, look } from './kit';
import { FACES, blendFace } from '../../character/face';
import { applyStance, restArms } from '../acting';
import { clamp, smoothstep } from '../../core/anim';
import { ROOM } from '../../world/room';

/**
 * SCENE 05 — THE SHADOW LEAVES (20.0 – 25.0 s)
 *
 * The tube dies for good. On the back wall his own cast shadow is there one
 * frame and gone the next — while he has not moved. The camera holds on the
 * wall, not on him: the wall is the actor.
 */
export const scene05: Shot = {
  id: 5,
  title: 'THE SHADOW LEAVES',
  intent:
    'Make an absence dramatic. A held frame on the wall where a shadow should be, with the man only at the edge of the composition.',
  camera: {
    pos: [
      [0, v(1.86, 1.46, 1.34)],
      [5, v(1.74, 1.42, 1.18)],
    ],
    target: [
      [0, v(-0.18, 1.20, -2.70)],
      [5, v(-0.24, 1.18, -2.70)],
    ],
    fov: [[0, 45], [5, 44]],
    focus: [[0, v(-0.2, 1.2, -2.70)], [5, v(-0.2, 1.2, -2.70)]],
    aperture: [[0, 0.3], [5, 0.3]],
  },
  lights: (t) => {
    const die = smoothstep(clamp((t - 1.05) / 0.45));
    return {
      moon: 0.62,
      overhead: 0.55 * (1 - die) + 0.05,
      lantern: 0,
      rim: 0.22,
      fill: 0.20,
      flicker: 0.5 * (1 - die),
      ambient: 0.34 - die * 0.12,
    };
  },
  grade: { exposure: 1.0, saturation: 0.98, contrast: 0.26, bloom: 0.6, vignette: 0.34 },
  acting: (ctx) => {
    placeHero(ctx, 0.42, -1.55, 0.04);
    ctx.clock.setMinutes(46);
    ctx.phone.setMode('off');

    applyStance(
      ctx.rig,
      {
        weightShift: -0.12,
        lean: 0.02,
        twist: 0.10,
        headYaw: -0.30,
        headPitch: -0.10,
        tension: 0.45,
        breath: 0.9,
      },
      ctx.abs
    );
    restArms(ctx.rig, 1, ctx.abs);

    // the supernatural shadow: present while the tube is lit, then it simply is
    // not there any more, even though the man has not shifted a centimetre
    const gone = smoothstep(clamp((ctx.t - 1.05) / 0.28));
    ctx.entity.visible = (1 - gone) * 0.9;
    ctx.entity.offsetX = 0.55;
    ctx.entity.offsetZ = -2.30;
    ctx.entity.scale = 1.0;
    ctx.entity.headTilt = 0.06;
    ctx.entity.phase = ctx.t;

    const dread = smoothstep(clamp((ctx.t - 1.4) / 2.4));
    ctx.face = blendFace(FACES.concerned, FACES.afraid, dread);
    ctx.face.lidBase = 0.13;
    ctx.face.gazeX = -0.26;
    ctx.face.gazeY = -0.05;
    look(ctx, ROOM.wallZ ? -0.4 : 0, 1.3, ROOM.wallZ);
  },
  subtitle: [
    {
      text: 'Andhere mein deewar par bana saaya gaayab ho gaya.',
      t0: 1.1,
      t1: 4.95,
      highlight: ['saaya', 'gaayab'],
    },
  ],
};
