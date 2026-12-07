#!/usr/bin/env node
/**
 * Look-development lab: renders isolated character / environment stills with the
 * production lighting rig so the quality gates can be judged on real renders.
 *   node tools/lab.mjs --mode portrait --expr neutral --angle front --sizes draft|full
 */
import { spawnSync } from 'node:child_process';
import { mkdirSync, copyFileSync, existsSync } from 'node:fs';
const args = process.argv.slice(2);
const get = (k, d) => { const i = args.indexOf(`--${k}`); return i === -1 ? d : args[i + 1]; };
const mode = get('mode', 'portrait');
const expr = get('expr', 'neutral');
const angle = get('angle', 'threequarter');
const profile = get('profile', 'draft');
const outDir = get('out', 'output/v3/tests');
const master = get('master', '0');
mkdirSync(outDir, { recursive: true });
const res = spawnSync('node', ['tools/render.mjs', '--profile', profile, '--master', master, '--force'], {
  env: { ...process.env, FILM_QUERY: `lab=${mode}&expr=${expr}&angle=${angle}` },
  stdio: 'inherit',
});
const sceneGuess = Math.min(12, Math.floor(Number(master) / 150) + 1);
const src = `output/v3/frames/${profile}/scene${String(sceneGuess).padStart(2, '0')}/f_${String(Math.round(Number(master) / 6)).padStart(4, '0')}.png`;
const dest = `${outDir}/${mode}_${angle}_${expr}.png`;
if (existsSync(src)) { copyFileSync(src, dest); console.log('->', dest); }
