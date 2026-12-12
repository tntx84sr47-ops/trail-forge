#!/usr/bin/env bash
# Agent03: private acceptance only; no push, deploy, workflow or device changes.
set -euo pipefail
if [[ $# -ne 3 ]]; then
  echo 'Usage: bash accept.sh REPO PATCH check|verify' >&2; exit 2
fi
mode=$3
[[ "$mode" == check || "$mode" == verify ]] || { echo 'BLOCKED invalid mode' >&2; exit 2; }
repo=$(cd "$1" && pwd -P)
patch=$(cd "$(dirname "$2")" && pwd -P)/$(basename "$2")
base=f25d5eb43c4ac152d59d8167ab5ee80015ddfcab
expected=d9bc9f7265e746614ce1e4f23abe2c0f116ffa63
[[ -f "$patch" ]] || { echo 'BLOCKED patch missing' >&2; exit 3; }
[[ $(git hash-object "$patch") == "$expected" ]] || { echo 'BLOCKED patch blob mismatch' >&2; exit 3; }
[[ $(git -C "$repo" rev-parse --show-toplevel) == "$repo" ]] || { echo 'BLOCKED not checkout root' >&2; exit 3; }
[[ $(git -C "$repo" rev-parse HEAD) == "$base" ]] || { echo 'BLOCKED checkout not pinned base' >&2; exit 3; }
[[ -z $(git -C "$repo" status --porcelain) ]] || { echo 'BLOCKED dirty checkout' >&2; exit 3; }
root=$(mktemp -d "${TMPDIR:-/tmp}/agent03-engine.XXXXXXXX")
work=$root/work
log=$root/accept.log
exec > >(tee "$log") 2>&1
step=init
candidate=none
trap 'rc=$?; echo "RESULT exit=$rc stage=$step base=$base patch=$expected candidate=$candidate worktree=$work log=$log"' EXIT
echo "BASE $base PATCH $expected MODE $mode"
step=worktree
git -C "$repo" -c core.hooksPath=/dev/null worktree add --detach "$work" "$base"
cd "$work"
step=apply
git apply --check "$patch"
git apply "$patch"
git diff --check
[[ $(git diff --name-only | wc -l | tr -d '[:space:]') == 34 ]] || { echo 'BLOCKED unexpected changed file count'; exit 3; }
git diff --stat
step=reverse
git apply --reverse --check "$patch"
git apply --reverse "$patch"
[[ -z $(git status --porcelain) ]] || { echo 'BLOCKED reverse did not restore base'; exit 3; }
if [[ "$mode" == check ]]; then step=PATCH_CHECK_ONLY; exit 0; fi
step=candidate_commit
git apply "$patch"
git add -u
git -c user.name='Agent03 private acceptance' -c user.email='agent03@invalid.example' -c commit.gpgsign=false -c core.hooksPath=/dev/null commit --no-verify -m 'private: Engine + HERO Performance Integration V1'
candidate=$(git rev-parse HEAD)
[[ $(git rev-parse HEAD^) == "$base" ]]
[[ -z $(git status --porcelain) ]]
echo "CANDIDATE $candidate TREE $(git rev-parse HEAD^{tree})"
step=deps
node --version
npm --version
npm ci
npm --prefix client ci
step=typecheck
./node_modules/.bin/tsc --noEmit -p .
./client/node_modules/.bin/tsc --noEmit -p client
step=unit
npm test
step=client_build
npm run build:client
step=bundle_identity
node --input-type=module -e 'import {readdirSync,readFileSync} from "node:fs"; import {execFileSync} from "node:child_process"; const sha=execFileSync("git",["rev-parse","--short","HEAD"],{encoding:"utf8"}).trim(); const paths=["client/dist/index.html",...readdirSync("client/dist/assets").filter(x=>/\.(js|css|html|mjs)$/.test(x)).map(x=>"client/dist/assets/"+x)]; if(!paths.some(p=>readFileSync(p,"utf8").includes(sha)))throw Error("candidate SHA absent from bundle"); console.log("BUNDLE_SHA",sha);'
git diff --check
git status --short
step=STATIC_BUILD_COMPLETE
# This is NOT runtime/GPU/native acceptance. Retain worktree/log for owner review.
