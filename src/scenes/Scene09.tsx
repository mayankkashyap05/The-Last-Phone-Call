import { DESK, PROPS, SceneFrameState } from "../environments/constants";
import { neutralFace } from "../characters/FacialAnimation";
import { easeInOutCubic, lerp, lerp3, smoothstep } from "../utils/math";

/**
 * SCENE 09 — CALLING THE PAST (00:40–00:45 | Frames 1200–1349)
 * Extreme macro shot with rack-focus pan between the white digital clock and the smartphone:
 *  - Clock reads 11:46 PM -> glitches & flips to 11:47 PM at localFrame 18!
 *  - Smartphone automatically illuminates WITHOUT ANYONE TOUCHING IT at localFrame 30!
 *  - Displays: OUTGOING CALL / MY NUMBER / DESTINATION: YESTERDAY / 11:47 PM
 *  - Features Manim-rendered TemporalDistortion ripples & PhoneGlitch scanlines!
 */
export function getScene09State(localFrame: number, globalFrame: number): SceneFrameState {
  const t = globalFrame / 30;

  const clockFlipped = localFrame >= 18;
  const clockGlitch =
    localFrame >= 13 && localFrame <= 26
      ? Math.sin(((localFrame - 13) / 13) * Math.PI)
      : 0;

  const phoneOn = localFrame >= 28;
  const phoneWake = smoothstep(28, 38, localFrame);

  // Brief digital glitch peaks synced to audio glitch SFX (40.45, 41.95, 43.10, 44.40s -> local 13, 58, 93, 132)
  const glitchBurst =
    Math.exp(-Math.pow((localFrame - 16) / 4.5, 2)) +
    Math.exp(-Math.pow((localFrame - 58) / 5.0, 2)) +
    Math.exp(-Math.pow((localFrame - 93) / 4.0, 2)) +
    Math.exp(-Math.pow((localFrame - 132) / 5.5, 2));

  // Macro rack-focus sweep: starts tight on digital clock flipping 11:46 -> 11:47,
  // then smoothly glides onto the glowing smartphone screen showing DESTINATION: YESTERDAY!
  const rack = easeInOutCubic(smoothstep(24, 72, localFrame));
  const slowPush = easeInOutCubic(smoothstep(72, 149, localFrame));

  const camClock: [number, number, number] = [-0.35, DESK.topY + 0.13, -0.36];
  const tgtClock: [number, number, number] = [PROPS.clockPos[0], DESK.topY + 0.036, PROPS.clockPos[2]];

  const camPhoneMid: [number, number, number] = [-0.02, DESK.topY + 0.25, -0.14];
  const tgtPhoneMid: [number, number, number] = [PROPS.phoneDeskPos[0] - 0.02, DESK.topY + 0.01, PROPS.phoneDeskPos[2] - 0.02];

  const camPhoneTight: [number, number, number] = [-0.07, DESK.topY + 0.185, -0.24];
  const tgtPhoneTight: [number, number, number] = [PROPS.phoneDeskPos[0], DESK.topY + 0.008, PROPS.phoneDeskPos[2]];

  const camPos =
    localFrame < 72
      ? lerp3(camClock, camPhoneMid, rack)
      : lerp3(camPhoneMid, camPhoneTight, slowPush);
  const camTarget =
    localFrame < 72
      ? lerp3(tgtClock, tgtPhoneMid, rack)
      : lerp3(tgtPhoneMid, tgtPhoneTight, slowPush);

  // Manim TemporalDistortion overlay swells subtly around the illuminated smartphone
  const manimTempEnv = smoothstep(42, 68, localFrame) * (1 - smoothstep(132, 149, localFrame));

  return {
    sceneNumber: 9,
    camera: {
      pos: camPos,
      target: camTarget,
      fov: lerp(lerp(36, 42, rack), 35, slowPush),
      roll: lerp(0.0, -0.025, slowPush),
      vignette: 0.68,
    },
    lighting: {
      overheadIntensity: 0.0,
      lanternIntensity: 0.92 + Math.sin(t * 9) * 0.02,
      moonIntensity: 0.45,
      ambientIntensity: 0.24,
      phoneGlow: phoneWake * (1.05 + glitchBurst * 0.35),
      exposure: 1.18,
    },
    aarav: {
      // Nobody touches the phone! Aarav stands back in the room out of frame.
      pos: [0.55, 0.0, 0.35],
      rotY: Math.PI,
      mode: "standing",
      spinePitch: 0,
      spineYaw: 0,
      spineRoll: 0,
      headPitch: 0,
      headYaw: 0,
      headRoll: 0,
      breathingPhase: t * 4.5,
      breathingAmp: 0.8,
      phoneInHand: false,
      visible: false, // clear untouched desk macro shot!
    },
    face: neutralFace(),
    shadow: {
      visible: true,
      opacity: 0.65,
      x: 0.25,
      baseY: 0,
      scale: 1.2,
      headTilt: -0.25,
      headNod: 0,
      shoulderSkew: 0.4,
      torsoLean: 0,
      rightArmRaise: 0.35,
      rightElbowBend: 0.3,
      rightFingerSpread: 0.6,
      rightFingerCurl: 0.3,
      leftArmRaise: 0.15,
      leftElbowBend: -0.2,
      leftFingerSpread: 0.4,
      leftFingerCurl: 0.2,
    },
    phoneScreen: phoneOn ? "outgoing_yesterday" : "off",
    phoneVibration: 0,
    phoneGlitchAmount: Math.min(1, glitchBurst * 0.85),
    clockText: clockFlipped ? "11:47" : "11:46",
    clockGlitch,
    lanternOn: true,
    fadeBlack: 0,
    timeCardOpacity: 0,
    manimTemporalOpacity: manimTempEnv * 0.68,
    manimTemporalFrame: Math.max(1, Math.min(90, Math.floor((localFrame - 40) * 0.88) + 1)),
    manimGlitchOpacity: Math.min(0.65, glitchBurst * 0.58),
    manimGlitchFrame: Math.max(1, ((localFrame * 1) % 60) + 1),
    manimLoopOpacity: 0,
    manimLoopFrame: 1,
    colorGrade: "twist_cold_amber",
  };
}
