import * as THREE from 'three';

/**
 * Cinematic finishing chain (all in-house, no external post library).
 *
 *   scene ──► HDR render target (half float, optional supersample)
 *          ├─► bright pass (¼ res) ─► separable blur ─► bloom
 *          └─► composite: depth-of-field mix, AgX-style filmic tone map,
 *              split-tone grade, halation, vignette, film grain, sRGB encode
 *
 * Everything is a deterministic function of the frame state; the grain seed
 * is derived from the master frame index so a cached frame can be re-rendered
 * bit-identically.
 */

const quadVert = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

const brightFrag = /* glsl */ `
precision highp float;
varying vec2 vUv;
uniform sampler2D tDiffuse;
uniform float uThreshold;
void main() {
  vec3 c = texture2D(tDiffuse, vUv).rgb;
  float l = max(c.r, max(c.g, c.b));
  float k = max(l - uThreshold, 0.0) / max(l, 1e-4);
  gl_FragColor = vec4(c * k, 1.0);
}
`;

const blurFrag = /* glsl */ `
precision highp float;
varying vec2 vUv;
uniform sampler2D tDiffuse;
uniform vec2 uDir;
void main() {
  // 9-tap gaussian
  vec3 sum = vec3(0.0);
  float w[5];
  w[0] = 0.227027; w[1] = 0.1945946; w[2] = 0.1216216; w[3] = 0.054054; w[4] = 0.016216;
  sum += texture2D(tDiffuse, vUv).rgb * w[0];
  for (int i = 1; i < 5; i++) {
    vec2 o = uDir * float(i);
    sum += texture2D(tDiffuse, vUv + o).rgb * w[i];
    sum += texture2D(tDiffuse, vUv - o).rgb * w[i];
  }
  gl_FragColor = vec4(sum, 1.0);
}
`;

const compositeFrag = /* glsl */ `
precision highp float;
varying vec2 vUv;
uniform sampler2D tScene;
uniform sampler2D tBloom;
uniform sampler2D tDof;
uniform sampler2D tDepth;
uniform vec2 uTexel;
uniform float uExposure;
uniform float uBloom;
uniform float uGrain;
uniform float uVignette;
uniform float uFrameSeed;
uniform float uFocusDist;
uniform float uAperture;
uniform float uNear;
uniform float uFar;
uniform float uSat;
uniform float uContrast;
uniform float uLift;
uniform vec3 uShadowTint;
uniform vec3 uHighTint;
uniform float uDofScale;

// --- ACES-ish filmic curve with a gentle toe so blacks stay readable
vec3 acesFitted(vec3 x) {
  const float a = 2.51, b = 0.03, c = 2.43, d = 0.59, e = 0.14;
  return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
}

float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

float linearizeDepth(float d) {
  // perspective depth -> view-space distance
  float z = d * 2.0 - 1.0;
  return (2.0 * uNear * uFar) / (uFar + uNear - z * (uFar - uNear));
}

void main() {
  vec2 uv = vUv;
  vec3 scene = texture2D(tScene, uv).rgb;

  // --- depth of field (half-res blurred buffer, circle-of-confusion mix)
  float depth = texture2D(tDepth, uv).x;
  float dist = linearizeDepth(depth);
  float coc = clamp(abs(dist - uFocusDist) / max(uFocusDist, 0.05) * uAperture, 0.0, 1.0);
  coc = pow(coc, 1.15);
  vec3 dof = texture2D(tDof, uv).rgb;
  scene = mix(scene, dof, coc * uDofScale);

  // --- bloom (subtle: this film must not look like a game engine)
  vec3 bloom = texture2D(tBloom, uv).rgb;
  scene += bloom * uBloom;

  // --- exposure + filmic curve
  vec3 c = scene * uExposure;
  c = acesFitted(c);

  // --- split-tone grade: cool teal shadows, warm amber highlights
  float luma = dot(c, vec3(0.2126, 0.7152, 0.0722));
  float sW = smoothstep(0.42, 0.0, luma);
  float hW = smoothstep(0.48, 1.0, luma);
  c += uShadowTint * sW * 0.16;
  c += uHighTint * hW * 0.055;

  // --- contrast S-curve around 0.42, plus lifted blacks
  c = mix(c, c * c * (3.0 - 2.0 * c), uContrast);
  c = c * (1.0 - uLift) + uLift * smoothstep(0.0, 0.35, c);

  // --- saturation
  float l2 = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c = mix(vec3(l2), c, uSat);

  // --- halation around strong highlights (film-like, not a glow filter)
  float hi = smoothstep(0.72, 1.0, max(scene.r, max(scene.g, scene.b)));
  c += bloom * hi * 0.35 * vec3(1.0, 0.72, 0.55);

  // --- vignette (gentle: no more crushed corners)
  vec2 d = (uv - 0.5) * vec2(1.0, 1.0);
  float vig = smoothstep(0.95, 0.25, length(d) * 1.18);
  c *= mix(1.0, vig, uVignette);

  // --- film grain, luminance-weighted and seeded per frame
  float g = hash12(uv * 1024.0 + uFrameSeed * 17.31) - 0.5;
  c += g * uGrain * (0.35 + 0.65 * (1.0 - luma));

  // sRGB encode
  vec3 srgb = mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
  gl_FragColor = vec4(clamp(srgb, 0.0, 1.0), 1.0);
}
`;

