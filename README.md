# THE LAST PHONE CALL

A **60-second vertical (9:16) 3D animated psychological suspense-thriller short film** built end-to-end with **Three.js / React Three Fiber**, **Remotion**, **Manim** (supplementary transparent supernatural VFX), **neural Hindi TTS**, and **FFmpeg**.

---

## Final Deliverables (`output/`)

| File | Description | Spec |
| :--- | :--- | :--- |
| `output/The_Last_Phone_Call.mp4` | Final mastered vertical short film | `1080×1920` (9:16), `60.00s` (`1800` frames @ `30 FPS`), H.264 High (`yuv420p`, `bt709`, `+faststart`), AAC `192 kbps` 48 kHz stereo (`-14.1 LUFS` / `-1.3 dBTP`) |
| `output/preview.mp4` | Lightweight mobile preview | `540×960`, `60.00s` (`30 FPS`), H.264 Main, AAC `128 kbps`, `+faststart` |
| `output/thumbnail.png` | Native 3D theatrical poster thumbnail | `1080×1920` PNG (Scene 07 key art, frame `1020`) |
| `output/subtitles.srt` | Synced Hinglish subtitle file | UTF-8 SubRip (`00:00:00` – `00:01:00`) |
| `output/narration.wav` | Full Hindi narration & dialogue stem | `60.00s`, 48 kHz stereo PCM WAV |
| `output/soundtrack.wav` | Full original suspense score & SFX stem | `60.00s`, 48 kHz stereo PCM WAV |
| `output/master_mix.wav` | Loudness-normalized combined stereo master | `60.00s`, 48 kHz stereo PCM WAV (`-14.2 LUFS`, `-1.3 dBTP`) |

> **Seamless Infinite Loop**: Frame `1799` matches frame `0` in camera position, target, FOV, lighting state, desk prop placement, clock (`11:47 PM`), incoming-call screen (`MY NUMBER`), and vibration phase. There is no outro, credits card, or call to action.

---

## Architecture & Pipeline

- **Primary 3D Engine — Three.js (`0.170.0`) & React Three Fiber (`8.17.10`)**
  - **Single Shared Character Rig (`src/characters/Aarav.tsx`, `CharacterRig.ts`, `FacialAnimation.ts`)**: `public/models/aarav.glb` (`32,530` vertices, `73` Mixamo joints, `66` ARKit + Oculus morph targets) mounted **once** and deterministically posed every frame via bind-pose caching, character-space quaternion deltas, and analytical 2-bone IK. Customized warm medium-brown Indian skin, right-eyebrow healed scar, light stubble, messy 3D hair locks, dark olive 3-button long-sleeve Henley, charcoal trousers, black wristwatch (left wrist), bare feet (`outfit_shoes` hidden), glistening tears, and sweat roughness modulation.
  - **Independent Shadow Entity (`src/characters/ShadowEntity.tsx`)**: Featureless black humanoid wall silhouette projected onto the pale beige plaster back wall (`z = -1.632`) with elongated arms, five narrow articulated fingers, asymmetrical distorted shoulders, tilted head, Scene 08 wrist-grab claw animation, and a 2-tier bilinear optical penumbra pyramid (zero joint-overlap darkening). Independently animated separate from Aarav's real shadow and **strictly absent in darkness (Scene 05)**.
  - **Reusable Apartment & Props (`src/environments/`, `src/objects/`)**: Pale beige textured plaster walls, dark teak desk, swaying navy curtains beside night city window backdrop, wooden chair, single bed with dark grey bedding, white ceiling LED batten, switches, woven mat, volumetric moonlight shaft, bokeh dust motes, dynamic `CanvasTexture` smartphone (5 modes + glitch + vibration), 7-segment red digital clock (`11:46 PM` / `11:47 PM`), and rechargeable amber LED emergency lantern with depressible switch.
  - **Lighting States**: **State A** (cool blue moonlight + white overhead ceiling light), **State B** (dim blue moonlight + warm amber emergency lantern wash), and **Near-Darkness** (cool blue moonlight only).
- **Deterministic Timeline — Remotion (`4.0.242`)**
  - `12` scenes × `5.0s` (`150` frames each = `1800` frames total), driven purely by global frame index (`src/scenes/Scene01.tsx`–`Scene12.tsx`, routed via `src/scenes/sceneDirector.ts`).
  - Reels/Shorts-safe Hinglish subtitles (`src/subtitles/`) positioned above mobile UI chrome with bold white text, dark drop-shadow/pill, and `#ffd452` emphasis highlights.
- **Supplementary Supernatural VFX — Manim (`v0.22.1`)**
  - Three transparent RGBA PNG sequences (`540×960 @ 30 FPS`, screen-blended subtly in `src/effects/ManimOverlay.tsx`): `manim/temporal_distortion.py` (`90f`), `manim/phone_glitch.py` (`60f`), and `manim/time_loop.py` (`45f`). Zero formulas, diagrams, or educational graphics.
- **Audio, Lip-Sync & Mix (`scripts/generate-audio.py`)**
  - All 12 Hindi narration & dialogue clips synthesized with `hi-IN-MadhurNeural` (`edge-tts`).
  - **Exact recording reuse**: Scene 12 reuses the **exact same `aarav_warning_master` recording** heard over the telephone in Scene 02 (telephone bandpass/static FX in S02; dry room-present voice in S12).
  - **Strict lip-sync policy**: Aarav's mouth animates **only** when speaking on camera in Scene 12 (`src/audio/lipsync.json`, 115 active frames derived from waveform band energy), remaining closed/silent during narrator lines and remote caller playback.
  - Original procedural suspense score & SFX (phone vibrations, clock ticks, low drones, overhead fluorescent buzz, **1.0s dead silence at 20.0–21.0s**, switch click synced to `25.80s` / S06 frame `24`, shared double-breath motif in S03 & S11, dissonant strings, heartbeats, outgoing call tone, reversed swell) mastered via FFmpeg `loudnorm`.
