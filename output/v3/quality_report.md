# V3 quality report — 300-frame / 5 FPS preview

**One-line status:** the pipeline and the timeline are correct and the preview is
delivered at native 1080×1920, but the **picture is not yet at the premium bar**. The
character (hair, eye rig, skin shading) and the light drama in several beats still need
a look-dev pass. Artistic quality is therefore **pending human review** — this report is
written from the actual frames, and it says so rather than claiming a pass.

Everything below was judged by looking at:
`output/v3/frames/preview/sceneNN/f_IIII.png` (1080×1920, 300 ofthem),
`output/v3/preview_contact_sheet.png`, `output/v3/comparison_contact_sheet.png`,
`output/v3/character_expression_sheet.png`, `output/v3/character_reference.png`,
`output/v3/environment_*.png`, and the four assembled MP4s.

---

## 1. Mechanical acceptance — all pass

| Requirement | Result | Evidence |
| --- | --- | --- |
| Master timeline 30 fps / 1800 frames / 60.000 s | **PASS** | `config/render-profiles.json`, `MASTER_FPS = 30` in `src/v3/core/anim.ts` |
| 12 scenes × 5 s × 150 master frames | **PASS** | `src/v3/film/shots/scene01..12.ts` |
| Preview = 300 frames, `master = previewIndex × 6` | **PASS** | `tools/render.mjs` preview enumerator; `output/v3/frame_manifest.json` |
| Same time-based animation for both rates | **PASS** | all acting/camera code consumes seconds; no frame-index state anywhere in `src/v3` |
| Native 1080 × 1920 preview, nothing upscaled | **PASS** | every PNG is 1080×1920; MP4 probe: `1080x1920, 5 fps, 60.00 s` |
| No 30 fps, no 4K, no production render | **PASS** | `production` / `production4k` profiles carry `locked: true` and were never invoked |
| Original project + `output/The_Last_Phone_Call.mp4` preserved | **PASS** | untouched; all V3 output is additive under `output/v3/` |
| 2-CPU discipline | **PASS** | thread env vars, one Chromium page, `-threads 2` on every FFmpeg call |
| Story, beats, Hinglish lines, audio timeline intact | **PASS** | 13 cues, wording identical to the original narration; `output/master_mix.wav` used unmodified |
| Scene 02 recording reused in scene 12 | **PASS** | same cue, same audio timeline position |
| Loops to the opening composition, no outro/credits | **PASS** | scene 12 camera lands on the scene 01 pose (see §4) |
| Licensing-clean assets | **PASS** | project GLB + procedurally generated maps only |

## 2. What genuinely improved

* **Shot language.** Every shot is a designed move with a stated intent, a focus point
  and an aperture. The "micro zoom 1.06" habit is gone.
* **Motivated light rig.** Lantern = real point light at the lamp; phone = practical
  screen light; ceiling tube = spot that stutters on fbm noise. Scene 04's failure is a
  light performance rather than a random flicker value.
* **Prop contact.** The handset is IK-solved to the ear with the fingers closed; the
  lantern switch is a real reach target. Scene 09's insert shows a legible
  `OUTGOING CALL / DESTINATION: YESTERDAY / 11:47 PM` screen.
* **The shadow is projected, not painted.** It is flattened onto the wall from the
  lantern with the same projection maths as the man's own cast shadow, at a different
  pose, so the two cannot agree (scene 07).
* **Subtitles.** Bottom safe area, word-level emphasis, and `subtitles.srt` exported from
  the same cue table that burns them in.
* **Loop.** The final crane lands on the opening desk macro.

## 3. What fails the premium bar — honest list

1. **Hair is still a helmet.** The fitted dome reads as a glossy black shell at 1080p,
   and the lock ribbons read as separate noodles, worst on the temple strands that hang
   past the jaw (see `character_reference.png`). This is the single most damaging
   element: it is what makes the head read as an avatar.
2. **Eye rig reads as narrow bright slits.** The rebuilt eyes (spherical sclera + iris +
   lid shells) blink correctly and track gaze, but the sclera still catches the key and
   the visible aperture is too narrow; the iris is too small for the socket.
3. **Skin is tonally flat.** Albedo detail exists (pores, beard) but the face renders as
   a single value of orange-brown; no subsurface warmth separation, and the specular
   is uniform.
4. **Expression presets read weakly.** All six presets drive the right ARKit morphs
   (jaw/blink verified individually), but on the expression sheet they are hard to
   distinguish at portrait distance. The face needs brow and lid geometry that moves
   more, not just bigger morph values.
5. **Shadow silhouette is blocky.** In wides it reads as a round head on straight
   limbs — a cartoon figure rather than a human silhouette.
6. **Light drama is uneven.** Comparing like-for-like in `comparison_contact_sheet.png`,
   several **original** frames carry more dramatic light than the V3 equivalents
   (the window silhouette in scene 04, the wall-shadow beats in scenes 07–08, the
   close-ups in scenes 10–12). V3 wins on framing logic, prop truth and shadow
   physicality, but loses on contrast and colour separation in those beats.
7. **Plaster/wall detail is thin** at close range, and the subtitle scrim shows a
   gradient edge on bright frames.
8. **5 FPS strobing in fast beats** (scene 06 crouch, scene 08 reach). This is a
   property of the preview rate, not of the master animation, which is continuous.

## 4. Loop check

Scene 12 ends on `pos (0.96, 1.16, −1.52) → target (0.60, 0.80, −2.16)`, fov 38 —
exactly the scene 01 opening pose — with the handset returned to its desk position and
its screen relit to `incoming`. Frame 299 → frame 0 reads as one composition.

## 5. Recommendation before any production render

1. Replace the hair dome with strand cards and delete the long temple strands.
2. Rework the eye aperture: wider lid opening, larger iris, contact shadow under the
   upper lid, sclera value dropped a stop.
3. Split the skin into a scattering-ish warm diffuse plus a desaturated specular.
4. Give the shadow skeleton shoulders and a tapered torso.
5. Re-light scenes 04, 07, 08, 10–12 for contrast after (1)–(3) — they are currently
   the weakest images.
6. Re-render the same 300-frame preview (~24 min on this machine) and
   compare against `comparison_contact_sheet.png` again.

Only when those read as one coherent image should the locked production profile (1800
frames @ 30 fps) be unlocked, and only with explicit approval.
