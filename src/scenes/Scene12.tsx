import {
  OPENING_CAMERA,
  SceneFrameState,
} from "../environments/constants";
import { getScene12LipSync, neutralFace } from "../characters/FacialAnimation";
import {
  easeInOutCubic,
  getPhoneVibrationIntensity,
  lerp,
  lerp3,
  smoothstep,
} from "../utils/math";

/**
 * SCENE 12 — THE FINAL TWIST & SEAMLESS LOOP (00:55–01:00 | Frames 1650–1799)
 * Part A (localFrame 0..121 | 55.00–59.03s):
 *   Extreme close-up of Aarav's terrified glistening eyes & unnaturally calm mouth.
 *   Using exact audio-driven lip-sync from src/audio/lipsync.json, the Shadow forces him
 *   to speak the EXACT SAME warning heard in Scene 02:
 *   "Main kal ka Aarav hoon. Kal isi waqt light band mat karna."
 *   Subtle Manim TemporalDistortion ripples shimmer around the phone near his jaw.
 *
 * Part B (localFrame 122..149 | 59.07–59.97s):
 *   Manim TimeLoopTransition ripple match-cuts seamlessly straight back to the
 *   EXACT opening Scene 01 smartphone composition (`OPENING_CAMERA`, `incoming`,
 *   `11:47 PM` digital clock, cool moonlight lighting, matching phone vibration phase!).
 *   NO outro. NO credits. NO call to action.
 */
