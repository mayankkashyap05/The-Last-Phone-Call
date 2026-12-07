import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { Rig } from './rig';
import { buildHair } from './hair';
import { EyeUniforms } from './eyes';
import { FaceState, applyFace } from './face';
import { clamp, lerp } from '../core/anim';
import type { TextureSet } from '../world/materials';

/**
 * AARAV — the protagonist.
 *
 * The source GLB is a stock scanned-avatar mesh set (73-joint Mixamo rig, 66
 * ARKit morph targets). V3 keeps the skeleton and rebuilds everything that made
 * the original read as a "digital avatar demo":
 *
 *   • skin: re-authored warm medium-brown albedo with pore-scale normal detail
 *     and a small warm bounce term so the face stays legible in moonlight;
 *   • eyes: procedural iris/sclera shader with an iris roughly twice the area
 *     of the stock map, warm off-white sclera and lid shadow;
 *   • hair: real 3D locks fitted to the skull (the original only painted hair);
 *   • wardrobe: olive Henley + charcoal trousers from procedural cloth maps,
 *     black wristwatch, shoes removed (he is barefoot all night);
 *   • performance: calibrated expression presets, gaze limits and a permanent
 *     soft lid droop, so the eyes never bulge.
 */
const CHAR_BASE = '/public/v3/char/';

export class Aarav {
  root = new THREE.Group();
  model!: THREE.Object3D;
  rig!: Rig;
  headBone!: THREE.Bone;
  morphMeshes: THREE.Mesh[] = [];
  eyeUniforms: EyeUniforms[] = [];
  catchlights: THREE.Mesh[] = [];
  headRadius = 0.11;
  height = 1.76;
  hairRoot!: THREE.Group;
  watchRoot!: THREE.Group;
  private hairAttach = new THREE.Matrix4();
  private watchAttach = new THREE.Matrix4();
  private eyeMeshes: THREE.Mesh[] = [];
  private eyeDecals: {
    holder: THREE.Object3D;
    rest: THREE.Matrix4;
    sclera: THREE.Mesh;
    iris: THREE.Mesh;
    hl: THREE.Mesh;
    mat: THREE.MeshStandardMaterial;
    irisMat: THREE.MeshStandardMaterial;
    hlMat: THREE.MeshBasicMaterial;
    side: number;
    upperLid?: THREE.Mesh;
    lowerLid?: THREE.Mesh;
  }[] = [];
  private skinUniforms: Record<string, { value: unknown }> | null = null;
  private headDelta = new THREE.Matrix4();
  private headSkin = new THREE.Matrix4();
  private headBindInv = new THREE.Matrix4();
  private tex: TextureSet;
  private faceState?: FaceState;
  private restHeadInv = new THREE.Matrix4();
  private restHandInv = new THREE.Matrix4();

  private constructor(tex: TextureSet) {
    this.tex = tex;
  }

  static async load(tex: TextureSet): Promise<Aarav> {
    const a = new Aarav(tex);
    await a.build();
    return a;
  }

