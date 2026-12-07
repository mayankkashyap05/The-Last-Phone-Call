import * as THREE from 'three';
import { clamp, lerp, smoothstep } from '../core/anim';

/**
 * Facial performance.
 *
 * Six calibrated expression presets. Amplitudes were deliberately kept well
 * below the raw morph limits: the stock avatar's jaw/mouth morphs distort
 * grotesquely above ~0.55, and `eyeWide` above ~0.35 exposes sclera that
 * triggers the uncanny response. Emotional transitions are always eased, so
 * the face *moves* rather than snapping between poses.
 */
export interface FaceState {
  // lids / gaze
  blink: number;
  lidBase: number;       // permanent soft lid droop (kills the bug-eyed look)
  eyeWide: number;
  eyeSquint: number;
  upperLid: number;
  gazeX: number;         // -1 .. 1 (character's left positive)
  gazeY: number;         // -1 down .. 1 up
  // brows
  browInnerUp: number;
  browOuterUp: number;
  browDown: number;
  // mouth / jaw
  jawOpen: number;
  mouthSmile: number;
  mouthFrown: number;
  mouthPress: number;
  mouthStretch: number;
  mouthShrug: number;
  mouthPucker: number;
  visemeAA: number;
  visemeO: number;
  visemeE: number;
  visemeSS: number;
  // extras
  noseSneer: number;
  cheekSquint: number;
  tense: number;
}

export const emptyFace = (): FaceState => ({
  blink: 0, lidBase: 0.10, eyeWide: 0, eyeSquint: 0, upperLid: 0,
  gazeX: 0, gazeY: 0,
  browInnerUp: 0, browOuterUp: 0, browDown: 0,
  jawOpen: 0, mouthSmile: 0, mouthFrown: 0, mouthPress: 0, mouthStretch: 0,
  mouthShrug: 0, mouthPucker: 0, visemeAA: 0, visemeO: 0, visemeE: 0, visemeSS: 0,
  noseSneer: 0, cheekSquint: 0, tense: 0,
});

const N = (partial: Partial<FaceState>): FaceState => ({ ...emptyFace(), ...partial });

/** Calibrated presets — the acting library used by every shot. */
export const FACES = {
  neutral: N({}),
  breathe: N({ lidBase: 0.12 }),
  confused: N({
    browInnerUp: 0.62, browOuterUp: 0.34, browDown: 0.10,
    eyeSquint: 0.16, gazeX: -0.30, gazeY: 0.08,
    mouthPress: 0.24, mouthShrug: 0.24, cheekSquint: 0.12, lidBase: 0.14, tense: 0.2,
  }),
  concerned: N({
    browInnerUp: 0.80, browOuterUp: 0.30, browDown: 0.34, eyeSquint: 0.24,
    mouthFrown: 0.44, mouthPress: 0.42, cheekSquint: 0.18, lidBase: 0.16, tense: 0.42,
  }),
  afraid: N({
    browInnerUp: 1.0, browOuterUp: 0.34, eyeWide: 0.40, eyeSquint: 0.06,
    mouthPress: 0.32, mouthStretch: 0.34, jawOpen: 0.14, cheekSquint: 0.10,
    lidBase: 0.04, tense: 0.62,
  }),
  terrified: N({
    browInnerUp: 1.0, browOuterUp: 0.46, eyeWide: 0.55, eyeSquint: 0.02,
    mouthStretch: 0.52, mouthPress: 0.26, jawOpen: 0.22, noseSneer: 0.2,
    lidBase: 0.0, tense: 0.9,
  }),
  possessed: N({
    // calm mouth, frightened eyes: the whole point of the possession beat
    browInnerUp: 0.72, browOuterUp: 0.2, eyeWide: 0.46, eyeSquint: 0.0,
    mouthSmile: 0.30, mouthPress: 0.0, jawOpen: 0.05, cheekSquint: 0.12,
    lidBase: 0.0, tense: 0.6,
  }),
  relief: N({ browInnerUp: 0.2, eyeSquint: 0.3, mouthSmile: 0.16, lidBase: 0.2 }),
  speaking: N({ jawOpen: 0.2, mouthPress: 0.05, browInnerUp: 0.18, lidBase: 0.1 }),
} as const;

export type FaceName = keyof typeof FACES;

export function blendFace(a: FaceState, b: FaceState, t: number): FaceState {
  const out = emptyFace();
  for (const k of Object.keys(out) as (keyof FaceState)[]) out[k] = lerp(a[k], b[k], t);
  return out;
}