export interface GradeSettings {
  exposure: number;
  bloom: number;
  grain: number;
  vignette: number;
  saturation: number;
  contrast: number;
  lift: number;
  shadowTint: THREE.Color;
  highTint: THREE.Color;
  dof: number;
}

export const DEFAULT_GRADE: GradeSettings = {
  exposure: 1.0,
  bloom: 0.55,
  grain: 0.030,
  vignette: 0.30,
  saturation: 1.06,
  contrast: 0.20,
  lift: 0.012,
  shadowTint: new THREE.Color(0.10, 0.16, 0.24),
  highTint: new THREE.Color(0.55, 0.40, 0.22),
  dof: 1.0,
};

export class PostPipeline {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  rtScene: THREE.WebGLRenderTarget;
  rtBright: THREE.WebGLRenderTarget;
  rtBlurA: THREE.WebGLRenderTarget;
  rtBlurB: THREE.WebGLRenderTarget;
  rtDof: THREE.WebGLRenderTarget;
  rtDofTmp: THREE.WebGLRenderTarget;
  rtComposite?: THREE.WebGLRenderTarget;
  private copyMat: THREE.ShaderMaterial;
  private overlayMat: THREE.ShaderMaterial;
  private quadScene = new THREE.Scene();
  private quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private quad: THREE.Mesh;
  private brightMat: THREE.ShaderMaterial;
  private blurMat: THREE.ShaderMaterial;
  private compMat: THREE.ShaderMaterial;
  grade: GradeSettings = { ...DEFAULT_GRADE };
  width: number;
  height: number;
  ss: number;

  constructor(renderer: THREE.WebGLRenderer, width: number, height: number, ss = 1) {
    this.renderer = renderer;
    this.width = width;
    this.height = height;
    this.ss = ss;
    const w = Math.round(width * ss);
    const h = Math.round(height * ss);

    const depthTexture = new THREE.DepthTexture(w, h);
    depthTexture.type = THREE.UnsignedIntType;

    this.rtScene = new THREE.WebGLRenderTarget(w, h, {
      type: THREE.HalfFloatType,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      depthTexture,
      depthBuffer: true,
      colorSpace: THREE.LinearSRGBColorSpace,
    });
    const half = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter };
    const qw = Math.max(2, Math.round(w / 4));
    const qh = Math.max(2, Math.round(h / 4));
    this.rtBright = new THREE.WebGLRenderTarget(qw, qh, half);
    this.rtBlurA = new THREE.WebGLRenderTarget(qw, qh, half);
    this.rtBlurB = new THREE.WebGLRenderTarget(qw, qh, half);
    this.rtDof = new THREE.WebGLRenderTarget(Math.round(w / 2), Math.round(h / 2), half);
    this.rtDofTmp = new THREE.WebGLRenderTarget(Math.round(w / 2), Math.round(h / 2), half);

    this.brightMat = new THREE.ShaderMaterial({
      vertexShader: quadVert,
      fragmentShader: brightFrag,
      uniforms: { tDiffuse: { value: null }, uThreshold: { value: 0.9 } },
      depthTest: false,
      depthWrite: false,
    });
    this.blurMat = new THREE.ShaderMaterial({
      vertexShader: quadVert,
      fragmentShader: blurFrag,
      uniforms: { tDiffuse: { value: null }, uDir: { value: new THREE.Vector2() } },
      depthTest: false,
      depthWrite: false,
    });
    this.compMat = new THREE.ShaderMaterial({
      vertexShader: quadVert,
      fragmentShader: compositeFrag,
      uniforms: {
        tScene: { value: this.rtScene.texture },
        tBloom: { value: this.rtBlurB.texture },
        tDof: { value: this.rtDof.texture },
        tDepth: { value: this.rtScene.depthTexture },
        uTexel: { value: new THREE.Vector2(1 / w, 1 / h) },
        uExposure: { value: 1 },
        uBloom: { value: 0.5 },
        uGrain: { value: 0.03 },
        uVignette: { value: 0.3 },
        uFrameSeed: { value: 0 },
        uFocusDist: { value: 2.0 },
        uAperture: { value: 0.6 },
        uNear: { value: 0.05 },
        uFar: { value: 60 },
        uSat: { value: 1.05 },
        uContrast: { value: 0.2 },
        uLift: { value: 0.01 },
        uShadowTint: { value: new THREE.Color(0.1, 0.16, 0.24) },
        uHighTint: { value: new THREE.Color(0.55, 0.4, 0.22) },
        uDofScale: { value: 1 },
      },
      depthTest: false,
      depthWrite: false,
    });

