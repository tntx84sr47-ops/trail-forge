#!/usr/bin/env bash
# Agent03 private checkout acceptance. No push, deploy, device run or workflow edits.
set -euo pipefail
if [[ $# -ne 3 ]]; then
  echo 'Usage: bash verify.sh REPO PATCH check|verify' >&2; exit 2
fi
repo=$(cd "$1" && pwd -P)
patch=$(cd "$(dirname "$2")" && pwd -P)/$(basename "$2")
mode=$3
[[ "$mode" == check || "$mode" == verify ]] || exit 2
base=914dbe91bdafdc6e6a2e5efca9dffd7b1408bf49
blob=$(git hash-object "$patch")
case "$blob" in
  e32b539f7e0552ccde97cca0cc08c2840eaa504f) scope=I4 ;;
  0898675dc8c4d23f87f9f28129c4d2c9d8acc58e) scope=FULL_REVIEW_V2 ;;
  0980ed40f92da61de56d7ee4951f49fd87a62ff9) echo "BLOCKED superseded V1: micro benchmark may hang" >&2; exit 3 ;;
  *) echo "BLOCKED unknown patch $blob" >&2; exit 3 ;;
esac
[[ $(git -C "$repo" rev-parse HEAD) == "$base" ]] || { echo 'BLOCKED checkout not pinned base' >&2; exit 3; }
[[ -z $(git -C "$repo" status --porcelain) ]] || { echo 'BLOCKED dirty checkout' >&2; exit 3; }
root=$(mktemp -d "${TMPDIR:-/tmp}/agent03-accept.XXXXXXXX")
work=$root/work
log=$root/accept.log
exec > >(tee "$log") 2>&1
step=init
trap 'rc=$?; echo "RESULT exit=$rc stage=$step log=$log worktree=$work"' EXIT
echo "BASE $base PATCH $blob SCOPE $scope MODE $mode"
step=worktree
git -C "$repo" worktree add --detach "$work" "$base"
cd "$work"
step=preimage
while read -r expected file; do
  [[ $(git hash-object "$file") == "$expected" ]] || { echo "BLOCKED blob mismatch $file"; exit 3; }
done <<'PINS'
b120d0b6913c0daccfd6cd355954c4ba3e3c577a scripts/bench-eval.mjs
81fc843ab47f6d3b7ef6784efa78e55213cb9c03 tests/lead-bench-eval.test.ts
6ea30ebb5584f13fb22418b55058414f1a7719d4 client/src/render/bench.ts
0ca6928ed873afdb97377196a72fd21de162fc41 scripts/bench-mac.mjs
867f4607bff9d4efadff8abe813384dc5a6b4f7c godot/scripts/bench.gd
8f2c828415e8647c0d12c62adb7fae7ed689c640 client/src/render/gpu-mem.ts
PINS
step=apply
git apply --check "$patch"
git apply "$patch"
git apply --reverse --check "$patch"
git diff --check
git diff --stat
if [[ "$mode" == check ]]; then step=PATCH_CHECK_ONLY; exit 0; fi
step=deps
node --version
npm --version
npm ci
npm --prefix client ci
step=typecheck
./node_modules/.bin/tsc --noEmit -p .
./client/node_modules/.bin/tsc --noEmit -p client
step=targeted_tests
./node_modules/.bin/vitest run tests/lead-bench-eval.test.ts
step=full_unit
./node_modules/.bin/vitest run
step=client_build
npm run build:client
step=VERIFY_COMPLETE
# Separate native engine and real browser/device gates remain untested by this script.
