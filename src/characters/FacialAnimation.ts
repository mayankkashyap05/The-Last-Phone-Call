import * as THREE from "three";
import { FaceState } from "../environments/constants";
import { RigCache } from "./CharacterRig";
import { clamp } from "../utils/math";
import lipsyncRaw from "../audio/lipsync.json";

interface LipFrame {
  jaw: number;
  aa: number;
  o: number;
  e: number;
  ss: number;
}

const LIPSYNC_DATA = lipsyncRaw as Record<string, LipFrame>;

/** Returns deterministic audio-driven visemes ONLY during Scene 12 (when Aarav himself speaks). */
export function getScene12LipSync(globalFrame: number): LipFrame {
  const entry = LIPSYNC_DATA[String(globalFrame)];
  if (!entry) {
    return { jaw: 0, aa: 0, o: 0, e: 0, ss: 0 };
  }
  return entry;
}

/** Deterministic natural blinking curve (occasional organic double-blink). */
export function getProceduralBlink(globalFrame: number, suppressed = false): number {
  if (suppressed) return 0;
  // Natural blinks scattered outside extreme shock holds
  const blinkStarts = [178, 254, 336, 488, 558, 642, 718, 822, 1388];
  for (const bs of blinkStarts) {
    const dt = globalFrame - bs;
    if (dt >= 0 && dt <= 6) {
      return Math.sin((dt / 6) * Math.PI);
    }
  }
  return 0;
}

export function neutralFace(): FaceState {
  return {
    blink: 0,
    eyeLookX: 0,
    eyeLookY: 0,
    eyeWide: 0,
    eyeSquint: 0,
    browInnerUp: 0,
    browOuterUp: 0,
    browDown: 0,
    mouthFrown: 0,
    mouthStretch: 0,
    mouthCalmSmile: 0,
    mouthPress: 0,
    jawOpen: 0,
    visemeAA: 0,
    visemeO: 0,
    visemeE: 0,
    visemeSS: 0,
    tears: 0,
    sweat: 0,
  };
}

/**
 * Apply ARKit + Oculus Viseme blendshapes cleanly across AvatarHead, AvatarEyelashes,
 * AvatarLeftEyeball, AvatarRightEyeball, and AvatarTeethLower, plus eye bone rotation.
 */
export function applyAaravFacialState(cache: RigCache, face: FaceState): void {
  const weights: Record<string, number> = {
    eyeBlinkLeft: clamp(face.blink),
    eyeBlinkRight: clamp(face.blink),
    eyeWideLeft: clamp(face.eyeWide * (1 - face.blink)),
    eyeWideRight: clamp(face.eyeWide * (1 - face.blink)),
    eyeSquintLeft: clamp(face.eyeSquint),
    eyeSquintRight: clamp(face.eyeSquint),

    // Eye gaze morph targets (subtle lid follow + eyeball target)
    // eyeLookX > 0 = looking to Aarav's LEFT (+X, viewer's right)
    // eyeLookX < 0 = looking to Aarav's RIGHT (-X, viewer's left)
    eyeLookOutLeft: clamp(face.eyeLookX),
    eyeLookInRight: clamp(face.eyeLookX),
    eyeLookInLeft: clamp(-face.eyeLookX),
    eyeLookOutRight: clamp(-face.eyeLookX),
    eyeLookUpLeft: clamp(face.eyeLookY),
    eyeLookUpRight: clamp(face.eyeLookY),
    eyeLookDownLeft: clamp(-face.eyeLookY),
    eyeLookDownRight: clamp(-face.eyeLookY),

    // Eyebrows (crucial for dread, confusion & terror!)
    browInnerUp: clamp(face.browInnerUp),
    browOuterUpLeft: clamp(face.browOuterUp),
    browOuterUpRight: clamp(face.browOuterUp),
    browDownLeft: clamp(face.browDown),
    browDownRight: clamp(face.browDown),

    // Mouth emotional expressions
    mouthFrownLeft: clamp(face.mouthFrown),
    mouthFrownRight: clamp(face.mouthFrown),
    mouthStretchLeft: clamp(face.mouthStretch),
    mouthStretchRight: clamp(face.mouthStretch),
    mouthSmileLeft: clamp(face.mouthCalmSmile),
    mouthSmileRight: clamp(face.mouthCalmSmile),
    mouthDimpleLeft: clamp(face.mouthCalmSmile * 0.45),
    mouthDimpleRight: clamp(face.mouthCalmSmile * 0.45),
    mouthPressLeft: clamp(face.mouthPress),
    mouthPressRight: clamp(face.mouthPress),

    // Jaw & Oculus lip-sync visemes (active ONLY in Scene 12 dialogue or silent gasp!)
    jawOpen: clamp(face.jawOpen),
    viseme_aa: clamp(face.visemeAA),
    viseme_O: clamp(face.visemeO),
    viseme_E: clamp(face.visemeE),
    viseme_SS: clamp(face.visemeSS),
    mouthFunnel: clamp(face.visemeO * 0.5),
  };

  for (const sm of cache.morphMeshes) {
    const dict = sm.morphTargetDictionary!;
    const inf = sm.morphTargetInfluences!;
    inf.fill(0);
    for (const key in weights) {
      const idx = dict[key];
      if (idx !== undefined) {
        inf[idx] = weights[key];
      }
    }
  }

  // Also subtly rotate LeftEye/RightEye bones for crystal-clear pupil tracking in Scene 03 extreme close-up!
  const lEye = cache.bones["LeftEye"];
  const rEye = cache.bones["RightEye"];
  const yaw = clamp(face.eyeLookX, -1, 1) * 0.34;
  const pitch = -clamp(face.eyeLookY, -1, 1) * 0.24;
  if (lEye && cache.restQuat["LeftEye"]) {
    lEye.quaternion
      .copy(cache.restQuat["LeftEye"])
      .multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(pitch, yaw, 0, "YXZ")));
  }
  if (rEye && cache.restQuat["RightEye"]) {
    rEye.quaternion
      .copy(cache.restQuat["RightEye"])
      .multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(pitch, yaw, 0, "YXZ")));
  }
}
