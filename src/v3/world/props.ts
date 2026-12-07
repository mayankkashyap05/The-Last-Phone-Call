import * as THREE from 'three';
import { MaterialLib, roundedBox } from './materials';

/**
 * Story props. Each one exposes a small imperative state used by the shot
 * director: phone screen mode, clock digits, lantern switch/lamp state.
 */

export type PhoneMode = 'off' | 'incoming' | 'answered' | 'outgoing' | 'homescreen';

export class Smartphone {
  group = new THREE.Group();
  screenMesh: THREE.Mesh;
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  texture: THREE.CanvasTexture;
  mode: PhoneMode = 'off';
  seconds = 0;
  vibration = 0;
  glowLight: THREE.PointLight;
  private lastDrawn = '';

  constructor(private M: MaterialLib) {
    const body = new THREE.Mesh(roundedBox(0.074, 0.152, 0.009, 0.008, 2), M.matteBlack);
    body.castShadow = true;
    body.receiveShadow = true;
    this.group.add(body);

    // camera bump + lens
    const bump = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.004, 12), M.darkMetal);
    bump.rotation.x = Math.PI / 2;
    bump.position.set(-0.019, 0.058, 0.006);
    this.group.add(bump);

    this.canvas = document.createElement('canvas');
    this.canvas.width = 300;
    this.canvas.height = 620;
    this.ctx = this.canvas.getContext('2d')!;
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.anisotropy = 4;

    const screenMat = new THREE.MeshStandardMaterial({
      map: this.texture,
      emissiveMap: this.texture,
      emissive: new THREE.Color(1, 1, 1),
      emissiveIntensity: 1.0,
      roughness: 0.18,
      metalness: 0.0,
      toneMapped: true,
    });
    this.screenMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.065, 0.1335), screenMat);
    this.screenMesh.position.z = 0.0047;
    this.group.add(this.screenMesh);

    // a soft light spill from the screen onto nearby surfaces
    this.glowLight = new THREE.PointLight(0x9fc4ff, 0, 0.75, 2);
    this.glowLight.position.set(0, 0, 0.02);
    this.group.add(this.glowLight);
    this.setMode('off');
  }

  setMode(mode: PhoneMode) {
    if (this.mode === mode) return;
    this.mode = mode;
    this.lastDrawn = '';
  }

  /** Redraw the screen only when its content actually changes. */
  update(time: number) {
    const key = `${this.mode}|${Math.floor(time)}|${this.mode === 'answered' ? Math.floor(time * 2) % 2 : 0}`;
    if (key === this.lastDrawn) return;
    this.lastDrawn = key;
    const c = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    c.clearRect(0, 0, w, h);

    if (this.mode === 'off') {
      c.fillStyle = '#05070b';
      c.fillRect(0, 0, w, h);
    } else {
      // iOS-ish dark call UI, drawn crisply for the macro insert shots
      const g = c.createLinearGradient(0, 0, 0, h);
      const warm = this.mode === 'outgoing';
      g.addColorStop(0, warm ? '#1b1016' : '#0b1220');
      g.addColorStop(0.55, warm ? '#120a10' : '#070c16');
      g.addColorStop(1, '#04060a');
      c.fillStyle = g;
      c.fillRect(0, 0, w, h);

      c.fillStyle = 'rgba(255,255,255,0.72)';
      c.font = '600 22px system-ui, "DejaVu Sans", sans-serif';
      c.textAlign = 'center';
      if (this.mode === 'incoming' || this.mode === 'answered') {
        c.fillText(this.mode === 'incoming' ? 'INCOMING CALL' : 'CONNECTED', w / 2, 92);
        c.fillStyle = '#ffffff';
        c.font = '700 47px system-ui, "DejaVu Sans", sans-serif';
        c.fillText('MY NUMBER', w / 2, 168);
        c.fillStyle = 'rgba(255,255,255,0.5)';
        c.font = '500 22px system-ui, "DejaVu Sans", sans-serif';
        c.fillText(this.mode === 'incoming' ? 'mobile · 11:47 PM' : '00:0' + (Math.floor(time) % 9), w / 2, 208);
      } else if (this.mode === 'outgoing') {
        c.fillStyle = 'rgba(255,255,255,0.7)';
        c.font = '600 20px system-ui, "DejaVu Sans", sans-serif';
        c.fillText('OUTGOING CALL', w / 2, 84);
        c.fillStyle = '#ffffff';
        c.font = '700 44px system-ui, "DejaVu Sans", sans-serif';
        c.fillText('MY NUMBER', w / 2, 148);
        c.fillStyle = 'rgba(255,120,90,0.92)';
        c.font = '700 27px system-ui, "DejaVu Sans", sans-serif';
        c.fillText('DESTINATION: YESTERDAY', w / 2, 196);
        c.fillStyle = 'rgba(255,255,255,0.62)';
        c.font = '500 23px system-ui, "DejaVu Sans", sans-serif';
        c.fillText('11:47 PM', w / 2, 236);
      }

      // avatar circle with initials
      c.beginPath();
      c.arc(w / 2, 330, 58, 0, Math.PI * 2);
      c.fillStyle = 'rgba(255,255,255,0.09)';
      c.fill();
      c.strokeStyle = 'rgba(255,255,255,0.25)';
      c.lineWidth = 1.5;
      c.stroke();
      c.fillStyle = 'rgba(255,255,255,0.8)';
      c.font = '600 42px system-ui, "DejaVu Sans", sans-serif';
      c.fillText('A', w / 2, 346);

      // accept / decline pills
      c.fillStyle = this.mode === 'outgoing' ? 'rgba(255,90,70,0.92)' : 'rgba(70,200,120,0.92)';
      c.beginPath();
      c.arc(w / 2, h - 118, 40, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = this.mode === 'outgoing' ? 'rgba(120,130,150,0.5)' : 'rgba(220,70,60,0.85)';
      c.beginPath();
      c.arc(w / 2, h - 232, 34, 0, Math.PI * 2);
      c.fill();

      // faint vertical light spill on the glass
      const sheen = c.createLinearGradient(0, 0, w, h);
      sheen.addColorStop(0, 'rgba(255,255,255,0.05)');
      sheen.addColorStop(0.4, 'rgba(255,255,255,0.0)');
      sheen.addColorStop(1, 'rgba(255,255,255,0.03)');
      c.fillStyle = sheen;
      c.fillRect(0, 0, w, h);
    }
    this.texture.needsUpdate = true;
    this.glowLight.intensity = this.mode === 'off' ? 0 : this.mode === 'outgoing' ? 0.22 : 0.26;
    (this.screenMesh.material as THREE.MeshStandardMaterial).emissiveIntensity =
      this.mode === 'off' ? 0 : this.mode === 'outgoing' ? 0.85 : 0.8;
  }
}

