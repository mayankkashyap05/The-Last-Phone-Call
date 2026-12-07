import { Shot } from '../types';
import { v, placeHero, phoneToEar, look } from './kit';
import { FACES, blendFace } from '../../character/face';
import { applyStance } from '../acting';
import { clamp, smoothstep } from '../../core/anim';

/**
 * SCENE 11 — NOT HIS MOUTH (50.0 – 55.0 s)
 *
 * Tight. He is trying to scream and nothing comes out; his lips are moving on
 * their own, shaping a sentence he is not speaking. The tension is in the jaw
 * and the eyes, not in a wide-open cartoon mouth.
 */
export const scene11: Shot = {
  id: 11,
  title: 'NOT HIS MOUTH',
  intent:
    'The possession beat, played tiny: micro-tremor, fixed pupils, and a mouth that is being driven from somewhere else.',
  camera: {
    pos: [
      [0, v(0.60, 1.62, -0.66)],
      [5, v(0.56, 1.61, -0.74)],
    ],
    target: [
      [0, v(0.30, 1.56, -1.26)],
      [5, v(0.30, 1.55, -1.26)],
    ],
    fov: [[0, 27], [5, 26]],
    focus: [[0, v(0.30, 1.60, -1.26)], [5, v(0.30, 1.60, -1.26)]],
    aperture: [[0, 0.8], [5, 0.95]],
  },
  lights: () => ({
    moon: 0.08,
    overhead: 0.02,
    lantern: 1.5,
    rim: 0.18,
    fill: 0.24,
    flicker: 0.06,
    ambient: 0.34,
  }),
  grade: { exposure: 1.0, saturation: 0.94, contrast: 0.26, bloom: 0.6, vignette: 0.38 },
  acting: (ctx) => {
    placeHero(ctx, 0.28, -1.26, 0.10);
    ctx.clock.setMinutes(47);
    phoneToEar(ctx, 1);
    ctx.phone.setMode('answered');

    applyStance(
      ctx.rig,
      {
        weightShift: 0.02,
        lean: -0.04,
        twist: -0.06,
        headYaw: 0.02,
        headPitch: 0.06,
        headRoll: 0.04,
        tension: 1.0,
        breath: 2.0,
      },
      ctx.abs
    );
    // a fine tremor that runs through the whole frame
    const tremor = Math.sin(ctx.abs * 17.3) * 0.004 + Math.sin(ctx.abs * 29.1) * 0.002;
    ctx.rig.rot('Head', tremor, tremor * 0.6, tremor * 0.8);

    const taken = smoothstep(clamp((ctx.t - 0.3) / 1.1));
    ctx.face = blendFace(FACES.terrified, FACES.possessed, taken);
    // the mouth is driven: jaw opens in word-shapes, not in a scream
    const words = Math.max(0, Math.sin((ctx.abs - 50.4) * 7.4)) * 0.30 + 0.05;
    ctx.face.jawOpen = words * taken + 0.04;
    ctx.face.mouthStretch = 0.22 * taken;
    ctx.face.mouthPress = 0.25 * (1 - taken);
    ctx.face.lidBase = 0.19;
    ctx.face.eyeWide = 0.85;
    ctx.face.gazeX = 0.0;
    ctx.face.gazeY = 0.0;
    ctx.face.blink = 0;
    look(ctx, ctx.camera.position.x, 1.55, ctx.camera.position.z + 1.0);
  },
  subtitle: [
    {
      text: 'Aarav chillana chahta tha, par uske hoth khud bolne lage.',
      t0: 0.5,
      t1: 4.95,
      highlight: ['hoth', 'khud'],
    },
  ],
};
