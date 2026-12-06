import { PROPS, SceneFrameState } from "../environments/constants";
import { neutralFace } from "../characters/FacialAnimation";
import { easeInOutCubic, easeOutCubic, lerp, lerp3, smoothstep } from "../utils/math";

/**
 * SCENE 08 — LOSING CONTROL (00:35–00:40 | Frames 1050–1199)
 * Dramatic close-up with subtle Dutch angle (-6.8 deg).
 * Aarav desperately lunges his right hand toward the glowing amber emergency lantern switch.
 * Behind him on the warm-amber beige wall, the Shadow's elongated fingers sweep down and
 * CLOSE AROUND the projected silhouette of his wrist (grabMode = true!).
 * Aarav's actual hand FREEZES ~4cm short of the switch and trembles violently as he struggles!
 */
export function getScene08State(localFrame: number, globalFrame: number): SceneFrameState {
  const u = localFrame / 149;
  const t = globalFrame / 30;

  const sw = PROPS.lanternSwitchWorld;
  // Desperate lunge (frames 0..46), then ABRUPT FREEZE right before touching the switch!
  const reach = easeOutCubic(smoothstep(0, 48, localFrame));
  const grab = easeInOutCubic(smoothstep(28, 72, localFrame));

  // Tiny desperate forward straining micro-pulses blocked by invisible grip
  const strainPulse =
    localFrame > 48
      ? Math.max(0, Math.sin((localFrame - 48) * 0.28)) * 0.011
      : 0;

  const handStart: [number, number, number] = [sw[0] + 0.36, sw[1] + 0.10, sw[2] + 0.18];
  const handFrozen: [number, number, number] = [
    sw[0] + 0.155 - strainPulse,
    sw[1] + 0.035,
    sw[2] + 0.115 - strainPulse,
  ];
  const rightHandWorld = lerp3(handStart, handFrozen, reach);

  // UNOBSTRUCTED side-front Dutch-angle close-up!
  // Captures glowing amber lantern & red switch (lower-left), Aarav's trembling frozen hand
  // entering cleanly from lower-right, AND the Shadow's 5 elongated claws closing around his
  // projected wrist silhouette on the bright warm-amber beige wall directly behind!
  const push = easeInOutCubic(u);
  const camPos = lerp3([-0.58, 0.96, 0.24], [-0.62, 0.94, 0.12], push);
  const camTarget = lerp3([-0.68, 1.00, -0.88], [-0.66, 1.02, -0.94], push);

  const face = neutralFace();
  face.eyeWide = 0.85;
  face.browInnerUp = 0.9;
  face.mouthStretch = 0.45;
  face.sweat = 0.72;

  return {
    sceneNumber: 8,
    camera: {
      pos: camPos,
      target: camTarget,
      fov: lerp(48, 44, push),
      roll: lerp(-0.085, -0.14, push), // Dramatic Dutch angle!
      vignette: 0.62,
    },
    lighting: {
      overheadIntensity: 0.0,
      lanternIntensity: 1.25 + Math.sin(t * 16) * 0.035,
      moonIntensity: 0.48,
      ambientIntensity: 0.28,
      phoneGlow: 0.0,
      exposure: 1.22,
    },
    aarav: {
      // Positioned right of sightline (body out of frame) so trembling right forearm & hand clearly reach in!
      pos: [-0.18, -0.24, -0.24],
      rotY: -Math.PI * 0.62,
      mode: "standing",
      spinePitch: lerp(0.16, 0.30, reach),
      spineYaw: 0.12,
      spineRoll: 0.04,
      headPitch: 0.32,
      headYaw: 0.0,
      headRoll: 0,
      breathingPhase: t * 5.2,
      breathingAmp: 1.2,
      rightHandWorld,
      rightHandGrip: lerp(0.18, 0.52, reach),
      rightHandTremor: localFrame > 42 ? lerp(0.45, 1.45, smoothstep(42, 85, localFrame)) : 0.25,
      phoneInHand: false,
      visible: true,
    },
    face,
    shadow: {
      visible: true,
      opacity: 0.94,
      x: 0.28,
      baseY: 0.02,
      scale: 1.24,
      headTilt: 0.28,
      headNod: 0,
      shoulderSkew: 0.55,
      torsoLean: 0.14,
      rightArmRaise: 0.25,
      rightElbowBend: 0.35,
      rightFingerSpread: 0.75,
      rightFingerCurl: 0.5,
      leftArmRaise: 0.58,
      leftElbowBend: -0.65,
      leftFingerSpread: 0.9,
      leftFingerCurl: 0.7,
      // Centered cleanly right behind the lantern on the bright warm-amber beige wall!
      grabMode: true,
      grabProgress: grab,
      grabX: -0.72,
      grabY: 1.22,
    },
    phoneScreen: "off",
    phoneVibration: 0,
    phoneGlitchAmount: 0,
    clockText: "11:46",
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
    colorGrade: "amber_thriller",
  };
}
