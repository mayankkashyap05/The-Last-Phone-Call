import * as THREE from 'three';

/**
 * The entity — an independently animated humanoid shadow on the back wall.
 *
 * Implementation: the entity skeleton is posed in the room in 3D, then every
 * joint is projected from the lantern's position onto the wall plane. The
 * projected skeleton is drawn as a soft signed-distance silhouette in wall
 * space, so:
 *   • the shadow is always exactly on the wall (never floating in front of it),
 *   • its size and penumbra respond to the real lantern position,
 *   • the wrist-grab beat can align the entity's fingers with the *projected*
 *     silhouette of Aarav's wrist, computed with the same projection,
 *   • no volumetric simulation or cube shadow map is needed.
 */
const MAX_SEG = 26;

const vert = /* glsl */ `
varying vec2 vLocal;
void main() {
  vLocal = vec2(position.x, position.y);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const frag = /* glsl */ `
precision highp float;
varying vec2 vLocal;
uniform vec2 uSegA[${MAX_SEG}];   // segment start (wall-local metres)
uniform vec2 uSegB[${MAX_SEG}];
uniform float uSegR[${MAX_SEG}];  // half-thickness
uniform int uSegCount;
uniform vec2 uHead;               // head centre
uniform float uHeadR;
uniform float uStrength;
uniform float uSoft;
uniform float uNoise;
uniform float uTime;
uniform float uHeadTilt;

float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
float vnoise(vec2 p){
  vec2 i=floor(p), f=fract(p); vec2 u=f*f*(3.0-2.0*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),u.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),u.x), u.y);
}
float segDist(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-6), 0.0, 1.0);
  return length(pa - ba * h);
}

void main() {
  vec2 p = vLocal;
  float d = 1e5;
  for (int i = 0; i < ${MAX_SEG}; i++) {
    if (i >= uSegCount) break;
    float sd = segDist(p, uSegA[i], uSegB[i]) - uSegR[i];
    d = min(d, sd);
  }
  // head: ellipse, squashed and tilted
  vec2 hp = p - uHead;
  float ct = cos(uHeadTilt), st = sin(uHeadTilt);
  hp = mat2(ct, -st, st, ct) * hp;
  hp.y /= 1.16;
  d = min(d, length(hp) - uHeadR);

  // organic deformation of the silhouette edge (penumbra wobble)
  float n = vnoise(p * 9.0 + vec2(uTime * 0.25, -uTime * 0.18)) * 0.6
          + vnoise(p * 26.0 - vec2(uTime * 0.4, uTime * 0.3)) * 0.4;
  float edge = d + (n - 0.5) * uNoise;

  float soft = uSoft;
  float a = smoothstep(soft, -soft * 0.6, edge);
  // dense core, feathered penumbra
  a = pow(a, 1.35) * uStrength;
  a *= 0.94 + 0.06 * n;

  // multiply-blend: output = scene * (1 - a)
  gl_FragColor = vec4(vec3(1.0 - a), 1.0);
}
`;

export interface ShadowJoint {
  a: THREE.Vector3;
  b: THREE.Vector3;
  r: number;
}

export class ShadowEntity {
  mesh: THREE.Mesh;
  material: THREE.ShaderMaterial;
  head = { pos: new THREE.Vector3(), r: 0.118, tilt: 0 };
  segments: ShadowJoint[] = [];
  strength = 1;
  soft = 0.016;
  noiseAmt = 0.012;

  constructor(
    wallZ: number,
    private planeCenter: THREE.Vector3,
    private size: THREE.Vector2
  ) {
    const geo = new THREE.PlaneGeometry(size.x, size.y);
    this.material = new THREE.ShaderMaterial({
      vertexShader: vert,
      fragmentShader: frag,
      uniforms: {
        uSegA: { value: Array.from({ length: MAX_SEG }, () => new THREE.Vector2()) },
        uSegB: { value: Array.from({ length: MAX_SEG }, () => new THREE.Vector2()) },
        uSegR: { value: new Float32Array(MAX_SEG) },
        uSegCount: { value: 0 },
        uHead: { value: new THREE.Vector2() },
        uHeadR: { value: 0.12 },
        uStrength: { value: 1 },
        uSoft: { value: 0.016 },
        uNoise: { value: 0.012 },
        uTime: { value: 0 },
        uHeadTilt: { value: 0 },
      },
      transparent: true,
      depthWrite: false,
      depthTest: true,
      blending: THREE.CustomBlending,
      blendEquation: THREE.AddEquation,
      blendSrc: THREE.ZeroFactor,
      blendDst: THREE.SrcColorFactor,
      side: THREE.DoubleSide,
    });
    this.mesh = new THREE.Mesh(geo, this.material);
    this.mesh.position.set(planeCenter.x, planeCenter.y, wallZ + 0.004);
    this.mesh.renderOrder = 4;
    this.mesh.castShadow = false;
    this.mesh.receiveShadow = false;
  }

  /** Project a 3D point from the light position onto the wall plane. */
  static project(p: THREE.Vector3, light: THREE.Vector3, wallZ: number, out = new THREE.Vector2()) {
    const t = (wallZ - light.z) / (p.z - light.z || -1e-4);
    out.set(light.x + t * (p.x - light.x) - 0 , light.y + t * (p.y - light.y));
    return out;
  }

  setSkeleton(segments: ShadowJoint[], head: { pos: THREE.Vector3; r: number; tilt: number }, light: THREE.Vector3, wallZ: number, time: number) {
    const A = this.material.uniforms.uSegA.value as THREE.Vector2[];
    const B = this.material.uniforms.uSegB.value as THREE.Vector2[];
    const R = this.material.uniforms.uSegR.value as Float32Array;
    const n = Math.min(segments.length, MAX_SEG);
    for (let i = 0; i < n; i++) {
      const s = segments[i];
      ShadowEntity.project(s.a, light, wallZ, A[i]);
      ShadowEntity.project(s.b, light, wallZ, B[i]);
      A[i].x -= this.planeCenter.x; A[i].y -= this.planeCenter.y;
      B[i].x -= this.planeCenter.x; B[i].y -= this.planeCenter.y;
      // penumbra grows with distance from the wall projection scale
      const scale = (wallZ - light.z) / (s.a.z - light.z || -1e-4);
      R[i] = s.r * Math.max(1, Math.abs(scale)) * 0.92;
    }
    const hp = new THREE.Vector2();
    ShadowEntity.project(head.pos, light, wallZ, hp);
    this.material.uniforms.uSegCount.value = n;
    (this.material.uniforms.uHead.value as THREE.Vector2).set(hp.x - this.planeCenter.x, hp.y - this.planeCenter.y);
    this.material.uniforms.uHeadR.value = head.r * 1.5;
    this.material.uniforms.uHeadTilt.value = head.tilt;
    this.material.uniforms.uTime.value = time;
    this.material.uniforms.uStrength.value = this.strength;
    this.material.uniforms.uSoft.value = this.soft;
    this.material.uniforms.uNoise.value = this.noiseAmt;
    this.mesh.visible = this.strength > 0.001;
  }
}