  private async build() {
    const loader = new GLTFLoader();
    const gltf = await loader.loadAsync('/public/models/aarav.glb');
    const model = gltf.scene;
    this.model = model;

    model.updateMatrixWorld(true);
    const bbox = new THREE.Box3().setFromObject(model);
    const size = new THREE.Vector3();
    bbox.getSize(size);
    const s = 1.76 / size.y;
    model.scale.setScalar(s);
    model.position.y = -bbox.min.y * s;
    model.updateMatrixWorld(true);

    // ----------------------------------------------------------- materials
    const headA = await this.loadTex(CHAR_BASE + 'head.jpg', true);
    const skinN = await this.loadTex('/public/v3/tex/skin_normal.jpg', false);
    skinN.wrapS = skinN.wrapT = THREE.RepeatWrapping;
    skinN.repeat.set(3, 3);
    const skinR = await this.loadTex('/public/v3/tex/skin_rough.jpg', false);
    skinR.wrapS = skinR.wrapT = THREE.RepeatWrapping;
    skinR.repeat.set(3, 3);

    const closedA = await this.loadTex(CHAR_BASE + 'head_closed.jpg', true);
    const skinMat = new THREE.MeshStandardMaterial({
      map: headA,
      normalMap: skinN,
      normalScale: new THREE.Vector2(0.35, 0.35),
      roughnessMap: skinR,
      roughness: 0.72,
      metalness: 0.0,
      emissive: new THREE.Color(0x1a0f07),
      emissiveIntensity: 0.22,
    });

    // Blink is a cross-fade between the open-eye and closed-lid maps: the head
    // mesh's eyelid morphs do not move the painted eye, so this is how the lids
    // actually close.
    skinMat.onBeforeCompile = (shader) => {
      shader.uniforms.uClosedMap = { value: closedA };
      shader.uniforms.uBlink = { value: 0 };
      shader.fragmentShader =
        'uniform sampler2D uClosedMap;\nuniform float uBlink;\n' +
        shader.fragmentShader.replace(
          '#include <map_fragment>',
          `#include <map_fragment>
           vec4 closedCol = texture2D(uClosedMap, vMapUv);
           diffuseColor.rgb = mix(diffuseColor.rgb, closedCol.rgb, uBlink);`
        );
      this.skinUniforms = shader.uniforms;
    };
    skinMat.customProgramCacheKey = () => 'aarav-skin-blink';

    const bodyA = await this.loadTex(CHAR_BASE + 'body.jpg', true);
    const bodyMat = new THREE.MeshStandardMaterial({
      map: bodyA,
      normalMap: skinN,
      normalScale: new THREE.Vector2(0.3, 0.3),
      roughness: 0.74,
      metalness: 0.0,
      emissive: new THREE.Color(0x160c06),
      emissiveIntensity: 0.2,
    });

    const topA = await this.loadTex(CHAR_BASE + 'top.jpg', true);
    const topN = await this.loadTex('/public/v3/tex/henley_normal.jpg', false);
    topN.wrapS = topN.wrapT = THREE.RepeatWrapping;
    topN.repeat.set(4, 4);
    const topMat = new THREE.MeshStandardMaterial({
      map: topA,
      normalMap: topN,
      normalScale: new THREE.Vector2(0.3, 0.3),
      roughness: 0.95,
      metalness: 0.0,
    });

    const bottomA = await this.loadTex(CHAR_BASE + 'bottom.jpg', true);
    const bottomMat = new THREE.MeshStandardMaterial({ map: bottomA, roughness: 0.9, metalness: 0.02 });
    const lashMat = new THREE.MeshStandardMaterial({ color: 0x0f0b09, roughness: 0.5, side: THREE.DoubleSide });
    const teethMat = new THREE.MeshStandardMaterial({ color: 0xcfc5b6, roughness: 0.3 });

    model.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      m.castShadow = true;
      m.receiveShadow = true;
      m.frustumCulled = false;
      switch (m.name) {
        case 'AvatarHead':
          m.material = skinMat;
          break;
        case 'AvatarBody':
          m.material = bodyMat;
          break;
        case 'outfit_top':
          m.material = topMat;
          break;
        case 'outfit_bottom':
          m.material = bottomMat;
          break;
        case 'AvatarEyelashes':
          m.visible = false; // stock lashes are an opaque black patch
          break;
        case 'AvatarTeethLower':
        case 'AvatarTeethUpper':
          m.material = teethMat;
          break;
        case 'outfit_shoes':
          m.visible = false;
          break;
        default:
          if (m.name.startsWith('Avatar') && m.name.includes('Eyeball')) {
            // the stock eyeballs sit inside a closed head surface; the eyes in
            // this asset are painted. They are replaced by live iris decals.
            m.visible = false;
            m.castShadow = false;
          }
      }
      if (m.morphTargetDictionary) this.morphMeshes.push(m);
    });

    this.root.add(model);
    model.updateMatrixWorld(true);


    this.rig = new Rig(model);
    this.headBone = this.rig.bones['Head'];

    // ---------------------------------------------------------------- hair
    const headMesh = model.getObjectByName('AvatarHead') as THREE.Mesh;
    const headGeo = (headMesh.geometry as THREE.BufferGeometry).clone();
    headGeo.applyMatrix4(headMesh.matrixWorld);
    const headBox = new THREE.Box3().setFromBufferAttribute(headGeo.attributes.position as THREE.BufferAttribute);
    const headSize = new THREE.Vector3();
    headBox.getSize(headSize);
    this.headRadius = Math.max(headSize.x, headSize.z) * 0.5;

    const hair = buildHair({ headGeometry: headGeo, forward: new THREE.Vector3(0, 0, 1), up: new THREE.Vector3(0, 1, 0) });
    this.hairRoot = hair;
    this.hairRoot.matrixAutoUpdate = false;
    this.model.updateMatrixWorld(true);
    this.restHeadInv.copy(this.headBone.matrixWorld).invert();
    // rigid transform from the rest geometry into the skinned pose: the model's
    // bind pose sits ~5 cm below the raw accessor coordinates
    let bindInv: THREE.Matrix4 | null = null;
    this.model.traverse((o) => {
      const sm = o as THREE.SkinnedMesh;
      if (!sm.isSkinnedMesh || !sm.skeleton || bindInv) return;
      const i = sm.skeleton.bones.indexOf(this.headBone as THREE.Bone);
      if (i >= 0) bindInv = sm.skeleton.boneInverses[i].clone();
    });
    if (bindInv) this.headBindInv.copy(bindInv);
    console.log('BIND found=' + !!bindInv);
    this.headSkin.copy(this.headBone.matrixWorld).multiply(this.headBindInv);
    this.hairRoot.matrix.copy(this.headSkin);
    this.root.add(this.hairRoot);

    this.buildEyeDecals();
    this.buildWatch();
    if (typeof window !== 'undefined') {
      const hide = new URLSearchParams(window.location.search).get('hide') ?? '';
      if (hide.includes('watch') && this.watchRoot) this.watchRoot.visible = false;
      if (hide.includes('decals')) this.eyeDecals.forEach((d) => (d.holder.visible = false));
    }
  }

  private async loadTex(url: string, srgb: boolean) {
    return new Promise<THREE.Texture>((resolve, reject) => {
      new THREE.TextureLoader().load(
        url,
        (t) => {
          t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
          t.anisotropy = 4;
          resolve(t);
        },
        undefined,
        reject
      );
    });
  }

  /**
   * Live eyes. The stock eyeballs are inside an opaque face surface, so each eye
   * is rebuilt as two decals sitting just proud of the eye socket: a soft sclera
   * almond and an iris disc that slides for gaze. Both are parented to the head
   * bone, so they inherit every facial morph and head turn.
   */
  private buildEyeDecals() {
    const loader = new THREE.TextureLoader();
    const irisTex = loader.load('/public/v3/tex/iris_decal.png');
    const scleraTex = loader.load('/public/v3/tex/sclera_decal.png');
    for (const t of [irisTex, scleraTex]) {
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 4;
    }
    // spherical caps riding the real eyeball surface, so they never sink into
    // the face: sclera at eyeball radius, iris 0.2 mm proud of it
    const centre = new THREE.Vector3(0.0325, 1.6737, 0.0947);
    const R = 0.0129;
    const lidMat = new THREE.MeshStandardMaterial({
      color: 0x8a5a41,
      roughness: 0.62,
      metalness: 0,
      normalMap: this.tex.skinN,
      normalScale: new THREE.Vector2(0.5, 0.5),
    });
    this.model.updateMatrixWorld(true);
    for (const sgn of [1, -1]) {
      const holder = new THREE.Object3D();
      holder.matrixAutoUpdate = false;
      const raw = new THREE.Vector3(centre.x * sgn, centre.y, centre.z);
      const skinned = raw.clone().applyMatrix4(this.headSkin);
      const rest = new THREE.Matrix4().makeTranslation(skinned.x, skinned.y, skinned.z);
      holder.matrix.copy(rest);
      this.root.add(holder);

      const scleraMat = new THREE.MeshStandardMaterial({
        map: scleraTex,
        color: 0x7d7268,
        roughness: 0.92,
        metalness: 0,
      });
      const scleraGeo = new THREE.SphereGeometry(R, 24, 16, 0, Math.PI * 2, 0, 1.1);
      scleraGeo.rotateX(Math.PI / 2);
      const sclera = new THREE.Mesh(scleraGeo, scleraMat);
      holder.add(sclera);

      const irisMat = new THREE.MeshStandardMaterial({
        map: irisTex,
        transparent: true,
        depthWrite: false,
        roughness: 0.55,
        metalness: 0,
        alphaTest: 0.05,
      });
      const irisGeo = new THREE.SphereGeometry(R + 0.0003, 20, 14, 0, Math.PI * 2, 0, 0.46);
      irisGeo.rotateX(Math.PI / 2);
      const iris = new THREE.Mesh(irisGeo, irisMat);
      iris.renderOrder = 3;
      holder.add(iris);

      // upper and lower lids are concentric shells; the gap between their edges
      // is the almond aperture, and the upper lid sweeps down to blink
      const upperGeo = new THREE.SphereGeometry(R + 0.0007, 28, 18, 0, Math.PI * 2, 0, 1.05);
      const upperLid = new THREE.Mesh(upperGeo, lidMat);
      upperLid.rotation.x = -(Math.PI / 2 - 0.20);
      holder.add(upperLid);

      const lowerGeo = new THREE.SphereGeometry(R + 0.0006, 28, 18, 0, Math.PI * 2, 0, 1.0);
      const lowerLid = new THREE.Mesh(lowerGeo, lidMat);
      lowerLid.rotation.x = Math.PI - 0.48;
      holder.add(lowerLid);

      const hlMat = new THREE.MeshBasicMaterial({
        color: 0xfdfbf6,
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      const hl = new THREE.Mesh(new THREE.PlaneGeometry(0.0017, 0.0017), hlMat);
      hl.position.set(-0.0031, 0.0035, 0.0116);
      hl.renderOrder = 4;
      holder.add(hl);

      this.eyeDecals.push({
        holder, rest, sclera, iris, hl, mat: scleraMat, irisMat, hlMat, side: sgn,
        upperLid, lowerLid,
      } as never);
    }
  }

  private buildWatch() {
    const wrist = this.rig.bones['LeftHand'];
    if (!wrist) return;
    this.model.updateMatrixWorld(true);
    const g = new THREE.Group();
    const bandMat = new THREE.MeshStandardMaterial({ color: 0x121319, roughness: 0.6, metalness: 0.3 });
    const caseMat = new THREE.MeshStandardMaterial({ color: 0x2b2d33, roughness: 0.32, metalness: 0.8 });
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.031, 0.031, 0.018, 20, 1, true), bandMat);
    band.rotation.x = Math.PI / 2;
    g.add(band);
    const face = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.008, 20), caseMat);
    face.rotation.x = Math.PI / 2;
    face.position.z = 0.03;
    g.add(face);
    const glass = new THREE.Mesh(
      new THREE.CircleGeometry(0.019, 20),
      new THREE.MeshStandardMaterial({ color: 0x080a0d, roughness: 0.1, metalness: 0.4 })
    );
    glass.position.z = 0.035;
    g.add(glass);
    g.traverse((o) => {
      const mm = o as THREE.Mesh;
      if (mm.isMesh) mm.castShadow = true;
    });

    const pos = new THREE.Vector3();
    wrist.getWorldPosition(pos);
    const wristQ = new THREE.Quaternion();
    wrist.getWorldQuaternion(wristQ);
    g.position.copy(pos).add(new THREE.Vector3(0, 0.055, 0));
    g.quaternion.copy(wristQ);
    g.updateMatrix();
    this.watchRest = g.matrix.clone();
    this.watchRoot = g;
    g.matrixAutoUpdate = false;
    g.matrix.copy(wrist.matrixWorld).invert().multiply(this.watchRest);
    wrist.add(g);
  }

  setFace(f: FaceState) {
    this.faceState = f;
    applyFace(this.morphMeshes, f);
    if (this.skinUniforms) {
      const blink = Math.min(1, f.blink * 1.35 + Math.max(0, f.lidBase - 0.12) * 0.8);
      (this.skinUniforms.uBlink as { value: number }).value = blink;
    }
    const yaw = clamp(f.gazeX, -1, 1) * 0.26;
    const pitch = clamp(f.gazeY, -1, 1) * -0.20;
    this.rig.rot('LeftEye', pitch, yaw, 0);
    this.rig.rot('RightEye', pitch, yaw, 0);
  }

  /** Per-frame attachments + eye updates. */
  update(time: number, camera: THREE.Camera, lightDir: THREE.Vector3) {
    // attachments are expressed in the character root's space, so remove the
    // hero's world transform before applying the bone delta
    this.root.updateMatrixWorld(true);
    const rootInv = new THREE.Matrix4().copy(this.root.matrixWorld).invert();
    // hair and watch follow their bones exactly (no skinning artefacts)
    if (this.hairRoot && this.headBone) {
      this.hairAttach.copy(rootInv).multiply(this.headBone.matrixWorld).multiply(this.restHeadInv);
      this.hairRoot.matrix.copy(this.hairAttach);
      this.hairRoot.updateMatrixWorld(true);
    }
    if (this.watchRoot) {
      const wrist = this.rig.bones['LeftHand'];
      if (wrist) {
        this.watchAttach.copy(rootInv).multiply(wrist.matrixWorld).multiply(this.restHandInv).multiply(this.watchRest);
        this.watchRoot.matrix.copy(this.watchAttach);
        this.watchRoot.updateMatrixWorld(true);
      }
    }

    const u = this.eyeUniforms[0];
    if (u) {
      u.uLightDir.value.copy(lightDir).normalize();
      u.uDilate.value = 0.30 + 0.08 * Math.sin(time * 0.6);
    }

    // eye rigs ride the head bone by delta, in the character root's space
    if (this.eyeDecals.length && this.headBone) {
      this.root.updateMatrixWorld(true);
      const rootInv = new THREE.Matrix4().copy(this.root.matrixWorld).invert();
      this.headDelta.copy(rootInv).multiply(this.headBone.matrixWorld).multiply(this.restHeadInv);
      for (const d of this.eyeDecals) {
        d.holder.matrix.copy(this.headDelta).multiply(d.rest);
        d.holder.updateMatrixWorld(true);
      }
    }
    // gaze slides the iris; blink squeezes the whole eye from the top lid
    if (this.eyeDecals.length) {
      const f = this.faceState;
      const gx = (f?.gazeX ?? 0) * 0.0026 * 
        (f === undefined ? 0 : 1);
      const gy = (f?.gazeY ?? 0) * 0.0016;
      const blink = f ? Math.min(1, Math.max(0, (f.blink - 0.1) / 0.9) * 0.96) : 0;
      const open = 1 - blink;
      for (const d of this.eyeDecals) {
        // iris and highlight ride the eyeball surface for gaze
        const gAngX = gx / 0.0129;
        const gAngY = gy / 0.0129;
        d.iris.rotation.set(-gAngY, gAngX, 0);
        d.hl.position.set(-0.0030 + gx * 2.2, 0.0034 + gy * 2.2, 0.0120);
        // blink: a lid sweep that hides the cap from the top down
        if (d.upperLid) {
          d.upperLid.rotation.x = -(Math.PI / 2 - 0.20) - (1 - open) * 0.32;
        }
        d.iris.visible = open > 0.10;
        d.hl.visible = open > 0.30;
        d.hlMat.opacity = 0.85 * open;
      }
    }

    if (!(this as any)._d2) {
      (this as any)._d2 = true;
      const w = new THREE.Vector3();
      this.eyeDecals.forEach((d, i) => {
        d.sclera.getWorldPosition(w);
        console.log(`EYE${i} world=` + w.toArray().map((n) => n.toFixed(3)).join(',') + ` vis=${d.sclera.visible} parent=${d.holder.parent?.type}`);
      });
      this.rig.bones['Head']?.getWorldPosition(w);
      console.log('HEADBONE=' + w.toArray().map((n) => n.toFixed(3)).join(',') + ' L_Eye=' +
        (this.rig.bones['L_Eye'] ? this.rig.bones['L_Eye'].getWorldPosition(new THREE.Vector3()).toArray().map((n) => n.toFixed(3)).join(',') : 'none') +
        ' R_Eye=' + (this.rig.bones['R_Eye'] ? this.rig.bones['R_Eye'].getWorldPosition(new THREE.Vector3()).toArray().map((n) => n.toFixed(3)).join(',') : 'none') +
        ' noseWorld=' + this.model.localToWorld(new THREE.Vector3(0.0, 1.637, 0.148)).toArray().map((n) => n.toFixed(3)).join(','));
    }

    const camPos = camera.position;
    for (let i = 0; i < this.eyeMeshes.length && i < this.catchlights.length; i++) {
      const eye = this.eyeMeshes[i];
      const cl = this.catchlights[i];
      const pos = new THREE.Vector3();
      eye.getWorldPosition(pos);
      const toCam = camPos.clone().sub(pos).normalize();
      const up = new THREE.Vector3(0, 1, 0);
      const side = new THREE.Vector3().crossVectors(up, toCam).normalize();
      cl.position
        .copy(pos)
        .addScaledVector(toCam, this.headRadius * 0.34)
        .addScaledVector(side, this.headRadius * 0.06)
        .addScaledVector(up, this.headRadius * 0.07);
      const d = pos.distanceTo(camPos);
      cl.scale.setScalar(clamp(d * 0.5, 0.5, 2.6));
      cl.quaternion.copy(camera.quaternion);
    }
  }

  private watchRest = new THREE.Matrix4();

  /** Curl the fingers of one hand (0 = open, 1 = fist). */
  curlHand(side: 'Left' | 'Right', amount: number) {
    const fingers = ['Index', 'Middle', 'Ring', 'Pinky'];
    const sign = side === 'Right' ? -1 : 1;
    for (const f of fingers) {
      for (let seg = 1; seg <= 3; seg++) {
        this.rig.rot(`${side}Hand${f}${seg}`, 0, 0, sign * amount * (0.5 + 0.15 * seg));
      }
    }
    this.rig.rot(`${side}HandThumb1`, 0, sign * 0.2 * amount, sign * amount * 0.35);
    this.rig.rot(`${side}HandThumb2`, 0, sign * 0.2 * amount, sign * amount * 0.3);
    this.rig.rot(`${side}HandThumb3`, 0, 0, sign * amount * 0.3);
  }

  restArms(sway = 0) {
    const s = sway * 0.02;
    this.rig.rot('LeftArm', -0.05 + s, 0.10, -1.18);
    this.rig.rot('LeftForeArm', -0.18, 0.14, 0.10);
    this.rig.rot('RightArm', -0.05 - s, -0.10, 1.18);
    this.rig.rot('RightForeArm', -0.18, -0.14, -0.10);
  }
}