    if (ss > 1.001) {
      this.rtComposite = new THREE.WebGLRenderTarget(w, h, { type: THREE.UnsignedByteType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, colorSpace: THREE.SRGBColorSpace });
    }
    this.copyMat = new THREE.ShaderMaterial({
      vertexShader: quadVert,
      fragmentShader: `precision highp float; varying vec2 vUv; uniform sampler2D tSrc; void main(){ gl_FragColor = vec4(texture2D(tSrc, vUv).rgb, 1.0); }`,
      uniforms: { tSrc: { value: null } },
      depthTest: false, depthWrite: false,
    });
    this.overlayMat = new THREE.ShaderMaterial({
      vertexShader: quadVert,
      fragmentShader: `precision highp float; varying vec2 vUv; uniform sampler2D tSrc; void main(){ vec4 c = texture2D(tSrc, vUv); gl_FragColor = vec4(c.rgb * c.a, c.a); }`,
      uniforms: { tSrc: { value: null } },
      transparent: true, depthTest: false, depthWrite: false,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    });

    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.compMat);
    this.quad.frustumCulled = false;
    this.quadScene.add(this.quad);
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(40, width / height, 0.05, 60);
  }

  private blit(mat: THREE.ShaderMaterial, target: THREE.WebGLRenderTarget | null) {
    this.quad.material = mat;
    this.renderer.setRenderTarget(target);
    this.renderer.render(this.quadScene, this.quadCam);
  }

  render(scene: THREE.Scene, camera: THREE.PerspectiveCamera, frameSeed: number, focusDist = 2.0, aperture = 0.5) {
    this.renderer.setRenderTarget(this.rtScene);
    this.renderer.clear();
    this.renderer.render(scene, camera);

    // depth-of-field source: half-res blurred scene
    this.blurMat.uniforms.tDiffuse.value = this.rtScene.texture;
    this.blurMat.uniforms.uDir.value.set(1.5 / this.rtDof.width, 0);
    this.blit(this.blurMat, this.rtDofTmp);
    this.blurMat.uniforms.tDiffuse.value = this.rtDofTmp.texture;
    this.blurMat.uniforms.uDir.value.set(0, 1.5 / this.rtDof.height);
    this.blit(this.blurMat, this.rtDof);

    // bloom chain
    this.brightMat.uniforms.tDiffuse.value = this.rtScene.texture;
    this.brightMat.uniforms.uThreshold.value = 0.85;
    this.blit(this.brightMat, this.rtBright);
    this.blurMat.uniforms.tDiffuse.value = this.rtBright.texture;
    this.blurMat.uniforms.uDir.value.set(1.6 / this.rtBright.width, 0);
    this.blit(this.blurMat, this.rtBlurA);
    this.blurMat.uniforms.tDiffuse.value = this.rtBlurA.texture;
    this.blurMat.uniforms.uDir.value.set(0, 1.6 / this.rtBright.height);
    this.blit(this.blurMat, this.rtBlurB);

    const u = this.compMat.uniforms;
    u.uExposure.value = this.grade.exposure;
    u.uBloom.value = this.grade.bloom;
    u.uGrain.value = this.grade.grain;
    u.uVignette.value = this.grade.vignette;
    u.uSat.value = this.grade.saturation;
    u.uContrast.value = this.grade.contrast;
    u.uLift.value = this.grade.lift;
    (u.uShadowTint.value as THREE.Color).copy(this.grade.shadowTint);
    (u.uHighTint.value as THREE.Color).copy(this.grade.highTint);
    u.uDofScale.value = this.grade.dof;
    u.uFrameSeed.value = frameSeed % 997;
    u.uFocusDist.value = focusDist;
    u.uAperture.value = aperture;
    u.uNear.value = camera.near;
    u.uFar.value = camera.far;

    this.blit(this.compMat, this.rtComposite ?? null);
    if (this.rtComposite) {
      this.copyMat.uniforms.tSrc.value = this.rtComposite.texture;
      this.blit(this.copyMat, null);
    }
    this.renderer.setRenderTarget(null);
  }

  /** Draw a transparent UI layer (subtitles) over the finished frame. */
  renderOverlay(texture: THREE.Texture) {
    this.renderer.autoClear = false;
    this.overlayMat.uniforms.tSrc.value = texture;
    this.quad.material = this.overlayMat;
    this.renderer.setRenderTarget(null);
    this.renderer.render(this.quadScene, this.quadCam);
    this.quad.material = this.compMat;
    this.renderer.autoClear = true;
  }

  setSize(width: number, height: number) {
    this.width = width;
    this.height = height;
  }
}
