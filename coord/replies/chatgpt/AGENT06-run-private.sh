#!/usr/bin/env bash
# INPUT-06: private acceptance only. No install, push, deploy, or patch mutation.
set -euo pipefail
die() { printf 'BLOCKED: %s\n' "$*" >&2; exit 2; }
[[ "${TF_AGENT06_OWNER_APPROVED:-}" == 1 ]] || die "owner approval required"
[[ $# == 4 ]] || die "usage: runner <approved clean candidate SHA> <absolute combined patch path> <absolute touch-rescue patch path> <absolute hold-Make acceptance patch path>"
[[ "$1" =~ ^[0-9a-f]{40}$ ]] || die "full SHA required"
expected="$1"
patch="$2"
rescue_patch="$3"
hold_test_patch="$4"
for review_patch in "$patch" "$rescue_patch" "$hold_test_patch"; do
  [[ "$review_patch" == /* && -f "$review_patch" ]] || die "absolute existing patch path required: $review_patch"
done
root="$(git rev-parse --show-toplevel)" || die "checkout required"
cd "$root"
[[ "$(git rev-parse HEAD)" == "$expected" ]] || die "HEAD mismatch"
worktree="$(git status --porcelain --untracked-files=normal)" || die "cannot inspect worktree"
[[ -z "$worktree" ]] || die "checkout not clean"
[[ "$(git hash-object "$patch")" == "c2d628119fcf586775f9c962b34f8aedbdeb3030" ]] || die "review patch hash mismatch"
git apply --reverse --check "$patch" || die "combined patch is not present or context differs"
[[ "$(git hash-object "$rescue_patch")" == "6b5d3515fc5fa7dfb257d41d2a581e1d79266864" ]] || die "touch-rescue patch hash mismatch"
git apply --reverse --check "$rescue_patch" || die "touch-rescue supplement is not present or context differs"
[[ "$(git hash-object "$hold_test_patch")" == "a4f088fd24699ca311b268b7e91c0eaaff356918" ]] || die "hold-Make test patch hash mismatch"
git apply --reverse --check "$hold_test_patch" || die "hold-Make acceptance tests are not present or context differs"
# Pin the newest reviewed Agent01 primary-pointer candidate; a different reviewed
# implementation needs a new gate revision, not an unchecked substitute.
[[ -f client/src/ui/hold-make.ts ]] || die "hold-Make implementation missing"
[[ "$(git hash-object client/src/ui/hold-make.ts)" == "3f4d579509513032f41bfb43fb8d12b2d9f6bf20" ]] || die "Agent01 pointer candidate missing or differs; review before running"
# Exact inclusion is not approval or proof of runtime correctness.
for f in node_modules/.bin/vitest node_modules/.bin/tsc node_modules/.bin/playwright client/node_modules/.bin/tsc client/node_modules/.bin/vite; do
  [[ -x "$f" ]] || die "missing dependency $f (install in approved private checkout first)"
done
while read -r blob path; do
  [[ -f "$path" ]] || die "missing regression $path"
  [[ "$(git hash-object "$path")" == "$blob" ]] || die "regression differs: $path"
done <<'TESTS'
a9bb3e3440ff0269fcb6b6b4bd379500be8aa126 tests/input06-aim-cancellation.test.ts
64d878a1094f5c685286560583512dbad763a011 tests/input06-device-ownership.test.ts
1ffbd678ed4eec93773b9a60d7e6ba3629f3bc65 tests/e2e/input06-qa-geometry.spec.ts
c31e17a70d0b676e7413c96a60d2033a1be310ed tests/e2e/input06-qa-modal-keyboard.spec.ts
6716efbeaf2558bde305f30c444f9b55947ba051 tests/e2e/input06-qa-report-contract.spec.ts
5ced9add5db69032fc9bad8a2f4a033cfbec81c1 tests/e2e/input06-stick-interruption.spec.ts
5b45f36f300cd83d77e99b273a44d72b3a23bff9 tests/e2e/input06-touch-cancel.spec.ts
TESTS
logs="$(mktemp -d "${TMPDIR:-/tmp}/tf-input06.XXXXXXXX")"
pid=''
cleanup() { if [[ -n "$pid" ]]; then kill "$pid" 2>/dev/null || true; wait "$pid" 2>/dev/null || true; fi; printf 'Evidence: %s\n' "$logs"; }
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM
printf 'sha=%s\npatch=%s\nrescue_patch=%s\nhold_test_patch=%s\nhold_make_source=%s\nnode=%s\n' "$expected" "$(git hash-object "$patch")" "$(git hash-object "$rescue_patch")" "$(git hash-object "$hold_test_patch")" "$(git hash-object client/src/ui/hold-make.ts)" "$(node -v)" > "$logs/identity.txt"
run() { local name="$1"; shift; printf 'RUN %s\n' "$name"; if "$@" > "$logs/$name.log" 2>&1; then printf 'PASS %s\n' "$name" | tee -a "$logs/status.txt"; else local rc=$?; printf 'FAIL %s exit=%s\n' "$name" "$rc" | tee -a "$logs/status.txt"; tail -n 60 "$logs/$name.log" >&2; return "$rc"; fi; }
run root-tsc node_modules/.bin/tsc --noEmit
run client-tsc bash -c 'cd client && node_modules/.bin/tsc --noEmit'
run unit node_modules/.bin/vitest run tests/input06-aim-cancellation.test.ts tests/input06-device-ownership.test.ts tests/lead-pc-dispatch.test.ts tests/lead-pc-gamepad.test.ts tests/lead-pc-bindings.test.ts tests/r1-sling-spin.test.ts tests/r2-bow.test.ts
run e2e-list node_modules/.bin/playwright test --list
# Fail closed if a pre-existing listener might be mistaken for this server.
node -e 'const net=require("node:net");const s=net.createServer();s.on("error",()=>process.exit(1));s.listen(4851,"127.0.0.1",()=>s.close())' || die "local port 4851 occupied"
# Explicit loopback WS override avoids baked-in public QA backend. This is not a network sandbox;
# use a private isolated machine/profile, never a real owner save or account.
export VITE_TF_SERVER=ws://127.0.0.1:9/tf-ws
export TF_APP=http://127.0.0.1:4851/
(cd client && exec node_modules/.bin/vite --host 127.0.0.1 --port 4851 --strictPort) > "$logs/vite.log" 2>&1 &
pid=$!
ready=0
for ((i=0; i<60; i++)); do
  kill -0 "$pid" 2>/dev/null || die "private server exited"
  if curl --noproxy '*' -fsS --max-time 2 "$TF_APP" > /dev/null; then ready=1; break; fi
  sleep 1
done
[[ "$ready" == 1 ]] || die "private server not ready"
browser_failed=0
# Collect all browser suites even when one is red. A proposed 44px target must
# not prevent the independent input/combat smoke suites from producing evidence.
run input06-e2e node_modules/.bin/playwright test tests/e2e/input06-qa-modal-keyboard.spec.ts tests/e2e/input06-qa-report-contract.spec.ts tests/e2e/input06-stick-interruption.spec.ts tests/e2e/input06-touch-cancel.spec.ts --workers=1 --retries=0 --output "$logs/input06" || browser_failed=1
run input-existing node_modules/.bin/playwright test tests/e2e/lead-pc-input.spec.ts tests/e2e/h1-real-touch-look.spec.ts tests/e2e/g124-panel-open-no-steer.spec.ts tests/e2e/l11-action-hold-signpost.spec.ts tests/e2e/l11-qa-button.spec.ts tests/e2e/r1-sling-spin.spec.ts tests/e2e/r2-bow.spec.ts --workers=1 --retries=0 --output "$logs/existing" || browser_failed=1
run hold-make node_modules/.bin/playwright test tests/e2e/lead-hold-make.spec.ts --workers=1 --retries=0 --output "$logs/hold-make" || browser_failed=1
run hud npm run test:e2e:hud -- --workers=1 --retries=0 --output "$logs/hud" || browser_failed=1
run input06-geometry node_modules/.bin/playwright test tests/e2e/input06-qa-geometry.spec.ts --workers=1 --retries=0 --output "$logs/geometry" || browser_failed=1
[[ "$(git rev-parse HEAD)" == "$expected" ]] || die "HEAD changed during test"
git status --porcelain > "$logs/worktree-after.txt"
if [[ "$browser_failed" != 0 ]]; then
  printf 'LOCAL AUTOMATED SUITES FAIL — inspect all recorded suite results\n' | tee -a "$logs/status.txt"
  exit 1
fi
printf 'LOCAL AUTOMATED SUITES PASS — not hardware/network/full acceptance\n' | tee -a "$logs/status.txt"
