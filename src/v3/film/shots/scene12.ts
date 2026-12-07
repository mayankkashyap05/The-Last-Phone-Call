import { Shot } from '../types';
import { v, placeHero, phoneToEar, look } from './kit';
import { FACES, blendFace } from '../../character/face';
import { applyStance, restArms } from '../acting';
import { clamp, smoothstep } from '../../core/anim';
import { ROOM } from '../../world/room';

/**
 * SCENE 12 — THE SAME WARNING (55.0 – 60.0 s)
 *
 * He speaks the warning in his own voice — the identical recording from scene
 * 02 — and the camera falls away from his face down to the desk, landing on
 * the exact composition that opens scene 01 so the film can loop without a
 * cut. No outro, no card, no credit.
 */
export const scene12: Shot = {
  id: 12,
  title: 'THE SAME WARNING',
  intent:
    'Close the loop. The last frame is the first frame: same lens, same phone, same 11:47.',
  camera: {
    pos: [
      [0, v(0.80, 1.58, -0.18)],
      [2.4, v(0.86, 1.30, -0.72)],
      [5, v(0.96, 1.16, -1.52)],
    ],
    target: [
      [0, v(0.30, 1.56, -1.26)],
      [2.4, v(0.46, 1.20, -1.62)],
      [5, v(0.60, 0.80, -2.16)],
    ],
    fov: [[0, 30], [2.4, 33], [5, 38]],
    focus: [[0, v(0.30, 1.58, -1.26)], [2.4, v(0.45, 1.10, -1.70)], [5, v(0.60, 0.78, -2.16)]],
    aperture: [[0, 0.9], [5, 1.15]],
  },
  lights: (t) => {
    const settle = smoothstep(clamp((t - 2.0) / 2.2));
    return {
      moon: 0.42 + settle * 0.10,
      overhead: 0.10 * (1 - settle) + 0.02,
      lantern: 1.5 * (1 - settle) + 0.12,
      rim: 0.20 * (1 - settle) + 0.12,
      fill: 0.26 * (1 - settle) + 0.10,
      flicker: 0.05 * (1 - settle),
      ambient: 0.42 - settle * 0.16,
    };
  },
  grade: { exposure: 1.02, saturation: 1.0, contrast: 0.22, bloom: 0.62, vignette: 0.3 },
  acting: (ctx) => {
    placeHero(ctx, 1.16, -1.02, -0.5);
    ctx.clock.setMinutes(47);
    ctx.phone.setMode('answered');

    const speak = smoothstep(clamp((ctx.t - 0.2) / 0.5)) * (1 - smoothstep(clamp((ctx.t - 3.4) / 0.9)));
    applyStance(
      ctx.rig,
      {
        weightShift: -0.06,
        lean: 0.02,
        twist: 0.06,
        headYaw: -0.06,
        headPitch: 0.03,
        tension: 0.6,
        breath: 1.5,
      },
      ctx.abs
    );

    // the handset is at his ear for the warning, then set back down as the
    // camera falls to the desk, so the last frame matches the first
    const lower = smoothstep(clamp((ctx.t - 2.6) / 1.9));
    restArms(ctx.rig, 1, ctx.abs);
    phoneToEar(ctx, 1 - lower);
    // the screen stays lit so the final frame can match the opening macro
    ctx.phone.setMode(lower > 0.35 ? 'incoming' : 'answered');
    if (lower < 0.5) look(ctx, 1.0, 1.35, 0.2);

    ctx.face = blendFace(FACES.possessed, FACES.terrified, smoothstep(clamp((ctx.t - 2.0) / 1.6)));
    ctx.face.jawOpen = 0.05 + speak * 0.13 + Math.max(0, Math.sin(ctx.abs * 6.6)) * 0.10 * speak;
    ctx.face.mouthStretch = 0.16;
    ctx.face.lidBase = 0.18;
    ctx.face.gazeX = 0.0;
    ctx.face.gazeY = 0.0;
    void ROOM;
  },
  /*
   * The narration here re-uses the scene-02 recording verbatim (same take, same
   * words) — the audio timeline is not re-cut. Only the burned-in cue differs.
   */
  subtitle: [
    {
      text: 'Main kal ka Aarav hoon. Kal isi waqt light band mat karna.',
      t0: 0.3,
      t1: 4.6,
      highlight: ['light', 'band', 'mat'],
    },
  ],
};
