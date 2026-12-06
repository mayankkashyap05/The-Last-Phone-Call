import { SceneFrameState } from "../environments/constants";
import { getProceduralBlink, neutralFace } from "../characters/FacialAnimation";
import { easeInOutCubic, easeOutCubic, lerp, lerp3, smoothstep } from "../utils/math";

/**
 * SCENE 02 — THE WARNING (00:05–00:10 | Frames 150–299)
 * Aarav answers the phone and brings it to his right ear.
 * Half his face is illuminated by cold blue moonlight from left window (-X).
 * Expression gradually transitions from confusion -> fear as future caller speaks.
 * Mouth does NOT move (caller is speaking, Aarav listens silently!).
 */
export function getScene02State(localFrame: number, globalFrame: number): SceneFrameState {
  const u = localFrame / 149;
  const t = globalFrame / 30;

  // Lift phone to ear smoothly during first 0.7s
  const liftToEar = easeOutCubic(smoothstep(0, 22, localFrame));

  // Emotional shift: confusion (0..0.42) -> rising dread/fear (0.45..1.0)
  const confusion = smoothstep(0.05, 0.30, u) * (1 - smoothstep(0.45, 0.72, u));
  const fear = easeInOutCubic(smoothstep(0.38, 0.92, u));

  // Increasingly shallow rapid breathing as warning sinks in
  const breathRate = lerp(2.2, 4.1, fear);

  // Medium close-up with gradual cinematic dolly-in (Aarav's eyes are at y ≈ 1.675, facing +Z slightly angled)
  const aaravPos: [number, number, number] = [0.32, 0.0, 0.05];
  const dolly = easeInOutCubic(u);
  const camPos = lerp3([0.38, 1.63, 1.04], [0.34, 1.655, 0.80], dolly);
  const camTarget = lerp3([0.32, 1.60, 0.05], [0.32, 1.64, 0.05], dolly);

  const face = neutralFace();
  face.blink = getProceduralBlink(globalFrame, false);
  face.browDown = confusion * 0.48;
  face.eyeSquint = confusion * 0.32;
  face.browInnerUp = fear * 0.76 + confusion * 0.22;
  face.browOuterUp = fear * 0.26;
  face.eyeWide = fear * 0.56;
  face.eyeLookX = lerp(-0.12, 0.16, smoothstep(0.55, 0.95, u));
  face.eyeLookY = lerp(-0.06, 0.04, u);
  face.mouthPress = 0.25 + confusion * 0.22;
  face.mouthFrown = 0.22 + fear * 0.44;
  face.mouthStretch = fear * 0.22;
  // Slightly parted tense silent jaw — NEVER lip-syncing because remote caller speaks!
  face.jawOpen = fear * 0.05;
  face.sweat = fear * 0.28;

  return {
    sceneNumber: 2,
    camera: {
      pos: camPos,
      target: camTarget,
      fov: lerp(35, 32, dolly),
      roll: 0,
      vignette: 0.65,
    },
    lighting: {
      // Half-lit cold blue moonlight cutting across Aarav's right cheek, dim ambient right side!
      overheadIntensity: 0.12,
      lanternIntensity: 0.0,
      moonIntensity: 2.35,
      ambientIntensity: 0.22,
      phoneGlow: 0.45,
      exposure: 1.24,
    },
    aarav: {
      pos: aaravPos,
      rotY: 0.14,
      mode: "standing",
      spinePitch: lerp(0.03, -0.02, fear),
      spineYaw: -0.06,
      spineRoll: 0,
      headPitch: lerp(0.06, 0.01, u),
      headYaw: lerp(-0.08, 0.05, smoothstep(0.4, 0.95, u)),
      headRoll: lerp(-0.06, 0.03, fear),
      breathingPhase: t * breathRate,
      breathingAmp: lerp(0.65, 1.25, fear),
      rightArmToEar: lerp(0.62, 1.0, liftToEar),
      rightHandGrip: 0.88,
      rightHandTremor: fear * 0.16,
      phoneInHand: true,
      phoneHandDrop: (1 - liftToEar) * 0.35,
      visible: true,
    },
    face,
    shadow: {
      visible: true,
      opacity: 0.22,
      x: 0.32,
      baseY: 0,
      scale: 1.08,
      headTilt: 0.04,
      headNod: 0,
      shoulderSkew: 0.12,
      torsoLean: 0,
      rightArmRaise: 0.0,
      rightElbowBend: 0.1,
      rightFingerSpread: 0.15,
      rightFingerCurl: 0.1,
      leftArmRaise: 0.0,
      leftElbowBend: -0.1,
      leftFingerSpread: 0.1,
      leftFingerCurl: 0.1,
    },
    phoneScreen: "active_call",
    phoneVibration: 0,
    phoneGlitchAmount: localFrame > 72 && localFrame < 84 ? 0.35 : 0,
    clockText: "11:47",
    clockGlitch: 0,
    lanternOn: false,
    fadeBlack: 0,
    timeCardOpacity: 0,
    manimTemporalOpacity: 0,
    manimTemporalFrame: 1,
    manimGlitchOpacity: localFrame > 72 && localFrame < 86 ? 0.20 : 0,
    manimGlitchFrame: Math.max(1, localFrame - 70),
    manimLoopOpacity: 0,
    manimLoopFrame: 1,
    colorGrade: "moonlight_neutral",
  };
}
