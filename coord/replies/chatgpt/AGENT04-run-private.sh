#!/usr/bin/env bash
# Agent04 P0: run only from an already checked-out private review commit.
# Installs nothing, never checks out/merges/pushes/deploys; no public backend.
set -euo pipefail
fail() { printf 'BLOCKED: %s\n' "$*" >&2; exit 2; }
[[ $# -eq 1 && "$1" =~ ^[0-9a-f]{40}$ ]] || fail 'usage: bash coord/replies/chatgpt/AGENT04-run-private.sh EXPECTED_FULL_SHA'
expected=$1
root=$(git rev-parse --show-toplevel) || fail 'run inside the repository'
cd "$root"
actual=$(git rev-parse HEAD)
[[ "$actual" == "$expected" ]] || fail "HEAD $actual != expected $expected"
[[ -z "$(git status --porcelain --untracked-files=normal)" ]] || fail 'dirty checkout; use a separate clean worktree'
[[ -x client/node_modules/.bin/vite && -x node_modules/.bin/playwright ]] || fail 'local dependencies missing; install reviewed root/client lockfiles and Chromium separately'
[[ -f tests/e2e/agent04-legacy-route-sale.spec.ts ]] || fail 'Agent04 test missing from checkout'
command -v curl >/dev/null || fail 'curl unavailable'
port=4851
app="http://127.0.0.1:$port/"
# A prior server on this port would make the tested build ambiguous.
if curl --noproxy '*' -sS --connect-timeout 1 --max-time 2 -o /dev/null "$app" 2>/dev/null; then
  fail 'port 4851 already serving; stop that server first'
fi
out=$(mktemp -d "${TMPDIR:-/tmp}/tf-agent04.XXXXXXXX")
printf 'HEAD=%s\nnode=%s\napp=%s\nmode=legacy local reload; not REAL-1\n' "$actual" "$(node --version)" "$app" > "$out/receipt.txt"
printf 'Evidence directory: %s\n' "$out"
server_pid=''
cleanup() { if [[ -n "$server_pid" ]]; then kill "$server_pid" 2>/dev/null || true; wait "$server_pid" 2>/dev/null || true; fi; }
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM
# Override Vite's configured remote server URL with an unused local endpoint.
# Use exec so the PID is the Vite process, not an npm parent.
(cd client && VITE_TF_SERVER=ws://127.0.0.1:1/tf-ws exec ./node_modules/.bin/vite --host 127.0.0.1 --port "$port" --strictPort) > "$out/vite.log" 2>&1 &
server_pid=$!
ready=0
for _ in $(seq 1 60); do
  kill -0 "$server_pid" 2>/dev/null || fail "Vite exited; see $out/vite.log"
  if curl --noproxy '*' -fsS --max-time 2 "$app" -o "$out/index.html" 2>/dev/null; then ready=1; break; fi
  sleep 1
done
[[ "$ready" == 1 ]] || fail "Vite readiness timeout; see $out/vite.log"
kill -0 "$server_pid" 2>/dev/null || fail "Vite exited; see $out/vite.log"
set +e
TF_APP="$app" TF_AGENT04_LEGACY=1 PLAYWRIGHT_HTML_OPEN=never PLAYWRIGHT_JSON_OUTPUT_FILE="$out/playwright.json" node_modules/.bin/playwright test tests/e2e/agent04-legacy-route-sale.spec.ts --workers=1 --retries=0 --output="$out/results" --reporter=line,json 2>&1 | tee "$out/playwright.log"
rc=${PIPESTATUS[0]}
set -e
printf 'playwright_exit=%s\n' "$rc" >> "$out/receipt.txt"
# Exit 0 is not evidence if Playwright skipped the opt-in spec or the report is absent.
if [[ "$rc" == 0 ]]; then
  set +e
  node --input-type=module - "$out/playwright.json" <<'NODE'
import fs from 'node:fs';
try {
  const report = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
  const s = report.stats;
  if (!s || s.expected !== 1 || s.unexpected !== 0 || s.flaky !== 0 || s.skipped !== 0 || (report.errors ?? []).length !== 0)
    throw new Error('expected one executed passing test, no skipped/flaky/unexpected tests or top-level errors');
  const specs = [];
  function visit(suites) {
    for (const suite of suites ?? []) {
      specs.push(...(suite.specs ?? []));
      visit(suite.suites);
    }
  }
  visit(report.suites);
  const tests = specs.flatMap(spec => (spec.tests ?? []).map(test => ({ spec, test })));
  if (tests.length !== 1) throw new Error('expected exactly one test result');
  const { spec, test } = tests[0];
  if (!spec.file?.endsWith('agent04-legacy-route-sale.spec.ts') || !spec.title?.startsWith('04 P0 legacy camp to market sale:'))
    throw new Error('unexpected spec identity');
  if (test.status !== 'expected' || test.results?.length !== 1 || test.results[0].status !== 'passed')
    throw new Error('expected one passed attempt');
  const names = new Set((test.results[0].attachments ?? []).map(a => a.name));
  for (const name of ['arrived', 'sale', 'restored', 'agent04-route-evidence'])
    if (!names.has(name)) throw new Error('missing evidence attachment: ' + name);
  console.log('PASS_LIMITED: executed legacy route, sale and local reload; not REAL-1 origin or Apple hardware');
} catch (e) {
  console.error('INCOMPLETE: ' + e.message);
  process.exitCode = 3;
}
NODE
  rc=$?
  set -e
fi
printf 'evidence_gate_exit=%s\n' "$rc" >> "$out/receipt.txt"
printf 'Evidence: %s (exit %s)\n' "$out" "$rc"
exit "$rc"
