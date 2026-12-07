import * as THREE from 'three';

/**
 * FK/IK pose engine for the 73-joint Mixamo rig.
 *
 * Poses are authored as *character-space* rotation deltas (x right, y up,
 * z forward). A delta is applied as a world-space rotation at the joint, so
 * the same numbers mean the same thing on any bone regardless of the odd rest
 * orientations Mixamo exports. Poses are pure functions of time — there is no
 * state carried between frames.
 */

const IDENT = new THREE.Quaternion();
const _p = new THREE.Quaternion();
const _l = new THREE.Quaternion();
const _w = new THREE.Quaternion();
const _e = new THREE.Euler();
const _axis = new THREE.Vector3();
const _v = new THREE.Vector3();
const _v2 = new THREE.Vector3();

export type BoneMap = Record<string, THREE.Bone>;

export class Rig {
  bones: BoneMap = {};
  restLocal: Record<string, THREE.Quaternion> = {};
  restLocalPos: Record<string, THREE.Vector3> = {};
  restWorldDir: Record<string, THREE.Vector3> = {};
  order: THREE.Bone[] = [];
  private deltas: Record<string, THREE.Quaternion> = {};
  private positions: Record<string, THREE.Vector3> = {};

  constructor(public root: THREE.Object3D) {
    root.traverse((o) => {
      if ((o as THREE.Bone).isBone) {
        const b = o as THREE.Bone;
        this.bones[b.name] = b;
        this.restLocal[b.name] = b.quaternion.clone();
        this.restLocalPos[b.name] = b.position.clone();
      }
    });
    this.root.updateMatrixWorld(true);
    // rest world direction = toward the (first) child bone
    for (const name in this.bones) {
      const b = this.bones[name];
      const child = b.children.find((c) => (c as THREE.Bone).isBone) as THREE.Bone | undefined;
      if (child) {
        _v.setFromMatrixPosition(b.matrixWorld);
        _v2.setFromMatrixPosition(child.matrixWorld);
        this.restWorldDir[name] = _v2.clone().sub(_v).normalize();
      } else {
        this.restWorldDir[name] = new THREE.Vector3(0, 1, 0);
      }
    }
  }

  reset() {
    for (const k in this.deltas) delete this.deltas[k];
    for (const k in this.positions) delete this.positions[k];
  }

  /** World-space rotation delta at a joint. Angles in radians. */
  rot(name: string, x: number, y: number, z: number) {
    const b = this.bones[name];
    if (!b) return;
    if (!this.deltas[name]) this.deltas[name] = new THREE.Quaternion();
    _e.set(x, y, z, 'YXZ');
    _p.setFromEuler(_e);
    this.deltas[name].copy(_p);
  }

  /** Compose extra rotation on top of an existing delta. */
  rotAdd(name: string, x: number, y: number, z: number) {
    const b = this.bones[name];
    if (!b) return;
    if (!this.deltas[name]) this.deltas[name] = new THREE.Quaternion();
    _e.set(x, y, z, 'YXZ');
    _p.setFromEuler(_e);
    this.deltas[name].multiply(_p);
  }

  translate(name: string, x: number, y: number, z: number) {
    if (!this.positions[name]) this.positions[name] = new THREE.Vector3();
    this.positions[name].set(x, y, z);
  }

  /** Resolve all deltas into local bone quaternions (single DFS). */
  commit() {
    const walk = (obj: THREE.Object3D, parentWorld: THREE.Quaternion) => {
      let world = parentWorld;
      const bone = obj as THREE.Bone;
      if (bone.isBone && this.restLocal[bone.name]) {
        const rest = this.restLocal[bone.name];
        const d = this.deltas[bone.name] || IDENT;
        // local = P⁻¹ · R · P · rest
        _l.copy(parentWorld).invert().multiply(d).multiply(parentWorld).multiply(rest);
        bone.quaternion.copy(_l);
        _w.copy(parentWorld).multiply(_l);
        world = _w.clone();
        const posDelta = this.positions[bone.name];
        if (posDelta) bone.position.copy(this.restLocalPos[bone.name]).add(posDelta);
        else bone.position.copy(this.restLocalPos[bone.name]);
      }
      for (const c of obj.children) walk(c, world);
    };
    walk(this.root, IDENT);
    this.root.updateMatrixWorld(true);
  }

