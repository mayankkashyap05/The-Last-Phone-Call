import { SCENE_FRAMES, SceneFrameState } from "../environments/constants";
import { getScene01State } from "./Scene01";
import { getScene02State } from "./Scene02";
import { getScene03State } from "./Scene03";
import { getScene04State } from "./Scene04";
import { getScene05State } from "./Scene05";
import { getScene06State } from "./Scene06";
import { getScene07State } from "./Scene07";
import { getScene08State } from "./Scene08";
import { getScene09State } from "./Scene09";
import { getScene10State } from "./Scene10";
import { getScene11State } from "./Scene11";
import { getScene12State } from "./Scene12";

const SCENE_DIRECTORS = [
  getScene01State,
  getScene02State,
  getScene03State,
  getScene04State,
  getScene05State,
  getScene06State,
  getScene07State,
  getScene08State,
  getScene09State,
  getScene10State,
  getScene11State,
  getScene12State,
];

/**
 * Deterministic master timeline resolver: maps exact global frame (0..1799)
 * into one of the 12 interconnected 5-second (150-frame) cinematic scenes.
 */
export function getFilmStateAtFrame(globalFrame: number): SceneFrameState {
  const clamped = Math.max(0, Math.min(1799, Math.floor(globalFrame)));
  const sceneIdx = Math.min(11, Math.floor(clamped / SCENE_FRAMES));
  const localFrame = clamped - sceneIdx * SCENE_FRAMES;
  return SCENE_DIRECTORS[sceneIdx](localFrame, clamped);
}
