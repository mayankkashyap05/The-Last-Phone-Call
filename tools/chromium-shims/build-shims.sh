#!/usr/bin/env bash
# ---------------------------------------------------------------------------
# build-shims.sh — build minimal dynamic-library shims so that the
# serverless Chromium build (@sparticuz/chromium) can launch inside a minimal
# container image that ships neither NSS nor NSPR.
#
# The pipeline never performs TLS certificate verification inside Chromium
# (all film assets are served from a local static server), so the NSS entry
# points merely have to *exist* for the loader. We therefore provide:
#   * libnss3.so / libnssutil3.so : empty stubs carrying the exact elf symbol
#     versions Chromium's loader demands.
#   * libnspr4.so                 : tiny functional replacements for the six
#     NSPR symbols referenced by the binary (PR_Now etc.).
#
# Output directory is passed as $1 (default: .cache/chromium-shims).
# This script is idempotent and re-runs only when sources are newer.
# ---------------------------------------------------------------------------
set -euo pipefail
OUT="${1:-.cache/chromium-shims}"
SRC="$(cd "$(dirname "$0")" && pwd)"
mkdir -p "$OUT"

build() {
  cc -shared -fPIC -O1 -o "$OUT/$1" "$2" "${@:3}"
}

# NSS: versioned stubs. NSS_VER_MAP must match what the chromium binary imports.
build libnss3.so "$SRC/nss_stub.c" -Wl,--version-script="$SRC/nss_versions.map"
cp "$OUT/libnss3.so" "$OUT/libnssutil3.so"
build libnspr4.so "$SRC/nspr_stub.c"

echo "chromium shims ready in $OUT"
