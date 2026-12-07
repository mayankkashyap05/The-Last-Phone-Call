import * as THREE from 'three';
import { Aarav } from '../character/aarav';
import { buildApartment, RoomRefs, ROOM } from '../world/room';
import { Smartphone, DigitalClock, EmergencyLantern, buildCable } from '../world/props';
import { MaterialLib, loadTextures, makeMaterials, TextureSet } from '../world/materials';
import { ShadowEntity, ShadowJoint } from '../entity/shadow';
import { PostPipeline, DEFAULT_GRADE } from '../render/post';
import { SHOTS } from './shots';
import {
  MASTER_FPS, SCENE_SECONDS, sceneOfTime, localTime, clamp, lerp, track, trackV3, smoothstep, fbm1,
} from '../core/anim';
import { emptyFace, FACES, blendFace, microFace, FaceState, applyFace } from '../character/face';
import { SubtitleLayer } from './subtitles';
import { entitySkeleton } from './acting';
import type { ActContext, EntityState, LightState, Shot } from './types';

export const ENGINE_VERSIONS = {
  engine: '3.0.0',
  assets: 'char-v3.1/room-v3.1',
  lighting: 'preset-v3.2',
  camera: 'shot-v3.1',
  grade: 'grade-v3.1',
};

/**
 * The film: one persistent apartment, one persistent character, twelve shots.
 * The whole scene state is a pure function of the master frame index.
 */
export class Film {
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(38, 9 / 16, 0.04, 60);
  post!: PostPipeline;
  materials!: MaterialLib;
  textures!: TextureSet;
  aarav!: Aarav;
  apartment!: RoomRefs;
  phone!: Smartphone;
  clock!: DigitalClock;
  lantern!: EmergencyLantern;
  entity!: ShadowEntity;
  hero = new THREE.Group();
  subtitles!: SubtitleLayer;
  private renderer: THREE.WebGLRenderer;
  private planeCenter = new THREE.Vector3(0.35, 1.35, 0);
  private entityState: EntityState = {
    visible: 0, armRaise: 0, headTilt: 0, grab: 0, reach: 0, offsetX: 0.9, offsetZ: -2.15, scale: 1, phase: 0,
  };
  private lights!: {
    moon: THREE.DirectionalLight;
    overhead: THREE.SpotLight;
    overheadGlow: THREE.PointLight;
    rim: THREE.DirectionalLight;
    fill: THREE.PointLight;
    hemi: THREE.HemisphereLight;
    bounce: THREE.PointLight;
  };
  private focusDist = 2.0;
  lab: { mode: string; expr: string; angle: string } | null = null;
  private phase = 0;
  private gradeBase = {
    ...DEFAULT_GRADE,
    // grain is authored for a 1080-tall frame; the preview is smaller, so it is
    // scaled down here to keep the texture without turning into noise
    grain: 0.016,
    vignette: 0.26,
    exposure: 1.12,
  };

  constructor(renderer: THREE.WebGLRenderer, width: number, height: number, ss = 1) {
    this.renderer = renderer;
    this.post = new PostPipeline(renderer, width, height, ss);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
  }

  async build() {
    this.textures = await loadTextures();
    this.materials = makeMaterials(this.textures);

    this.apartment = buildApartment(this.materials, { city: this.textures.city });
    this.scene.add(this.apartment.group);

    // story props
    this.phone = new Smartphone(this.materials);
    this.phone.group.position.set(0.60, ROOM.desk.top + 0.036, -2.16);
    this.phone.group.rotation.set(-Math.PI / 2, 0, 0.14);
    this.scene.add(this.phone.group);

    this.clock = new DigitalClock(this.materials);
    this.clock.group.position.set(-0.42, ROOM.desk.top + 0.075, -2.46);
    this.clock.group.rotation.set(-0.06, 0.28, 0);
    this.scene.add(this.clock.group);

    this.lantern = new EmergencyLantern(this.materials);
    this.lantern.group.position.set(ROOM.lanternTable.x, ROOM.lanternTable.h + 0.02, ROOM.lanternTable.z);
    this.lantern.group.rotation.y = -0.5;
    this.scene.add(this.lantern.group);

    this.scene.add(buildCable(this.materials, [
      [0.18, 0.762, -2.34], [0.30, 0.764, -2.22], [0.44, 0.765, -2.30], [0.52, 0.766, -2.46],
      [0.38, 0.768, -2.52],
    ]));

    this.aarav = await Aarav.load(this.textures);
    this.hero.add(this.aarav.root);
    this.hero.position.set(ROOM.heroStand.x, 0, ROOM.heroStand.z);
    this.scene.add(this.hero);

    this.entity = new ShadowEntity(ROOM.wallZ, this.planeCenter, new THREE.Vector2(3.4, 2.7));
    this.scene.add(this.entity.mesh);

    this.buildLights();
    this.buildEnvironment();
    this.subtitles = new SubtitleLayer(width(), height());
  }

