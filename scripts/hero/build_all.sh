#!/usr/bin/env bash
# Rebuild the HERO G1 father candidates (A/B/C, underlayer) and the starter-outfit father A with REAL Blender and place the results (LEAD executor).
# Usage: BLENDER_PY=/path/to/venv/bin/python bash scripts/hero/build_all.sh      (venv: bash scripts/hero/setup-blender.sh)
set -euo pipefail
cd "$(dirname "$0")/../.."
PY="${BLENDER_PY:?set BLENDER_PY to the venv python (scripts/hero/setup-blender.sh)}"
T="$(mktemp -d)"
for p in father-a father-b father-c; do
  "$PY" scripts/hero/build_hero_g1.py -- "$T/$p" "$p" | grep HERO_G1
  cp "$T/$p/hero-g1-$p.blend" art-src/hero-v2/
  cp "$T/$p/hero-g1-$p.glb" art-src/hero-v2/exports/
  cp "$T/$p/hero-g1-$p-receipt.json" docs/hero/g1/
  cp "$T/$p/renders/hero-g1-$p-portrait-front.png" "docs/hero/faces/$p-portrait-front.png"
  cp "$T/$p/renders/hero-g1-$p-portrait-three-quarter.png" "docs/hero/faces/$p-portrait-three-quarter.png"
done
cp "$T/father-a/hero-g1-father-a.glb" client/public/assets/hero-v2/
"$PY" scripts/hero/build_hero_g1.py -- "$T/starter" father-a starter | grep HERO_G1
cp "$T/starter/hero-g1-father-a-starter.blend" art-src/hero-v2/wardrobe/
cp "$T/starter/hero-g1-father-a-starter.glb" client/public/assets/hero-v2/
cp "$T/starter/hero-g1-father-a-starter-receipt.json" docs/hero/wardrobe/
cp "$T/starter/renders/"*.png docs/hero/wardrobe/
"$PY" scripts/hero/render_views.py -- art-src/hero-v2/wardrobe/hero-g1-father-a-starter.blend docs/hero/wardrobe back,side,feet,torso,head-back | grep RENDERED
rm -f art-src/hero-v2/*.blend1 art-src/hero-v2/wardrobe/*.blend1
python3 scripts/hero/contact_sheet.py docs/hero/faces/fathers-candidates-sheet.png \
  "A warm / oval (hazel)=docs/hero/faces/father-a-portrait-three-quarter.png" \
  "B strong / kind (dark brown)=docs/hero/faces/father-b-portrait-three-quarter.png" \
  "C soft / round (blue-grey)=docs/hero/faces/father-c-portrait-three-quarter.png"
echo "built in $T"
