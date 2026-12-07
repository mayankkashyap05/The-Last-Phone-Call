import * as THREE from 'three';
import { MaterialLib, roundedBox } from './materials';
import { rng } from '../core/anim';

/**
 * The apartment — built once, reused by all twelve scenes.
 *
 * A small lived-in bachelor flat in an Indian city at night:
 *   x ∈ [-2.30, 2.30]  z ∈ [-2.70, 2.70]  ceiling 2.72 m
 *   back wall (the shadow wall) .......... z = -2.70
 *   window wall .......................... x = -2.30
 *   bed .................................. right wall, mid depth
 *   desk ................................. back wall, right of centre
 *
 * Every object is a real mesh with bevels, material wear and (where it
 * matters for the story) a dynamic hook. Nothing is a placeholder cube.
 */

export const ROOM = {
  minX: -2.3, maxX: 2.3,
  minZ: -2.7, maxZ: 2.7,
  height: 2.72,
  wallZ: -2.7,
  desk: { x: 0.3, z: -2.34, w: 1.6, d: 0.64, top: 0.755 },
  bed: { x: 1.62, z: -0.5, w: 1.02, l: 2.02, top: 0.52 },
  lanternTable: { x: -1.02, z: 0.42, h: 0.5 },
  window: { z0: -1.6, z1: 0.9, y0: 0.95, y1: 2.18 },
  chair: { x: 0.3, z: -1.78 },
  switch: { x: 1.62, y: 1.18, z: -2.685 },
  heroStand: { x: 0.28, z: -1.28 },
};

export interface RoomRefs {
  group: THREE.Group;
  curtainLeft: THREE.Mesh;
  curtainRight: THREE.Mesh;
  ceilingLight: THREE.Mesh;
  ceilingLightHousing: THREE.Mesh;
  cityBackdrop: THREE.Mesh;
  switchPlate: THREE.Group;
  dust: THREE.Points;
}

const box = (w: number, h: number, d: number, r = 0.012) => roundedBox(w, h, d, r, 2);

function mesh(
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  pos: [number, number, number],
  rot: [number, number, number] = [0, 0, 0],
  shadows = true
) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(...pos);
  m.rotation.set(...rot);
  m.castShadow = shadows;
  m.receiveShadow = true;
  return m;
}

