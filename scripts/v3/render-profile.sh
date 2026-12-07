#!/usr/bin/env bash
# Render one of the five V3 profiles by number.
#
#   1  still         single 1080x1920 production-quality frames
#   2  draft         540x960 look-dev frames (never approval evidence)
#   3  preview       300 frames @ 5 fps, native 1080x1920   <-- the delivered render
#   4  production    1800 frames @ 30 fps                   LOCKED
#   5  production4k  2160x3840 @ 30 fps                     LOCKED
#
# Usage: scripts/v3/render-profile.sh <1-5> [extra render.mjs args...]
# Profiles 4 and 5 additionally require --i-know-this-is-locked and explicit
# user approval; they are never run by this script on their own.
set -euo pipefail
case "${1:-}" in
  1) P=still;; 2) P=draft;; 3) P=preview;;
  4) P=production;; 5) P=production4k;;
  *) echo "usage: $0 <1-5> [args]" >&2; exit 2;;
esac
shift || true
export OMP_NUM_THREADS=2 OPENBLAS_NUM_THREADS=2 MKL_NUM_THREADS=2 NUMEXPR_NUM_THREADS=2
exec node tools/render.mjs --profile "$P" "$@"
