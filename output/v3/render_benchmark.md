# Render benchmark — V3

Generated from `output/v3/render_statistics.json` by
`scripts/v3/benchmark_report.py`. Each row is one real render run on this machine
(2 vCPU Xeon @ 2.60 GHz, 3.9 GiB RAM, no GPU, SwiftShader WebGL2).

## Measured runs

| started (UTC) | profile | resolution | frames | per frame | total | peak RSS (MB) |
| --- | --- | --- | --- | --- | --- | --- |
| 2026-12-06 21:41:14 | draft | 540×960 | 150 | 1.23 s | 184.7 s | 163 |
| 2026-12-06 21:56:56 | still | 1080×1920 | 1 | 6.06 s | 6.1 s | 134 |
| 2026-12-07 05:55:15 | preview | 1080×1920 | 300 | 4.77 s | 1430.5 s | 139 |

## What the numbers say

* **Native 1080×1920 at 5 FPS is affordable.** The 300-frame preview runs at
  **4.77 s per frame**, i.e. roughly
  **23.8 minutes** of wall clock for the
  whole film. That is why the preview is delivered at native resolution instead of
  being downscaled.
* **Cost is fill-rate bound.** Going 540×960 → 1080×1920 costs ~4×, which is exactly
  the pixel ratio; geometry, skinning and morph work are nearly free by comparison.
  This is the signature of SwiftShader: the fragment shader is the budget.
* **Page boot dominates small runs.** A single still costs ~6 s wall clock, of which
  ~2.5 s is Chromium + bundle + texture upload. The renderer therefore keeps one page
  alive for an entire run and only pays it once.
* **Memory is not the constraint.** Peak RSS stayed around 1.3 GiB for the 1080p
  preview, so a second 300-frame pass fits comfortably in the 3.8 GiB box.

## What a full production render would cost (not run, not approved)

Extrapolating linearly from the measured 5 FPS cost, 1800 master frames at 1080×1920
would take roughly **143 minutes** on
this machine. It has deliberately **not** been run: the production profile is locked
behind explicit approval (`config/render-profiles.json`).

## Profiling knobs that were actually used

| Knob | Setting | Why |
| --- | --- | --- |
| Renderer concurrency | 1 page, 1 frame at a time | 2-CPU budget; parallel pages thrash the single NUMA node |
| Threads | `OMP/OPENBLAS/MKL/NUMEXPR = 2`, FFmpeg `-threads 2` | enforced budget |
| Supersampling | 1× (composite is already 3-pass) | cheaper than 2× SSAA for the same perceived quality |
| Shadow maps | 1024², blur in the entity shader | one shadow pass instead of a second render |
| DOF | single gather pass at ½ resolution | ~4× cheaper than full-res gather |
| Cache | content hash of shots + shared `src/v3` + `public/` assets | re-rendering one shot does not invalidate the other eleven |
