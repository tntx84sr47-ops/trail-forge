#!/usr/bin/env bash
# Read-only diagnostic runner for an authorized disposable local checkout.
set -u
set -o pipefail
fail() { printf '%s\n' "$*" >&2; exit 2; }
[[ ${TF_AGENT02_OWNER_APPROVED:-} == 1 ]] || fail 'Owner/LEAD approval required (TF_AGENT02_OWNER_APPROVED=1).'
[[ $# -ge 1 && $# -le 2 ]] || fail 'Usage: agent02-private-check.sh FULL_SHA [--full]'
expected=$1
mode=${2:-}
[[ $expected =~ ^[0-9a-f]{40}$ ]] || fail 'Full commit SHA required.'
[[ -z $mode || $mode == --full ]] || fail 'Unknown option.'
root=$(git rev-parse --show-toplevel 2>/dev/null) || fail 'Not a git checkout.'
cd "$root" || fail 'Cannot enter checkout.'
[[ $(git rev-parse HEAD) == "$expected" ]] || fail 'Checkout SHA mismatch.'
[[ -z $(git status --porcelain --untracked-files=normal) ]] || fail 'Checkout must be clean.'
[[ -x node_modules/.bin/vitest && -x node_modules/.bin/tsc ]] || fail 'Install locked root dependencies first.'
[[ -d client/node_modules ]] || fail 'Install locked client dependencies first.'
command -v node >/dev/null || fail 'Node is missing.'
unset UPDATE_CONFORMANCE TF_M5_ISOLATE_FIXTURE
receipt=$(mktemp -d "${TMPDIR:-/tmp}/tf-agent02.XXXXXXXX") || fail 'Cannot create receipt.'
status=0
printf 'SHA=%s\nnode=%s\nmode=%s\n' "$expected" "$(node --version)" "${mode:-targeted}" > "$receipt/summary.txt"
run() {
  local name=$1 rc
  shift
  printf '\n== %s ==\n' "$name"
  "$@" > "$receipt/$name.log" 2>&1
  rc=$?
  printf '%s exit=%s\n' "$name" "$rc" | tee -a "$receipt/summary.txt"
  if (( rc != 0 )); then status=1; tail -n 25 "$receipt/$name.log"; fi
}
run replay-utc env TZ=UTC node_modules/.bin/vitest run tests/lead-conformance-pack.test.ts
run replay-new-york env TZ=America/New_York node_modules/.bin/vitest run tests/lead-conformance-pack.test.ts
run replay-los-angeles env TZ=America/Los_Angeles node_modules/.bin/vitest run tests/lead-conformance-pack.test.ts
run m5-normal env TZ=UTC node_modules/.bin/vitest run tests/m5-online-client.test.ts
for seed in 1922119967 224326133; do
  run "m5-shuffle-$seed" env TZ=UTC node_modules/.bin/vitest run tests/m5-online-client.test.ts --sequence.shuffle --sequence.seed="$seed"
done
run adam-restore env TZ=UTC node_modules/.bin/vitest run tests/lead-adam-follow.test.ts
run tsc-root node_modules/.bin/tsc --noEmit -p .
run tsc-client node_modules/.bin/tsc --noEmit -p client
if [[ $mode == --full ]]; then
  for seed in 1922119967 224326133; do
    run "nightly-full-$seed" env TZ=UTC node_modules/.bin/vitest run --sequence.shuffle --sequence.seed="$seed"
  done
fi
if [[ $(git rev-parse HEAD) != "$expected" || -n $(git status --porcelain --untracked-files=normal) ]]; then
  printf 'ERROR: checkout changed during run; preserve evidence and inspect.\n' | tee -a "$receipt/summary.txt"
  status=1
fi
printf 'receipt=%s\nresult=%s\n' "$receipt" "$status" | tee -a "$receipt/summary.txt"
exit "$status"
