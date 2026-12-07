/**
 * Deterministic animation toolkit.
 *
 * Every value in the film is a pure function of time (seconds), so the same
 * timestamp always produces the same scene state at any output frame rate.
 * The 5 FPS preview samples the 30 FPS master timeline (masterFrame = n * 6).
 */

export const MASTER_FPS = 30;
export const PREVIEW_FPS = 5;
export const DURATION_SECONDS = 60;
export const MASTER_FRAME_COUNT = 1800;
export const PREVIEW_FRAME_COUNT = 300;
export const SCENE_SECONDS = 5;
export const SCENE_COUNT = 12;
export const PREVIEW_STEP = MASTER_FPS / PREVIEW_FPS; // 6

export const previewToMaster = (n: number) => n * PREVIEW_STEP;
export const masterToSeconds = (f: number) => f / MASTER_FPS;
export const secondsToMaster = (t: number) => t * MASTER_FPS;
export const sceneOfTime = (t: number) => Math.min(SCENE_COUNT, Math.floor(t / SCENE_SECONDS) + 1);
export const localTime = (t: number) => t - (sceneOfTime(t) - 1) * SCENE_SECONDS;

export const clamp = (x: number, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const mix = lerp;
export const invLerp = (a: number, b: number, v: number) => clamp((v - a) / (b - a || 1e-6));
export const smoothstep = (t: number) => {
  const x = clamp(t);
  return x * x * (3 - 2 * x);
};
export const smootherstep = (t: number) => {
  const x = clamp(t);
  return x * x * x * (x * (x * 6 - 15) + 10);
};
export const easeInOut = (t: number) => smootherstep(t);
export const easeOut = (t: number) => 1 - Math.pow(1 - clamp(t), 3);
export const easeIn = (t: number) => Math.pow(clamp(t), 3);
export const easeOutExpo = (t: number) => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * clamp(t)));
export const bump = (t: number) => Math.sin(Math.PI * clamp(t)); // 0→1→0

/** Deterministic PRNG (mulberry32). */
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function noise1(x: number, seed = 0) {
  const i = Math.floor(x);
  const f = x - i;
  const h = (n: number) => {
    const s = Math.sin((n * 127.1 + seed * 311.7) * 43758.5453);
    return s - Math.floor(s);
  };
  const a = h(i);
  const b = h(i + 1);
  const u = f * f * (3 - 2 * f);
  return a + (b - a) * u;
}

export function fbm1(x: number, octaves = 4, seed = 0) {
  let v = 0;
  let amp = 0.5;
  let f = 1;
  for (let i = 0; i < octaves; i++) {
    v += amp * noise1(x * f, seed + i * 17);
    f *= 2.07;
    amp *= 0.5;
  }
  return v;
}

/** Piecewise eased scalar track: keys = [[time, value, easeIndex?], ...] */
export type Ease = 'linear' | 'smooth' | 'out' | 'in' | 'expo';
export type Key = [number, number, Ease?];
export function track(t: number, keys: Key[]): number {
  if (t <= keys[0][0]) return keys[0][1];
  const last = keys[keys.length - 1];
  if (t >= last[0]) return last[1];
  for (let i = 0; i < keys.length - 1; i++) {
    const [t0, v0] = keys[i];
    const [t1, v1, e = 'smooth'] = keys[i + 1];
    if (t >= t0 && t <= t1) {
      const u = (t - t0) / (t1 - t0 || 1e-6);
      const k = e === 'linear' ? u : e === 'out' ? easeOut(u) : e === 'in' ? easeIn(u) : e === 'expo' ? easeOutExpo(u) : smoothstep(u);
      return v0 + (v1 - v0) * k;
    }
  }
  return last[1];
}

export interface V3 { x: number; y: number; z: number }
export type V3Key = [number, V3, Ease?];
export function trackV3(t: number, keys: V3Key[], out: V3 = { x: 0, y: 0, z: 0 }): V3 {
  const ax = keys.map((k) => [k[0], k[1].x, k[2]] as Key);
  const ay = keys.map((k) => [k[0], k[1].y, k[2]] as Key);
  const az = keys.map((k) => [k[0], k[1].z, k[2]] as Key);
  out.x = track(t, ax);
  out.y = track(t, ay);
  out.z = track(t, az);
  return out;
}

/** Deterministic blinking from a hand-authored blink schedule (seconds). */
const BLINKS = [
  1.9, 3.55, 6.3, 8.65, 11.2, 13.05, 16.4, 18.3, 22.6, 27.4, 31.2, 33.6, 36.1,
  39.4, 42.2, 45.1, 47.3, 49.6, 52.4, 55.2, 57.9,
];
export function blinkAt(t: number, disabled = false): number {
  if (disabled) return 0;
  let v = 0;
  for (let i = 0; i < BLINKS.length; i++) {
    const d = t - BLINKS[i];
    const dur = i % 3 === 0 ? 0.17 : 0.13;
    if (d >= 0 && d <= dur) {
      const u = d / dur;
      v = Math.max(v, Math.sin(Math.PI * Math.pow(u, 0.75)));
    }
  }
  return clamp(v);
}

/** Breathing: chest/shoulder motion, ~4 s cycle with slow drift. */
export function breathAt(t: number, rate = 1) {
  const w = Math.sin(t * ((Math.PI * 2) / 4.2) * rate);
  const drift = fbm1(t * 0.18, 3, 7) - 0.5;
  return w * 0.6 + drift * 0.8;
}

/** Smooth 0..1 gate that eases in/out between t0..t1 (attack/release). */
export function gate(t: number, t0: number, t1: number, attack = 0.4, release = 0.4) {
  if (t < t0 - release || t > t1 + attack) return 0;
  if (t < t0) return smoothstep(1 - (t0 - t) / release);
  if (t > t1) return smoothstep(1 - (t - t1) / attack);
  return 1;
}

/** Punchy 0→1→0 impulse centred at tc. */
export function impulse(t: number, tc: number, width = 0.4) {
  const d = Math.abs(t - tc) / width;
  return d >= 1 ? 0 : Math.pow(Math.cos((d * Math.PI) / 2), 2);
}