export function buildApartment(M: MaterialLib, tex: { city: THREE.Texture }): RoomRefs {
  const group = new THREE.Group();
  group.name = 'apartment';
  const R = ROOM;

  // ---------------------------------------------------------------- shell
  const wallMat = M.wallPlaster.clone();
  wallMat.map = M.wallPlaster.map!.clone();
  (wallMat.map as THREE.Texture).needsUpdate = true;

  const floor = mesh(new THREE.PlaneGeometry(R.maxX - R.minX, R.maxZ - R.minZ), M.floor, [
    (R.minX + R.maxX) / 2, 0, (R.minZ + R.maxZ) / 2,
  ], [-Math.PI / 2, 0, 0], false);
  group.add(floor);

  // back wall (receives the supernatural shadow)
  group.add(mesh(new THREE.BoxGeometry(R.maxX - R.minX, R.height, 0.1), wallMat, [0, R.height / 2, R.wallZ - 0.05], [0, 0, 0], false));

  // right wall
  group.add(
    mesh(new THREE.BoxGeometry(0.1, R.height, R.maxZ - R.minZ), wallMat, [R.maxX + 0.05, R.height / 2, 0], [0, 0, 0], false)
  );

  // left wall, split around the window opening
  const W = R.window;
  const leftWallPieces: Array<[number, number, number]> = [
    [R.minZ, W.z0, (W.z0 + R.minZ) / 2],
    [W.z1, R.maxZ, (W.z1 + R.maxZ) / 2],
  ];
  for (const [z0, z1, zc] of leftWallPieces) {
    group.add(mesh(new THREE.BoxGeometry(0.1, R.height, z1 - z0), wallMat, [R.minX - 0.05, R.height / 2, zc], [0, 0, 0], false));
  }
  group.add(mesh(new THREE.BoxGeometry(0.1, W.y0, W.z1 - W.z0), wallMat, [R.minX - 0.05, W.y0 / 2, (W.z0 + W.z1) / 2], [0, 0, 0], false));
  group.add(
    mesh(new THREE.BoxGeometry(0.1, R.height - W.y1, W.z1 - W.z0), wallMat, [
      R.minX - 0.05, W.y1 + (R.height - W.y1) / 2, (W.z0 + W.z1) / 2,
    ], [0, 0, 0], false)
  );

  // front wall with a door opening (depth for reverse compositions)
  group.add(mesh(new THREE.BoxGeometry(1.4, R.height, 0.1), wallMat, [-1.6, R.height / 2, R.maxZ + 0.05], [0, 0, 0], false));
  group.add(mesh(new THREE.BoxGeometry(1.2, R.height, 0.1), wallMat, [1.7, R.height / 2, R.maxZ + 0.05], [0, 0, 0], false));
  group.add(mesh(new THREE.BoxGeometry(1.2, R.height - 2.05, 0.1), wallMat, [-0.3, 2.05 + (R.height - 2.05) / 2, R.maxZ + 0.05], [0, 0, 0], false));
  // door leaf, ajar
  group.add(mesh(new THREE.BoxGeometry(0.86, 2.02, 0.045), M.woodDark, [-1.12, 1.01, R.maxZ - 0.06], [0, 0.5, 0]));

  // ceiling
  group.add(mesh(new THREE.BoxGeometry(R.maxX - R.minX, 0.08, R.maxZ - R.minZ), M.wallPlaster, [0, R.height + 0.04, 0], [0, 0, 0], false));

  // skirting boards
  const skirtMat = new THREE.MeshStandardMaterial({ color: 0x8f8878, roughness: 0.7 });
  group.add(mesh(box(4.6, 0.1, 0.03, 0.006), skirtMat, [0, 0.05, R.wallZ + 0.015]));
  group.add(mesh(box(0.03, 0.1, 5.4, 0.006), skirtMat, [R.maxX - 0.015, 0.05, 0]));

  // ------------------------------------------------------------- window
  const winFrameMat = new THREE.MeshStandardMaterial({ color: 0xdad6cc, roughness: 0.6 });
  const wcx = R.minX + 0.02;
  const wcz = (W.z0 + W.z1) / 2;
  const wcy = (W.y0 + W.y1) / 2;
  const frame = new THREE.Group();
  const zLen = W.z1 - W.z0;
  const yLen = W.y1 - W.y0;
  frame.add(mesh(box(0.13, 0.075, zLen + 0.1, 0.01), winFrameMat, [wcx, W.y1 + 0.02, wcz]));
  frame.add(mesh(box(0.13, 0.075, zLen + 0.1, 0.01), winFrameMat, [wcx, W.y0 - 0.02, wcz]));
  frame.add(mesh(box(0.13, yLen, 0.07, 0.01), winFrameMat, [wcx, wcy, W.z0 - 0.02]));
  frame.add(mesh(box(0.13, yLen, 0.07, 0.01), winFrameMat, [wcx, wcy, W.z1 + 0.02]));
  frame.add(mesh(box(0.09, yLen, 0.05, 0.008), winFrameMat, [wcx - 0.01, wcy, wcz]));
  frame.add(mesh(box(0.09, 0.05, zLen, 0.008), winFrameMat, [wcx - 0.01, wcy + 0.06, wcz]));
  // sill
  frame.add(mesh(box(0.26, 0.05, zLen + 0.16, 0.012), winFrameMat, [R.minX + 0.06, W.y0 - 0.06, wcz]));
  // glass
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(zLen, yLen), M.windowGlass);
  glass.rotation.y = Math.PI / 2;
  glass.position.set(R.minX + 0.03, wcy, wcz);
  frame.add(glass);
  group.add(frame);

  // night city beyond the glass
  const cityGeo = new THREE.PlaneGeometry(9, 5.2);
  const cityMat = new THREE.MeshBasicMaterial({ map: tex.city, color: 0x9aa2b4, toneMapped: true });
  const city = new THREE.Mesh(cityGeo, cityMat);
  city.rotation.y = Math.PI / 2;
  city.position.set(R.minX - 2.1, 1.5, 0.2);
  city.receiveShadow = false;
  group.add(city);

  // curtain rail + two heavy navy panels
  const railMat = M.darkMetal;
  group.add(mesh(new THREE.CylinderGeometry(0.014, 0.014, zLen + 0.5, 10), railMat, [R.minX + 0.17, W.y1 + 0.18, wcz], [Math.PI / 2, 0, 0]));

  const curtainGeo = (w: number, h: number, folds: number, seed: number) => {
    const g = new THREE.PlaneGeometry(w, h, folds * 8, 6);
    const pos = g.attributes.position as THREE.BufferAttribute;
    const r = rng(seed);
    const phase = r() * 6.28;
    for (let i = 0; i < pos.count; i++) {
      const u = (pos.getX(i) + w / 2) / w;
      const v = (pos.getY(i) + h / 2) / h;
      const fold = Math.sin(u * folds * Math.PI * 2 + phase) * 0.035 * (0.5 + 0.8 * v);
      const gather = Math.sin(u * 11.0 + phase) * 0.012;
      pos.setZ(i, fold + gather);
      pos.setX(i, pos.getX(i) * (1 - 0.06 * v));
    }
    g.computeVertexNormals();
    return g;
  };

  const curtainMat = M.curtain;
  const cH = W.y1 - 0.02;
  const curtainRight = mesh(curtainGeo(0.78, cH, 5, 5), curtainMat, [R.minX + 0.22, cH / 2 + 0.04, W.z0 - 0.12], [0, Math.PI / 2, 0]);
  const curtainLeft = mesh(curtainGeo(0.95, cH, 6, 9), curtainMat, [R.minX + 0.22, cH / 2 + 0.04, W.z1 + 0.2], [0, Math.PI / 2, 0]);
  curtainLeft.castShadow = false; // thin fabric: keep shadow map cost down, a decal stands in
  curtainRight.castShadow = false;
  group.add(curtainRight, curtainLeft);

  // ---------------------------------------------------------------- desk
  const D = R.desk;
  const desk = new THREE.Group();
  desk.position.set(D.x, 0, D.z);
  desk.add(mesh(box(D.w, 0.055, D.d, 0.018), M.teak, [0, D.top, 0]));
  desk.add(mesh(box(D.w - 0.09, 0.13, D.d - 0.08, 0.012), M.teak, [0, D.top - 0.09, 0]));
  // legs with slight taper + stretcher
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      desk.add(
        mesh(
          new THREE.CylinderGeometry(0.021, 0.028, D.top - 0.16, 10),
          M.woodDark,
          [sx * (D.w / 2 - 0.07), (D.top - 0.16) / 2, sz * (D.d / 2 - 0.07)]
        )
      );
    }
  }
  desk.add(mesh(box(D.w - 0.2, 0.03, 0.03, 0.006), M.woodDark, [0, 0.22, -D.d / 2 + 0.07]));
  // drawer + brass knob
  desk.add(mesh(box(0.52, 0.16, 0.02, 0.008), M.teak, [D.w / 2 - 0.42, D.top - 0.1, D.d / 2 - 0.035]));
  desk.add(mesh(new THREE.SphereGeometry(0.016, 12, 10), M.metal, [D.w / 2 - 0.42, D.top - 0.1, D.d / 2 - 0.02]));
  group.add(desk);

  // ---------------------------------------------------------------- chair
  const C = R.chair;
  const chair = new THREE.Group();
  chair.position.set(C.x, 0, C.z);
  chair.rotation.y = -0.14;
  chair.add(mesh(box(0.44, 0.045, 0.42, 0.014), M.teak, [0, 0.45, 0]));
  chair.add(mesh(box(0.42, 0.5, 0.035, 0.014), M.teak, [0, 0.72, -0.19], [0.12, 0, 0]));
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      chair.add(mesh(new THREE.CylinderGeometry(0.017, 0.023, 0.45, 9), M.woodDark, [sx * 0.18, 0.225, sz * 0.17]));
    }
    chair.add(mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.42, 8), M.woodDark, [sx * 0.18, 0.24, -0.19], [Math.PI / 2, 0, 0]));
  }
  // folded shirt + towel thrown over the back
  const towel = mesh(box(0.3, 0.09, 0.2, 0.03), M.fabricGrey, [0.02, 0.55, -0.16], [0.2, 0.1, 0.06]);
  chair.add(towel);
  group.add(chair);

  // ----------------------------------------------------------------- bed
  const B = R.bed;
  const bed = new THREE.Group();
  bed.position.set(B.x, 0, B.z);
  bed.add(mesh(box(B.w, 0.22, B.l, 0.02), M.woodDark, [0, 0.22, 0]));
  bed.add(mesh(box(B.w + 0.05, 0.06, B.l + 0.05, 0.02), M.woodDark, [0, 0.42, 0]));
  // mattress with a soft, slightly sagging top
  const mattressGeo = new THREE.BoxGeometry(B.w - 0.04, 0.16, B.l - 0.04, 6, 3, 10);
  {
    const p = mattressGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i);
      if (y > 0.05) {
        const u = (p.getX(i) + B.w / 2) / B.w;
        const v = (p.getZ(i) + B.l / 2) / B.l;
        p.setY(i, y - 0.018 * Math.sin(v * Math.PI) * (1 - Math.abs(u - 0.5)));
      }
    }
    mattressGeo.computeVertexNormals();
  }
  bed.add(mesh(mattressGeo, M.whitePlastic, [0, 0.5, 0]));
  // dark grey blanket with folds, pushed toward the foot of the bed
  const blanketGeo = new THREE.PlaneGeometry(B.w + 0.02, B.l * 0.62, 14, 16);
  {
    const p = blanketGeo.attributes.position as THREE.BufferAttribute;
    const r = rng(77);
    for (let i = 0; i < p.count; i++) {
      const u = (p.getX(i) + B.w / 2) / B.w;
      const v = (p.getY(i) + (B.l * 0.62) / 2) / (B.l * 0.62);
      const fold = Math.sin(u * 8.2 + r() * 0.2) * 0.012 + Math.sin(v * 9.0) * 0.008 + Math.sin(u * 17 + v * 12) * 0.004;
      p.setZ(i, fold + 0.03 * v * v);
    }
    blanketGeo.computeVertexNormals();
  }
  const blanket = mesh(blanketGeo, M.bedding, [0, 0.6, 0.42], [-Math.PI / 2 + 0.02, 0, 0]);
  bed.add(blanket);
  // pillows
  for (const [px, pz, ry] of [[-0.2, -0.78, 0.12], [0.22, -0.8, -0.15]] as const) {
    const pg = new THREE.SphereGeometry(0.21, 14, 10);
    pg.scale(1.0, 0.42, 0.72);
    const pil = mesh(pg, M.whitePlastic, [px, 0.62, pz], [0, ry, 0]);
    bed.add(pil);
  }
  // headboard
  bed.add(mesh(box(B.w + 0.06, 0.5, 0.05, 0.02), M.woodDark, [0, 0.72, -B.l / 2 - 0.01]));
  group.add(bed);

  // ------------------------------------------------------------ wardrobe
  const wardrobe = new THREE.Group();
  wardrobe.position.set(R.maxX - 0.32, 0, 1.72);
  wardrobe.add(mesh(box(0.6, 2.05, 1.1, 0.02), M.woodDark, [0, 1.03, 0]));
  for (const s of [-1, 1]) {
    wardrobe.add(mesh(box(0.03, 1.9, 0.5, 0.01), M.teak, [-0.29, 1.05, s * 0.26]));
    wardrobe.add(mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.12, 8), M.metal, [-0.32, 1.05, s * 0.07], [Math.PI / 2, 0, 0]));
  }
  group.add(wardrobe);

  // ------------------------------------------------- nightstand + lantern
  const T = R.lanternTable;
  const nightstand = new THREE.Group();
  nightstand.position.set(T.x, 0, T.z);
  nightstand.add(mesh(box(0.44, 0.04, 0.4, 0.012), M.teak, [0, T.h, 0]));
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      nightstand.add(mesh(new THREE.CylinderGeometry(0.014, 0.018, T.h, 8), M.woodDark, [sx * 0.17, T.h / 2, sz * 0.15]));
    }
  }
  nightstand.add(mesh(box(0.4, 0.02, 0.36, 0.008), M.woodDark, [0, 0.14, 0]));
  // a mug, a book and a phone charger on the nightstand
  const mug = mesh(new THREE.CylinderGeometry(0.042, 0.036, 0.09, 14, 1, true), M.whitePlastic, [0.13, T.h + 0.05, 0.1]);
  nightstand.add(mug);
  nightstand.add(mesh(new THREE.TorusGeometry(0.028, 0.007, 6, 12), M.whitePlastic, [0.13 + 0.05, T.h + 0.05, 0.1], [0, 0, 0]));
  nightstand.add(mesh(box(0.16, 0.025, 0.22, 0.006), M.paper, [-0.11, T.h + 0.035, -0.02], [0, 0.3, 0]));
  nightstand.add(mesh(box(0.15, 0.018, 0.2, 0.005), M.woodDark, [-0.11, T.h + 0.056, -0.01], [0, 0.36, 0]));
  group.add(nightstand);

  // ------------------------------------------------- wall shelf and books
  const shelfMat = M.teak;
  group.add(mesh(box(1.1, 0.035, 0.2, 0.008), shelfMat, [-1.25, 1.62, R.wallZ + 0.11]));
  for (const bx of [-1.62, -0.88]) {
    group.add(mesh(box(0.02, 0.16, 0.16, 0.005), M.woodDark, [bx, 1.53, R.wallZ + 0.09]));
  }
  const bookColors = [0x7a3b2e, 0x2f4858, 0x6b6b3a, 0x3f3a48, 0x8a6a3a, 0x25402f];
  const r = rng(1234);
  let bx = -1.72;
  for (let i = 0; i < 11; i++) {
    const w = 0.022 + r() * 0.03;
    const h = 0.16 + r() * 0.075;
    const mat = new THREE.MeshStandardMaterial({ color: bookColors[i % bookColors.length], roughness: 0.85 });
    const book = mesh(box(w, h, 0.14 + r() * 0.03, 0.004), mat, [bx + w / 2, 1.64 + h / 2, R.wallZ + 0.11], [0, 0.02 * (r() - 0.5), 0]);
    group.add(book);
    bx += w + 0.004;
    if (i === 5) bx += 0.12;
  }
  // a leaning stack of papers on the shelf
  group.add(mesh(box(0.2, 0.05, 0.15, 0.004), M.paper, [-0.82, 1.66, R.wallZ + 0.12], [0, 0.1, 0.04]));

  // ----------------------------------------------------- wall art / frames
  const frameArt = (x: number, y: number, w: number, h: number, tint: number) => {
    const g = new THREE.Group();
    const outer = mesh(box(w, h, 0.028, 0.006), M.woodDark, [0, 0, 0]);
    const canvasMat = new THREE.MeshStandardMaterial({ color: tint, roughness: 0.92 });
    const art = mesh(new THREE.PlaneGeometry(w - 0.05, h - 0.05), canvasMat, [0, 0, 0.017]);
    g.add(outer, art);
    g.position.set(x, y, R.wallZ + 0.03);
    return g;
  };
  group.add(frameArt(-0.55, 1.86, 0.36, 0.46, 0x6a5b46));
  group.add(frameArt(-1.7, 1.95, 0.3, 0.24, 0x3c4a55));

  // ------------------------------------------------------- switchboard
  const switchPlate = new THREE.Group();
  const plateMat = new THREE.MeshStandardMaterial({ color: 0xd7d2c4, roughness: 0.5 });
  switchPlate.position.set(R.switch.x, R.switch.y, R.switch.z + 0.012);
  switchPlate.add(mesh(box(0.16, 0.1, 0.012, 0.004), plateMat, [0, 0, 0]));
  for (const [i, sx] of [-0.045, 0, 0.045].entries()) {
    const rocker = mesh(box(0.028, 0.05, 0.014, 0.003), plateMat, [sx, 0, 0.008], [i === 0 ? 0.1 : 0, 0, 0]);
    switchPlate.add(rocker);
  }
  group.add(switchPlate);

  // ------------------------------------------------------- ceiling light
  const housing = mesh(box(1.15, 0.06, 0.14, 0.012), M.whitePlastic, [0.1, R.height - 0.05, -0.35]);
  const tubeMat = M.emissiveCool.clone();
  const tube = mesh(new THREE.CylinderGeometry(0.017, 0.017, 1.05, 10), tubeMat, [0.1, R.height - 0.085, -0.35], [0, 0, Math.PI / 2]);
  tube.castShadow = false;
  group.add(housing, tube);

  // fan (a still, dusty ceiling fan reads instantly as "Indian apartment")
  const fan = new THREE.Group();
  fan.position.set(0.1, R.height - 0.22, 0.55);
  fan.add(mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.12, 12), M.whitePlastic, [0, 0.06, 0]));
  for (let i = 0; i < 3; i++) {
    const blade = mesh(box(0.66, 0.014, 0.14, 0.006), M.whitePlastic, [0, 0, 0]);
    blade.position.set(Math.cos((i * Math.PI * 2) / 3) * 0.36, 0.02, Math.sin((i * Math.PI * 2) / 3) * 0.36);
    blade.rotation.y = -(i * Math.PI * 2) / 3;
    blade.rotation.z = 0.06;
    fan.add(blade);
  }
  group.add(fan);

  // ----------------------------------------------------------------- AC
  const ac = new THREE.Group();
  ac.position.set(R.maxX - 0.16, 2.14, -0.5);
  ac.add(mesh(box(0.34, 0.3, 0.86, 0.03), M.whitePlastic, [0, 0, 0]));
  ac.add(mesh(box(0.02, 0.16, 0.78, 0.01), M.darkMetal, [-0.17, -0.02, 0]));
  group.add(ac);

  // ---------------------------------------------------------------- rug
  const rugGeo = new THREE.PlaneGeometry(2.5, 1.95, 1, 1);
  const rugMat = new THREE.MeshStandardMaterial({ color: 0x5a3b32, roughness: 0.98 });
  group.add(mesh(rugGeo, rugMat, [0.15, 0.012, 0.35], [-Math.PI / 2, 0, 0.02]));
  const rugBorderMat = new THREE.MeshStandardMaterial({ color: 0x3d2a26, roughness: 0.98 });
  group.add(mesh(new THREE.PlaneGeometry(2.32, 1.78), rugBorderMat, [0.15, 0.014, 0.35], [-Math.PI / 2, 0, 0.02]));

  // ------------------------------------------------- dusty air particles
  const dustGeo = new THREE.BufferGeometry();
  const n = 260;
  const dp = new Float32Array(n * 3);
  const dr = rng(99);
  for (let i = 0; i < n; i++) {
    dp[i * 3] = (dr() - 0.5) * 4.2;
    dp[i * 3 + 1] = dr() * 2.6;
    dp[i * 3 + 2] = (dr() - 0.5) * 4.6;
  }
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dp, 3));
  const dustMat = new THREE.PointsMaterial({
    color: 0xcfd8e4,
    size: 0.012,
    sizeAttenuation: true,
    transparent: true,
    opacity: 0.32,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const dust = new THREE.Points(dustGeo, dustMat);
  group.add(dust);

  return {
    group,
    curtainLeft,
    curtainRight,
    ceilingLight: tube,
    ceilingLightHousing: housing,
    cityBackdrop: city,
    switchPlate,
    dust,
  };
}
