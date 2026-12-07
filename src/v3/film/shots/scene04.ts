import { Shot } from '../types';
import { v, placeHero, phoneOnDesk, look } from './kit';
import { FACES } from '../../character/face';
import { applyStance, restArms } from '../acting';
import { clamp, smoothstep, fbm1 } from '../../core/anim';
import { ROOM } from '../../world/room';

/**
 * SCENE 04 — 11:46, THE LIGHT BEGINS TO FAIL (15.0 – 20.0 s)
 *
 * One day later, same minute. A wide from the far corner of the flat: the
 * ceiling tube stutters, the room falls into steps of darkness, and Aarav
 * stands up out of the desk chair. The flicker is driven by fbm so it never
 * repeats — and it is authored in seconds, not frames.
 */
export const scene04: Shot = {
  id: 4,
  title: '11:46 — THE LIGHT BEGINS TO FAIL',
  intent:
    'Rebuild the room as a character: the flat itself is failing, and the failure is what brings him back to the desk.',
  camera: {
    pos: [
      [0, v(1.72, 1.38, 1.58)],
      [5, v(1.58, 1.34, 1.44)],
    ],
    target: [
      [0, v(0.10, 1.18, -2.10)],
      [5, v(0.16, 1.16, -2.14)],
    ],
    fov: [[0, 41], [5, 39]],
    focus: [[0, v(0.28, 1.40, -1.28)], [5, v(0.28, 1.30, -1.28)]],
    aperture: [[0, 0.35], [5, 0.4]],
  },
  lights: (t, abs) => {
    // structured failure: two stutter groups, then a long sag
    const beat = (x: number) => {
      const f = fbm1(abs * 3.2, 3, 11) * 0.6 + fbm1(abs * 9.0, 2, 5) * 0.4;
      return clamp((f - 0.34) * 3.4);
    };
    const group = t < 2.6 ? 1 : t < 2.9 ? 0.55 : 1;
    const failing = 0.28 * beat(t * 2.2) * group;
    return {
      moon: 0.30,
      overhead: 0.62 - failing - (t > 3.4 ? (t - 3.4) * 0.55 : 0),
      lantern: 0,
      rim: 0.10,
      fill: 0.16,
      flicker: 0.35,
      ambient: 0.42,
    };
  },
  grade: { exposure: 1.0, saturation: 1.02, contrast: 0.24, bloom: 0.55, vignette: 0.3 },
  acting: (ctx) => {
    placeHero(ctx, 0.58, -1.62, -0.42);
    ctx.clock.setMinutes(46);
    ctx.phone.setMode('off');
    phoneOnDesk(ctx, 0.60, -2.16, 0.14);

    restArms(ctx.rig, 1, ctx.abs);
    const rise = smoothstep(clamp((ctx.t - 0.9) / 1.6));
    applyStance(
      ctx.rig,
      {
        weightShift: 0.35 - rise * 0.2,
        lean: 0.16 - rise * 0.1,
        twist: -0.35 + rise * 0.25,
        headYaw: 0.5 - rise * 0.2,
        headPitch: -0.28 + rise * 0.34,
        tension: 0.25 + rise * 0.3,
        breath: 1.0,
      },
      ctx.abs
    );
    // knees straighten as he gets up out of the chair
    ctx.rig.rot('LeftUpLeg', 0.55 * (1 - rise), 1.15 * (1 - rise), 0.03);
    ctx.rig.rot('LeftLeg', -1.05 * (1 - rise), 0, 0);
    ctx.rig.rot('RightUpLeg', 0.52 * (1 - rise), 1.05 * (1 - rise), -0.03);
    ctx.rig.rot('RightLeg', -1.0 * (1 - rise), 0, 0);
    ctx.rig.translate('Hips', 0, -0.42 * (1 - rise), 0.06 * (1 - rise));

    ctx.face = { ...FACES.neutral, lidBase: 0.12, gazeX: 0.2, gazeY: -0.16 };
    look(ctx, ROOM.ceilingLight ? 0 : 0, 2.6, -1.2);
  },
  subtitle: [
    {
      text: 'Agle din, 11:46 par, kamre ki light jhapakne lagi.',
      t0: 0.4,
      t1: 4.9,
      highlight: ['light', 'jhapakne'],
    },
  ],
};