export class DigitalClock {
  group = new THREE.Group();
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private texture: THREE.CanvasTexture;
  private glow: THREE.Mesh;
  private last = '';
  minutes = 47;

  constructor(private M: MaterialLib) {
    const body = new THREE.Mesh(roundedBox(0.19, 0.078, 0.07, 0.012, 2), M.matteBlack);
    body.castShadow = true;
    body.receiveShadow = true;
    this.group.add(body);

    this.canvas = document.createElement('canvas');
    this.canvas.width = 380;
    this.canvas.height = 150;
    this.ctx = this.canvas.getContext('2d')!;
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.anisotropy = 4;

    const faceMat = new THREE.MeshStandardMaterial({
      map: this.texture,
      emissiveMap: this.texture,
      emissive: new THREE.Color(1, 1, 1),
      emissiveIntensity: 1.5,
      roughness: 0.25,
    });
    const face = new THREE.Mesh(new THREE.PlaneGeometry(0.165, 0.065), faceMat);
    face.position.z = 0.0355;
    this.group.add(face);

    this.glow = new THREE.Mesh(
      new THREE.PlaneGeometry(0.5, 0.34),
      new THREE.MeshBasicMaterial({
        color: 0xff3a1c,
        transparent: true,
        opacity: 0.0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.glow.position.z = 0.04;
    this.group.add(this.glow);
    this.render();
  }

  setMinutes(m: number) {
    this.minutes = m;
  }

  private render() {
    const key = String(this.minutes);
    if (key === this.last) return;
    this.last = key;
    const c = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    c.fillStyle = '#060304';
    c.fillRect(0, 0, w, h);
    const txt = `11:${String(this.minutes).padStart(2, '0')}`;
    // seven-segment style: we draw with a condensed monospace + glow
    c.font = '700 104px "DejaVu Sans Mono", monospace';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.shadowColor = 'rgba(255,60,20,0.95)';
    c.shadowBlur = 26;
    c.fillStyle = '#ff4a22';
    c.fillText(txt, w / 2 - 22, h / 2 + 2);
    c.shadowBlur = 0;
    c.fillStyle = 'rgba(255,80,40,0.85)';
    c.font = '600 30px system-ui, "DejaVu Sans", sans-serif';
    c.fillText('PM', w - 34, h / 2 + 34);
    this.texture.needsUpdate = true;
  }

  update(time: number) {
    this.render();
    // subtle flicker of the LED segments
    (this.glow.material as THREE.MeshBasicMaterial).opacity = 0.055 + 0.012 * Math.sin(time * 9.0);
  }
}

export class EmergencyLantern {
  group = new THREE.Group();
  light: THREE.PointLight;
  spot: THREE.SpotLight;
  private core: THREE.Mesh;
  private switchLever: THREE.Mesh;
  glowSprite: THREE.Sprite;
  on = false;
  lever = 0;

  constructor(private M: MaterialLib) {
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.095, 0.05, 20), M.darkMetal);
    base.position.y = 0.025;
    base.castShadow = true;
    base.receiveShadow = true;
    this.group.add(base);

    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.075, 0.03, 18), M.metal);
    collar.position.y = 0.062;
    this.group.add(collar);

