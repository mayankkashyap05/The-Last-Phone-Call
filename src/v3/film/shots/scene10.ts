import { Shot } from '../types';
import { v, placeHero, phoneToEar, look } from './kit';
import { FACES, blendFace } from '../../character/face';
import { applyStance } from '../acting';
import { clamp, smoothstep } from '../../core/anim';

/**
 * SCENE 10 — "HELLO? KAUN?" (45.0 – 50.0 s)
 *
 * He lifts the handset and asks the question. The answer is his own voice,
 * arriving through the earpiece half a second before his mouth moves.
 */
export const scene10: Shot = {
  id: 10,
  title: 'HELLO? KAUN?',
  intent:
    'The line is delivered plainly, almost politely — which is what makes the reply land. Framing stays on his face.',
  camera: {
    pos: [
      [0, v(0.92, 1.52, -0.34)],
      [5, v(0.84, 1.50, -0.48)],
    ],
    target: [
      [0, v(0.30, 1.46, -1.26)],
      [5, v(0.28, 1.44, -1.26)],
    ],
    fov: [[0, 32], [5, 30]],
    focus: [[0, v(0.30, 1.50, -1.26)], [5, v(0.30, 1.50, -1.26)]],
    aperture: [[0, 0.6], [5, 0.7]],
  },
  lights: () => ({
    moon: 0.10,
    overhead: 0.02,
    lantern: 1.55,
    rim: 0.16,
    fill: 0.28,
    flicker: 0.05,
    ambient: 0.38,
  }),
  grade: { exposure: 1.02, saturation: 1.0, contrast: 0.23, bloom: 0.58, vignette: 0.32 },
  acting: (ctx) => {
    placeHero(ctx, 0.28, -1.26, 0.12);
    ctx.clock.setMinutes(47);
    const lift = smoothstep(clamp(ctx.t / 1.1));
    phoneToEar(ctx, lift);
    ctx.phone.setMode(lift > 0.6 ? 'answered' : 'outgoing');

    applyStance(
      ctx.rig,
      {
        weightShift: 0.12,
        lean: 0.06,
        twist: -0.10,
        headYaw: -0.04,
        headPitch: 0.04,
        tension: 0.8,
        breath: 1.7,
      },
      ctx.abs
    );

    // he asks from 1.4 s to 2.3 s, then the reply lands and he stops breathing
    const ask = smoothstep(clamp((ctx.t - 1.4) / 0.35)) * (1 - smoothstep(clamp((ctx.t - 2.4) / 0.4)));
    const heard = smoothstep(clamp((ctx.t - 2.55) / 0.9));
    const base = blendFace(FACES.afraid, FACES.speaking, ask);
    ctx.face = blendFace(base, FACES.terrified, heard * 0.95);
    ctx.face.jawOpen = 0.06 + ask * 0.16;
    ctx.face.mouthStretch = ask * 0.10;
    ctx.face.lidBase = 0.15;
    ctx.face.gazeX = 0.10;
    ctx.face.gazeY = 0.02;
    look(ctx, 1.2, 1.35, 0.2);
  },
  subtitle: [
    { text: '"Hello? Kaun?"', t0: 0.9, t1: 2.4, highlight: ['Kaun'] },
    { text: 'Doosri taraf se uski apni awaaz aayi.', t0: 2.6, t1: 4.95, highlight: ['apni', 'awaaz'] },
  ],
};
