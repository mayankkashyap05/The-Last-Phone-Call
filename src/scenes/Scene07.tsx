import { SceneFrameState } from "../environments/constants";
import { neutralFace } from "../characters/FacialAnimation";
import { easeInOutCubic, lerp, smoothstep } from "../utils/math";

/**
 * SCENE 07 — THE MOVING SHADOW (00:30–00:35 | Frames 900–1049)
 * CRITICAL SUPERNATURAL REVEAL!
 * Locked-off medium-wide shot showing BOTH:
 *  - Aarav standing beside the desk, COMPLETELY MOTIONLESS, both arms lowered at sides (barefoot!).
 *  - Character S01 (The Shadow) projected behind him on the warm-amber-lit pale beige wall,
 *    INDEPENDENTLY raising its unnaturally elongated, long-fingered arm HIGH and tilting its head!
 *  - Mid-scene, Aarav notices the impossible movement out of the corner of his eye -> wide-eyed terror!
 */
export function getScene07State(localFrame: number, globalFrame: number): SceneFrameState {
  const t = globalFrame / 30;

  // Independent Shadow choreography (deliberate, predatory, unmistakable!)
  const armRaise = easeInOutCubic(smoothstep(10, 96, localFrame));
  const headTilt = easeInOutCubic(smoothstep(28, 108, localFrame));
  const fingerCurl = smoothstep(52, 130, localFrame);

  // Subtle predatory breathing tremor in shadow's raised claw once aloft
  const holdSway = localFrame > 90 ? Math.sin((localFrame - 90) * 0.11) * 0.035 : 0;

  // Aarav notices the movement around frame 68 — body stays RIGID/FROZEN, only eyes & tiny head glance react!
  const notice = easeInOutCubic(smoothstep(64, 106, localFrame));
  const terror = easeInOutCubic(smoothstep(84, 138, localFrame));

  const face = neutralFace();
  face.blink = 0; // frozen wide-eyed stare — never blinks in shock!
  face.eyeLookX = lerp(0.0, 0.85, notice); // sharp side-glance right toward his own moving shadow!
  face.eyeLookY = lerp(0.0, 0.28, notice);
  face.eyeWide = lerp(0.22, 0.96, terror);
  face.browInnerUp = lerp(0.20, 0.92, terror);
  face.browOuterUp = lerp(0.10, 0.65, terror);
  face.mouthFrown = terror * 0.62;
  face.mouthStretch = terror * 0.35;
  face.jawOpen = terror * 0.16; // silent horrified gasp
  face.sweat = lerp(0.15, 0.55, terror);

  return {
    sceneNumber: 7,
    camera: {
      // STRICTLY LOCKED-OFF tripod medium-wide shot showing:
      // Desk edge + glowing lantern/clock (far left), motionless barefoot Aarav (left-center, ZERO desk clip!),
      // AND towering ShadowEntity (right-center) raising its elongated 5-fingered left arm UP & OVER Aarav!
      pos: [0.36, 1.18, 1.88],
      target: [0.34, 1.14, -0.95],
      fov: 51,
      roll: 0,
      vignette: lerp(0.50, 0.64, terror),
    },
    lighting: {
      // STATE B: Warm amber emergency lantern glowing strongly from desk left -> casting crisp wash on back wall
      overheadIntensity: 0.0,
      lanternIntensity: 1.12 + Math.sin(t * 7.5) * 0.02,
      moonIntensity: 0.56,
      ambientIntensity: 0.28,
      phoneGlow: 0.0,
      exposure: 1.24,
    },
    aarav: {
      // Standing cleanly BESIDE desk right edge (desk ends at x = +0.20 -> ZERO clipping!), bare feet on rug!
      pos: [0.38, 0.0, -0.46],
      rotY: 0.14,
      mode: "standing",
      spinePitch: 0.01,
      spineYaw: 0.0,
      spineRoll: 0.0,
      headPitch: lerp(0.02, -0.05, notice),
      headYaw: lerp(0.0, 0.28, notice), // slight paralyzed glance toward moving shadow!
      headRoll: 0.0,
      breathingPhase: t * 1.4,
      breathingAmp: 0.08, // completely motionless body!
      armsRelaxed: false,
      rightHandWorld: null,
      leftHandWorld: null,
      rightHandGrip: lerp(0.18, 0.48, terror),
      leftHandGrip: lerp(0.18, 0.48, terror),
      phoneInHand: false,
      visible: true,
    },
    face,
    shadow: {
      visible: true,
      opacity: 0.90,
      // Positioned cleanly to viewer's right on the warm-amber beige wall, 100% INSIDE frame!
      x: 0.78,
      baseY: 0.0,
      scale: 1.10,
      headTilt: lerp(-0.06, -0.44, headTilt) + holdSway * 0.4,
      headNod: lerp(0, 0.02, headTilt),
      shoulderSkew: lerp(0.28, 0.62, armRaise),
      torsoLean: lerp(-0.02, -0.07, armRaise),
      // Right arm stays slightly crooked/menacing down-outward
      rightArmRaise: lerp(0.04, 0.26, armRaise),
      rightElbowBend: lerp(0.08, 0.35, armRaise),
      rightFingerSpread: lerp(0.25, 0.85, armRaise),
      rightFingerCurl: lerp(0.12, 0.45, fingerCurl),
      // Elongated LEFT arm rises HIGH & reaches UP/OVER Aarav's motionless head with 5 splayed claws INSIDE frame!
      leftArmRaise: lerp(0.04, 0.90, armRaise) + holdSway,
      leftElbowBend: lerp(-0.06, 0.48, armRaise),
      leftFingerSpread: lerp(0.20, 0.98, armRaise),
      leftFingerCurl: lerp(0.10, 0.56, fingerCurl),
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
