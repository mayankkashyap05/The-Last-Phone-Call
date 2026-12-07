import * as THREE from 'three';
import { Shot } from '../types';
import { ROOM } from '../../world/room';
import { v, placeHero, phoneOnDesk } from './kit';
import { clamp, smoothstep, track, bump } from '../../core/anim';
import { FACES } from '../../character/face';

/**
 * SCENE 01 — THE IMPOSSIBLE CALL (0.0 – 5.0 s)
 *
 * A low macro on the desk: the phone vibrates, the clock reads 11:47, the
 * screen drags a cold blue pool of light across the teak. The camera drifts
 * a few centimetres closer for the length of the shot — no crash zoom, no
 * snap cuts. Aarav is only a dark shoulder at the edge of frame.
 */
export const scene01: Shot = {
  id: 1,
  title: 'THE IMPOSSIBLE CALL',
  intent:
    'Establish the threat as an object: the phone itself. Macro detail, motivated screen light, clock legible, vibration readable at 5 FPS.',
  camera: {
    pos: [
      [0, v(0.96, 1.16, -1.52)],
      [5, v(1.06, 1.12, -1.66)],
    ],
    target: [
      [0, v(0.60, 0.80, -2.16)],
      [5, v(0.58, 0.80, -2.18)],
    ],
    fov: [[0, 38], [5, 36]],
    focus: [[0, v(0.60, 0.78, -2.16)], [5, v(0.60, 0.78, -2.16)]],
    aperture: [[0, 1.25], [5, 1.1]],
  },
  lights: (t) => ({
    moon: 0.85,
    overhead: 0.26 + 0.05 * Math.sin(t * 1.7),
    lantern: 0,
    rim: 0.22,
    fill: 0.55,
    flicker: 0,
    ambient: 0.25,
  }),
  grade: { exposure: 1.06, saturation: 1.02, contrast: 0.22, bloom: 0.42, vignette: 0.24 },
  acting: (ctx) => {
    placeHero(ctx, 1.16, -1.02, -0.5);
    ctx.face = { ...FACES.neutral };
    ctx.clock.setMinutes(47);
    ctx.phone.setMode('incoming');
    phoneOnDesk(ctx);
    // vibration: a hard buzz every 0.55 s, decaying, with a tiny yaw shuffle
    const cycle = (ctx.abs % 0.62) / 0.62;
    const buzz = cycle < 0.34 ? Math.sin(cycle * Math.PI * 12) * (1 - cycle) : 0;
    ctx.phone.group.position.x += buzz * 0.0022;
    ctx.phone.group.position.z += Math.sin(ctx.abs * 51) * 0.0008;
    ctx.phone.group.rotation.z += buzz * 0.008;
    ctx.phone.update(ctx.abs);
    if (!(ctx as any)._dbg) {
      (ctx as any)._dbg = true;
      const p = ctx.phone.group.getWorldPosition(new THREE.Vector3());
      console.log('PHONE ' + p.toArray().map((n: number) => n.toFixed(2)).join(',') + ' vis=' + ctx.phone.group.visible + ' scale=' + ctx.phone.group.scale.x.toFixed(3) + ' cam=' + ctx.camera.position.toArray().map((n) => n.toFixed(2)).join(','));
    }
  },
  subtitle: [
    {
      text: 'Raat 11:47 par Aarav ko apne hi number se call aaya.',
      t0: 0.5,
      t1: 4.9,
      highlight: ['11:47', 'apne', 'hi', 'number'],
    },
  ],
};
