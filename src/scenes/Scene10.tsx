import { SceneFrameState } from "../environments/constants";
import { getProceduralBlink, neutralFace } from "../characters/FacialAnimation";
import { easeInOutCubic, easeOutCubic, lerp, lerp3, smoothstep } from "../utils/math";

/**
 * SCENE 10 — THE REALIZATION (00:45–00:50 | Frames 1350–1499)
 * Aarav involuntarily lifts the glowing smartphone to his ear (arm stiff, fighting it).
 * At 45.45s (localFrame 13), past-Aarav's confused voice plays over phone: "Hello? Kaun?"
 * Aarav's expression transforms from fear -> ABSOLUTE HORROR.
 * Mouth stays silently frozen/agape (remote caller is speaking, NOT present Aarav!).
 * Slow dramatic push-in toward his face.
 */
export function getScene10State(localFrame: number, globalFrame: number): SceneFrameState {
  const u = localFrame / 149;
  const t = globalFrame / 30;

  // Stiff involuntary lift to right ear over first 0.5s
  const lift = easeOutCubic(smoothstep(0, 16, localFrame));

  // Realization hits right when "Hello? Kaun?" finishes (~localFrame 22..88)
  const horror = easeInOutCubic(smoothstep(18, 92, localFrame));

  const aaravPos: [number, number, number] = [0.38, 0.0, -0.38];
  const push = easeInOutCubic(u);
  const camPos = lerp3([0.46, 1.63, 0.64], [0.40, 1.655, 0.30], push);
  const camTarget = lerp3([0.38, 1.62, -0.38], [0.38, 1.65, -0.38], push);

  const face = neutralFace();
  face.blink = getProceduralBlink(globalFrame, localFrame > 18);
  face.eyeWide = lerp(0.58, 1.0, horror);
  face.browInnerUp = lerp(0.65, 1.0, horror);
  face.browOuterUp = lerp(0.25, 0.72, horror);
  face.eyeLookX = lerp(-0.08, 0.04, horror) + Math.sin(t * 28) * 0.015 * horror;
  face.eyeLookY = lerp(-0.05, 0.06, horror);
  face.mouthFrown = lerp(0.45, 0.78, horror);
  face.mouthStretch = lerp(0.18, 0.56, horror);
  // Silent parted shocked jaw — NOT lip-syncing!
  face.jawOpen = lerp(0.08, 0.28, horror);
  face.sweat = lerp(0.55, 0.88, horror);
  face.tears = smoothstep(55, 145, localFrame) * 0.42; // tears begin welling up!

  return {
    sceneNumber: 10,
    camera: {
      pos: camPos,
      target: camTarget,
      fov: lerp(35, 31, push),
      roll: lerp(0.0, 0.03, push),
      vignette: lerp(0.66, 0.82, horror),
    },
    lighting: {
      // Dramatic warm amber lantern split with cold blue moonlight rim!
      overheadIntensity: 0.0,
      lanternIntensity: 0.96,
      moonIntensity: 0.92,
      ambientIntensity: 0.24,
      phoneGlow: 0.55,
      exposure: 1.22,
    },
    aarav: {
      pos: aaravPos,
      rotY: 0.08,
      mode: "standing",
      spinePitch: lerp(0.04, -0.04, horror),
      spineYaw: 0,
      spineRoll: 0,
      headPitch: lerp(0.05, -0.02, horror),
      headYaw: lerp(-0.08, 0.02, horror),
      headRoll: 0,
      breathingPhase: t * lerp(4.2, 2.0, horror), // breath catches in throat!
      breathingAmp: lerp(0.95, 0.25, horror),
      rightArmToEar: lerp(0.48, 1.0, lift),
      rightHandGrip: 0.92,
      rightHandTremor: lerp(0.45, 0.85, horror),
      leftHandTremor: horror * 0.65,
      phoneInHand: true,
      phoneHandDrop: (1 - lift) * 0.42,
      visible: true,
    },
    face,
    shadow: {
      visible: true,
      opacity: 0.85,
      x: 0.58,
      baseY: 0.0,
      scale: 1.26,
      headTilt: 0.04,
      headNod: 0,
      shoulderSkew: 0.48,
      torsoLean: 0.02,
      rightArmRaise: 0.42,
      rightElbowBend: 0.45,
      rightFingerSpread: 0.75,
      rightFingerCurl: 0.45,
      leftArmRaise: 0.32,
      leftElbowBend: -0.35,
      leftFingerSpread: 0.65,
      leftFingerCurl: 0.35,
    },
    phoneScreen: "active_call",
    phoneVibration: 0,
    phoneGlitchAmount: 0,
    clockText: "11:47",
    clockGlitch: 0,
    lanternOn: true,
    fadeBlack: 0,
    timeCardOpacity: 0,
    manimTemporalOpacity: 0,
    manimTemporalFrame: 1,
    manimGlitchOpacity: 0,
    manimGlitchFrame: 1,
    manimLoopOpacity: 0,
    manimLoopFrame: 1,
    colorGrade: "twist_cold_amber",
  };
}
