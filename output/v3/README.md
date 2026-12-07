# THE LAST PHONE CALL — V3 (premium remaster)

V3 is a ground-up re-render of the same 60-second vertical short: same story, same
12 × 5 s beats, same Hinglish narration and sound mix, rebuilt picture. The original
project and `output/The_Last_Phone_Call.mp4` are untouched.

```
                       master timeline : 30 fps / 1800 frames / 60.000 s
                       delivered preview:  5 fps / 300 frames (frame 0,6,12…1794)
                       preview resolution: 1080 × 1920 (native, no upscale)
```

## Why a 5 FPS preview is the only render

The acceptance rule for this pass is *artistic quality first, render economy second*:
the animation is authored as **time-based** functions (seconds, not frame indices), so
every master frame and every preview frame calls the same animation code with the same
timestamp. The preview samples that timeline — `masterFrame = previewIndex × 6` — and
nothing else. There is no separate 5 FPS animation, no 30 FPS render followed by frame
dropping, and no interpolation.

The full 1800-frame 30 FPS render is **locked** behind explicit approval
(`config/render-profiles.json` → `profiles.production.locked`), as is 4K.

## What is in this folder

| File | What it is |
| --- | --- |
| `The_Last_Phone_Call_V3_PREVIEW_5FPS.mp4` | **The deliverable**: 300 native 1080×1920 frames at 5 FPS + the original 60 s mix (`libx264 crf 22`, 60.00 s, 90.9 MB — the delivered encode is size-capped for the repository; the profile keeps crf 17 for a future production render). |
| `preview_contact_sheet.png` | One frame per scene, full frame. |
| `comparison_contact_sheet.png` | Scene-by-scene sheet used to compare against the original. |
| `original_contact_sheet.png` | 60 stills decoded from the preserved original. |
| `original_visual_audit.md` | What fails in the original and what V3 does about it. |
| `hardware_report.md` | Measured machine, enforced 2-CPU discipline, peak memory. |
| `render_benchmark.md` | Measured per-frame costs for every profile and the res/fps reasoning. |
| `quality_report.md` | Honest state of the picture: what passes, what does not, what to fix next. |
| `character_reference.png` | Front / three-quarter / side / full-body reference of the rebuilt character. |
| `character_expression_sheet.png` | The six acting presets on the same face. |
| `environment_moonlight.png` / `environment_overhead.png` / `environment_lantern.png` | The apartment under its three motivated lighting presets. |
| `shadow_test_5fps.mp4` | Scenes 07–08: the independent wall shadow and the wrist contact. |
| `acting_test_5fps.mp4` | Scenes 02, 03, 10, 11: the performance beats. |
| `proof_of_concept_5fps.mp4` | One sample per second across the film, with audio. |
| `thumbnail.png` | 1080×1920 key art frame. |
| `subtitles.srt` | Exported from the same cue table that burns the captions in. |
| `frame_manifest.json` | Per-scene source hashes + per-profile frame counts (cache provenance). |
| `render_statistics.json` | Every render run: profile, size, frames, timings, peak RSS. |

## Scene programme

| # | Beat | Camera language |
| --- | --- | --- |
| 01 | The impossible call | Desk macro, slow drift, screen light raking the teak |
| 02 | The warning | Three-quarter medium, phone at the ear, real hand contact |
| 03 | Someone else's breath | Front push-in, performance carried by breath and eyes |
| 04 | 11:46, the light begins to fail | Far-corner wide, ceiling tube stuttering on fbm noise |
| 05 | The shadow leaves | Held wall shot, the man only at the edge of frame |
| 06 | The lantern | Low angle on the lamp, hand solver IK onto the switch lever |
| 07 | Still / moving | Wide, man frozen, silhouette raising its arm behind him |
| 08 | The wrist | Profile on the wall switch, shadow hand closing on the wrist silhouette |
| 09 | 11:47, outgoing | Macro insert on the handset, evidence legible |
| 10 | "Hello? Kaun?" | Three-quarter medium, the reply lands before he moves |
| 11 | Not his mouth | Tight close-up, jaw driven from outside, fixed pupils |
| 12 | The same warning | Crane down to the exact scene-01 composition — the film loops |

## Rebuilding from source

```bash
npm install                       # three, puppeteer-core, esbuild
bash tools/chromium-shims/build-shims.sh
python3 -m venv .venv && .venv/bin/pip install numpy pillow imageio-ffmpeg
.venv/bin/python scripts/v3/make_textures.py       # 31 procedural maps
.venv/bin/python scripts/v3/repaint_character.py   # skin/garment/eye de-alias pass
npx esbuild src/v3/web/main.ts --bundle --format=iife --target=chrome120 \
    --outfile=.cache/v3/bundle.js

# 300-frame preview (the only permitted render)
OMP_NUM_THREADS=2 node tools/render.mjs --profile preview --scenes 1-12
.venv/bin/python scripts/v3/assemble.py            # mp4s, sheets, thumbnail
python3 scripts/v3/export_srt.py                   # subtitles.srt
```

Render profiles live in `config/render-profiles.json` (1 still, 2 draft, 3 preview,
4 production, 5 production-4K — the last two are locked). The budget guard is
`config/hardware-budget.json`.