export function getScene12State(localFrame: number, globalFrame: number): SceneFrameState {
  const t = globalFrame / 30;
  const isLoopCut = localFrame >= 122;

  // --- PART B: EXACT MATCH-CUT BACK INTO SCENE 01 OPENING COMPOSITION ---
  if (isLoopCut) {
    const lu = (localFrame - 122) / 27; // 0 -> 1 smoothly ending EXACTLY on Scene 01 frame 0!
    const blend = easeInOutCubic(lu);
    const vib = getPhoneVibrationIntensity(t);

    // Subtle arrival snap from slightly tighter phone angle straight onto exact OPENING_CAMERA
    const camPos = lerp3(
      [OPENING_CAMERA.pos[0] - 0.03, OPENING_CAMERA.pos[1] - 0.035, OPENING_CAMERA.pos[2] - 0.04],
      [...OPENING_CAMERA.pos],
      blend
    );
    const camTarget = lerp3(
      [OPENING_CAMERA.target[0] + 0.02, OPENING_CAMERA.target[1], OPENING_CAMERA.target[2] + 0.02],
      [...OPENING_CAMERA.target],
      blend
    );

    // Lighting cross-morphs from warm amber twist back into exact Scene 01 cool moonlight State A!
    return {
      sceneNumber: 12,
      camera: {
        pos: camPos,
        target: camTarget,
        fov: lerp(41, OPENING_CAMERA.fov, blend),
        roll: 0,
        vignette: lerp(0.76, 0.58, blend),
      },
      lighting: {
        overheadIntensity: lerp(0.05, 0.42, blend),
        lanternIntensity: lerp(0.65, 0.0, blend),
        moonIntensity: lerp(0.85, 1.55, blend),
        ambientIntensity: lerp(0.28, 0.36, blend),
        phoneGlow: lerp(1.10, 0.85 + vib * 0.35, blend),
        exposure: 1.18,
      },
      aarav: {
        // Matches Scene 01 frame 0 exact starting state (hand out of frame, ready to enter!)
        pos: [0.30, -0.22, -0.04],
        rotY: Math.PI + 0.58,
        mode: "standing",
        spinePitch: 0.24,
        spineYaw: 0.15,
        spineRoll: 0,
        headPitch: 0.35,
        headYaw: 0,
        headRoll: 0,
        breathingPhase: 0,
        breathingAmp: 0.5,
        rightHandWorld: [0.28, 0.90, -0.18],
        rightHandGrip: 0.08,
        rightHandTremor: 0,
        phoneInHand: false,
        visible: true,
      },
      face: neutralFace(),
      shadow: {
        visible: true,
        opacity: lerp(0.65, 0.25, blend),
        x: 0.35,
        baseY: 0,
        scale: 1.05,
        headTilt: lerp(-0.22, 0.02, blend),
        headNod: 0,
        shoulderSkew: lerp(0.4, 0.08, blend),
        torsoLean: 0,
        rightArmRaise: 0.02,
        rightElbowBend: 0.05,
        rightFingerSpread: 0.1,
        rightFingerCurl: 0.1,
        leftArmRaise: 0.02,
        leftElbowBend: -0.05,
        leftFingerSpread: 0.1,
        leftFingerCurl: 0.1,
      },
      phoneScreen: localFrame < 126 ? "outgoing_yesterday" : "incoming",
      phoneVibration: vib,
      phoneGlitchAmount: localFrame < 131 ? (1 - (localFrame - 122) / 9) * 0.75 : 0,
      clockText: "11:47",
      clockGlitch: localFrame < 128 ? 0.5 : 0,
      lanternOn: blend < 0.45,
      // Ultra-brief 2-frame dark flash at exact cut boundary (frame 122)
      fadeBlack: localFrame === 122 ? 0.55 : localFrame === 123 ? 0.22 : 0,
      timeCardOpacity: 0,
      manimTemporalOpacity: (1 - blend) * 0.35,
      manimTemporalFrame: Math.max(1, Math.min(90, Math.floor((localFrame - 50) * 0.85))),
      manimGlitchOpacity: localFrame < 132 ? (1 - (localFrame - 122) / 10) * 0.55 : 0,
      manimGlitchFrame: Math.max(1, ((localFrame - 120) * 3) % 60 + 1),
      manimLoopOpacity: (1 - smoothstep(138, 148, localFrame)) * 0.62,
      manimLoopFrame: Math.max(1, Math.min(45, Math.floor((localFrame - 104) * 1.0))),
      colorGrade: blend > 0.5 ? "moonlight_neutral" : "twist_cold_amber",
    };
  }

  // --- PART A: EXTREME CLOSE-UP OF POSSESSED AARAV SPEAKING INTO PHONE ---
  const uA = localFrame / 121;
  const push = easeInOutCubic(uA);
  const lip = getScene12LipSync(globalFrame);

  const aaravPos: [number, number, number] = [0.36, 0.0, -0.52];
  // Tight extreme facial close-up showing BOTH terrified wet eyes + calm lip-synced mouth + phone at ear!
  const camPos = lerp3([0.40, 1.64, 0.14], [0.38, 1.645, 0.04], push);
  const camTarget = lerp3([0.36, 1.635, -0.44], [0.36, 1.635, -0.44], push);

  const face = neutralFace();
  face.blink = 0; // unblinking conscious dread while his own lips betray him!
  // TERRIFIED UPPER FACE:
  face.eyeWide = 0.98;
  face.browInnerUp = 0.96;
  face.browOuterUp = 0.54;
  face.eyeLookX = Math.sin(t * 4.2) * 0.10;
  face.eyeLookY = 0.04;
  face.tears = 1.0; // wet glistening tears!
  face.sweat = 0.95;
  // UNNATURALLY CALM, AUDIO-DRIVEN LIP-SYNCED LOWER FACE (restrained creepy composure!):
  face.mouthCalmSmile = 0.22 * (1 - lip.jaw * 0.5);
  face.mouthPress = 0.10 * (1 - lip.jaw * 0.8);
  face.jawOpen = Math.min(0.32, lip.jaw * 0.54);
  face.visemeAA = Math.min(0.38, lip.aa * 0.52);
  face.visemeO = Math.min(0.42, lip.o * 0.54);
  face.visemeE = Math.min(0.40, lip.e * 0.50);
  face.visemeSS = Math.min(0.42, lip.ss * 0.55);

  // Temporal ripple builds in last 2 seconds leading straight into the TimeLoop match cut!
  const tempOp = smoothstep(56, 110, localFrame) * 0.58;
  const loopBuild = smoothstep(104, 121, localFrame) * 0.55;

  return {
    sceneNumber: 12,
    camera: {
      pos: camPos,
      target: camTarget,
      fov: lerp(34, 30, push),
      roll: lerp(0.08, 0.02, smoothstep(95, 121, localFrame)),
      vignette: 0.84,
    },
    lighting: {
      overheadIntensity: 0.0,
      lanternIntensity: 1.02,
      moonIntensity: 0.88,
      ambientIntensity: 0.26,
      phoneGlow: 0.62 + tempOp * 0.35,
      exposure: 1.24,
    },
    aarav: {
      pos: aaravPos,
      rotY: 0.06,
      mode: "standing",
      spinePitch: -0.02,
      spineYaw: 0,
      spineRoll: 0.03,
      headPitch: 0.01,
      headYaw: 0.0,
      headRoll: -0.26, // eerie tilted head held steady from Scene 11 possession!
      breathingPhase: t * 1.8,
      breathingAmp: 0.14,
      armsRelaxed: false,
      rightArmToEar: 1.0,
      rightHandGrip: 0.95,
      rightHandTremor: 0.38,
      phoneInHand: true,
      phoneHandDrop: 0.0,
      visible: true,
    },
    face,
    shadow: {
      visible: true,
      opacity: 0.92,
      x: 0.62,
      baseY: 0.05,
      scale: 1.28,
      headTilt: -0.34,
      headNod: 0.02,
      shoulderSkew: 0.60,
      torsoLean: -0.06,
      rightArmRaise: 0.72,
      rightElbowBend: 0.6,
      rightFingerSpread: 0.92,
      rightFingerCurl: 0.6,
      leftArmRaise: 0.78,
      leftElbowBend: -0.7,
      leftFingerSpread: 0.94,
      leftFingerCurl: 0.65,
    },
    phoneScreen: "active_call",
    phoneVibration: 0,
    phoneGlitchAmount: smoothstep(106, 121, localFrame) * 0.6,
    clockText: "11:47",
    clockGlitch: 0,
    lanternOn: true,
    fadeBlack: localFrame === 121 ? 0.35 : 0,
    timeCardOpacity: 0,
    manimTemporalOpacity: tempOp,
    manimTemporalFrame: Math.max(1, Math.min(90, Math.floor((localFrame - 52) * 0.85) + 1)),
    manimGlitchOpacity: smoothstep(108, 121, localFrame) * 0.42,
    manimGlitchFrame: Math.max(1, ((localFrame * 2) % 60) + 1),
    manimLoopOpacity: loopBuild,
    manimLoopFrame: Math.max(1, Math.min(45, Math.floor((localFrame - 103) * 1.0) + 1)),
    colorGrade: "twist_cold_amber",
  };
}
