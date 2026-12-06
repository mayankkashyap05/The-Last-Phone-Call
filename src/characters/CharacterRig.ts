import * as THREE from "three";
import { BodyPose } from "../environments/constants";
import { fbm1D, clamp } from "../utils/math";

export interface RigCache {
  root: THREE.Object3D;
  bones: Record<string, THREE.Bone>;
  restQuat: Record<string, THREE.Quaternion>;
  restPos: Record<string, THREE.Vector3>;
  morphMeshes: THREE.SkinnedMesh[];
}

const _parentQ = new THREE.Quaternion();
const _boneQ = new THREE.Quaternion();
const _deltaQ = new THREE.Quaternion();
const _invParentQ = new THREE.Quaternion();
const _euler = new THREE.Euler();
const _vS = new THREE.Vector3();
const _vE = new THREE.Vector3();
const _vW = new THREE.Vector3();
const _vT = new THREE.Vector3();
const _vDir = new THREE.Vector3();
const _vCur = new THREE.Vector3();
const _vPole = new THREE.Vector3();
const _vRight = new THREE.Vector3();
const _vPerp = new THREE.Vector3();
const _vElbowNew = new THREE.Vector3();
const _rootQ = new THREE.Quaternion();

/** Build and cache bone dictionary + rest transforms once when aarav.glb loads. */
export function buildRigCache(root: THREE.Object3D): RigCache {
  const bones: Record<string, THREE.Bone> = {};
  const restQuat: Record<string, THREE.Quaternion> = {};
  const restPos: Record<string, THREE.Vector3> = {};
  const morphMeshes: THREE.SkinnedMesh[] = [];

  root.traverse((obj) => {
    if ((obj as THREE.Bone).isBone) {
      const b = obj as THREE.Bone;
      bones[b.name] = b;
      restQuat[b.name] = b.quaternion.clone();
      restPos[b.name] = b.position.clone();
    }
    if ((obj as THREE.SkinnedMesh).isSkinnedMesh) {
      const sm = obj as THREE.SkinnedMesh;
      if (sm.morphTargetDictionary && sm.morphTargetInfluences) {
        morphMeshes.push(sm);
      }
    }
  });

  return { root, bones, restQuat, restPos, morphMeshes };
}

/** Reset every bone strictly back to its bind-pose rest transform for deterministic rendering. */
export function resetRig(cache: RigCache): void {
  for (const name in cache.bones) {
    const b = cache.bones[name];
    b.quaternion.copy(cache.restQuat[name]);
    b.position.copy(cache.restPos[name]);
  }
}

/**
 * Apply an Euler rotation defined in CHARACTER space (+X left, +Y up, +Z forward)
 * cleanly onto any Mixamo bone regardless of its arbitrary rest axis orientation.
 */
function rotateBoneCharSpace(
  cache: RigCache,
  boneName: string,
  rx: number,
  ry: number,
  rz: number
): void {
  const bone = cache.bones[boneName];
  if (!bone || !bone.parent) return;
  cache.root.updateMatrixWorld(true);
  cache.root.getWorldQuaternion(_rootQ);
  bone.parent.getWorldQuaternion(_parentQ);
  bone.getWorldQuaternion(_boneQ);

  _euler.set(rx, ry, rz, "YXZ");
  _deltaQ.setFromEuler(_euler);
  // Convert delta from character space to world space: R * delta * R^-1
  const worldDelta = _rootQ
    .clone()
    .multiply(_deltaQ)
    .multiply(_rootQ.clone().invert());

  _invParentQ.copy(_parentQ).invert();
  bone.quaternion.copy(_invParentQ).multiply(worldDelta).multiply(_boneQ);
  bone.updateMatrixWorld(true);
}

/**
 * Align a bone's vector toward its child to a desired WORLD-space unit direction.
 */
function aimBoneWorld(
  bone: THREE.Bone,
  child: THREE.Bone,
  desiredWorldDir: THREE.Vector3
): void {
  if (!bone.parent) return;
  bone.updateMatrixWorld(true);
  bone.getWorldPosition(_vS);
  child.getWorldPosition(_vE);
  _vCur.subVectors(_vE, _vS).normalize();
  _vDir.copy(desiredWorldDir).normalize();
  if (_vCur.lengthSq() < 1e-6 || _vDir.lengthSq() < 1e-6) return;

  _deltaQ.setFromUnitVectors(_vCur, _vDir);
  bone.parent.getWorldQuaternion(_parentQ);
  bone.getWorldQuaternion(_boneQ);
  _invParentQ.copy(_parentQ).invert();
  bone.quaternion.copy(_invParentQ).multiply(_deltaQ).multiply(_boneQ);
  bone.updateMatrixWorld(true);
}

