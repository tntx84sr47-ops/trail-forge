#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
export TF_APP="${TF_APP:-http://127.0.0.1:4877/}"
port="${TF_APP#http://127.0.0.1:}"
port="${port%/}"
[[ "$port" =~ ^[0-9]+$ ]]
node --input-type=module -e 'import {chromium} from "@playwright/test"; const b=await chromium.launch({headless:true,executablePath:process.env.TF_TEST_CHROMIUM}); try { console.log("Browser",b.version()); } finally {await b.close();}'
mkdir -p docs/shots
(cd client; exec ./node_modules/.bin/vite --host 127.0.0.1 --port "$port" --strictPort) > w05-vite.log 2>&1 &
server=$!
trap 'kill "$server" 2>/dev/null || true' EXIT
for i in $(seq 1 20); do
  if curl --noproxy '*' -fsS "$TF_APP" >/dev/null; then break; fi
  sleep 1
done
curl --noproxy '*' -fsS "$TF_APP" >/dev/null
./node_modules/.bin/playwright test --workers=2 --reporter=list \
  tests/e2e/world-wq4-a7-show-on-map.spec.ts \
  tests/e2e/world-wq4-a6-rumour-map.spec.ts \
  tests/e2e/world-w27-map-goal.spec.ts \
  tests/e2e/world-w39-map-zoom.spec.ts \
  tests/e2e/world-w65-map-boxes.spec.ts 2>&1 | tee w05-browser.log
