import { SceneFrameState } from "../environments/constants";
import { getProceduralBlink, neutralFace } from "../characters/FacialAnimation";
import { easeInOutCubic, lerp, lerp3, smoothstep } from "../utils/math";

/**
 * SCENE 03 — SOMETHING IS WRONG (00:10–00:15 | Frames 300–449)
 * Extreme close-up of Aarav's frightened dark brown eyes (right eyebrow scar visible!).
 * Pupils dart suspiciously toward the dark corner of the apartment (+X right side).
 * At 13.88s (localFrame 116) phone call abruptly disconnects -> eye jolt -> brief blackout.
 */
export function getScene03State(localFrame: number, globalFrame: number): SceneFrameState {
  const u = localFrame / 149;
  const t = globalFrame / 30;
  const disconnected = localFrame >= 116;

  const aaravPos: [number, number, number] = [0.32, 0.0, 0.05];

  // Tight extreme close-up focused straight across both eyes & bridge of nose + right eyebrow scar!
  const push = easeInOutCubic(u);
  const camPos = lerp3([0.32, 1.675, 0.62], [0.325, 1.678, 0.52], push);
  const camTarget: [number, number, number] = [0.32, 1.672, 0.06];

  // Natural eerie pupil darting: center -> slight left -> SHARP dart to dark corner (+0.85) -> tremble hold
  let lookX = 0.0;
  if (localFrame < 28) {
    lookX = lerp(0.05, -0.18, smoothstep(6, 26, localFrame));
  } else if (localFrame < 58) {
    lookX = lerp(-0.18, 0.05, smoothstep(32, 52, localFrame));
  } else if (localFrame < 116) {
    // Slow dreadful eye slide toward dark corner!
    lookX = lerp(0.05, 0.88, easeInOutCubic(smoothstep(56, 86, localFrame)));
    lookX += Math.sin(t * 22) * 0.025; // nervous eye micro-saccade
  } else {
    // Startled flick when call abruptly disconnects!
    lookX = lerp(0.88, -0.15, smoothstep(116, 123, localFrame));
  }
  const lookY = lerp(0.02, 0.14, smoothstep(56, 92, localFrame));

  const face = neutralFace();
  face.blink = getProceduralBlink(globalFrame, localFrame > 70);
  face.eyeLookX = lookX;
  face.eyeLookY = lookY;
  face.eyeWide = lerp(0.55, 0.88, smoothstep(45, 118, localFrame)) + (disconnected ? 0.10 : 0);
  face.browInnerUp = lerp(0.68, 0.94, u);
  face.browOuterUp = lerp(0.25, 0.52, smoothstep(60, 120, localFrame));
  face.mouthFrown = 0.56;
  face.jawOpen = disconnected ? 0.12 : 0.06;
  face.sweat = lerp(0.35, 0.72, u); // subtle perspiration highlights on forehead & brow!

  // Brief blackout transition at very end of Scene 03 (frames 440-449 -> localFrame 140-149)
  const fadeBlack = smoothstep(137, 146, localFrame);

  return {
    sceneNumber: 3,
    camera: {
      pos: camPos,
      target: camTarget,
      fov: lerp(30, 27, push),
      roll: lerp(0, 0.025, push),
      vignette: 0.78,
    },
    lighting: {
      // Crisp cold moonlight catchlights dancing in Aarav's dark brown eyes!
      overheadIntensity: 0.08,
      lanternIntensity: 0.0,
      moonIntensity: 2.55,
      ambientIntensity: 0.24,
      phoneGlow: disconnected ? 0.05 : 0.42,
      exposure: 1.26,
    },
    aarav: {
      pos: aaravPos,
      rotY: 0.02,
      mode: "standing",
      spinePitch: 0,
      spineYaw: 0,
      spineRoll: 0,
      headPitch: lerp(0.01, -0.02, smoothstep(60, 110, localFrame)),
      headYaw: lerp(0.0, 0.10, smoothstep(68, 112, localFrame)),
      headRoll: 0.01,
      breathingPhase: t * 4.4,
      breathingAmp: 0.55,
      rightArmToEar: disconnected ? lerp(1.0, 0.82, smoothstep(116, 138, localFrame)) : 1.0,
      rightHandGrip: 0.88,
      rightHandTremor: 0.22,
      phoneInHand: true,
      phoneHandDrop: disconnected ? smoothstep(116, 138, localFrame) * 0.22 : 0,
      visible: true,
    },
    face,
    shadow: {
      visible: false,
      opacity: 0,
      x: 0.5,
      baseY: 0,
      scale: 1.1,
      headTilt: 0,
      headNod: 0,
      shoulderSkew: 0,
      torsoLean: 0,
      rightArmRaise: 0,
      rightElbowBend: 0,
      rightFingerSpread: 0,
      rightFingerCurl: 0,
      leftArmRaise: 0,
      leftElbowBend: 0,
      leftFingerSpread: 0,
      leftFingerCurl: 0,
    },
    phoneScreen: disconnected ? "disconnected" : "active_call",
    phoneVibration: 0,
    phoneGlitchAmount: 0,
    clockText: "11:47",
    clockGlitch: 0,
    lanternOn: false,
    fadeBlack,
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
