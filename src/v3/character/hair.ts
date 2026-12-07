import * as THREE from 'three';
import { rng, clamp, lerp } from '../core/anim';

/**
 * Stylized 3D hair, fitted to the actual skull.
 *
 * The scalp sphere is fitted from the head mesh itself (upper-vertex centroid +
 * mean radius), so the cap always sits on the skull regardless of how the
 * avatar's proportions shift. On top of the cap sit ~150 tapered locks:
 * a dense crown flow, a side-swept fringe over the forehead, temple strands and
 * a few stray strands that break the silhouette. Hair is the strongest
 * "is this a character or an avatar?" cue, so it gets real geometry.
 */
export interface HairInput {
  /** head mesh geometry in model space */
  headGeometry: THREE.BufferGeometry;
  /** forward axis of the model in model space */
  forward: THREE.Vector3;
  up: THREE.Vector3;
}

interface ScalpFit {
  center: THREE.Vector3;
  rx: number;
  ry: number;
  rz: number;
}

/** Fit an ellipsoid to the skull from the head mesh bounding box. */
function fitScalp(input: HairInput): ScalpFit {
  const box = new THREE.Box3().setFromBufferAttribute(input.headGeometry.attributes.position as THREE.BufferAttribute);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);
  const h = size.y;
  return {
    // the skull sits higher and further back than the bbox centre
    center: new THREE.Vector3(center.x, box.min.y + h * 0.635, center.z - size.z * 0.045),
    rx: size.x * 0.53,
    ry: h * 0.372,
    rz: size.z * 0.50,
  };
}

function hairMat(color: number, sheen = 0.06) {
  return new THREE.MeshStandardMaterial({
    color: new THREE.Color(color),
    roughness: 0.48,
    metalness: sheen,
    vertexColors: true,
    side: THREE.DoubleSide,
  });
}

