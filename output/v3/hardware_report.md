# Hardware report — V3 remaster

Measured on the machine that produced every V3 frame in this folder. Nothing here is
estimated; each number is either read from `/proc`, from `lscpu`/`free`, or from the
renderer's own per-run statistics (`output/v3/render_statistics.json`).

## Machine

| Item | Value | How measured |
| --- | --- | --- |
| CPU | Intel(R) Xeon(R) Processor @ 2.60 GHz, 2 vCPU (2 threads/core) | `lscpu` |
| Usable CPU budget (enforced) | 2 | `config/hardware-budget.json`, thread env vars below |
| RAM | 3 939 MiB total, single NUMA node | `free -m` |
| Swap | none | `free -m` (`Swap: 0`) |
| GPU | none. No `/dev/dri`, no Vulkan ICD | `ls /dev/dri`, renderer banner |
| WebGL backend | `ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero)), SwiftShader driver)` — software rasteriser | logged from the page at render start |
| Disk free during render | ~20 GiB | `df -h .` |
| OS / kernel | Linux container, x86_64 | `uname -a` |

## Enforced 2-CPU discipline

Every render command runs with:

```
OMP_NUM_THREADS=2 OPENBLAS_NUM_THREADS=2 MKL_NUM_THREADS=2 NUMEXPR_NUM_THREADS=2
```

plus:

* the offline Chromium renderer is **single-process, single-page**, one frame at a
  time (`--js-flags=--max-old-space-size=1536`), so there is no Remotion-style
  concurrency fan-out;
* FFmpeg is invoked with `-threads 2`;
* no Manim step is part of the V3 render path (the original's Manim diagrams are not
  reused);
* the renderer never runs two scenes in parallel — scenes are a cache-invalidation
  boundary, not a parallelism knob.

## Why no GPU matters here

SwiftShader executes the fragment shader on the CPU. The practical consequences that
shaped the design:

* the expensive parts of the frame are **fill-rate** (bloom pyramid, depth of field,
  supersampled composite) rather than geometry, so scene complexity was raised while
  full-screen pass count was kept low;
* a 1080×1920 frame costs ~5 s of wall clock; that is the measured basis for the
  5 FPS preview decision in `render_benchmark.md`;
* shadow maps are 1024² with radius blur applied in the entity shader rather than a
  second render pass.

## Peak memory

The renderer reports peak RSS per run in `render_statistics.json`. Observed peak while
writing 1080×1920 preview frames: **~1.5 GiB** (Chromium + SwiftShader + page heap),
which fits the 3.8 GiB machine with Kernighan headroom for the static file server and
FFmpeg. No swap pressure was observed.
