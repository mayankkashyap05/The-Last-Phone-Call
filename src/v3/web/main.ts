import * as THREE from 'three';
import { Film, ENGINE_VERSIONS, bindCanvasSize } from '../film/film';

/**
 * Browser entry point used by the offline renderer (tools/render.mjs).
 * Exposes a tiny deterministic API on window.__film:
 *   ready          – scene built, textures and GLB loaded
 *   renderFrame(m) – pose the scene at master frame m, draw, return PNG data URL
 */
const params = new URLSearchParams(location.search);
const ss = Number(params.get('ss') ?? '1') || 1;

const canvas = document.getElementById('stage') as HTMLCanvasElement;
const W = canvas.width;
const H = canvas.height;
bindCanvasSize(() => W, () => H);

const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: false,
  alpha: false,
  preserveDrawingBuffer: true,
  powerPreference: 'high-performance',
  stencil: false,
});
renderer.setPixelRatio(1);
renderer.setSize(W, H, false);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
renderer.toneMapping = THREE.NoToneMapping;
renderer.info.autoReset = false;

const t0 = performance.now();
const film = new Film(renderer, W, H, ss);
const labMode = params.get('lab');
if (labMode) {
  film.lab = { mode: labMode, expr: params.get('expr') ?? 'neutral', angle: params.get('angle') ?? 'threequarter' };
}

const boot = (async () => {
  await film.build();
  const buildMs = performance.now() - t0;
  (window as any).__film = {
    ready: true,
    versions: { ...ENGINE_VERSIONS, buildMs: Math.round(buildMs) },
    size: { width: W, height: H, ss },
    renderFrame(masterFrame: number) {
      renderer.info.reset();
      film.update(masterFrame);
      return canvas.toDataURL('image/png');
    },
    renderStats() {
      return {
        calls: renderer.info.render.calls,
        triangles: renderer.info.render.triangles,
        programs: renderer.info.programs?.length ?? 0,
        textures: renderer.info.memory.textures,
      };
    },
  };
})();
(window as any).__boot = boot;
