#!/usr/bin/env bash
# Reproducible chunked Remotion 3D renderer + FFmpeg cinematic finish pipeline
# Usage:
#   ./scripts/render-film.sh                  # renders all 6 chunks (0..1799) + finishes outputs
#   ./scripts/render-film.sh 0 1              # renders only chunks 0 and 1 (skip-existing)
#   COMP=TheLastPhoneCall ./scripts/render-film.sh   # native 1080x1920 master (GPU recommended)

set -euo pipefail
cd "$(dirname "$0")/.."

BUNDLE_DIR="${BUNDLE_DIR:-/tmp/remotion-bundle}"
CHUNK_DIR="${CHUNK_DIR:-/tmp/tlpc_chunks}"
COMP="${COMP:-TheLastPhoneCallPreview}"
BROWSER="${BROWSER:-/usr/bin/chromium}"
mkdir -p "$CHUNK_DIR" output

if [ ! -d "$BUNDLE_DIR" ] || [ "${REBUNDLE:-0}" = "1" ]; then
  echo "[render-film] Bundling Remotion project -> $BUNDLE_DIR ..."
  npx remotion bundle src/index.ts --out-dir "$BUNDLE_DIR" --log=warn
fi

# 6 chunks of 300 frames each = 1800 frames exact (60.00s @ 30 FPS)
STARTS=(0 300 600 900 1200 1500)
ENDS=(299 599 899 1199 1499 1799)

render_chunk() {
  local idx="$1"
  local s="${STARTS[$idx]}"
  local e="${ENDS[$idx]}"
  local out="$CHUNK_DIR/chunk_${idx}_$(printf '%04d' "$s")_$(printf '%04d' "$e").mp4"
  if [ -s "$out" ]; then
    echo "[render-film] Chunk $idx ($s-$e) already exists ($(du -h "$out" | cut -f1)), skipping."
    return 0
  fi
  echo "[render-film] Rendering chunk $idx: frames $s-$e ($COMP) -> $out ..."
  local t0
  t0=$(date +%s)
  npx remotion render "$BUNDLE_DIR" "$COMP" "$out.tmp.mp4" \
    --frames="${s}-${e}" \
    --browser-executable="$BROWSER" \
    --gl=swangle \
    --concurrency=1 \
    --image-format=jpeg \
    --jpeg-quality=93 \
    --crf=14 \
    --pixel-format=yuv420p \
    --log=error
  mv "$out.tmp.mp4" "$out"
  local dt=$(( $(date +%s) - t0 ))
  echo "[render-film] Chunk $idx DONE in ${dt}s ($(du -h "$out" | cut -f1))"
}

if [ "$#" -gt 0 ]; then
  for idx in "$@"; do
    render_chunk "$idx"
  done
  exit 0
fi

for idx in 0 1 2 3 4 5; do
  render_chunk "$idx"
done

echo "[render-film] Concatenating 6 chunks -> $CHUNK_DIR/raw_1800.mp4 ..."
CONCAT_LIST="$CHUNK_DIR/concat.txt"
: > "$CONCAT_LIST"
for idx in 0 1 2 3 4 5; do
  s="${STARTS[$idx]}"
  e="${ENDS[$idx]}"
  echo "file '$CHUNK_DIR/chunk_${idx}_$(printf '%04d' "$s")_$(printf '%04d' "$e").mp4'" >> "$CONCAT_LIST"
done
ffmpeg -y -loglevel error -f concat -safe 0 -i "$CONCAT_LIST" -c copy "$CHUNK_DIR/raw_1800.mp4"

echo "[render-film] Finishing MASTER 1080x1920 H.264 + subtle bloom/grade/grain + AAC audio ..."
# Subtle cinematic finish:
#  - Lanczos upscale to 1080x1920 + gentle Contrast-Adaptive Sharpening (CAS)
#  - Controlled highlight halation/bloom (luma > 205, soft Gaussian screen @ 0.14 opacity)
#  - Subtle thriller tone curve (deep shadows, crisp highlights, slight cool-shadow/warm-mid polish)
#  - Fine organic 35mm film grain (prevents H.264 dark-wall banding!)
#  - Exact 60.000s (1800 frames @ 30fps), yuv420p, High profile, +faststart, AAC 192k stereo
ffmpeg -y -loglevel warning \
  -i "$CHUNK_DIR/raw_1800.mp4" \
  -i output/master_mix.wav \
  -filter_complex "\
[0:v]setpts=N/(30*TB),scale=1080:1920:flags=lanczos+accurate_rnd+full_chroma_int,cas=strength=0.35,format=rgb24,split=2[base][hi];\
[hi]lutrgb=r='if(gt(val,205),(val-205)*2.0,0)':g='if(gt(val,200),(val-200)*1.9,0)':b='if(gt(val,210),(val-210)*1.8,0)',gblur=sigma=12[glow];\
[base][glow]blend=all_mode=screen:all_opacity=0.14,\
eq=contrast=1.03:saturation=1.04:gamma=1.00,\
noise=alls=2:allf=t+u,\
scale=in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p[vout]" \
  -map "[vout]" -map 1:a:0 \
  -c:v libx264 -preset slow -crf 20 -profile:v high -level 4.2 \
  -r 30 -fps_mode cfr -frames:v 1800 -g 60 -pix_fmt yuv420p \
  -color_range tv -color_primaries bt709 -color_trc bt709 -colorspace bt709 \
  -c:a aac -b:a 192k -ar 48000 -ac 2 \
  -t 60.000 -movflags +faststart \
  output/The_Last_Phone_Call.mp4

echo "[render-film] Creating lightweight 540x960 preview -> output/preview.mp4 ..."
ffmpeg -y -loglevel warning \
  -i output/The_Last_Phone_Call.mp4 \
  -vf "scale=540:960:flags=lanczos,format=yuv420p" \
  -c:v libx264 -preset medium -crf 24 -profile:v main -level 3.1 \
  -r 30 -fps_mode cfr -frames:v 1800 -g 60 -pix_fmt yuv420p \
  -color_range tv -color_primaries bt709 -color_trc bt709 -colorspace bt709 \
  -c:a aac -b:a 128k -ar 48000 -ac 2 \
  -t 60.000 -movflags +faststart \
  output/preview.mp4

echo "[render-film] Rendering native 1080x1920 poster thumbnail -> output/thumbnail.png ..."
npx remotion still "$BUNDLE_DIR" ThumbnailPoster output/thumbnail.png \
  --frame=0 --image-format=png --browser-executable="$BROWSER" --gl=swangle --log=error

echo "[render-film] ALL FINISHED!"
ls -lh output/
