import { PROPS, SceneFrameState } from "../environments/constants";
import { getProceduralBlink, neutralFace } from "../characters/FacialAnimation";
import {
  easeInOutCubic,
  getCeilingFlickerS04,
  lerp,
  lerp3,
  smoothstep,
} from "../utils/math";

/**
 * SCENE 04 — THE FOLLOWING NIGHT (00:15–00:20 | Frames 450–599)
 * Subtle unobtrusive "NEXT NIGHT" indicator fades in and out.
 * Wide cinematic shot with slow lateral tracking movement.
 * Aarav sits anxiously beside the desk (wooden chair). Clock reads 11:46 PM.
 * Overhead white ceiling light flickers irregularly -> Aarav slowly looks up ->
 * light suddenly dies at localFrame 133 (19.45s)!
 */
export function getScene04State(localFrame: number, globalFrame: number): SceneFrameState {
  const u = localFrame / 149;
  const localSec = localFrame / 30;
  const t = globalFrame / 30;

  const flicker = getCeilingFlickerS04(localSec);
  const powerOut = localSec >= 4.45;

  // Fade in cleanly out of Scene 03 blackout
  const fadeBlack = 1 - smoothstep(0, 8, localFrame);

  // Brief unobtrusive "NEXT NIGHT" indicator (0.3s - 2.3s)
  const timeCardOpacity =
    smoothstep(8, 22, localFrame) * (1 - smoothstep(56, 72, localFrame));

  // Wide establishing shot showing bed edge, desk, clock, unlit lantern, swaying navy curtains,
  // overhead ceiling light flickering at top of 9:16 vertical frame, and Aarav seated anxiously!
  const track = easeInOutCubic(u);
  const camPos = lerp3([0.52, 1.38, 2.22], [0.18, 1.46, 2.12], track);
  const camTarget = lerp3([-0.14, 1.62, -0.68], [-0.18, 1.72, -0.68], track);

  // Aarav gradually raises his head to look straight up toward the flickering ceiling light
  const lookUp = easeInOutCubic(smoothstep(38, 112, localFrame));

  const face = neutralFace();
  face.blink = getProceduralBlink(globalFrame, powerOut);
  face.eyeLookY = lookUp * 0.45;
  face.browInnerUp = lerp(0.32, 0.78, lookUp);
  face.eyeWide = powerOut ? 0.72 : lerp(0.18, 0.48, lookUp);
  face.mouthFrown = lerp(0.22, 0.45, u);
  face.mouthPress = 0.25 * (1 - lookUp);

  // Brief creepy shadow flicker on back wall while overhead light is still alive!
  const shadowVis = flicker > 0.06;

  return {
    sceneNumber: 4,
    camera: {
      pos: camPos,
      target: camTarget,
      fov: 58,
      roll: 0,
      vignette: powerOut ? 0.76 : 0.48,
    },
    lighting: {
      overheadIntensity: flicker,
      lanternIntensity: 0.0,
      moonIntensity: powerOut ? 1.15 : 1.05,
      ambientIntensity: powerOut ? 0.16 : 0.34,
      phoneGlow: 0.0,
      exposure: powerOut ? 1.02 : 1.14,
    },
    aarav: {
      pos: [PROPS.chairPos[0], 0.0, PROPS.chairPos[2] - 0.04],
      rotY: Math.PI + 0.62, // seated 3/4 turned so profile/face & ceiling gaze read clearly!
      mode: "sitting",
      spinePitch: lerp(0.18, -0.06, lookUp),
      spineYaw: lerp(0.0, -0.18, lookUp),
      spineRoll: 0,
      headPitch: lerp(0.20, -0.58, lookUp),
      headYaw: lerp(0.05, -0.26, lookUp),
      headRoll: 0.02,
      breathingPhase: t * 2.9,
      breathingAmp: 0.85,
      phoneInHand: false,
      visible: true,
    },
    face,
    shadow: {
      visible: shadowVis,
      opacity: shadowVis ? Math.min(0.46, flicker * 0.44) : 0,
      x: 0.28,
      baseY: 0,
      scale: 1.08,
      headTilt: 0.10,
      headNod: 0,
      shoulderSkew: 0.28,
      torsoLean: -0.04,
      rightArmRaise: 0.06,
      rightElbowBend: 0.12,
      rightFingerSpread: 0.35,
      rightFingerCurl: 0.18,
      leftArmRaise: 0.04,
      leftElbowBend: -0.1,
      leftFingerSpread: 0.25,
      leftFingerCurl: 0.15,
    },
    phoneScreen: "off",
    phoneVibration: 0,
    phoneGlitchAmount: 0,
    clockText: "11:46",
    clockGlitch: 0,
    lanternOn: false,
    fadeBlack,
    timeCardOpacity,
    manimTemporalOpacity: 0,
    manimTemporalFrame: 1,
    manimGlitchOpacity: 0,
    manimGlitchFrame: 1,
    manimLoopOpacity: 0,
    manimLoopFrame: 1,
    colorGrade: powerOut ? "dark_moon" : "moonlight_neutral",
  };
}
