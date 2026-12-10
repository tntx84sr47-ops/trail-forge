#!/usr/bin/env bash
# Authorized disposable checkout only. Never pushes, commits or deploys.
set -u
set -o pipefail
fail() { printf '%s\n' "$*" >&2; exit 2; }
[[ ${TF_AGENT02_OWNER_APPROVED:-} == 1 ]] || fail 'LEAD approval required.'
[[ $# -ge 2 && $# -le 3 ]] || fail 'Usage: agent02-apply-review.sh PATCH_DIR diagnostics|simulation|i10 [--full]'
patch_dir=$(cd "$1" && pwd -P) || fail 'Patch directory missing.'
mode=$2
scope=${3:-}
[[ -z $scope || ( $mode == diagnostics && $scope == --full ) ]] || fail '--full is supported only in diagnostics mode.'
[[ $mode == diagnostics || $mode == simulation || $mode == i10 ]] || fail 'Unknown mode.'
pin=6937ba9e853044da770150515bbf985536e2e8ef # diagnostics/simulation: all seven existing target blobs verified identical to prior pin
if [[ $mode == i10 ]]; then pin=f18092646a494bc22bd25f2d892aa371f173e051; fi
root=$(git rev-parse --show-toplevel 2>/dev/null) || fail 'Not a git checkout.'
cd "$root" || fail 'Cannot enter checkout.'
[[ $(git rev-parse HEAD) == "$pin" ]] || fail 'Wrong checkout SHA; review manifest against new pin first.'
dirty=$(git status --porcelain --untracked-files=normal) || fail 'Cannot read checkout status.'
[[ -z $dirty ]] || fail 'Checkout must be clean.'
[[ -x node_modules/.bin/vitest && -x node_modules/.bin/tsc && -d client/node_modules ]] || fail 'Locked dependencies required.'
command -v node >/dev/null || fail 'Node required.'
unset UPDATE_CONFORMANCE TF_M5_ISOLATE_FIXTURE
patches=(agent02-conformance-guard.patch agent02-m5-diagnostics.patch)
hashes=(bb39d27c838fc2a851e816924d3a9a7e22ba844e e9f93b6fe5ab65da45c15686a583bf7f199bb295)
if [[ $mode == i10 ]]; then
  patches=(agent02-i10-bounded-batches.patch)
  hashes=(d186bdd7ec68cf57057dffc080afe165f8ab2bc4)
elif [[ $mode == simulation ]]; then
  patches+=(agent02-recorded-clock-policy.patch agent02-v1-tree-rescue.patch agent02-adam-speed-bounds.patch agent02-world-clock-regression.patch)
  hashes+=(3a86cd2170de3bc064dbc0d4132712af2598ded3 20451676f2414d3292f8ded4e9e3933db515e898 c362039df8a362df5d50bce4c7efd8386135d8df d37bf4323d95050ad7202b376695d8b567b97d78)
fi
for i in "${!patches[@]}"; do
  file="$patch_dir/${patches[i]}"
  [[ -f $file && $(git hash-object -- "$file") == "${hashes[i]}" ]] || fail "Missing or changed patch: $file"
done
receipt=$(mktemp -d "${TMPDIR:-/tmp}/tf-agent02-bundle.XXXXXXXX") || fail 'Cannot create receipt.'
status=0
applied=()
cleanup() {
  local code=$? i file
  trap - EXIT INT TERM
  for ((i=${#applied[@]}-1; i>=0; i--)); do
    file=${applied[i]}
    if ! git apply --check --reverse --unidiff-zero "$file" >> "$receipt/rollback.log" 2>&1 ||
       ! git apply --reverse --unidiff-zero "$file" >> "$receipt/rollback.log" 2>&1; then
      printf 'Rollback failed: %s; inspect disposable checkout.\n' "$file" >&2
      code=1
      break
    fi
  done
  local current dirty
  if ! current=$(git rev-parse HEAD) || ! dirty=$(git status --porcelain --untracked-files=normal) || [[ $current != "$pin" || -n $dirty ]]; then
    printf 'Checkout differs from baseline. Inspect; no destructive reset attempted.\n' >&2
    code=1
  fi
  printf 'result=%s\nreceipt=%s\n' "$code" "$receipt" | tee -a "$receipt/summary.txt"
  exit "$code"
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM
printf 'SHA=%s\nmode=%s\nscope=%s\nnode=%s\n' "$pin" "$mode" "${scope:-targeted}" "$(node --version)" > "$receipt/summary.txt"
run() {
  local name=$1 rc start=$SECONDS
  shift
  "$@" > "$receipt/$name.log" 2>&1
  rc=$?
  printf '%s exit=%s elapsed_s=%s\n' "$name" "$rc" "$((SECONDS-start))" | tee -a "$receipt/summary.txt"
  if ((rc != 0)); then status=1; tail -n 20 "$receipt/$name.log"; fi
}
if [[ $mode == i10 ]]; then
  run i10-baseline env TZ=UTC node_modules/.bin/vitest run tests/items-i10.test.ts
  printf 'baseline_failed=%s\n' "$status" | tee -a "$receipt/summary.txt"
  status=0 # candidate status is independent; baseline failure remains in the receipt
  dirty=$(git status --porcelain --untracked-files=normal) || fail 'Cannot read baseline status.'
  [[ -z $dirty && $(git rev-parse HEAD) == "$pin" ]] || fail 'Baseline changed checkout; do not apply patch.'
fi
if [[ $mode == diagnostics || $mode == simulation ]]; then
  for seed in 1922119967 224326133; do
    run "m5-baseline-$seed" env TZ=UTC node_modules/.bin/vitest run tests/m5-online-client.test.ts --sequence.shuffle --sequence.seed="$seed"
  done
  if [[ $mode == simulation ]]; then
    run baseline-adam env TZ=UTC node_modules/.bin/vitest run tests/lead-adam-follow.test.ts
    for zone in UTC America/New_York America/Los_Angeles; do
      run "baseline-replay-${zone##*/}" env TZ="$zone" node_modules/.bin/vitest run tests/lead-conformance-pack.test.ts
    done
  fi
  if [[ $scope == --full ]]; then
    run baseline-tsc-root node_modules/.bin/tsc --noEmit -p .
    run baseline-tsc-client node_modules/.bin/tsc --noEmit -p client
    run baseline-photo-guard node scripts/check-no-photos.mjs
    for seed in 1922119967 224326133; do
      run "nightly-baseline-$seed" env TZ=UTC node_modules/.bin/vitest run --sequence.shuffle --sequence.seed="$seed"
    done
  fi
  printf 'baseline_failed=%s\n' "$status" | tee -a "$receipt/summary.txt"
  status=0 # preserve baseline failures; candidate result is independent
  dirty=$(git status --porcelain --untracked-files=normal) || fail 'Cannot read baseline status.'
  [[ -z $dirty && $(git rev-parse HEAD) == "$pin" ]] || fail 'Baseline changed checkout; do not apply patch.'
fi
for file in "${patches[@]}"; do
  path="$patch_dir/$file"
  git apply --check --unidiff-zero "$path" >> "$receipt/apply.log" 2>&1 || fail "Patch check failed: $file"
  git apply --unidiff-zero "$path" >> "$receipt/apply.log" 2>&1 || fail "Patch apply failed: $file"
  applied+=("$path")
done
git diff --stat > "$receipt/diff-stat.txt"
if [[ $mode == i10 ]]; then
  run i10-candidate env TZ=UTC node_modules/.bin/vitest run tests/items-i10.test.ts
  printf 'candidate_failed=%s\n' "$status" | tee -a "$receipt/summary.txt"
  exit "$status"
fi
for seed in 1922119967 224326133; do
  run "m5-diagnostic-shared-$seed" env TZ=UTC node_modules/.bin/vitest run tests/m5-online-client.test.ts --sequence.shuffle --sequence.seed="$seed"
  run "m5-diagnostic-isolated-$seed" env TZ=UTC TF_M5_ISOLATE_FIXTURE=1 node_modules/.bin/vitest run tests/m5-online-client.test.ts --sequence.shuffle --sequence.seed="$seed"
done
if [[ $mode == diagnostics && $scope == --full ]]; then
  run candidate-photo-guard node scripts/check-no-photos.mjs
  for seed in 1922119967 224326133; do
    run "nightly-diagnostic-shared-$seed" env TZ=UTC node_modules/.bin/vitest run --sequence.shuffle --sequence.seed="$seed"
  done
fi
for zone in UTC America/New_York America/Los_Angeles; do
  run "replay-${zone##*/}" env TZ="$zone" node_modules/.bin/vitest run tests/lead-conformance-pack.test.ts
done
if [[ $mode == simulation ]]; then
  run regressions env TZ=UTC node_modules/.bin/vitest run tests/agent02-ci-regressions.test.ts tests/lead-adam-follow.test.ts
fi
run tsc-root node_modules/.bin/tsc --noEmit -p .
run tsc-client node_modules/.bin/tsc --noEmit -p client
printf 'candidate_failed=%s\n' "$status" | tee -a "$receipt/summary.txt"
exit "$status"