/** Micro-expression layer: tiny, deterministic, always alive. */
export function microFace(base: FaceState, t: number, tension = 0.5): FaceState {
  const out = { ...base };
  const tremor = Math.sin(t * 21.3) * 0.5 + Math.sin(t * 13.1 + 1.3) * 0.5;
  out.browInnerUp = clamp(out.browInnerUp + tremor * 0.02 * tension);
  out.eyeSquint = clamp(out.eyeSquint + Math.sin(t * 7.7) * 0.012 * (0.4 + tension));
  out.mouthPress = clamp(out.mouthPress + Math.sin(t * 5.3 + 2) * 0.02 * tension);
  out.lidBase = clamp(out.lidBase + Math.sin(t * 3.1) * 0.008);
  return out;
}

/** Apply a face to a set of morph-target meshes (only names that exist). */
export function applyFace(morphMeshes: THREE.Mesh[], f: FaceState) {
  const blink = clamp(f.blink + f.lidBase);
  const wide = clamp(f.eyeWide * (1 - blink) * 1.0);
  const weights: Record<string, number> = {
    eyeBlinkLeft: clamp(blink),
    eyeBlinkRight: clamp(blink),
    eyeWideLeft: clamp(wide),
    eyeWideRight: clamp(wide),
    eyeSquintLeft: clamp(f.eyeSquint),
    eyeSquintRight: clamp(f.eyeSquint),

    // gaze (eyeball morphs are a secondary assist to the eye-bone rotation)
    eyeLookOutLeft: clamp(f.gazeX * 0.9),
    eyeLookInRight: clamp(f.gazeX * 0.9),
    eyeLookInLeft: clamp(-f.gazeX * 0.9),
    eyeLookOutRight: clamp(-f.gazeX * 0.9),
    eyeLookUpLeft: clamp(f.gazeY * 0.85),
    eyeLookUpRight: clamp(f.gazeY * 0.85),
    eyeLookDownLeft: clamp(-f.gazeY * 0.85),
    eyeLookDownRight: clamp(-f.gazeY * 0.85),

    browInnerUp: clamp(f.browInnerUp),
    browOuterUpLeft: clamp(f.browOuterUp),
    browOuterUpRight: clamp(f.browOuterUp),
    browDownLeft: clamp(f.browDown),
    browDownRight: clamp(f.browDown),

    cheekSquintLeft: clamp(f.cheekSquint),
    cheekSquintRight: clamp(f.cheekSquint),
    noseSneerLeft: clamp(f.noseSneer * 0.5),
    noseSneerRight: clamp(f.noseSneer * 0.5),

    mouthSmileLeft: clamp(f.mouthSmile),
    mouthSmileRight: clamp(f.mouthSmile),
    mouthDimpleLeft: clamp(f.mouthSmile * 0.35),
    mouthDimpleRight: clamp(f.mouthSmile * 0.35),
    mouthFrownLeft: clamp(f.mouthFrown),
    mouthFrownRight: clamp(f.mouthFrown),
    mouthStretchLeft: clamp(f.mouthStretch * 0.8),
    mouthStretchRight: clamp(f.mouthStretch * 0.8),
    mouthPressLeft: clamp(f.mouthPress),
    mouthPressRight: clamp(f.mouthPress),
    mouthShrugUpper: clamp(f.mouthShrug),
    mouthPucker: clamp(f.mouthPucker),

    jawOpen: clamp(f.jawOpen),
    viseme_aa: clamp(f.visemeAA),
    viseme_O: clamp(f.visemeO),
    viseme_E: clamp(f.visemeE),
    viseme_SS: clamp(f.visemeSS),
    mouthFunnel: clamp(f.visemeO * 0.45),
  };
  for (const mesh of morphMeshes) {
    const dict = mesh.morphTargetDictionary;
    const inf = mesh.morphTargetInfluences;
    if (!dict || !inf) continue;
    inf.fill(0);
    for (const name in dict) {
      const w = weights[name];
      if (w !== undefined) inf[dict[name]] = Math.max(inf[dict[name]], w);
    }
  }
}

/** Viseme → jaw/mouth weights, from authored lip-sync data. */
export function visemeFace(base: FaceState, v: { aa?: number; o?: number; e?: number; ss?: number; jaw?: number }): FaceState {
  const out = { ...base };
  out.visemeAA = lerp(out.visemeAA, v.aa ?? 0, 0.9);
  out.visemeO = lerp(out.visemeO, v.o ?? 0, 0.9);
  out.visemeE = lerp(out.visemeE, v.e ?? 0, 0.9);
  out.visemeSS = lerp(out.visemeSS, v.ss ?? 0, 0.9);
  out.jawOpen = clamp(out.jawOpen * 0.55 + (v.jaw ?? 0) * 0.45);
  return out;
}
