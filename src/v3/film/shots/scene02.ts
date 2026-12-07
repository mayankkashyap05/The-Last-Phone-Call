import { Shot } from '../types';
import { v, placeHero, phoneToEar, look } from './kit';
import { FACES, blendFace } from '../../character/face';
import { clamp, smoothstep, track } from '../../core/anim';
import { applyStance, restArms } from '../acting';

/**
 * SCENE 02 — THE WARNING (5.0 – 10.0 s)
 *
 * Three-quarter medium shot from his left, slight low angle, window moonlight
 * behind-left for a soft rim and the desk phone light on his face. He answers
 * at 1.2 s; confusion (0–2 s) eases into fear (2.5–5 s) through the eyes and
 * brow, never through a stretched mouth.
 */
export const scene02: Shot = {
  id: 2,
  title: 'THE WARNING',
  intent:
    'A face we can read: phone at the ear with real hand contact, confusion shading into fear. 3/4 framing, no extreme close-up.',
  camera: {
    pos: [
      [0, v(1.36, 1.52, 0.42)],
      [5, v(1.20, 1.50, 0.22)],
    ],
    target: [
      [0, v(0.34, 1.40, -1.26)],
      [5, v(0.36, 1.36, -1.28)],
    ],
    fov: [[0, 34], [5, 32]],
    focus: [[0, v(0.30, 1.50, -1.28)], [5, v(0.30, 1.50, -1.28)]],
    aperture: [[0, 0.55], [5, 0.5]],
  },
  lights: () => ({
    moon: 0.62,
    overhead: 0.16,
    lantern: 0,
    rim: 0.42,
    fill: 0.24,
    flicker: 0,
    ambient: 0.3,
  }),
  grade: { exposure: 1.06, saturation: 1.03, contrast: 0.2, bloom: 0.5, vignette: 0.26 },
  acting: (ctx) => {
    placeHero(ctx, 0.28, -1.26, 0.10);
    ctx.clock.setMinutes(47);

    const lift = smoothstep(clamp((ctx.t - 1.05) / 0.55));
    phoneToEar(ctx, lift);

    applyStance(
      ctx.rig,
      {
        weightShift: -0.25 + 0.1 * Math.sin(ctx.abs * 0.5),
        lean: 0.06 + lift * 0.04,
        twist: 0.12,
        headYaw: -0.10,
        headPitch: 0.05,
        tension: 0.2 + 0.5 * smoothstep((ctx.t - 2.2) / 2.2),
        breath: 1.1,
      },
      ctx.abs
    );

    ctx.phone.setMode(lift > 0.6 ? 'answered' : 'incoming');

    const fear = smoothstep(clamp((ctx.t - 2.3) / 2.2));
    const confusion = smoothstep(clamp(ctx.t / 1.4)) * (1 - fear);
    const base = blendFace(FACES.confused, FACES.concerned, confusion * 0.6);
    ctx.face = blendFace(base, FACES.afraid, fear * 0.85);
    ctx.face.lidBase = 0.13;
    ctx.face.gazeX = -0.18 + 0.12 * Math.sin(ctx.abs * 1.1);
    ctx.face.gazeY = 0.02;

    look(ctx, 0.9, 1.35, 0.4);
  },
  subtitle: [
    {
      text: 'Main kal ka Aarav hoon. Kal isi waqt light band mat karna.',
      t0: 1.9,
      t1: 4.95,
      highlight: ['light', 'band', 'mat'],
    },
  ],
};