/**
 * Analytical 2-bone Inverse Kinematics solver in world space.
 * Positions `handBone` accurately onto `targetWorld` while steering the elbow toward `poleHintWorld`.
 */
export function solveTwoBoneIK(
  upper: THREE.Bone,
  lower: THREE.Bone,
  hand: THREE.Bone,
  targetWorld: THREE.Vector3,
  poleHintWorld: THREE.Vector3
): void {
  upper.updateMatrixWorld(true);
  upper.getWorldPosition(_vS);
  lower.getWorldPosition(_vE);
  hand.getWorldPosition(_vW);

  const l1 = _vS.distanceTo(_vE);
  const l2 = _vE.distanceTo(_vW);
  if (l1 < 0.01 || l2 < 0.01) return;

  _vT.subVectors(targetWorld, _vS);
  let dist = _vT.length();
  const minD = Math.abs(l1 - l2) + 0.015;
  const maxD = l1 + l2 - 0.008;
  dist = clamp(dist, minD, maxD);
  _vDir.copy(_vT).normalize();

  // Law of cosines for shoulder angle
  const cosA = clamp((l1 * l1 + dist * dist - l2 * l2) / (2 * l1 * dist), -1, 1);
  const sinA = Math.sqrt(Math.max(0, 1 - cosA * cosA));

  // Orthogonalize pole hint against S->T
  _vPole.subVectors(poleHintWorld, _vS);
  const proj = _vPole.dot(_vDir);
  _vPerp.copy(_vPole).addScaledVector(_vDir, -proj);
  if (_vPerp.lengthSq() < 1e-5) {
    _vPerp.set(0, -1, -0.5).addScaledVector(_vDir, -_vDir.y);
  }
  _vPerp.normalize();

  // Desired elbow position in world space
  _vElbowNew
    .copy(_vS)
    .addScaledVector(_vDir, l1 * cosA)
    .addScaledVector(_vPerp, l1 * sinA);

  // Rotate upper arm to point toward E_new
  _vRight.subVectors(_vElbowNew, _vS).normalize();
  aimBoneWorld(upper, lower, _vRight);

  // Re-read actual elbow world pos and rotate forearm toward target
  lower.getWorldPosition(_vE);
  _vRight.subVectors(targetWorld, _vE).normalize();
  aimBoneWorld(lower, hand, _vRight);
}

/** Curl all 5 fingers naturally (0 = open relaxed, 0.5 = reaching/pressing, 1 = gripping phone). */
function applyFingerCurl(
  cache: RigCache,
  side: "Left" | "Right",
  grip: number,
  pointIndex = false
): void {
  const fingers = ["Index", "Middle", "Ring", "Pinky"];
  for (let fi = 0; fi < fingers.length; fi++) {
    const f = fingers[fi];
    const baseAmt = pointIndex && fi === 0 ? 0.08 : grip * (0.48 + fi * 0.06) + 0.14;
    for (const seg of ["1", "2", "3"]) {
      const b = cache.bones[`${side}Hand${f}${seg}`];
      if (!b) continue;
      // Local X curl folds Mixamo fingers inward toward palm
      const qCurl = new THREE.Quaternion().setFromAxisAngle(
        new THREE.Vector3(1, 0, 0),
        baseAmt * (seg === "1" ? 0.72 : seg === "2" ? 1.05 : 0.65)
      );
      b.quaternion.multiply(qCurl);
    }
  }
  const t1 = cache.bones[`${side}HandThumb1`];
  const t2 = cache.bones[`${side}HandThumb2`];
  const sign = side === "Right" ? 1 : -1;
  if (t1) {
    t1.quaternion.multiply(
      new THREE.Quaternion().setFromEuler(
        new THREE.Euler(0.15 + grip * 0.35, 0, sign * (0.12 + grip * 0.25))
      )
    );
  }
  if (t2) {
    t2.quaternion.multiply(
      new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, sign), grip * 0.38)
    );
  }
}

/**
 * Apply complete deterministic body skeletal pose to Aarav's 73-joint rig for the current frame.
 */
