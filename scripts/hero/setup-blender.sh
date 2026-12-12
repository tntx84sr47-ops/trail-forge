#!/usr/bin/env bash
# REAL Blender in any cloud session / Linux box that can reach PyPI: the official `bpy` module (Blender 5.0.1) in a Python 3.11 venv.
# Verified 2026-12-11 in the LEAD cloud session: import, glTF export/import, Cycles CPU render, .blend save/reopen all work (docs/hero/g0).
# Usage: bash scripts/hero/setup-blender.sh [VENV_DIR]   then   $VENV_DIR/bin/python scripts/hero/<script>.py -- OUT_DIR
set -euo pipefail
VENV="${1:-${TMPDIR:-/tmp}/tf-blender-venv}"
PY="$(command -v python3.11 || true)"
[ -n "$PY" ] || {
  echo "need python3.11 (bpy 5.0.x wheels are cp311)"
  echo "Ubuntu 24.04 tip: sudo add-apt-repository -y ppa:deadsnakes/ppa && sudo apt-get install -y python3.11 python3.11-venv python3.11-dev"
  exit 1
}
[ -x "$VENV/bin/python" ] || "$PY" -m venv "$VENV"
"$VENV/bin/pip" install --quiet "bpy==5.0.1" numpy
"$VENV/bin/python" - <<'PY'
import bpy
print("BLENDER", bpy.app.version_string, bpy.app.build_hash.decode(), "OK")
PY
echo "venv: $VENV"
echo "Khronos validator: node scripts/hero/validate-glb.mjs FILE.glb   (npm i gltf-validator in a temp dir, it is not a repo dependency)"
