#!/usr/bin/env bash
# Explicit owner-approved private runner. Run from a disposable clean checkout with
# review files already present, npm ci at root and client, and Playwright Chromium installed.
# Does not fetch, merge, commit, push, publish, dispatch workflows or access saved worlds.
set -euo pipefail
if [[ "${TF_AGENT01_OWNER_APPROVED:-}" != 1 ]]; then
  echo 'Requires explicit LEAD approval: TF_AGENT01_OWNER_APPROVED=1' >&2
  exit 2
fi
cd "$(git rev-parse --show-toplevel)"
patch=coord/replies/chatgpt/AGENT01-MODEL-KIT-RETRY.patch
source=client/src/render/models.ts
spec=tests/e2e/agent01-model-kit-intake.spec.ts
pin=a91f20780d019b32fe944c555e93ffee771be2ce
[[ -z "$(git status --porcelain)" ]] || { echo 'Use a clean disposable checkout' >&2; exit 2; }
[[ "$(git hash-object "$source")" == "$pin" ]] || { echo 'Source pin changed; stop and review' >&2; exit 2; }
[[ -x node_modules/.bin/playwright && -x client/node_modules/.bin/vite ]] || { echo 'Install locked dependencies first' >&2; exit 2; }
git apply --check "$patch"
# A listening port must never accidentally point the test at another checkout.
node --input-type=module -e 'import net from "node:net"; const s=net.createServer(); s.once("error",e=>{console.error(e.message);process.exit(2)});s.listen(4851,"127.0.0.1",()=>s.close())'
out="$(mktemp -d "${TMPDIR:-/tmp}/tf-agent01.XXXXXX")"
printf '%s\n' "$out" >&2
pid=
patched=0
stop_server() {
  if [[ -n "$pid" ]]; then
    kill "$pid" 2>/dev/null || true
    wait "$pid" 2>/dev/null || true
    pid=
  fi
}
cleanup() {
  local rc=$?
  trap - EXIT
  stop_server
  if [[ "$patched" == 1 ]]; then
    git apply -R --check "$patch" && git apply -R "$patch" || { echo "Rollback failed; inspect disposable checkout" >&2; exit 3; }
  fi
  [[ "$(git hash-object "$source")" == "$pin" ]] || { echo 'Rollback hash mismatch' >&2; exit 3; }
  exit "$rc"
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM
git rev-parse HEAD > "$out/base-sha.txt"
git hash-object "$patch" > "$out/patch-blob.txt"
git hash-object "$spec" > "$out/spec-blob.txt"
run_one() {
  local variant=$1
  git hash-object "$source" > "$out/$variant-source-blob.txt"
  # Use the existing client Vite directly, not npm child wrapper, for precise cleanup.
  (cd client && exec node node_modules/vite/bin/vite.js --host 127.0.0.1 --port 4851 --strictPort) > "$out/$variant-vite.log" 2>&1 &
  pid=$!
  local ready=0
  for ((i=0;i<90;i++)); do
    kill -0 "$pid" 2>/dev/null || { echo 'Vite exited' >&2; return 2; }
    if curl --noproxy '*' -fsS http://127.0.0.1:4851/ >/dev/null; then ready=1; break; fi
    sleep 1
  done
  [[ "$ready" == 1 ]] || { echo 'Vite readiness timeout' >&2; return 2; }
  local status=0
  TF_AGENT01_INTAKE=1 TF_AGENT01_VARIANT="$variant" TF_APP=http://127.0.0.1:4851/ \
    node_modules/.bin/playwright test "$spec" --workers=1 --reporter=json --output="$out/$variant-artifacts" \
    > "$out/$variant-playwright.json" 2> "$out/$variant-playwright.stderr" || status=$?
  echo "$status" > "$out/$variant-exit.txt"
  stop_server
}
run_one baseline
git apply "$patch"
patched=1
# Both existing type-checks, without build/deploy scripts.
root_type=0
client_type=0
node_modules/.bin/tsc --noEmit -p . > "$out/root-tsc.log" 2>&1 || root_type=$?
node_modules/.bin/tsc --noEmit -p client > "$out/client-tsc.log" 2>&1 || client_type=$?
printf '%s\n' "$root_type" > "$out/root-tsc-exit.txt"
printf '%s\n' "$client_type" > "$out/client-tsc-exit.txt"
run_one candidate
printf 'Receipts: %s\nBaseline exit: %s\nCandidate exit: %s\nType checks: %s/%s\n' "$out" "$(cat "$out/baseline-exit.txt")" "$(cat "$out/candidate-exit.txt")" "$root_type" "$client_type"
# Baseline may deliberately fail; candidate and type checks must pass. Inspect JSON
# and attachments for healthy control, actual retry, settled scene, and skipped tests.
[[ "$root_type" == 0 && "$client_type" == 0 && "$(cat "$out/candidate-exit.txt")" == 0 ]]
