import { Shot } from '../types';
import { v, placeHero, phoneToEar, look } from './kit';
import { FACES, blendFace } from '../../character/face';
import { clamp, smoothstep } from '../../core/anim';
import { applyStance } from '../acting';

/**
 * SCENE 03 — SOMEONE ELSE'S BREATH (10.0 – 15.0 s)
 *
 * The call keeps going. A slow push from a front three-quarter that ends on
 * the ear and jaw: we watch him listen. The performance is entirely in the
 * breath and the eyes — the mouth never moves.
 */
export const scene03: Shot = {
  id: 3,
  title: "SOMEONE ELSE'S BREATH",
  intent:
    "Turn the phone call into a physical presence: he is being listened to. Push in, hold, let the breath carry the tension.",
  camera: {
    pos: [
      [0, v(0.96, 1.58, 0.46)],
      [5, v(0.80, 1.56, 0.14)],
    ],
    target: [
      [0, v(0.34, 1.50, -1.26)],
      [5, v(0.30, 1.47, -1.26)],
    ],
    fov: [[0, 33], [5, 31]],
    focus: [[0, v(0.30, 1.52, -1.28)], [5, v(0.30, 1.53, -1.28)]],
    aperture: [[0, 0.7], [5, 0.9]],
  },
  lights: (t) => ({
    moon: 0.66,
    overhead: 0.14,
    lantern: 0,
    rim: 0.46,
    fill: 0.30,
    flicker: 0,
    ambient: 0.30,
  }),
  grade: { exposure: 1.04, saturation: 1.02, contrast: 0.21, bloom: 0.5, vignette: 0.28 },
  acting: (ctx) => {
    placeHero(ctx, 0.28, -1.26, 0.10);
    ctx.clock.setMinutes(47);
    phoneToEar(ctx, 1);
    ctx.phone.setMode('answered');

    const listen = smoothstep(clamp(ctx.t / 1.2));
    applyStance(
      ctx.rig,
      {
        weightShift: 0.22,
        lean: 0.05,
        twist: -0.10,
        headYaw: 0.16,
        headPitch: -0.03,
        headRoll: 0.03,
        tension: 0.35 + 0.45 * listen,
        breath: 1.35,
      },
      ctx.abs
    );

    // the listening beat: he leans a few millimetres toward the handset
    ctx.rig.rot('Neck', -0.04 * listen, 0.05 * listen, 0.02 * listen);

    const dawning = smoothstep(clamp((ctx.t - 1.6) / 2.6));
    ctx.face = blendFace(FACES.confused, FACES.afraid, dawning * 0.75);
    ctx.face.lidBase = 0.14 - dawning * 0.03;
    ctx.face.gazeX = 0.24;
    ctx.face.gazeY = -0.10;
    ctx.face.blink = 0.0;

    look(ctx, ctx.camera.position.x + 4.0, 1.45, ctx.camera.position.z + 1.0);
  },
  subtitle: [
    {
      text: 'Uski awaaz bilkul Aarav jaisi thi. Bas saans kisi aur ki thi.',
      t0: 0.25,
      t1: 4.95,
      highlight: ['saans', 'kisi', 'aur'],
    },
  ],
};
