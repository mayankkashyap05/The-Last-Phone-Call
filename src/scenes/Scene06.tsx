import { PROPS, SceneFrameState } from "../environments/constants";
import { getProceduralBlink, neutralFace } from "../characters/FacialAnimation";
import { easeInOutCubic, easeOutCubic, lerp, lerp3, smoothstep } from "../utils/math";

/**
 * SCENE 06 — THE FATAL MISTAKE (00:25–00:30 | Frames 750–899)
 * Close-up of Aarav's hand reaching toward the portable amber emergency lantern and pressing
 * its tactile switch at localFrame 24 (25.80s — exact sync with audio click!).
 * Warm amber light blooms smoothly across the room!
 * Camera smoothly tracks up/right (rack-focus style transition) past Aarav's brief look of relief
 * toward the pale beige wall behind him, where the supernatural elongated shadow QUIETLY EMERGES!
 */
export function getScene06State(localFrame: number, globalFrame: number): SceneFrameState {
  const t = globalFrame / 30;
  const switchFrame = 24; // 25.80s global -> exact sync with mechanical switch click!
  const isLit = localFrame >= switchFrame;

  // Hand reaches quickly in fear, presses switch at frame 24, then relaxes back
  const pressIn = easeOutCubic(smoothstep(0, switchFrame, localFrame));
  const pullBack = easeInOutCubic(smoothstep(34, 68, localFrame));

  const sw = PROPS.lanternSwitchWorld;
  const handStart: [number, number, number] = [sw[0] + 0.24, sw[1] + 0.04, sw[2] + 0.22];
  // Wrist placed slightly back-right so fingertip presses directly onto the red-ringed power switch!
  const handTouch: [number, number, number] = [sw[0] + 0.088, sw[1] - 0.004, sw[2] + 0.085];
  const handRest: [number, number, number] = [sw[0] + 0.34, sw[1] - 0.04, sw[2] + 0.26];

  const rightHandWorld =
    localFrame <= 34
      ? lerp3(handStart, handTouch, pressIn)
      : lerp3(handTouch, handRest, pullBack);

  // Warm amber light spreads organically across room once clicked (slight initial surge)
  const lanternRamp = isLit
    ? easeOutCubic(smoothstep(switchFrame, switchFrame + 22, localFrame))
    : 0;
  const lanternIntensity = lanternRamp * (1.0 + 0.08 * Math.exp(-Math.max(0, localFrame - switchFrame) / 5));

  // Camera: starts close on lantern switch -> pulls back & swings past Aarav's relieved face
  // onto the warm-amber-lit beige back wall as the elongated shadow creeps into existence!
  const swing = easeInOutCubic(smoothstep(40, 128, localFrame));
  const camPos = lerp3(
    [sw[0] + 0.26, sw[1] + 0.14, sw[2] + 0.38],
    [0.08, 1.48, 0.92],
    swing
  );
  const camTarget = lerp3(
    [PROPS.lanternPos[0] + 0.02, PROPS.lanternPos[1] + 0.085, PROPS.lanternPos[2]],
    [0.24, 1.42, -1.58],
    swing
  );

  // Brief relief on Aarav's face right after light turns on (completely unaware of wall behind him!)
  const relief = smoothstep(28, 56, localFrame) * (1 - smoothstep(118, 148, localFrame));

  const face = neutralFace();
  face.blink = getProceduralBlink(globalFrame);
  face.browInnerUp = (1 - relief) * 0.45;
  face.mouthCalmSmile = relief * 0.22; // tiny sigh of relief
  face.eyeSquint = isLit ? Math.exp(-(localFrame - switchFrame) / 8) * 0.55 : 0;
  face.eyeLookX = lerp(-0.35, -0.05, swing);
  face.eyeLookY = lerp(-0.35, 0.02, swing);

  // Shadow QUIETLY emerges behind Aarav on the beige wall after warm amber fills the room!
  const shadowEmerge = easeInOutCubic(smoothstep(54, 138, localFrame));

  return {
    sceneNumber: 6,
    camera: {
      pos: camPos,
      target: camTarget,
      fov: lerp(38, 46, swing),
      roll: 0,
      vignette: lerp(0.76, 0.56, lanternRamp),
    },
    lighting: {
      overheadIntensity: 0.0,
      lanternIntensity,
      moonIntensity: lerp(1.35, 0.55, lanternRamp),
      ambientIntensity: lerp(0.22, 0.26, lanternRamp),
      phoneGlow: 0.0,
      exposure: lerp(1.10, 1.18, lanternRamp),
    },
    aarav: {
      // Lowered shoulder proximity in macro switch shot so real fingertip presses straight onto red power switch!
      pos: [-0.36, -0.26, -0.14],
      rotY: lerp(-0.85, 0.28, easeInOutCubic(smoothstep(42, 108, localFrame))),
      mode: "standing",
      spinePitch: lerp(0.24, 0.02, swing),
      spineYaw: lerp(-0.18, 0.05, swing),
      spineRoll: 0,
      headPitch: lerp(0.32, 0.02, swing),
      headYaw: lerp(-0.22, -0.10, swing),
      headRoll: 0,
      breathingPhase: t * lerp(3.4, 2.0, relief),
      breathingAmp: lerp(1.0, 0.65, relief),
      rightHandWorld: localFrame < 68 ? rightHandWorld : null,
      rightHandGrip: localFrame >= 18 && localFrame <= 32 ? 0.52 : 0.20,
      rightHandTremor: (1 - relief) * 0.28,
      phoneInHand: false,
      visible: true,
    },
    face,
    shadow: {
      visible: shadowEmerge > 0.01,
      opacity: shadowEmerge * 0.84,
      x: 0.42,
      baseY: lerp(-0.18, 0.0, shadowEmerge), // subtly rises up the wall!
      scale: lerp(1.02, 1.18, shadowEmerge),
      headTilt: lerp(0.0, -0.14, shadowEmerge),
      headNod: 0,
      shoulderSkew: 0.38,
      torsoLean: -0.05,
      rightArmRaise: lerp(0.02, 0.14, shadowEmerge),
      rightElbowBend: 0.16,
      rightFingerSpread: lerp(0.15, 0.55, shadowEmerge),
      rightFingerCurl: 0.22,
      leftArmRaise: 0.05,
      leftElbowBend: -0.12,
      leftFingerSpread: 0.35,
      leftFingerCurl: 0.18,
    },
    phoneScreen: "off",
    phoneVibration: 0,
    phoneGlitchAmount: 0,
    clockText: "11:46",
    clockGlitch: 0,
    lanternOn: isLit,
    fadeBlack: 0,
    timeCardOpacity: 0,
    manimTemporalOpacity: 0,
    manimTemporalFrame: 1,
    manimGlitchOpacity: 0,
    manimGlitchFrame: 1,
    manimLoopOpacity: 0,
    manimLoopFrame: 1,
    colorGrade: isLit ? "amber_thriller" : "dark_moon",
  };
}
