import { SceneFrameState } from "../environments/constants";
import { neutralFace } from "../characters/FacialAnimation";
import { easeInOutCubic, lerp, lerp3, smoothstep } from "../utils/math";

/**
 * SCENE 11 — THE POSSESSION (00:50–00:55 | Frames 1500–1649)
 * Slow cinematic Dutch-angle dolly-in framing BOTH Aarav and his looming Shadow behind him.
 * CHILLING PUPPET MOMENT:
 *  - The supernatural Shadow slowly tilts its head (localFrame 18..68 -> +0.40 rad).
 *  - A fraction of a second LATER (14 frames / 0.46s lag, localFrame 32..82),
 *    Aarav's head INVOLUNTARILY tilts to the EXACT SAME angle!
 *  - His eyes stay WIDE & TERRIFIED with glistening tears!
 *  - His mouth slowly transforms from horror into an UNNATURALLY CALM, eerie slight smile!
 *  - Rigid posture, trembling hand — conscious, trapped inside his own body.
 */
export function getScene11State(localFrame: number, globalFrame: number): SceneFrameState {
  const u = localFrame / 149;
  const t = globalFrame / 30;

  // Shadow leads the head tilt FIRST!
  const shadowTiltT = easeInOutCubic(smoothstep(16, 66, localFrame));
  // Aarav's real head follows 14 frames (0.47s) LATER like a marionette string being pulled!
  const aaravTiltT = easeInOutCubic(smoothstep(30, 82, localFrame));
  const targetTilt = 0.36; // ~21 degrees dramatic eerie head tilt!

  // Second subtle eerie tilt nudge at end right before bass impact
  const pulse = easeInOutCubic(smoothstep(105, 138, localFrame)) * 0.06;

  // Mouth shifts from horror gasp -> unnaturally serene, dead-calm faint smile!
  const calmMouth = easeInOutCubic(smoothstep(56, 128, localFrame));

  const aaravPos: [number, number, number] = [0.36, 0.0, -0.52];
  const dolly = easeInOutCubic(u);
  // Medium close-up framing BOTH Aarav's tilting head (left-center) AND the Shadow's tilted head behind right!
  const camPos = lerp3([0.52, 1.56, 1.18], [0.46, 1.62, 0.62], dolly);
  const camTarget = lerp3([0.52, 1.62, -0.88], [0.46, 1.66, -0.82], dolly);

  const face = neutralFace();
  face.blink = 0; // unblinking trapped terror!
  // EYES remain in absolute wide-eyed conscious terror!
  face.eyeWide = 0.96;
  face.browInnerUp = 0.95;
  face.browOuterUp = 0.55;
  face.eyeLookX = Math.sin(t * 6.5) * 0.14; // frantic tiny darting eyes begging for help!
  face.eyeLookY = 0.08;
  // MOUTH becomes disturbingly, subtly dead-calm (uncanny calm restraint!)
  face.mouthFrown = (1 - calmMouth) * 0.68;
  face.mouthStretch = (1 - calmMouth) * 0.42;
  face.jawOpen = (1 - calmMouth) * 0.18;
  face.mouthCalmSmile = calmMouth * 0.28;
  face.mouthPress = calmMouth * 0.22;
  // Glistening tears rolling just below lower eyelids + cold sweat!
  face.tears = lerp(0.45, 1.0, smoothstep(10, 95, localFrame));
  face.sweat = 0.92;

  return {
    sceneNumber: 11,
    camera: {
      pos: camPos,
      target: camTarget,
      fov: lerp(42, 35, dolly),
      roll: lerp(0.05, 0.125, dolly), // unsettling escalating Dutch angle!
      vignette: lerp(0.72, 0.86, dolly),
    },
    lighting: {
      overheadIntensity: 0.0,
      lanternIntensity: 1.05,
      moonIntensity: 0.72,
      ambientIntensity: 0.25,
      phoneGlow: 0.45,
      exposure: 1.20,
    },
    aarav: {
      pos: aaravPos,
      rotY: 0.10,
      mode: "standing",
      spinePitch: -0.02, // eerily rigid posture!
      spineYaw: 0,
      spineRoll: aaravTiltT * 0.05,
      headPitch: 0.02,
      headYaw: 0.0,
      // Negative headRoll tilts Aarav's head to viewer's right (+X), matching Shadow's tilt!
      headRoll: -(aaravTiltT * targetTilt + pulse),
      breathingPhase: t * 2.2,
      breathingAmp: 0.18, // rigid suppressed breathing
      armsRelaxed: false,
      rightArmToEar: 1.0,
      rightHandGrip: 0.95,
      rightHandTremor: 0.65,
      leftHandTremor: 0.95,
      phoneInHand: true,
      phoneHandDrop: 0.0,
      visible: true,
    },
    face,
    shadow: {
      visible: true,
      opacity: 0.94,
      x: 0.80,
      baseY: 0.0,
      scale: 1.08, // head sits clearly above/behind Aarav's left shoulder INSIDE the vertical frame!
      // Shadow's headTilt rotates Z: negative Z tilts silhouette head to viewer's right (+X)!
      headTilt: -(shadowTiltT * targetTilt + pulse),
      headNod: 0.02,
      shoulderSkew: 0.58,
      torsoLean: -0.06 * shadowTiltT,
      rightArmRaise: lerp(0.45, 0.68, shadowTiltT),
      rightElbowBend: 0.55,
      rightFingerSpread: 0.88,
      rightFingerCurl: 0.55,
      leftArmRaise: lerp(0.48, 0.74, shadowTiltT),
      leftElbowBend: -0.68,
      leftFingerSpread: 0.92,
      leftFingerCurl: 0.62,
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
