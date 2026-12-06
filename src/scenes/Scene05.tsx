import { PROPS, SceneFrameState } from "../environments/constants";
import { getProceduralBlink, neutralFace } from "../characters/FacialAnimation";
import { easeInOutCubic, lerp, lerp3, smoothstep } from "../utils/math";

/**
 * SCENE 05 — THE DARKNESS (00:20–00:25 | Frames 600–749)
 * Near-darkness illuminated ONLY by faint cool blue moonlight from the window.
 * The unnatural elongated shadow on the wall has COMPLETELY DISAPPEARED!
 * Over-the-shoulder shot behind Aarav slowly panning across the empty beige wall,
 * before Aarav looks down-left toward the emergency lantern on the desk.
 * (First 1.0s of audio is strict complete silence!)
 */
export function getScene05State(localFrame: number, globalFrame: number): SceneFrameState {
  const u = localFrame / 149;
  const t = globalFrame / 30;

  // Aarav stands on left edge of frame (over-the-shoulder silhouette) so empty moonlit beige wall fills center-right!
  const aaravPos: [number, number, number] = [0.22, 0.0, -0.22];

  const panWall = easeInOutCubic(smoothstep(0, 108, localFrame));
  const glanceLantern = easeInOutCubic(smoothstep(104, 149, localFrame));

  const camPos = lerp3(
    [0.64, 1.58, 0.56],
    [0.52, 1.50, 0.48],
    panWall
  );
  const wallTarget = lerp3([0.52, 1.48, -1.62], [0.10, 1.32, -1.62], panWall);
  const camTarget = lerp3(
    wallTarget,
    [PROPS.lanternPos[0] + 0.25, PROPS.lanternPos[1] + 0.16, PROPS.lanternPos[2]],
    glanceLantern * 0.58
  );

  // Aarav scans empty wall (right -> center -> left) then looks down toward the lantern!
  const scanYaw =
    lerp(-0.28, 0.24, smoothstep(18, 92, localFrame)) +
    glanceLantern * 0.38;
  const headPitch = lerp(-0.04, 0.38, glanceLantern);

  const face = neutralFace();
  face.blink = getProceduralBlink(globalFrame);
  face.browInnerUp = 0.58;
  face.eyeWide = 0.42;

  return {
    sceneNumber: 5,
    camera: {
      pos: camPos,
      target: camTarget,
      fov: 46,
      roll: 0,
      vignette: 0.80,
    },
    lighting: {
      // NEAR-DARKNESS STATE: zero artificial light, only crisp cool blue moonlight lighting the EMPTY wall!
      overheadIntensity: 0.0,
      lanternIntensity: 0.0,
      moonIntensity: 2.15,
      ambientIntensity: 0.36,
      phoneGlow: 0.0,
      exposure: 1.24,
    },
    aarav: {
      pos: aaravPos,
      rotY: Math.PI + 0.25, // facing toward the empty back wall (-Z)
      mode: "standing",
      spinePitch: lerp(0.04, 0.14, glanceLantern),
      spineYaw: lerp(-0.08, 0.18, u),
      spineRoll: 0,
      headPitch,
      headYaw: scanYaw,
      headRoll: 0,
      breathingPhase: t * 3.1,
      breathingAmp: 0.95,
      phoneInHand: false,
      visible: true,
    },
    face,
    shadow: {
      // CRITICAL STORY RULE: Shadow COMPLETELY vanishes without artificial light!
      visible: false,
      opacity: 0,
      x: 0.42,
      baseY: 0,
      scale: 1.15,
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
    phoneScreen: "off",
    phoneVibration: 0,
    phoneGlitchAmount: 0,
    clockText: "11:46",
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
    colorGrade: "dark_moon",
  };
}
