export const clamp = (v: number, min = 0, max = 1): number =>
  Math.max(min, Math.min(max, v));

export const lerp = (a: number, b: number, t: number): number =>
  a + (b - a) * t;

export const lerp3 = (
  a: [number, number, number],
  b: [number, number, number],
  t: number
): [number, number, number] => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
];

export const smoothstep = (edge0: number, edge1: number, x: number): number => {
  const t = clamp((x - edge0) / (edge1 - edge0 || 1e-6), 0, 1);
  return t * t * (3 - 2 * t);
};

export const smootherstep = (edge0: number, edge1: number, x: number): number => {
  const t = clamp((x - edge0) / (edge1 - edge0 || 1e-6), 0, 1);
  return t * t * t * (t * (t * 6 - 15) + 10);
};

export const easeOutCubic = (t: number): number => {
  const c = clamp(t);
  return 1 - Math.pow(1 - c, 3);
};

export const easeInOutCubic = (t: number): number => {
  const c = clamp(t);
  return c < 0.5 ? 4 * c * c * c : 1 - Math.pow(-2 * c + 2, 3) / 2;
};

export const easeInCubic = (t: number): number => {
  const c = clamp(t);
  return c * c * c;
};

export const easeOutBack = (t: number, s = 1.15): number => {
  const c = clamp(t) - 1;
  return 1 + c * c * ((s + 1) * c + s);
};

/** Deterministic pseudo-noise for organic hand tremor, light flicker, and micro-motion. */
export const hash1 = (n: number): number => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
};

export const fbm1D = (t: number, seed = 0): number => {
  return (
    0.52 * Math.sin(t * 1.7 + seed) +
    0.28 * Math.sin(t * 3.9 + seed * 1.7 + 1.3) +
    0.14 * Math.sin(t * 8.3 + seed * 2.9 + 2.7) +
    0.06 * Math.sin(t * 17.1 + seed * 4.1 + 0.5)
  );
};

/** Phone vibration burst curve synced to audio (0.08, 1.58, 3.08s and loop tail 59.68s). */
export const getPhoneVibrationIntensity = (globalSec: number): number => {
  const bursts: Array<[number, number]> = [
    [0.08, 0.76],
    [1.58, 2.26],
    [3.08, 3.76],
    [59.68, 60.05],
  ];
  for (const [t0, t1] of bursts) {
    if (globalSec >= t0 && globalSec <= t1) {
      const a = clamp((globalSec - t0) / 0.04);
      const r = clamp((t1 - globalSec) / 0.05);
      return a * r;
    }
  }
  return 0;
};

/** Ceiling light flicker curve in Scene 04 (15.0s - 20.0s), synced to audio buzz! */
export const getCeilingFlickerS04 = (localSec: number): number => {
  // Power completely cuts off at 4.45s (19.45s global)
  if (localSec >= 4.45) return 0;
  const g = 15.0 + localSec;
  const dips: Array<[number, number, number]> = [
    [15.40, 15.65, 0.25],
    [16.10, 16.48, 0.12],
    [16.90, 17.05, 0.05],
    [17.55, 18.05, 0.15],
    [18.30, 18.45, 0.0],
    [18.85, 19.35, 0.08],
  ];
  let level = 0.92;
  for (const [t0, t1, lo] of dips) {
    if (g >= t0 && g <= t1) {
      const rapid = 0.5 + 0.5 * Math.sin(g * 95.0);
      level = lerp(lo, 0.72, rapid * 0.55);
    }
  }
  if (localSec > 4.35 && localSec < 4.45) {
    // Final bright dying flash before blackout!
    level = 1.25;
  }
  return level;
};
