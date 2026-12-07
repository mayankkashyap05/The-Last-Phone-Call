import * as THREE from 'three';
import type { Rig } from '../character/rig';
import type { Aarav } from '../character/aarav';
import type { Smartphone, DigitalClock, EmergencyLantern } from '../world/props';
import type { ShadowJoint } from '../entity/shadow';
import type { Key, V3Key } from '../core/anim';
import type { FaceState } from '../character/face';

/** A camera move, authored in shot-local seconds (0..5). */
export interface CameraMove {
  pos: V3Key[];
  target: V3Key[];
  fov: Key[];
  roll?: Key[];
  /** point the lens focuses on, in shot-local seconds */
  focus?: Key[];
  aperture?: Key[];
}

/** Motivated lighting levels. All values are linear-light multipliers. */
export interface LightState {
  moon: number;
  overhead: number;
  lantern: number;
  rim: number;
  fill: number;
  /** 0..1 flicker amount for the failing ceiling tube */
  flicker: number;
  /** colour temperature nudges */
  ambient?: number;
}

export interface EntityState {
  visible: number;      // 0..1
  armRaise: number;     // 0..1 (character's right arm)
  headTilt: number;     // radians
  grab: number;         // 0..1 fingers closing
  reach: number;        // 0..1 reaching toward the hero's wrist
  offsetX: number;
  offsetZ: number;
  scale: number;
  phase: number;
}

export interface ActContext {
  t: number;            // shot-local seconds 0..5
  abs: number;          // absolute seconds
  scene: number;
  rig: Rig;
  aarav: Aarav;
  phone: Smartphone;
  clock: DigitalClock;
  lantern: EmergencyLantern;
  hero: THREE.Object3D;
  camera: THREE.PerspectiveCamera;
  entity: EntityState;
  /** where the character should look (world space) */
  gaze: THREE.Vector3;
  face: FaceState;
  /** called by acting code that wants the head aimed at a world point */
  lookAt?: THREE.Vector3;
  lanternWorld: THREE.Vector3;
}

export interface Shot {
  id: number;
  title: string;
  camera: CameraMove;
  lights: (t: number, abs: number) => LightState;
  acting: (ctx: ActContext) => void;
  grade?: {
    exposure?: number;
    saturation?: number;
    contrast?: number;
    bloom?: number;
    vignette?: number;
    grain?: number;
  };
  subtitle?: { text: string; t0: number; t1: number; highlight?: string[] }[];
  /* Story note used by the reports. */
  intent: string;
}

export type { ShadowJoint };
