# Original visual audit — `output/The_Last_Phone_Call.mp4`

**Method.** The preserved original master was decoded with FFmpeg at one frame every
second (60 stills, `output/v3/audit/orig_frames/f_001..060.png`) and assembled into
`output/v3/original_contact_sheet.png`. Every claim below is a description of those
frames, not of the intended design. The original file was not modified, re-encoded or
moved; all V3 material lives under `output/v3/`.

## What the original gets right

| Strength | Why it matters for V3 |
| --- | --- |
| The story is genuinely unsettling and it fits in 60 s | Nothing in the script had to change. V3 keeps every beat and every Hinglish line. |
| The timeline is clean: 12 × 5 s, with the last line repeating the second | The loop is preserved exactly: scene 12 re-uses the scene 02 recording and lands on the opening composition. |
| Audio mix is complete (narration, score, SFX) | `output/master_mix.wav` is reused untouched, so V3 cannot drift from the approved sound. |
| The phone/clock/lantern props carry the plot | Props are rebuilt as real meshes with working screens and practical light, not repainted cards. |

## What fails the premium bar

1. **Character.** The avatar reads as an asset, not a person: helmet-shaped hair shell,
   plastic specular skin, eye whites that bulge past the lid line, and no readable
   micro-expression. At the distances the film uses (medium and closer) the uncanny
   effect dominates every dramatic beat.
2. **Furniture.** Beds, desks and shelves are untextured primitive assemblies; the
   room reads as a diagram of a room. Nothing has wear, thickness or joinery.
3. **Lighting.** A single harsh orange/blue key/fill pair. There is no motivated
   source in frame, so shadows have no reason to fall where they do, and the two
   darkest scenes (04 and 05) crush to near black, losing the action entirely.
4. **Camera.** Wides that hold still, then a small "micro zoom 1.06" as the only
   punctuation. No coverage logic, no lens personality, no eyeline discipline.
5. **The shadow.** The supernatural shadow is a flat black cut-out that does not
   agree with the cast shadow of the man. The scene 08 wrist-grab never resolves
   into a readable silhouette contact.
6. **Graphics.** Subtitles are centred over the middle of the image with several
   typos, competing with faces. There is no safe-area discipline for 9:16.

## V3 response (what changed)

| Failure | V3 solution |
| --- | --- |
| Asset-looking head | Rebuilt hair as fitted sculpted locks over the real skull; the eyes are live spherical sclera/iris/lid rigs that blink and track; skin repainted from a single reference with a warm medium-brown ramp and stubble separation. |
| Diagrammatic room | Apartment rebuilt from a canonical `ROOM` layout with beveled furniture, teak/sheet/plaster materials and wear maps. |
| Harsh single key | Five motivated presets (moon / failing ceiling tube / lantern bounce / screen light / combination), each authored per shot and driven from real in-frame sources. |
| Micro zoom | Every shot has an authored move (push, crane, drift, reframe) with a focus point and an aperture value; no zoom-as-punctuation. |
| Flat shadow | The shadow is projected from the lantern onto the wall with the same projection maths as the man's own cast shadow, at a different pose, so the two disagree visibly. |
| Centre-crawling subtitles | Bottom-safe-area cues with word-level emphasis, exported to `subtitles.srt` from the same cue table that burns them in. |

## Honest limits of this pass

The character is a strong improvement but is **not** photoreal, and the shadow
silhouette is still stylised-blocky at wide sizes. Both are documented in
`quality_report.md` with the specific defects that remain, so the approval decision is
made on real frames rather than on a promise.