  /** World position of a joint in character space (after commit). */
  jointPos(name: string, out = new THREE.Vector3()) {
    const b = this.bones[name];
    if (!b) return out.set(0, 0, 0);
    return out.setFromMatrixPosition(b.matrixWorld);
  }

  /**
   * Two-bone IK: aim upper+lower arm so that the wrist reaches `target`
   * (character space), with `pole` giving the elbow plane. Returns the
   * resolved elbow position.
   */
  solveArm(upper: string, lower: string, hand: string, target: THREE.Vector3, pole: THREE.Vector3) {
    const bu = this.bones[upper];
    const bl = this.bones[lower];
    if (!bu || !bl) return null;
    const S = this.jointPos(upper, new THREE.Vector3());
    this.jointPos(lower, _v);
    const l1 = S.distanceTo(_v);
    const Erest = _v.clone();
    this.jointPos(hand, _v2);
    const l2 = Erest.distanceTo(_v2);
    const toTarget = target.clone().sub(S);
    let dist = toTarget.length();
    const maxReach = (l1 + l2) * 0.999;
    dist = Math.min(Math.max(dist, Math.abs(l1 - l2) + 0.01), maxReach);
    const dir = toTarget.normalize();
    const cosA = (l1 * l1 + dist * dist - l2 * l2) / (2 * l1 * dist);
    const A = Math.acos(THREE.MathUtils.clamp(cosA, -1, 1));
    _axis.copy(dir).cross(pole).normalize();
    if (_axis.lengthSq() < 1e-6) _axis.set(0, 0, 1);
    const elbowDir = dir.clone().applyAxisAngle(_axis, A).normalize();
    const elbow = S.clone().add(elbowDir.multiplyScalar(l1));
    const wristDir = target.clone().sub(elbow).normalize();

    // upper arm: swing rest dir -> elbowDir
    const restU = this.armRestDir(upper);
    const qU = new THREE.Quaternion().setFromUnitVectors(restU, elbowDir);
    this.deltas[upper] = qU;
    this.commit();

    // lower arm: after upper arm is applied, swing its current dir -> wristDir
    const curL = this.currentDir(lower);
    const qL = new THREE.Quaternion().setFromUnitVectors(curL, wristDir);
    this.deltas[lower] = qL;
    this.commit();

    return elbow;
  }

  private armRestDir(name: string) {
    return this.restWorldDir[name].clone();
  }

  private currentDir(name: string) {
    const b = this.bones[name];
    const child = b.children.find((c) => (c as THREE.Bone).isBone) as THREE.Bone | undefined;
    if (!child) return new THREE.Vector3(0, -1, 0);
    const a = this.jointPos(name, new THREE.Vector3());
    const c = this.jointPos(child.name, new THREE.Vector3());
    return c.sub(a).normalize();
  }

  /** Point the head/neck chain so that the head faces `target` (character space). */
  lookAt(target: THREE.Vector3, weight = 1, neckSplit = 0.45) {
    const headPos = this.jointPos('Head', new THREE.Vector3());
    const d = target.clone().sub(headPos).normalize();
    const rest = this.restWorldDir['Head'].clone();
    const q = new THREE.Quaternion().setFromUnitVectors(rest, d);
    const e = new THREE.Euler().setFromQuaternion(q, 'YXZ');
    const yaw = THREE.MathUtils.clamp(e.y, -1.0, 1.0) * weight;
    const pitch = THREE.MathUtils.clamp(e.x, -0.6, 0.6) * weight;
    const roll = THREE.MathUtils.clamp(e.z, -0.3, 0.3) * weight;
    this.rot('Neck', pitch * neckSplit * 0.5, yaw * neckSplit * 0.5, roll * neckSplit * 0.4);
    this.rot('Neck1', pitch * neckSplit * 0.3, yaw * neckSplit * 0.3, roll * neckSplit * 0.3);
    this.rot('Head', pitch * (1 - neckSplit), yaw * (1 - neckSplit), roll * (1 - neckSplit));
  }
}
