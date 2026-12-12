#!/usr/bin/env bash
# LEAD only: one isolated source stage for the existing starter assembly.
# Run from an authenticated trail-forge checkout: bash THIS_SCRIPT NEW_OUTPUT_DIR [VENV_DIR]
set -euo pipefail
[[ $# -ge 1 && $# -le 2 ]] || { echo 'usage: run-locked-starter-source.sh NEW_OUTPUT_DIR [VENV_DIR]' >&2; exit 2; }
repo=$(git rev-parse --show-toplevel)
cd "$repo"
out=$(realpath -m "$1")
venv=$(realpath -m "${2:-${TMPDIR:-/tmp}/tf-blender-venv}")
[[ ! -e "$out" ]] || { echo 'output must be new' >&2; exit 2; }
main=8390e05e73a3ef867ece4f1baec9dc28e972edb4
h02=a5f0d4608864acffcba9162111540e0bba5f2e8c
h05=d598645b957b9f84b421b6c400ede7dc0d80689e
h01=c627aa4e1985f0dc46a69ebfc733bb2e22e24491
h03=7e416da9de64b303dca2a609d9f428b732152836
for commit in "$main" "$h02" "$h05" "$h01" "$h03"; do
    git cat-file -e "$commit^{commit}" 2>/dev/null || git fetch --no-tags origin "$commit"
    git cat-file -e "$commit^{commit}"
done
work=$(mktemp -d "${TMPDIR:-/tmp}/tf-h02-starter.XXXXXXXX")
git worktree add --detach "$work" "$main"
# Retain the worktree on success or failure for LEAD's continued assembly.
echo "LEAD_WORKTREE=$work"
cd "$work"
body=art-src/hero-v2/body
stage=art-src/hero-v2/face-rig/stage_lead_face_source.py
builder=scripts/hero/build_hero_g1.py
git archive "$h02" "$body" | tar -xf -
mkdir -p "$(dirname "$stage")" .h02-locked-inputs
put_blob() {
    local pin=$1 dest=$2
    git cat-file blob "$pin" > "$dest"
    [[ $(git hash-object "$dest") == "$pin" ]]
}
put_blob d1c94df6606fbbec34faf21aeacdc4e02db32dfe "$stage"
put_blob ce8db1f7635551092a14bcd14404cb9c3cb3428f .h02-locked-inputs/recipe.json
put_blob 16e135352df304bd4bc40f48f583f5e8a82a5ac8 .h02-locked-inputs/head.json
[[ $(git hash-object "$body/starter-review-reference/coordinate-replay.json") == 2b578282e8cc616a4884a297d392d73d4f90669b ]]
[[ $(git hash-object "$body/apply_body_details.py") == 63be871691868d2772361b03c43637f5c91af0f5 ]]
[[ $(git hash-object "$body/lead-locked-starter-source.patch") == 0f104ceae68498e6bda2edae4608f7926a2b04e4 ]]
[[ $(git hash-object "$builder") == 149c18edfa492881ffc1caadfd2ab676bd006a70 ]]
git apply --check "$body/lead-locked-starter-source.patch"
git apply "$body/lead-locked-starter-source.patch"
[[ $(git hash-object "$builder") == 62467e5c97268f8fdb7e6bdde0c857d0a1887182 ]]
# H10 physical-side amendment, from the reviewed combined candidate b13db656.
# Apply only to the exact H02 postimage; preserve all other builder code.
python3 - "$builder" <<'PY_H10'
from pathlib import Path
import sys
p = Path(sys.argv[1])
s = p.read_bytes()
old = b'''              ("offhand", "hand_l", 0.0), ("gear-glove-l", "hand_l", 0.0), ("hero-held-tool", "hand_r", 0.0), ("gear-glove-r", "hand_r", 0.0),
              ("gear-boot-l", "foot_l", 0.0), ("gear-boot-r", "foot_r", 0.0)]
'''
new = b'''              ("offhand", "hand_r", 0.0), ("gear-glove-l", "hand_r", 0.0), ("hero-held-tool", "hand_l", 0.0), ("gear-glove-r", "hand_l", 0.0),
              ("gear-boot-l", "foot_r", 0.0), ("gear-boot-r", "foot_l", 0.0)]
    # Socket suffixes describe legacy gameplay sides (-X L, +X R).
    # MPFB anatomical suffixes use the opposite X convention.
'''
if s.count(old) != 1:
    raise SystemExit("H10 socket anchor mismatch; stop without writing")
p.write_bytes(s.replace(old, new, 1))
PY_H10
[[ $(git hash-object "$builder") == b13db65699384c0d74ba78dc95c57b03cfd92ec7 ]]
export H02_STARTER_RECIPE="$work/.h02-locked-inputs/recipe.json"
export H02_HEAD_LAYER="$work/.h02-locked-inputs/head.json"
export H02_COORD_REFERENCE="$work/$body/starter-review-reference/coordinate-replay.json"
export HERO_MH_DATA="$work/art-src/hero-v2/mh-cc0/data"
unset HERO_MH_DATA_FULL
bash scripts/hero/setup-blender.sh "$venv"
"$venv/bin/python" -m py_compile "$builder" "$stage" "$body/apply_body_details.py"
mkdir -p "$out"
"$venv/bin/python" "$builder" -- "$out" starter-review 2>&1 | tee "$out/source-build.log"
for file in joined-source.obj receipt.json locked-recipe-receipt.json source-authoring.blend authoring-receipt.json; do
    [[ -s "$out/starter-source/$file" ]]
done
(cd "$out/starter-source" && sha256sum joined-source.obj source-authoring.blend) | tee "$out/source-build-sha256.txt"
printf 'SOURCE_STAGE_COMPLETE_NOT_FINAL_ART\nLEAD_WORKTREE=%s\nOUTPUT=%s\n' "$work" "$out"
