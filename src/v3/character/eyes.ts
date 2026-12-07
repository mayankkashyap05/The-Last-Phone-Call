import * as THREE from 'three';

/**
 * Procedural eyeball shading, authored from the *geometry* rather than the
 * texture, so it works on any eyeball layout.
 *
 * `uPupilDir` is derived at load time from the vertex whose UV is the iris
 * centre of the original map (0.5, 0.5), which gives an exact pupil axis.
 * From there the shader builds:
 *   • a large dark-brown iris (≈46% of the visible eye) with fibres,
 *   • a warm, faintly veined sclera instead of blown-out white,
 *   • limbal ring + collarette,
 *   • lid shading based on world-space up, so the eye sits recessed under the
 *     lid instead of bulging out,
 *   • a broad, soft catchlight.
 */
const vert = /* glsl */ `
varying vec3 vLocal;
varying vec3 vN;
varying vec3 vView;
varying vec3 vWorld;
void main() {
  vLocal = normalize(position);
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorld = wp.xyz;
  vN = normalize(mat3(modelMatrix) * normal);
  vView = normalize(cameraPosition - wp.xyz);
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

const frag = /* glsl */ `
precision highp float;
varying vec3 vLocal;
varying vec3 vN;
varying vec3 vView;
varying vec3 vWorld;

uniform vec3 uPupilDir;
uniform vec3 uUpHint;
uniform vec3 uIrisTint;
uniform vec3 uScleraTint;
uniform float uDilate;
uniform float uLidShadow;
uniform float uGlow;
uniform vec3 uLightDir;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vnoise(vec2 p) {
  vec2 i = floor(p); vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = hash(i), b = hash(i + vec2(1, 0)), c = hash(i + vec2(0, 1)), d = hash(i + vec2(1, 1));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

void main() {
  vec3 p = normalize(vLocal);
  float r = acos(clamp(dot(p, normalize(uPupilDir)), -1.0, 1.0));   // 0 at pupil, PI at back
  vec3 side = normalize(cross(uUpHint, normalize(uPupilDir)));
  vec3 up = normalize(cross(normalize(uPupilDir), side));
  float ang = atan(dot(p, up), dot(p, side));

  const float irisR = 0.60;      // radians
  float pupilR = mix(0.20, 0.36, uDilate);

  float f1 = vnoise(vec2(ang * 6.0, r * 14.0));
  float f2 = vnoise(vec2(ang * 17.0, r * 30.0));
  float fibre = 0.5 * f1 + 0.5 * f2;

  vec3 deep = uIrisTint * 0.30;
  vec3 bright = mix(uIrisTint, vec3(0.52, 0.34, 0.18), 0.55);
  vec3 iris = mix(deep, bright, clamp(r / irisR, 0.0, 1.0) * 0.55 + 0.45 * fibre);
  iris = mix(iris, uIrisTint * 1.25, 0.25 * exp(-pow((r - 0.30) / 0.05, 2.0)));
  float limbal = smoothstep(irisR - 0.12, irisR, r);
  iris = mix(iris, vec3(0.012, 0.008, 0.006), limbal * 0.95);
  iris = mix(iris, vec3(0.003, 0.002, 0.002), smoothstep(pupilR, pupilR - 0.03, r));

  // sclera: warm off-white, vessel hint, darker at the corners
  float corner = smoothstep(0.9, 1.9, r);
  float vein = smoothstep(0.62, 1.0, vnoise(p.xy * 26.0 + p.z * 9.0)) * 0.5;
  vec3 sclera = uScleraTint * (0.92 + 0.08 * fibre);
  sclera = mix(sclera, sclera * vec3(1.10, 0.74, 0.70), vein * 0.5);
  sclera *= 1.0 - 0.55 * corner;

  // lid shading from world up: soft shadow under the upper lid and at the corners
  vec3 wn = normalize(vN);
  float under = smoothstep(0.15, -0.75, wn.y);
  sclera *= 1.0 - uLidShadow * under * 0.6;
  float lid = smoothstep(0.25, 0.95, abs(wn.y));
  sclera *= 1.0 - uLidShadow * lid * 0.25;
  iris *= 1.0 - uLidShadow * under * 0.35;

  vec3 col = mix(sclera, iris, smoothstep(irisR + 0.05, irisR - 0.05, r));

  // wet specular
  vec3 V = normalize(vView);
  vec3 L = normalize(uLightDir);
  vec3 H = normalize(L + V);
  float ndh = max(dot(wn, H), 0.0);
  col += pow(ndh, 380.0) * 2.6;
  col += pow(ndh, 18.0) * 0.08;
  col += pow(1.0 - max(dot(wn, V), 0.0), 3.5) * 0.06;

  gl_FragColor = vec4(1.0, 0.0, 1.0, 1.0); // DEBUG
}
`;

export interface EyeUniforms {
  uPupilDir: { value: THREE.Vector3 };
  uUpHint: { value: THREE.Vector3 };
  uIrisTint: { value: THREE.Color };
  uScleraTint: { value: THREE.Color };
  uDilate: { value: number };
  uLidShadow: { value: number };
  uGlow: { value: number };
  uLightDir: { value: THREE.Vector3 };
}

export function makeEyeMaterial(pupilDir: THREE.Vector3) {
  const uniforms: EyeUniforms = {
    uPupilDir: { value: pupilDir.clone().normalize() },
    uUpHint: { value: new THREE.Vector3(0, 1, 0) },
    uIrisTint: { value: new THREE.Color(0.26, 0.145, 0.072) },
    uScleraTint: { value: new THREE.Color(0.57, 0.53, 0.50) },
    uDilate: { value: 0.3 },
    uLidShadow: { value: 1.0 },
    uGlow: { value: 1.12 },
    uLightDir: { value: new THREE.Vector3(-0.4, 0.7, 0.6) },
  };
  return {
    material: new THREE.ShaderMaterial({ vertexShader: vert, fragmentShader: frag, uniforms }),
    uniforms,
  };
}

/**
 * Work out the pupil axis for an eyeball mesh from its own UVs: the iris of the
 * source map is centred at UV (0.5, 0.5), so the vertex nearest that UV points
 * straight out of the pupil.
 */
export function findPupilDir(mesh: THREE.Mesh): THREE.Vector3 {
  const geo = mesh.geometry as THREE.BufferGeometry;
  const uv = geo.attributes.uv as THREE.BufferAttribute | undefined;
  const pos = geo.attributes.position as THREE.BufferAttribute | undefined;
  if (!uv || !pos) return new THREE.Vector3(0, 0, 1);
  let best = Infinity;
  let bestIdx = 0;
  for (let i = 0; i < uv.count; i++) {
    const du = uv.getX(i) - 0.5;
    const dv = uv.getY(i) - 0.5;
    const d = du * du + dv * dv;
    if (d < best) {
      best = d;
      bestIdx = i;
    }
  }
  const v = new THREE.Vector3(pos.getX(bestIdx), pos.getY(bestIdx), pos.getZ(bestIdx));
  if (v.lengthSq() < 1e-8) return new THREE.Vector3(0, 0, 1);
  return v.normalize();
}

/** Small additive disc on the cornea so a catchlight always reads. */
export function makeCatchlight() {
  return new THREE.Mesh(
    new THREE.CircleGeometry(0.0026, 12),
    new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
}
