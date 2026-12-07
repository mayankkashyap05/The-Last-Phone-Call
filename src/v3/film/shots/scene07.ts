import { Shot } from '../types';
import { v, placeHero, look } from './kit';
import { FACES, blendFace } from '../../character/face';
import { applyStance, restArms } from '../acting';
import { clamp, smoothstep, fbm1 } from '../../core/anim';

/**
 * SCENE 07 — IT IS STANDING STILL; ITS SHADOW IS NOT (30.0 – 35.0 s)
 *
 * The lantern is lit. Aarav does not move a muscle — and on the plaster behind
 * him his silhouette slowly lifts one arm. The wall shadow is an independent
 * entity lit from the lamp, so its parallax and its size are physically
 * correct as the camera drifts.
 */
export const scene07: Shot = {
  id: 7,
  title: 'STILL / MOVING',
  intent:
    'The film’s central image: the man is frozen, the shadow is alive. Wide enough to read both, close enough to feel it.',
  camera: {
    pos: [
      [0, v(2.06, 1.46, 1.74)],
      [5, v(1.92, 1.44, 1.60)],
    ],
    target: [
      [0, v(0.10, 1.16, -2.20)],
      [5, v(0.04, 1.18, -2.24)],
    ],
    fov: [[0, 47], [5, 45]],
    focus: [[0, v(0.28, 1.30, -1.60)], [5, v(0.10, 1.30, -1.70)]],
    aperture: [[0, 0.45], [5, 0.5]],
  },
  lights: () => ({
    moon: 0.12,
    overhead: 0.02,
    lantern: 2.0,
    rim: 0.16,
    fill: 0.30,
    flicker: 0.04,
    ambient: 0.42,
  }),
  grade: { exposure: 1.02, saturation: 1.0, contrast: 0.24, bloom: 0.66, vignette: 0.32 },
  acting: (ctx) => {
    placeHero(ctx, 0.30, -1.30, -0.34);
    ctx.clock.setMinutes(46);
    ctx.phone.setMode('off');
    restArms(ctx.rig, 1, ctx.abs);

    applyStance(
      ctx.rig,
      {
        weightShift: 0.04,
        lean: -0.02,
        twist: -0.12,
        headYaw: -0.55,
        headPitch: 0.02,
        tension: 0.75,
        breath: 0.75,
      },
      ctx.abs
    );

    // the entity: same size, same wall, but its arm keeps climbing
    const appear = smoothstep(clamp((ctx.t - 0.4) / 0.9));
    ctx.entity.visible = appear * 0.95;
    ctx.entity.offsetX = 0.15;
    ctx.entity.offsetZ = -2.34;
    ctx.entity.scale = 1.0;
    ctx.entity.armRaise = smoothstep(clamp((ctx.t - 1.3) / 2.9)) * 0.95;
    ctx.entity.headTilt = 0.14 + 0.05 * fbm1(ctx.abs * 0.7, 3, 9);
    ctx.entity.phase = ctx.abs;

    const terror = smoothstep(clamp((ctx.t - 1.8) / 2.2));
    ctx.face = blendFace(FACES.afraid, FACES.terrified, terror * 0.9);
    ctx.face.lidBase = 0.16;
    ctx.face.gazeX = -0.02;
    ctx.face.gazeY = 0.06;
    look(ctx, 0.15, 1.35, -2.7);
  },
  subtitle: [
    {
      text: 'Woh bilkul sthir tha... lekin uska saaya hil raha tha.',
      t0: 0.5,
      t1: 4.9,
      highlight: ['sthir', 'saaya'],
    },
  ],
};
