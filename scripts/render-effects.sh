#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
FX_OUT="$ROOT/public/effects"
TMP_MANIM="/tmp/manim_build"
rm -rf "$TMP_MANIM" "$FX_OUT"
mkdir -p "$TMP_MANIM" "$FX_OUT/temporal_distortion" "$FX_OUT/phone_glitch" "$FX_OUT/time_loop"

echo "=== Rendering Manim VFX: TemporalDistortion (90 RGBA frames) ==="
manim render --media_dir "$TMP_MANIM" --transparent --format=mov -r 540,960 --fps 30 \
  "$ROOT/manim/temporal_distortion.py" TemporalDistortion -v WARNING
TD_MOV=$(find "$TMP_MANIM/videos/temporal_distortion" -name "TemporalDistortion.mov" | head -n 1)
ffmpeg -y -loglevel error -i "$TD_MOV" -pix_fmt rgba "$FX_OUT/temporal_distortion/frame_%04d.png"

echo "=== Rendering Manim VFX: PhoneGlitch (60 RGBA frames) ==="
manim render --media_dir "$TMP_MANIM" --transparent --format=mov -r 540,960 --fps 30 \
  "$ROOT/manim/phone_glitch.py" PhoneGlitch -v WARNING
PG_MOV=$(find "$TMP_MANIM/videos/phone_glitch" -name "PhoneGlitch.mov" | head -n 1)
ffmpeg -y -loglevel error -i "$PG_MOV" -pix_fmt rgba "$FX_OUT/phone_glitch/frame_%04d.png"

echo "=== Rendering Manim VFX: TimeLoopTransition (45 RGBA frames) ==="
manim render --media_dir "$TMP_MANIM" --transparent --format=mov -r 540,960 --fps 30 \
  "$ROOT/manim/time_loop.py" TimeLoopTransition -v WARNING
TL_MOV=$(find "$TMP_MANIM/videos/time_loop" -name "TimeLoopTransition.mov" | head -n 1)
ffmpeg -y -loglevel error -i "$TL_MOV" -pix_fmt rgba "$FX_OUT/time_loop/frame_%04d.png"

rm -rf "$TMP_MANIM"
echo "=== Manim VFX frame counts ==="
echo "  temporal_distortion: $(ls "$FX_OUT/temporal_distortion" | wc -l) frames ($(du -sh "$FX_OUT/temporal_distortion" | cut -f1))"
echo "  phone_glitch:        $(ls "$FX_OUT/phone_glitch" | wc -l) frames ($(du -sh "$FX_OUT/phone_glitch" | cut -f1))"
echo "  time_loop:           $(ls "$FX_OUT/time_loop" | wc -l) frames ($(du -sh "$FX_OUT/time_loop" | cut -f1))"
