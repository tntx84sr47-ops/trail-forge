#!/usr/bin/env bash
# Private disposable checkout. No push, deploy, dependency install or fixture regeneration.
set -euo pipefail
fail() { printf '%s\n' "$*" >&2; exit 2; }
[[ ${TF_AGENT02_OWNER_APPROVED:-} == 1 ]] || fail 'LEAD approval required.'
[[ $# == 1 ]] || fail 'Usage: agent02-m5-seed-ab.sh PATCH_DIR'
patch_dir=$(cd "$1" && pwd -P) || fail 'Missing patch directory.'
pin=51d173745130c42940a974d854f64e86194be6f5
root=$(git rev-parse --show-toplevel) || fail 'No checkout.'
cd "$root"
[[ $(git rev-parse HEAD) == "$pin" && -z $(git status --porcelain) ]] || fail 'Wrong or dirty checkout.'
[[ -x node_modules/.bin/vitest ]] || fail 'Locked dependencies required.'
patches=(agent02-m5-diagnostics.patch agent02-m5-explicit-seeds.patch agent02-v1-tree-rescue.patch)
hashes=(e9f93b6fe5ab65da45c15686a583bf7f199bb295 80b1eb83d8daf2d838df50c49c28600362905496 99a76cb221572a40f2903160b095e5a77e1b1a02)
for i in "${!patches[@]}"; do
  [[ $(git hash-object "$patch_dir/${patches[i]}") == "${hashes[i]}" ]] || fail 'Patch missing or changed.'
done
unset UPDATE_CONFORMANCE TF_M5_ISOLATE_FIXTURE
receipt=$(mktemp -d "${TMPDIR:-/tmp}/tf-m5-seed-ab.XXXXXXXX")
applied=()
cleanup() {
  local rc=$? i
  trap - EXIT INT TERM
  for ((i=${#applied[@]}-1;i>=0;i--)); do
    if ! git apply --reverse --check --unidiff-zero "${applied[i]}" || ! git apply --reverse --unidiff-zero "${applied[i]}"; then
      rc=2; break
    fi
  done
  if [[ $(git rev-parse HEAD) != "$pin" || -n $(git status --porcelain) ]]; then rc=2; fi
  printf 'exit=%s\nreceipt=%s\n' "$rc" "$receipt" | tee -a "$receipt/summary.txt"
  exit "$rc"
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM
printf 'pin=%s\nnode=%s\n' "$pin" "$(node --version)" > "$receipt/summary.txt"
apply() {
  local p="$patch_dir/$1"
  git apply --check --unidiff-zero "$p"
  git apply --unidiff-zero "$p"
  applied+=("$p")
}
run() {
  local phase=$1 rc=0
  env TZ=UTC node_modules/.bin/vitest run tests/m5-online-client.test.ts -t 'explicit M5 room' --reporter=json --outputFile="$receipt/$phase.json" > "$receipt/$phase.log" 2>&1 || rc=$?
  printf '%s process_exit=%s\n' "$phase" "$rc" | tee -a "$receipt/summary.txt"
  node --input-type=module - "$receipt/$phase.json" "$phase" "$rc" <<'JS'
import fs from 'node:fs';
const [path,phase,rc]=process.argv.slice(2);
const results=JSON.parse(fs.readFileSync(path,'utf8'));
const tests=(results.testResults??[]).flatMap(f=>f.assertionResults??[]).filter(t=>/explicit M5 room/.test(t.fullName??t.title??''));
const wanted=[['AV5ZVS',50267],['8HKG88',56584],['7CTMLC',55581]];
let ok=tests.length===3;
for(const [code,seed] of wanted){
  const found=tests.filter(t=>(t.fullName??t.title??'').includes(`${code} / seed ${seed}:`));
  const test=found[0];
  const expectedMissing=phase==='baseline'&&seed===56584;
  const messages=(test?.failureMessages??[]).join('\n');
  const statusOk=expectedMissing?test?.status==='failed'&&messages.includes(`M5 fixture lacks live tree: room=${code} seed=${seed} map=moontrail worldV=1`):test?.status==='passed';
  ok=ok&&found.length===1&&statusOk;
  console.log(`${phase} ${code} ${seed}: ${test?.status??'missing'} expected=${expectedMissing?'specific missing-tree failure':'passed'}`);
}
ok=ok&&Number(rc)===(phase==='baseline'?1:0);
if(!ok)process.exitCode=2;
JS
}
apply "${patches[0]}"
apply "${patches[1]}"
# Preserve the baseline receipt even when the hypothesis does not reproduce.
baseline_rc=0
run baseline | tee -a "$receipt/summary.txt" || baseline_rc=$?
apply "${patches[2]}"
candidate_rc=0
run candidate | tee -a "$receipt/summary.txt" || candidate_rc=$?
printf 'baseline_contract=%s\ncandidate_contract=%s\n' "$baseline_rc" "$candidate_rc" | tee -a "$receipt/summary.txt"
[[ $baseline_rc == 0 && $candidate_rc == 0 ]]
