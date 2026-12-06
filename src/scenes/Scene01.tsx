import {
  DESK,
  OPENING_CAMERA,
  PROPS,
  SceneFrameState,
} from "../environments/constants";
import { neutralFace } from "../characters/FacialAnimation";
import {
  easeInOutCubic,
  easeOutCubic,
  getPhoneVibrationIntensity,
  lerp,
  lerp3,
  smoothstep,
} from "../utils/math";

/**
 * SCENE 01 — THE IMPOSSIBLE CALL (00:00–00:05 | Frames 0–149)
 * Extreme macro shot of black smartphone vibrating on dark wooden desk.
 * Digital clock reads 11:47 PM behind-left. Screen displays INCOMING CALL / MY NUMBER.
 * Aarav's hesitant right hand enters from right-foreground reaching toward the phone.
 * Slow cinematic macro dolly-in. Opens on exact OPENING_CAMERA for loop match-cut from Scene 12.
 */
export function getScene01State(localFrame: number, globalFrame: number): SceneFrameState {
  const u = localFrame / 149;
  const t = globalFrame / 30;
  const vib = getPhoneVibrationIntensity(t);

  // Slow cinematic macro dolly-in starting strictly from OPENING_CAMERA
  const dolly = easeInOutCubic(u);
  const camPos = lerp3(
    [...OPENING_CAMERA.pos],
    [-0.02, DESK.topY + 0.195, -0.17],
    dolly
  );
  const camTarget = lerp3(
    [...OPENING_CAMERA.target],
    [-0.19, DESK.topY + 0.012, -0.47],
    dolly
  );

  // Hesitant right hand visibly enters macro shot from right-foreground reaching right above phone!
  const r1 = easeOutCubic(smoothstep(34, 88, localFrame));
  const r2 = easeInOutCubic(smoothstep(100, 148, localFrame));
  const reach = r1 * 0.65 + r2 * 0.35;

  const handStart: [number, number, number] = [0.28, DESK.topY + 0.14, -0.18];
  const handHover: [number, number, number] = [
    PROPS.phoneDeskPos[0] + 0.088,
    DESK.topY + 0.044 + Math.sin(t * 2.5) * 0.004,
    PROPS.phoneDeskPos[2] + 0.072,
  ];
  const rightHandWorld = lerp3(handStart, handHover, reach);

  return {
    sceneNumber: 1,
    camera: {
      pos: camPos,
      target: camTarget,
      fov: lerp(OPENING_CAMERA.fov, 39, dolly),
      roll: 0,
      vignette: 0.58,
    },
    lighting: {
      // STATE A: Cool blue moonlight + moody overhead night light + crisp phone screen glow
      overheadIntensity: 0.42,
      lanternIntensity: 0.0,
      moonIntensity: 1.55,
      ambientIntensity: 0.36,
      phoneGlow: 0.85 + vib * 0.35,
      exposure: 1.18,
    },
    aarav: {
      // Positioned right of phone so torso stays clear & fingertips visibly glide in at bottom-right!
      pos: [0.30, -0.22, -0.04],
      rotY: Math.PI + 0.58,
      mode: "standing",
      spinePitch: 0.24,
      spineYaw: 0.15,
      spineRoll: 0,
      headPitch: 0.35,
      headYaw: 0,
      headRoll: 0,
      breathingPhase: t * 2.1,
      breathingAmp: 0.5,
      rightHandWorld,
      rightHandGrip: lerp(0.08, 0.28, r2),
      rightHandTremor: 0.18 * smoothstep(50, 140, localFrame),
      phoneInHand: false,
      visible: true,
    },
    face: neutralFace(),
    shadow: {
      visible: true,
      opacity: 0.25,
      x: 0.35,
      baseY: 0,
      scale: 1.05,
      headTilt: 0.02,
      headNod: 0,
      shoulderSkew: 0.08,
      torsoLean: 0,
      rightArmRaise: 0.02,
      rightElbowBend: 0.05,
      rightFingerSpread: 0.1,
      rightFingerCurl: 0.1,
      leftArmRaise: 0.02,
      leftElbowBend: -0.05,
      leftFingerSpread: 0.1,
      leftFingerCurl: 0.1,
    },
    phoneScreen: "incoming",
    phoneVibration: vib,
    phoneGlitchAmount: 0,
    clockText: "11:47",
    clockGlitch: 0,
    lanternOn: false,
    fadeBlack: 0,
    timeCardOpacity: 0,
    manimTemporalOpacity: 0,
    manimTemporalFrame: 1,
    manimGlitchOpacity: 0,
    manimGlitchFrame: 1,
    manimLoopOpacity: 0,
    manimLoopFrame: 1,
    colorGrade: "moonlight_neutral",
  };
}
