/**
 * Shared spatial layout constants for the reusable 3D Indian bachelor apartment.
 * All 12 scenes reference these exact coordinates so furniture & props stay 100% consistent.
 */

export const FPS = 30;
export const TOTAL_FRAMES = 1800;
export const SCENE_FRAMES = 150; // 5.0 seconds per scene
export const WIDTH = 1080;
export const HEIGHT = 1920;

export const ROOM = {
  width: 4.5, // x: -2.25 to +2.25
  height: 2.95, // y: 0 to 2.95
  backWallZ: -1.65,
  frontWallZ: 3.15,
  leftWallX: -2.25,
  rightWallX: 2.25,
  shadowPlaneZ: -1.632, // hugs pale beige back wall without z-fighting
} as const;

export const DESK = {
  x: -0.42,
  z: -0.58,
  width: 1.24,
  depth: 0.60,
  topY: 0.76,
  thickness: 0.036,
} as const;

export const PROPS = {
  phoneDeskPos: [-0.16, DESK.topY + 0.0055, -0.45] as [number, number, number],
  phoneDeskRotY: 0.24,

  clockPos: [-0.45, DESK.topY, -0.71] as [number, number, number],
  clockRotY: 0.28,

  lanternPos: [-0.82, DESK.topY, -0.58] as [number, number, number],
  lanternSwitchWorld: [-0.745, DESK.topY + 0.048, -0.535] as [number, number, number],

  chairPos: [-0.34, 0, -0.01] as [number, number, number],
  chairRotY: Math.PI + 0.14,

  bedPos: [1.70, 0, -0.58] as [number, number, number],
  ceilingLightPos: [0.0, ROOM.height - 0.03, -0.35] as [number, number, number],
  windowCenter: [ROOM.leftWallX, 1.56, 0.02] as [number, number, number],
  windowWidth: 1.38,
  windowHeight: 1.30,
  switchboardPos: [1.26, 1.34, ROOM.backWallZ + 0.014] as [number, number, number],
} as const;

/** Exact Scene 01 opening camera & match-cut target for seamless loop at end of Scene 12. */
export const OPENING_CAMERA = {
  pos: [0.03, DESK.topY + 0.27, -0.08] as [number, number, number],
  target: [-0.23, DESK.topY + 0.015, -0.51] as [number, number, number],
  fov: 44,
  roll: 0.0,
} as const;

export type PhoneScreenMode = "off" | "incoming" | "active_call" | "disconnected" | "outgoing_yesterday";

export type ClockText = "11:46" | "11:47";

export interface LightingState {
  overheadIntensity: number; // 0 = off, 1 = full white ceiling light (State A)
  lanternIntensity: number;  // 0 = off, 1 = full warm amber emergency lantern (State B)
  moonIntensity: number;     // cool blue moonlight from left window (-X)
  ambientIntensity: number;  // controlled dark fill so mobile viewers can read expressions
  phoneGlow: number;         // subtle cool cyan-blue screen bounce light
  exposure: number;          // filmic exposure multiplier
}

export interface ShadowPose {
  visible: boolean;
  opacity: number;           // 0..0.92
  x: number;                 // world X on back wall
  baseY: number;             // bottom anchor Y
  scale: number;             // height scale
  headTilt: number;          // radians (+ tilts right, - tilts left)
  headNod: number;           // subtle vertical offset
  shoulderSkew: number;      // asymmetrical distortion
  torsoLean: number;         // radians
  // Right arm (viewer's right side of silhouette)
  rightArmRaise: number;     // 0 = lowered, 1 = high predatory reach
  rightElbowBend: number;    // radians
  rightFingerSpread: number; // 0..1
  rightFingerCurl: number;   // 0..1
  // Left arm (viewer's left side of silhouette)
  leftArmRaise: number;      // 0 = lowered, 1 = raised
  leftElbowBend: number;
  leftFingerSpread: number;
  leftFingerCurl: number;
  // Special Scene 08 wrist-grab silhouette
  grabMode?: boolean;
  grabProgress?: number;     // 0..1 closing around projected wrist
  grabX?: number;
  grabY?: number;
}

export interface CameraPose {
  pos: [number, number, number];
  target: [number, number, number];
  fov: number;
  roll?: number;             // Dutch angle in radians
  vignette?: number;         // 0..1
  blurBg?: number;           // subtle CSS radial/tilt-shift DOF simulation 0..1
}

export interface FaceState {
  blink: number;             // 0..1
  eyeLookX: number;          // -1 (right/viewer left) .. +1 (left/viewer right)
  eyeLookY: number;          // -1 (down) .. +1 (up)
  eyeWide: number;           // 0..1 terror wideness
  eyeSquint: number;         // 0..1 confusion/tension
  browInnerUp: number;       // 0..1 fear/dread
  browOuterUp: number;       // 0..1 shock
  browDown: number;          // 0..1 confusion/frown
  mouthFrown: number;        // 0..1 dread
  mouthStretch: number;      // 0..1 horrified gasp
  mouthCalmSmile: number;    // 0..1 eerie unnaturally calm possessed expression!
  mouthPress: number;        // 0..1 tense pressed lips
  jawOpen: number;           // 0..1 gasp or lip-sync
  visemeAA: number;
  visemeO: number;
  visemeE: number;
  visemeSS: number;
  tears: number;             // 0..1 wet glistening tears under eyes (Scene 11-12)
  sweat: number;             // 0..1 subtle forehead/cheek sheen (Scene 03, 08, 10-12)
}

export interface BodyPose {
  pos: [number, number, number];
  rotY: number;
  mode: "standing" | "sitting" | "hand_only_reach";
  // Spine & neck/head in character-space radians
  spinePitch: number;        // + lean forward
  spineYaw: number;
  spineRoll: number;
  headPitch: number;         // + look down, - look up
  headYaw: number;           // + turn left, - turn right
  headRoll: number;          // + tilt right
  breathingPhase: number;
  breathingAmp: number;
  // Optional exact WORLD-space IK targets for hands!
  rightHandWorld?: [number, number, number] | null;
  rightHandGrip?: number;    // 0 open, 1 holding phone, 0.5 pressing switch
  rightHandTremor?: number;  // 0..1 trembling amplitude
  rightArmToEar?: number;    // 0..1 smooth blend of holding phone to right ear
  leftHandWorld?: [number, number, number] | null;
  leftHandGrip?: number;
  leftHandTremor?: number;
  // Subtle idle elbow offset
  armsRelaxed?: boolean;
  // If true, smartphone attaches strictly to Aarav's right hand (holding to ear!)
  phoneInHand: boolean;
  phoneHandDrop?: number;    // 0 = pressed to ear, 1 = lowered slightly to check/pull away
  visible?: boolean;
}

export interface SceneFrameState {
  sceneNumber: number;
  camera: CameraPose;
  lighting: LightingState;
  aarav: BodyPose;
  face: FaceState;
  shadow: ShadowPose;
  phoneScreen: PhoneScreenMode;
  phoneVibration: number;
  phoneGlitchAmount: number;
  clockText: ClockText;
  clockGlitch: number;
  lanternOn: boolean;
  fadeBlack: number;         // 0 = fully visible, 1 = pure black (brief blackout end of Scene 03)
  timeCardOpacity: number;   // subtle "NEXT NIGHT" indicator in Scene 04
  manimTemporalOpacity: number;
  manimTemporalFrame: number;
  manimGlitchOpacity: number;
  manimGlitchFrame: number;
  manimLoopOpacity: number;
  manimLoopFrame: number;
  colorGrade: "moonlight_neutral" | "dark_moon" | "amber_thriller" | "twist_cold_amber";
}