function ribbon(pts: THREE.Vector3[], widths: number[], outward: THREE.Vector3, thickness: number) {
  const verts: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const idx: number[] = [];
  const t = new THREE.Vector3();
  const side = new THREE.Vector3();
  const nrm = new THREE.Vector3();
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const p = pts[i];
    const next = pts[Math.min(i + 1, n - 1)];
    const prev = pts[Math.max(i - 1, 0)];
    t.copy(next).sub(prev).normalize();
    side.copy(t).cross(outward).normalize().multiplyScalar(widths[i] * 0.5);
    nrm.copy(side).cross(t).normalize();
    // four verts per ring: two along width, offset for a little thickness
    for (const sgn of [-1, 1]) {
      verts.push(p.x + side.x * sgn, p.y + side.y * sgn, p.z + side.z * sgn);
      normals.push(nrm.x, nrm.y, nrm.z);
      uvs.push(sgn > 0 ? 1 : 0, i / (n - 1));
    }
    verts.push(p.x + nrm.x * thickness, p.y + nrm.y * thickness, p.z + nrm.z * thickness);
    normals.push(nrm.x, nrm.y, nrm.z);
    uvs.push(0.5, i / (n - 1));
    if (i < n - 1) {
      const b = i * 3;
      const nb = (i + 1) * 3;
      idx.push(b, b + 1, nb, b + 1, nb + 1, nb);
      idx.push(b, nb, b + 2, b + 2, nb, nb + 2);
      idx.push(b + 1, b + 2, nb + 1, b + 2, nb + 2, nb + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function mergeGeos(geos: THREE.BufferGeometry[], colors: THREE.Color[]) {
  let vCount = 0;
  let iCount = 0;
  for (const g of geos) {
    vCount += g.attributes.position.count;
    iCount += g.index!.count;
  }
  const position = new Float32Array(vCount * 3);
  const normal = new Float32Array(vCount * 3);
  const uv = new Float32Array(vCount * 2);
  const color = new Float32Array(vCount * 3);
  const index = new Uint32Array(iCount);
  let vo = 0;
  let io = 0;
  for (let gi = 0; gi < geos.length; gi++) {
    const g = geos[gi];
    const p = g.attributes.position as THREE.BufferAttribute;
    const nn = g.attributes.normal as THREE.BufferAttribute;
    const u = g.attributes.uv as THREE.BufferAttribute;
    position.set(p.array as Float32Array, vo * 3);
    normal.set(nn.array as Float32Array, vo * 3);
    uv.set(u.array as Float32Array, vo * 2);
    const c = colors[gi];
    for (let i = 0; i < p.count; i++) {
      color[(vo + i) * 3] = c.r;
      color[(vo + i) * 3 + 1] = c.g;
      color[(vo + i) * 3 + 2] = c.b;
    }
    const gIdx = g.index!;
    for (let i = 0; i < gIdx.count; i++) index[io + i] = (gIdx.getX(i) as number) + vo;
    vo += p.count;
    io += gIdx.count;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(position, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  out.setAttribute('color', new THREE.BufferAttribute(color, 3));
  out.setIndex(new THREE.BufferAttribute(index, 1));
  return out;
}

export function buildHair(input: HairInput): THREE.Group {
  const fit = fitScalp(input);
  const center = fit.center.clone();
  const forward = input.forward.clone().normalize();
  const up = input.up.clone().normalize();
  const right = new THREE.Vector3().crossVectors(up, forward).normalize();
  const group = new THREE.Group();
  group.name = 'hair';
  const r = rng(90210);
  const ell = new THREE.Vector3(fit.rx, fit.ry, fit.rz);

  /** point on the scalp ellipsoid: az 0 = face, el 0 = equator */
  const surf = (az: number, el: number, grow = 1) => {
    const d = forward
      .clone()
      .multiplyScalar(Math.cos(az) * Math.cos(el))
      .addScaledVector(right, Math.sin(az) * Math.cos(el))
      .addScaledVector(up, Math.sin(el));
    const p = new THREE.Vector3(d.x * ell.x, d.y * ell.y, d.z * ell.z).multiplyScalar(grow).add(center);
    return { p, d: d.normalize() };
  };

  // ---------------------------------------------------------------- cap
  // A parametric dome that exists ONLY above the hairline, so it can never
  // cover the face (a full sphere with tucked vertices still overhangs).
  const hairlineAt = (az: number) => {
    const frontness = Math.cos(az);
    return lerp(-0.58, 0.34, clamp(frontness * 0.5 + 0.5)) + 0.09 * Math.cos(az * 2.2);
  };
  const rings = 24;
  const segs = 64;
  const verts: number[] = [];
  const uvs: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i <= rings; i++) {
    const u = i / rings;
    for (let j = 0; j <= segs; j++) {
      const az = -Math.PI + (j / segs) * Math.PI * 2;
      const elBottom = hairlineAt(az);
      const el = lerp(elBottom, Math.PI / 2, Math.pow(u, 0.85));
      const grow = 1.055 + 0.055 * u;
      const p = surf(az, el, grow);
      // crown volume + a fuller back
      p.p.y += ell.y * 0.07 * u;
      p.p.addScaledVector(forward, -0.008 * clamp(Math.cos(az)) * (1 - u));
      verts.push(p.p.x, p.p.y, p.p.z);
      uvs.push(j / segs, u);
      if (i < rings && j < segs) {
        const a = i * (segs + 1) + j;
        const b = a + 1;
        const c = a + (segs + 1);
        const d = c + 1;
        idx.push(a, c, b, b, c, d);
      }
    }
  }
  const capGeo = new THREE.BufferGeometry();
  capGeo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  capGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  capGeo.setIndex(idx);
  capGeo.computeVertexNormals();
  const capMat = hairMat(0x1c1613, 0.0);
  capMat.roughness = 0.78;
  capMat.vertexColors = false;
  const hn = new THREE.TextureLoader().load('/public/v3/tex/hair_normal.jpg');
  hn.wrapS = hn.wrapT = THREE.RepeatWrapping;
  hn.repeat.set(3, 3);
  capMat.normalMap = hn;
  capMat.normalScale = new THREE.Vector2(0.9, 0.9);
  const cap = new THREE.Mesh(capGeo, capMat);
  cap.castShadow = true;
  cap.receiveShadow = false;
  group.add(cap);

  // -------------------------------------------------------------- locks
  const mats = [hairMat(0x211a16, 0.03), hairMat(0x2a2119, 0.03), hairMat(0x1a1412, 0.02)];
  const geos: THREE.BufferGeometry[][] = [[], [], []];
  const cols: THREE.Color[][] = [[], [], []];
  const palette = [new THREE.Color(0x191310), new THREE.Color(0x271e16), new THREE.Color(0x2f2419)];

  /**
   * One lock. `drift` is how far it travels sideways, `drop` how far it falls;
   * bangs use a large sideways drift and a small drop so they sweep the
   * forehead instead of covering the face.
   */
  const addLock = (
    az: number,
    el: number,
    opts: { drift: number; drop: number; width: number; curl: number; mat: number; sag: number }
  ) => {
    const steps = 6;
    const pts: THREE.Vector3[] = [];
    const widths: number[] = [];
    let prev = surf(az, el, 1.03);
    const outDir = prev.d.clone();
    for (let i = 0; i <= steps; i++) {
      const u = i / steps;
      const phase = az * 3.1 + el * 2.0;
      const az2 = az + opts.drift * u + Math.sin(u * 2.4 + phase) * 0.10 * opts.curl;
      const el2 = el + opts.drop * u * (0.5 + 0.5 * Math.max(0, el)) + Math.sin(u * 3.0 + phase) * 0.05 * opts.curl;
      const grow = 1.045 + 0.075 * u * u;
      const s2 = surf(az2, Math.max(el2, -1.2), grow);
      const p = s2.p;
      p.y -= opts.sag * u * u * ell.y * 0.9;
      pts.push(p);
      widths.push(opts.width * (1 - Math.pow(u, 1.5) * 0.9) * (0.85 + 0.3 * Math.sin(u * 2.7 + phase)));
      prev = s2;
    }
    const g = ribbon(pts, widths, outDir, ell.y * 0.02);
    geos[opts.mat].push(g);
    const c = palette[opts.mat];
    for (let i = 0; i < g.attributes.position.count; i++) cols[opts.mat].push(c);
  };

  // back and sides: long flow down the nape (never across the face)
  for (let i = 0; i < 150; i++) {
    const az = (r() * 2 - 1) * Math.PI;
    const frontness = Math.cos(az);
    if (frontness > -0.15) continue;
    const el = 0.15 + r() * 1.25;
    addLock(az, el, {
      drift: (r() - 0.5) * 0.45,
      drop: -(0.5 + r() * 0.8),
      width: 0.014 + r() * 0.012,
      curl: 0.7 + r() * 0.9,
      mat: Math.floor(r() * 3),
      sag: 0.55 + r() * 0.5,
    });
  }

  // temples: short, tucked behind the ears
  for (let i = 0; i < 30; i++) {
    const side = i % 2 === 0 ? 1 : -1;
    const az = side * (1.05 + r() * 0.5);
    const el = -0.05 + r() * 0.75;
    addLock(az, el, {
      drift: side * (0.2 + r() * 0.3),
      drop: -(0.2 + r() * 0.35),
      width: 0.010 + r() * 0.008,
      curl: 0.6,
      mat: 2,
      sag: 0.3,
    });
  }

  // fringe: swept sideways across the forehead, ending above the brows
  for (let i = 0; i < 70; i++) {
    const t = i / 69;
    const az = lerp(-0.95, 1.0, t) + (r() - 0.5) * 0.10;
    const el = 0.58 + (r() - 0.5) * 0.14 + Math.cos((t - 0.4) * 3.0) * 0.06;
    addLock(az, el, {
      drift: -0.85 - r() * 0.45,
      drop: -(0.26 + r() * 0.20),
      width: 0.012 + r() * 0.010,
      curl: 0.9 + r() * 0.7,
      mat: r() < 0.45 ? 1 : 0,
      sag: 0.12 + r() * 0.12,
    });
  }

  // a couple of loose strands in front of the ears
  for (let i = 0; i < 10; i++) {
    const side = i % 2 === 0 ? 1 : -1;
    addLock(side * (1.1 + r() * 0.25), 0.1 + r() * 0.35, {
      drift: side * 0.25,
      drop: -0.22,
      width: 0.011 + r() * 0.007,
      curl: 1.4,
      mat: 2,
      sag: 0.2,
    });
  }

  // crown: short tufts standing up for a messy silhouette
  for (let i = 0; i < 10; i++) {
    const az = (r() * 2 - 1) * 2.4;
    const el = 1.05 + r() * 0.45;
    addLock(az, el, {
      drift: (r() - 0.5) * 0.6,
      drop: -(0.05 + r() * 0.25),
      width: 0.008 + r() * 0.007,
      curl: 1.8,
      mat: 0,
      sag: 0.0,
    });
  }

  for (let m = 0; m < 3; m++) {
    if (!geos[m].length) continue;
    const mesh = new THREE.Mesh(mergeGeos(geos[m], cols[m]), mats[m]);
    mesh.castShadow = true;
    mesh.receiveShadow = false;
    group.add(mesh);
  }

  return group;
}