  private buildLights() {
    const moon = new THREE.DirectionalLight(0x9fb7db, 0);
    moon.position.set(-4.3, 3.1, 1.5);
    moon.target.position.set(0.45, 0.35, -1.3);
    moon.castShadow = true;
    moon.shadow.mapSize.set(1024, 1024);
    moon.shadow.camera.near = 0.5;
    moon.shadow.camera.far = 14;
    moon.shadow.camera.left = -3.6;
    moon.shadow.camera.right = 3.6;
    moon.shadow.camera.top = 3.4;
    moon.shadow.camera.bottom = -1.0;
    moon.shadow.bias = -0.0007;
    moon.shadow.normalBias = 0.02;
    moon.shadow.radius = 2;

    const overhead = new THREE.SpotLight(0xffe9cf, 0, 8.5, 1.15, 0.85, 1.5);
    overhead.position.set(0.1, ROOM.height - 0.09, -0.35);
    overhead.target.position.set(0.15, 0, -0.9);
    overhead.castShadow = false;

    const overheadGlow = new THREE.PointLight(0xffe2bc, 0, 3.2, 2);
    overheadGlow.position.set(0.1, ROOM.height - 0.12, -0.35);

    const rim = new THREE.DirectionalLight(0x88a8d0, 0);
    rim.position.set(2.8, 2.2, 2.4);
    rim.target.position.set(0.2, 1.2, -1.2);
    rim.castShadow = false;

    const fill = new THREE.PointLight(0xffd7b0, 0, 4.5, 2);
    fill.position.set(0.4, 1.5, 0.9);

    const hemi = new THREE.HemisphereLight(0x30455f, 0x150e09, 0.18);

    const bounce = new THREE.PointLight(0x2c1a10, 0, 3.0, 2);
    bounce.position.set(0.2, 0.25, 0.2);

    this.scene.add(moon, moon.target, overhead, overhead.target, overheadGlow, rim, rim.target, fill, hemi, bounce);
    this.lights = { moon, overhead, overheadGlow, rim, fill, hemi, bounce };
  }