    // glass chimney
    const glass = new THREE.Mesh(
      new THREE.CylinderGeometry(0.062, 0.062, 0.16, 20, 1, true),
      new THREE.MeshPhysicalMaterial({
        color: 0xffe0b0,
        roughness: 0.06,
        metalness: 0,
        transparent: true,
        opacity: 0.24,
        side: THREE.DoubleSide,
        clearcoat: 1,
      })
    );
    glass.position.y = 0.16;
    this.group.add(glass);

    // emissive filament / diffuser
    this.core = new THREE.Mesh(
      new THREE.CylinderGeometry(0.032, 0.04, 0.13, 14),
      new THREE.MeshStandardMaterial({
        color: 0x2a1a08,
        emissive: new THREE.Color(1.0, 0.72, 0.38),
        emissiveIntensity: 0,
        roughness: 0.4,
      })
    );
    this.core.position.y = 0.155;
    this.group.add(this.core);

    const top = new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.062, 0.035, 18), M.darkMetal);
    top.position.y = 0.258;
    top.castShadow = true;
    this.group.add(top);

    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.007, 8, 20, Math.PI), M.metal);
    handle.position.y = 0.276;
    this.group.add(handle);

    // rocker switch on the base
    this.switchLever = new THREE.Mesh(roundedBox(0.018, 0.026, 0.014, 0.003), M.whitePlastic);
    this.switchLever.position.set(0, 0.05, 0.088);
    this.group.add(this.switchLever);

    this.light = new THREE.PointLight(0xffb765, 0, 9, 1.8);
    this.light.position.set(0, 0.17, 0);
    this.group.add(this.light);

    // the lamp is also the story's shadow-casting practical
    this.spot = new THREE.SpotLight(0xffb066, 0, 11, 1.15, 0.85, 1.6);
    this.spot.position.set(0, 0.19, 0);
    this.spot.target.position.set(0.6, 0.9, -2.6);
    this.spot.castShadow = true;
    this.spot.shadow.mapSize.set(1024, 1024);
    this.spot.shadow.bias = -0.0012;
    this.spot.shadow.radius = 3;
    this.group.add(this.spot, this.spot.target);

    const spriteMat = new THREE.SpriteMaterial({
      color: 0xffc07a,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.glowSprite = new THREE.Sprite(spriteMat);
    this.glowSprite.scale.set(0.55, 0.55, 1);
    this.glowSprite.position.y = 0.17;
    this.group.add(this.glowSprite);
  }

  setState(on: boolean, lever: number) {
    this.on = on;
    this.lever = lever;
    this.switchLever.rotation.x = -0.25 + lever * 0.5;
  }

  update(flicker = 0) {
    const k = this.on ? 1 : 0;
    const f = 1 + flicker;
    this.light.intensity = k * 2.55 * f;
    this.spot.intensity = k * 2.1 * f;
    (this.core.material as THREE.MeshStandardMaterial).emissiveIntensity = k * (3.2 + flicker * 2);
    (this.glowSprite.material as THREE.SpriteMaterial).opacity = k * 0.5 * f;
  }
}

/** Tangled charging cable lying across the desk. */
export function buildCable(M: MaterialLib, pts: [number, number, number][]): THREE.Mesh {
  const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)));
  const geo = new THREE.TubeGeometry(curve, 48, 0.0042, 6, false);
  const m = new THREE.Mesh(geo, M.whitePlastic);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}