- **Finishing & Mastering (`scripts/render-film.sh`)**
  - Due to headless CPU-only environment constraints (`2` vCPUs, `1982 MiB` RAM, no GPU, SwiftShader WebGL via `--gl=swangle`), the 1,800 deterministic 3D frames were rendered in six crash-safe 300-frame chunks (`540×960`, JPEG q93, CRF 14) and finished with FFmpeg: deterministic CFR `setpts`, Lanczos upscale to `1080×1920`, Contrast-Adaptive Sharpening (`cas=0.35`), subtle highlight halation/bloom, gentle thriller contrast/saturation grade, organic 35mm anti-banding film grain, strict limited-range `bt709` H.264 High `yuv420p` (`-crf 20 -preset slow -movflags +faststart`), and AAC audio mux. On a GPU workstation, native `1080×1920` rendering can be triggered directly with `COMP=TheLastPhoneCall ./scripts/render-film.sh`.

---

## 12-Scene Shot Breakdown

| # | Frames | Time | Title | Lighting | Key Beat |
| :---: | :---: | :---: | :--- | :--- | :--- |
| 01 | `0–149` | `00–05s` | THE IMPOSSIBLE CALL | State A | Macro dolly-in on vibrating phone (`INCOMING CALL / MY NUMBER`), clock `11:47 PM` |
| 02 | `150–299` | `05–10s` | THE WARNING | State A | MCU half-lit moonlight; answers silently; caller warns not to turn off light tomorrow |
| 03 | `300–449` | `10–15s` | SOMETHING IS WRONG | State A | ECU frightened eyes darting to dark corner; overlapping double breath; disconnect |
| 04 | `450–599` | `15–20s` | THE FOLLOWING NIGHT | State A → Dark | Subtle `NEXT NIGHT` card; wide by desk; `11:46 PM`; ceiling light flickers out (`19.45s`) |
| 05 | `600–749` | `20–25s` | THE DARKNESS | Near-Darkness | OTS pan across empty moonlit wall (shadow absent); **1s dead silence (`20–21s`)** |
| 06 | `750–899` | `25–30s` | THE FATAL MISTAKE | Dark → State B | CU lantern switch click (`25.80s`), rack focus to wall; elongated shadow emerges |
| 07 | `900–1049` | `30–35s` | THE MOVING SHADOW | State B | Locked-off tripod wide: still barefoot Aarav vs. shadow raising 5-fingered arm & tilting head |
| 08 | `1050–1199` | `35–40s` | LOSING CONTROL | State B | Dutch-angle CU: shadow claw clamps Aarav's projected wrist; real hand freezes & trembles |
| 09 | `1200–1349` | `40–45s` | CALLING THE PAST | State B | Macro rack focus clock `11:47 PM` → phone `DESTINATION: YESTERDAY`; Manim temporal ripple |
| 10 | `1350–1499` | `45–50s` | THE REALIZATION | State B | Push-in on face; involuntarily lifts phone; hears own past voice (`"Hello? Kaun?"`) |
| 11 | `1500–1649` | `50–55s` | THE POSSESSION | State B | Dutch-angle dolly-in; shadow tilts head, Aarav mimics; terrified eyes, calm mouth |
| 12 | `1650–1799` | `55–60s` | THE FINAL TWIST | State B → A | ECU lip-synced to exact S02 audio; temporal distortion → seamless match-cut to frame `0` |

---

## Reproducing the Build

```bash
# 1. Install Node dependencies
npm install

# 2. (Optional) Regenerate PBR textures & customized Aarav GLB (requires /tmp/avatarsdk.glb)
python3 scripts/prepare-assets.py

# 3. (Optional) Regenerate transparent Manim supernatural VFX sequences
./scripts/render-effects.sh

# 4. (Optional) Regenerate Hindi TTS voices, score, SFX, lip-sync JSON, SRT & -14 LUFS master WAV
python3 scripts/generate-audio.py

# 5. Type-check
npx tsc --noEmit

# 6. Render all 1800 frames (6×300 chunks) + FFmpeg master finish + preview + thumbnail
./scripts/render-film.sh

# Native 1080×1920 3D render (recommended on GPU hosts):
COMP=TheLastPhoneCall ./scripts/render-film.sh

# Interactive Remotion Studio preview:
npx remotion studio src/index.ts
```

---

## Third-Party Assets & Licensing

- **3D Base Character Mesh (`public/models/aarav.glb`)**: Derived from `avatars/avatarsdk.glb` via [met4citizen/TalkingHead](https://github.com/met4citizen/TalkingHead) (repository code under **MIT License**; base AvatarSDK GLB model is licensed **free for non-commercial use** per AvatarSDK terms). Customized with original PBR textures and procedural hair/feet/wristwatch geometry for this non-commercial demo. For commercial redistribution, swap `public/models/aarav.glb` with a commercially licensed Mixamo-rigged GLB bearing standard ARKit/Oculus morph targets.
- **All Apartment Geometry, Furniture, Props, PBR Textures, Shadow Entity, Shaders, Manim VFX, Score/SFX & Source Code**: Original procedural assets generated within this repository.
- **Speech Synthesis**: Generated via `edge-tts` (`hi-IN-MadhurNeural`).