  private buildEnvironment() {
    // a small procedural night-interior environment so PBR materials have
    // something to reflect: cool window wall, warm practical, dark ceiling
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 128;
    const ctx = c.getContext('2d')!;
    const g = ctx.createLinearGradient(0, 0, 0, 128);
    g.addColorStop(0, '#0a0d12');
    g.addColorStop(0.55, '#1b2430');
    g.addColorStop(1, '#0c0906');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 128);
    const warm = ctx.createRadialGradient(70, 78, 2, 70, 78, 60);
    warm.addColorStop(0, 'rgba(150,96,52,0.55)');
    warm.addColorStop(1, 'rgba(20,14,10,0)');
    ctx.fillStyle = warm;
    ctx.fillRect(0, 0, 256, 128);
    const cool = ctx.createRadialGradient(190, 60, 2, 190, 60, 70);
    cool.addColorStop(0, 'rgba(90,120,160,0.5)');
    cool.addColorStop(1, 'rgba(10,14,20,0)');
    ctx.fillStyle = cool;
    ctx.fillRect(0, 0, 256, 128);
    const tex = new THREE.CanvasTexture(c);
    tex.mapping = THREE.EquirectangularReflectionMapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const env = pmrem.fromEquirectangular(tex).texture;
    this.scene.environment = env;
    this.scene.environmentIntensity = 0.5;
    tex.dispose();
    pmrem.dispose();
  }

  private applyLights(s: LightState, t: number) {
    const L = this.lights;
    const flick = 1 + s.flicker * (Math.sin(t * 47) * 0.5 + Math.sin(t * 31.7) * 0.3 + (fbm1(t * 6, 3, 3) - 0.5) * 0.9);
    L.moon.intensity = 3.4 * s.moon;
    L.overhead.intensity = 13.0 * s.overhead * flick;
    L.overheadGlow.intensity = 3.2 * s.overhead * flick;
    L.rim.intensity = 1.9 * s.rim;
    L.fill.intensity = 2.9 * s.fill;
    L.hemi.intensity = 0.30 + 0.34 * (s.ambient ?? 0);
    L.bounce.intensity = 3.4 * s.lantern;

    const tube = this.apartment.ceilingLight.material as THREE.MeshStandardMaterial;
    tube.emissiveIntensity = 1.9 * s.overhead * flick;
    const housingGlow = (this.apartment.ceilingLight.material as THREE.MeshStandardMaterial);
    housingGlow.emissive.setRGB(0.86, 0.93, 1.0);
  }

  private applyCamera(shot: Shot, lt: number) {
    const cam = this.camera;
    const p = trackV3(lt, shot.camera.pos);
    const tgt = trackV3(lt, shot.camera.target);
    const fov = track(lt, shot.camera.fov);
    cam.position.set(p.x, p.y, p.z);
    cam.fov = fov;
    cam.updateProjectionMatrix();
    cam.lookAt(tgt.x, tgt.y, tgt.z);
    if (shot.camera.roll) {
      const roll = track(lt, shot.camera.roll);
      cam.rotateZ(roll);
    }
    cam.updateMatrixWorld(true);

    const dofKey = shot.camera.focus;
    if (dofKey) {
      const f = trackV3(lt, dofKey);
      this.focusDist = Math.max(0.15, cam.position.distanceTo(new THREE.Vector3(f.x, f.y, f.z)));
    } else {
      this.focusDist = Math.max(0.2, cam.position.distanceTo(new THREE.Vector3(tgt.x, tgt.y, tgt.z)));
    }
  }

  /** Update all scene state for a master frame. */
  update(masterFrame: number) {
    if (this.lab) {
      this.updateLab(masterFrame);
      return;
    }
    const t = masterFrame / MASTER_FPS;
    const scene = sceneOfTime(t);
    const lt = localTime(t);
    const shot = SHOTS[scene - 1] ?? SHOTS[0];

    this.rigReset();
    this.aarav.hero = undefined as never;

    const face: FaceState = { ...emptyFace() };
    const ctx: ActContext = {
      t: lt,
      abs: t,
      scene,
      rig: this.aarav.rig,
      aarav: this.aarav,
      phone: this.phone,
      clock: this.clock,
      lantern: this.lantern,
      hero: this.hero,
      camera: this.camera,
      entity: this.entityState,
      gaze: new THREE.Vector3(0.2, 1.4, 0.5),
      face,
      lanternWorld: new THREE.Vector3(),
    };

    this.applyCamera(shot, lt);
    const ls = shot.lights(lt, t);
    this.applyLights(ls, t);

    // reset entity state each frame (shots author deltas from a clean base)
    this.entityState.visible = 0;
    this.entityState.armRaise = 0;
    this.entityState.headTilt = 0;
    this.entityState.grab = 0;
    this.entityState.reach = 0;
    this.entityState.offsetX = 0.9;
    this.entityState.offsetZ = -2.15;
    this.entityState.scale = 1;
    this.entityState.phase = 0;

    shot.acting(ctx);

    // face: the shot writes into ctx.face; micro-motion and blink are added here
    const finalFace = microFace(ctx.face, t, 0.4 + ctx.face.tense * 0.6);
    applyFace(this.aarav.morphMeshes, finalFace);
    this.aarav.setFace(finalFace);

    this.aarav.rig.commit();

    // eye-line: aim the head/neck toward the shot's gaze target
    if (ctx.lookAt) {
      const hp = this.aarav.rig.jointPos('Head', new THREE.Vector3());
      this.hero.updateMatrixWorld(true);
      const local = this.hero.worldToLocal(ctx.lookAt.clone());
      this.aarav.rig.lookAt(local, 0.55, 0.5);
      this.aarav.rig.commit();
    }

    // ------------------------------------------------------ entity projection
    this.lantern.group.getWorldPosition(ctx.lanternWorld);
    if (this.entityState.visible > 0.001) {
      const base = new THREE.Vector3(
        this.hero.position.x + this.entityState.offsetX,
        0,
        this.entityState.offsetZ
      );
      const { segments, head } = entitySkeleton(base, {
        armRaise: this.entityState.armRaise,
        headTilt: this.entityState.headTilt,
        grab: this.entityState.grab,
        reach: this.entityState.reach,
        scale: this.entityState.scale,
        phase: this.entityState.phase,
        time: t,
      });
      this.entity.strength = this.entityState.visible * clamp(ls.lantern * 1.1);
      this.entity.setSkeleton(
        [
          ...segments,
          ...this.heroWristShadow(ctx),
        ],
        head,
        ctx.lanternWorld,
        ROOM.wallZ,
        t
      );
    } else {
      this.entity.mesh.visible = false;
    }

    // practical light placement: the lantern bounce is a real point light at
    // the lamp, and the fill rides the camera so no shot falls into mud
    this.lantern.group.getWorldPosition(this.lights.bounce.position);
    this.lights.bounce.position.y += 0.12;
    {
      const c = this.camera.position;
      const h = this.hero.position;
      this.lights.fill.position.set(
        c.x * 0.52 + h.x * 0.48,
        1.62,
        c.z * 0.52 + h.z * 0.48
      );
    }

    // props
    this.clock.update(t);
    this.phone.update(t);
    this.lantern.update(ls.flicker * 0.2);
    this.apartment.dust.rotation.y = t * 0.01;
    this.apartment.cityBackdrop.position.y = 1.5 + Math.sin(t * 0.05) * 0.002;

    // camera-dependent character update (catchlights)
    this.aarav.update(t, this.camera, this.lights.moon.position);
    this.hero.updateMatrixWorld(true);

    // grade
    const g = { ...this.gradeBase };
    if (shot.grade) {
      if (shot.grade.exposure !== undefined) g.exposure = shot.grade.exposure;
      if (shot.grade.saturation !== undefined) g.saturation = shot.grade.saturation;
      if (shot.grade.contrast !== undefined) g.contrast = shot.grade.contrast;
      if (shot.grade.bloom !== undefined) g.bloom = shot.grade.bloom;
      if (shot.grade.vignette !== undefined) g.vignette = shot.grade.vignette;
      if (shot.grade.grain !== undefined) g.grain = shot.grade.grain;
    }
    // exposure breathes with the lantern for a motivated feel
    g.exposure *= 0.92 + 0.16 * clamp(ls.lantern * 0.5 + ls.overhead * 0.35 + ls.moon * 0.3);
    this.post.grade = g;

    const aperture = shot.camera.aperture ? track(lt, shot.camera.aperture) : 0.45;
    this.post.render(this.scene, this.camera, masterFrame, this.focusDist, aperture);
    this.subtitles.render(shot, lt);
    this.post.renderOverlay(this.subtitles.texture);
  }

  /** Aarav's wrist silhouette is projected with the same math as the entity. */
  private heroWristShadow(ctx: ActContext): ShadowJoint[] {
    this.hero.updateMatrixWorld(true);
    const wrist = this.aarav.rig.jointPos('RightHand', new THREE.Vector3());
    const elbow = this.aarav.rig.jointPos('RightForeArm', new THREE.Vector3());
    return [
      { a: elbow, b: wrist, r: 0.035 },
    ];
  }

  /**
   * Look-development lab: isolated character / environment renders used by the
   * quality gates. Same assets, same lighting rig — just a controlled stage.
   */
  private updateLab(masterFrame: number) {
    const lab = this.lab!;
    const t = masterFrame / MASTER_FPS;
    this.rigReset();
    this.hero.position.set(0, 0, 0);
    this.hero.rotation.set(0, 0, 0);
    this.hero.updateMatrixWorld(true);

    const shots: Record<string, { pos: [number, number, number]; tgt: [number, number, number]; fov: number }> = {
      front: { pos: [0.0, 1.60, 1.22], tgt: [0.0, 1.60, 0], fov: 27 },
      threequarter: { pos: [0.74, 1.62, 0.98], tgt: [0.0, 1.60, 0], fov: 27 },
      side: { pos: [1.26, 1.61, 0.02], tgt: [0.0, 1.60, 0], fov: 27 },
      full: { pos: [1.15, 1.08, 4.2], tgt: [0.0, 0.95, 0], fov: 30 },
      wide: { pos: [2.05, 1.52, 2.35], tgt: [-0.35, 1.10, -1.55], fov: 40 },
      deskmacro: { pos: [0.30, 0.845, -1.30], tgt: [0.58, 0.80, -2.16], fov: 27 },
      lantern: { pos: [-0.35, 1.05, 1.55], tgt: [-1.0, 0.75, 0.42], fov: 32 },
    };
    // ------------------------------------------------------ environment stage
    if (lab.mode === 'env') {
      this.aarav.root.visible = false;
      const envCam: Record<string, [number, number, number, number, number, number, number]> = {
        wide: [1.55, 1.56, 1.86, -0.25, 1.10, -2.20, 50],
        corner: [-1.30, 1.55, 1.50, 0.50, 1.02, -2.28, 48],
        desk: [1.05, 1.28, -0.95, 0.20, 0.85, -2.55, 40],
        bed: [-0.55, 1.35, 1.95, 1.75, 0.70, -0.85, 46],
      };
      const c = envCam[lab.angle] ?? envCam.wide;
      this.camera.position.set(c[0], c[1], c[2]);
      this.camera.fov = c[6];
      this.camera.lookAt(c[3], c[4], c[5]);
      this.camera.updateProjectionMatrix();
      this.camera.updateMatrixWorld(true);

      const presets: Record<string, { moon: number; overhead: number; lantern: number; rim: number; fill: number; ambient: number }> = {
        moonlight: { moon: 1.0, overhead: 0.0, lantern: 0, rim: 0.34, fill: 0.14, ambient: 0.55 },
        overhead: { moon: 0.22, overhead: 0.85, lantern: 0, rim: 0.16, fill: 0.22, ambient: 0.6 },
        lantern: { moon: 0.08, overhead: 0.0, lantern: 2.4, rim: 0.10, fill: 0.16, ambient: 0.34 },
      };
      const preset = presets[lab.expr] ?? presets.moonlight;
      this.applyLights({ ...preset, flicker: 0 }, t);
      this.lantern.setState(lab.expr === 'lantern', lab.expr === 'lantern' ? 1 : 0);
      this.lantern.group.position.set(ROOM.lanternTable.x, ROOM.lanternTable.h + 0.02, ROOM.lanternTable.z);
      this.lantern.update(0);
      this.lights.bounce.position.copy(this.lantern.group.position);
      this.lights.bounce.intensity = 3.4 * preset.lantern;
      this.lights.fill.position.set(this.camera.position.x * 0.6 + 0.1, 1.55, this.camera.position.z * 0.6 - 0.4);
      this.clock.setMinutes(47);
      this.clock.update(t);
      this.phone.group.position.set(0.60, ROOM.desk.top + 0.036, -2.16);
      this.phone.group.rotation.set(-Math.PI / 2, 0, 0.14);
      this.phone.setMode('incoming');
      this.phone.update(t);
      this.post.grade = { ...this.gradeBase, exposure: 1.18, grain: 0.012, vignette: 0.24 };
      const d = this.camera.position.distanceTo(new THREE.Vector3(c[3], c[4], c[5]));
      this.post.render(this.scene, this.camera, masterFrame, d, 0.6);
      return;
    }

    const camDef = shots[lab.angle] ?? shots.threequarter;
    this.camera.position.set(...camDef.pos);
    this.camera.fov = camDef.fov;
    this.camera.lookAt(...camDef.tgt);
    this.camera.updateProjectionMatrix();
    this.camera.updateMatrixWorld(true);

    const moon = 0.75, overhead = 0.85, lantern = 0.0, rim = 0.65, fill = 0.55;
    this.applyLights({ moon, overhead, lantern, rim, fill, flicker: 0, ambient: 0.9 }, t);
    // soft portrait key: a broad front-left source standing in for window spill
    this.lights.fill.position.set(this.camera.position.x - 0.55, 1.78, this.camera.position.z + 0.25);
    this.lights.fill.intensity = 3.4;
    this.lights.rim.position.set(-2.4, 2.1, -1.6);

    const faceLib: Record<string, typeof FACES.neutral> = {
      neutral: FACES.neutral,
      confused: FACES.confused,
      concerned: FACES.concerned,
      afraid: FACES.afraid,
      terrified: FACES.terrified,
      possessed: FACES.possessed,
    };
    const face = { ...(faceLib[lab.expr] ?? FACES.neutral) };
    if (lab.expr === 'blink') face.blink = 1;
    if (lab.expr === 'jaw') { face.jawOpen = 1; face.mouthStretch = 0.8; }
    if (lab.expr === 'wide') { face.eyeWide = 1; face.browInnerUp = 1; }
    face.gazeX = lab.expr === 'neutral' ? 0.05 : -0.15;
    this.aarav.setFace(face);
    this.aarav.restArms(0);

    // phone in hand for the "called" portrait
    if (lab.expr === 'called') {
      const head = this.aarav.rig.jointPos('Head', new THREE.Vector3());
      this.phone.group.position.copy(head).add(new THREE.Vector3(-0.105, 0.02, 0.012));
      this.phone.group.rotation.set(-1.4, 0.25, -0.3);
      this.phone.setMode('incoming');
      const target = head.clone().add(new THREE.Vector3(-0.13, -0.06, 0.05));
      this.aarav.rig.solveArm('RightArm', 'RightForeArm', 'RightHand', target, new THREE.Vector3(-1.4, -1.0, 0.35));
      this.aarav.rig.commit();
    }

    this.aarav.rig.commit();
    this.hero.updateMatrixWorld(true);
    this.aarav.update(t, this.camera, this.lights.moon.position);
    this.clock.setMinutes(47);
    this.clock.update(t);
    this.phone.update(t);
    this.post.grade = { ...this.gradeBase, exposure: 1.35, grain: 0.012, vignette: 0.18 };
    const dist = this.camera.position.distanceTo(new THREE.Vector3(...camDef.tgt));
    this.post.render(this.scene, this.camera, masterFrame, dist, lab.angle === 'full' ? 0.25 : 0.5);
  }

  private rigReset() {
    this.aarav.rig.reset();
    this.aarav.root.position.set(0, 0, 0);
    this.aarav.root.rotation.set(0, 0, 0);
    this.hero.position.set(ROOM.heroStand.x, 0, ROOM.heroStand.z);
    this.hero.rotation.set(0, 0, 0);
    this.apartment.curtainLeft.rotation.x = 0;
    this.apartment.curtainRight.rotation.x = 0;
    this.phone.group.position.set(0.60, ROOM.desk.top + 0.036, -2.16);
    this.phone.group.rotation.set(-Math.PI / 2, 0, 0.14);
  }

  frameCount() {
    return 1800;
  }
}

/** late-bound size accessors so the film can build before the canvas exists */
let width = () => 1080;
let height = () => 1920;
export function bindCanvasSize(w: () => number, h: () => number) {
  width = w;
  height = h;
}