export function applyAaravBodyPose(
  cache: RigCache,
  pose: BodyPose,
  frame: number
): void {
  resetRig(cache);

  // Root placement & yaw
  cache.root.position.set(pose.pos[0], pose.pos[1], pose.pos[2]);
  cache.root.rotation.set(0, pose.rotY, 0);
  cache.root.updateMatrixWorld(true);

  const t = frame / 30;
  const breath = Math.sin(pose.breathingPhase) * pose.breathingAmp;
  const microSway = fbm1D(t * 0.55, 3.1) * (pose.armsRelaxed === false ? 0.002 : 0.009);

  // SITTING vs STANDING lower-body posture
  if (pose.mode === "sitting") {
    const hips = cache.bones["Hips"];
    if (hips) {
      hips.position.y = cache.restPos["Hips"].y - 0.385;
      hips.position.z = cache.restPos["Hips"].z + 0.02;
    }
    // Bend thighs forward (~86 deg) and knees downward (~88 deg)
    rotateBoneCharSpace(cache, "LeftUpLeg", -1.46, 0.08, 0.05);
    rotateBoneCharSpace(cache, "RightUpLeg", -1.46, -0.08, -0.05);
    rotateBoneCharSpace(cache, "LeftLeg", 1.44, 0, 0);
    rotateBoneCharSpace(cache, "RightLeg", 1.44, 0, 0);
    rotateBoneCharSpace(cache, "LeftFoot", 0.04, 0, 0);
    rotateBoneCharSpace(cache, "RightFoot", 0.04, 0, 0);
  } else {
    // Subtle natural standing weight shift (almost frozen in Scene 07 when breathingAmp is tiny!)
    rotateBoneCharSpace(cache, "LeftUpLeg", -0.02, 0.04, 0.025);
    rotateBoneCharSpace(cache, "RightUpLeg", 0.02, -0.04, -0.025);
    rotateBoneCharSpace(cache, "LeftLeg", 0.03, 0, 0);
    rotateBoneCharSpace(cache, "RightLeg", 0.02, 0, 0);
  }

  // SPINE & BREATHING (distributed smoothly across Spine -> Spine1 -> Spine2)
  const spX = pose.spinePitch + breath * 0.028;
  const spY = pose.spineYaw + microSway;
  const spZ = pose.spineRoll;
  rotateBoneCharSpace(cache, "Spine", spX * 0.35, spY * 0.3, spZ * 0.3);
  rotateBoneCharSpace(cache, "Spine1", spX * 0.35 - breath * 0.018, spY * 0.35, spZ * 0.35);
  rotateBoneCharSpace(cache, "Spine2", spX * 0.30 - breath * 0.012, spY * 0.35, spZ * 0.35);

  // Subtle shoulder rise with anxious shallow breathing
  rotateBoneCharSpace(cache, "LeftShoulder", 0, 0, breath * 0.045);
  rotateBoneCharSpace(cache, "RightShoulder", 0, 0, -breath * 0.045);

  // NECK & HEAD (distributed smoothly so neck silhouette stays natural)
  rotateBoneCharSpace(cache, "Neck", pose.headPitch * 0.30, pose.headYaw * 0.30, pose.headRoll * 0.28);
  rotateBoneCharSpace(cache, "Neck1", pose.headPitch * 0.20, pose.headYaw * 0.22, pose.headRoll * 0.20);
  rotateBoneCharSpace(cache, "Head", pose.headPitch * 0.50, pose.headYaw * 0.48, pose.headRoll * 0.52);

  // Update world transforms after spine/head before solving arm poses
  cache.root.updateMatrixWorld(true);
  cache.root.getWorldQuaternion(_rootQ);

  // Helper to convert character-space offset into world space
  const charToWorld = (local: THREE.Vector3): THREE.Vector3 =>
    local.clone().applyQuaternion(_rootQ).add(cache.root.position);

  // DEFAULT RELAXED LOWERED ARMS (away from T-pose — natural anatomical hang beside hips!)
  const lArm = cache.bones["LeftArm"];
  const lFore = cache.bones["LeftForeArm"];
  const lHand = cache.bones["LeftHand"];
  const rArm = cache.bones["RightArm"];
  const rFore = cache.bones["RightForeArm"];
  const rHand = cache.bones["RightHand"];

  // Compute subtle hand tremor offset
  const rTrem = pose.rightHandTremor ?? 0;
  const rTremVec = new THREE.Vector3(
    Math.sin(t * 42.0) * 0.0055 * rTrem + Math.cos(t * 67.0) * 0.0025 * rTrem,
    Math.cos(t * 53.0) * 0.0042 * rTrem,
    Math.sin(t * 38.0 + 1.1) * 0.0045 * rTrem
  );
  const lTrem = pose.leftHandTremor ?? 0;
  const lTremVec = new THREE.Vector3(
    Math.sin(t * 39.0 + 2.0) * 0.005 * lTrem,
    Math.cos(t * 49.0) * 0.004 * lTrem,
    Math.sin(t * 33.0) * 0.004 * lTrem
  );

  // --- LEFT ARM ---
  if (lArm && lFore && lHand) {
    if (pose.leftHandWorld) {
      const tgt = new THREE.Vector3(...pose.leftHandWorld).add(lTremVec);
      const pole = charToWorld(new THREE.Vector3(0.52, 0.95, -0.35));
      solveTwoBoneIK(lArm, lFore, lHand, tgt, pole);
    } else if (pose.mode === "sitting") {
      // Rest left hand anxiously near desk/lap
      const tgt = charToWorld(new THREE.Vector3(0.22, 0.64, 0.34)).add(lTremVec);
      const pole = charToWorld(new THREE.Vector3(0.48, 0.72, -0.10));
      solveTwoBoneIK(lArm, lFore, lHand, tgt, pole);
    } else {
      // Natural lowered arm hanging smoothly beside left thigh
      const tgt = charToWorld(new THREE.Vector3(0.24, 0.80 + breath * 0.008, 0.05)).add(lTremVec);
      const pole = charToWorld(new THREE.Vector3(0.38, 1.08, -0.25));
      solveTwoBoneIK(lArm, lFore, lHand, tgt, pole);
    }
    applyFingerCurl(cache, "Left", pose.leftHandGrip ?? 0.22, false);
  }

  // --- RIGHT ARM ---
  if (rArm && rFore && rHand) {
    const toEar = pose.rightArmToEar ?? 0;
    if (pose.rightHandWorld) {
      const tgt = new THREE.Vector3(...pose.rightHandWorld).add(rTremVec);
      const pole = charToWorld(new THREE.Vector3(-0.56, 0.96, -0.12));
      solveTwoBoneIK(rArm, rFore, rHand, tgt, pole);
      // Orient palm slightly downward when reaching toward desk phone or lantern switch
      rotateBoneCharSpace(cache, "RightHand", 0.25, 0.0, 0.15);
      const isPress = (pose.rightHandGrip ?? 0) > 0.35 && (pose.rightHandGrip ?? 0) < 0.72;
      applyFingerCurl(cache, "Right", pose.rightHandGrip ?? 0.12, isPress);
    } else if (toEar > 0.01) {
      // Bring right hand gracefully to Aarav's RIGHT ear (character-space -X side!)
      const headBone = cache.bones["Head"];
      const earWorld = new THREE.Vector3();
      if (headBone) {
        headBone.updateMatrixWorld(true);
        headBone.getWorldPosition(earWorld);
        const drop = pose.phoneHandDrop ?? 0;
        const headQ = new THREE.Quaternion();
        headBone.getWorldQuaternion(headQ);
        // Seat wrist cleanly beside Aarav's RIGHT jaw/ear (far clear of right eye!)
        const offset = new THREE.Vector3(
          -0.148 - drop * 0.05,
          -0.068 - drop * 0.14,
          -0.012 + drop * 0.08
        );
        offset.applyQuaternion(headQ);
        earWorld.add(offset);
      }
      const restWorld = charToWorld(new THREE.Vector3(-0.24, 0.84, 0.12));
      const tgt = restWorld.lerp(earWorld, clamp(toEar)).add(rTremVec);
      const pole = charToWorld(new THREE.Vector3(-0.56, 1.08, 0.24));
      solveTwoBoneIK(rArm, rFore, rHand, tgt, pole);
      // Orient palm flat facing inward toward right ear, keeping fingers neatly wrapped behind phone
      rotateBoneCharSpace(cache, "RightHand", 0.18, 0.25, -0.45);
      applyFingerCurl(cache, "Right", pose.rightHandGrip ?? 0.92, false);
    } else if (pose.mode === "sitting") {
      const tgt = charToWorld(new THREE.Vector3(-0.22, 0.64, 0.34)).add(rTremVec);
      const pole = charToWorld(new THREE.Vector3(-0.48, 0.72, -0.10));
      solveTwoBoneIK(rArm, rFore, rHand, tgt, pole);
      applyFingerCurl(cache, "Right", 0.25, false);
    } else {
      // Natural lowered arm hanging smoothly beside right thigh (Scene 07 motionless!)
      const tgt = charToWorld(new THREE.Vector3(-0.24, 0.80 + breath * 0.008, 0.05)).add(rTremVec);
      const pole = charToWorld(new THREE.Vector3(-0.38, 1.08, -0.25));
      solveTwoBoneIK(rArm, rFore, rHand, tgt, pole);
      applyFingerCurl(cache, "Right", pose.rightHandGrip ?? 0.20, false);
    }
  }

  cache.root.updateMatrixWorld(true);
}
