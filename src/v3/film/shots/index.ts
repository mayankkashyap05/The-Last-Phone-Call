import type { Shot } from '../types';
import { scene01 } from './scene01';
import { scene02 } from './scene02';
import { scene03 } from './scene03';
import { scene04 } from './scene04';
import { scene05 } from './scene05';
import { scene06 } from './scene06';
import { scene07 } from './scene07';
import { scene08 } from './scene08';
import { scene09 } from './scene09';
import { scene10 } from './scene10';
import { scene11 } from './scene11';
import { scene12 } from './scene12';

/**
 * The twelve-shot master programme. Each shot lives in its own module so that
 * re-framing scene 08 invalidates only scene 08's cached frames.
 */
export const SHOTS: Shot[] = [
  scene01,
  scene02,
  scene03,
  scene04,
  scene05,
  scene06,
  scene07,
  scene08,
  scene09,
  scene10,
  scene11,
  scene12,
];
