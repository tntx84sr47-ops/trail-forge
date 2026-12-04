#!/usr/bin/env bash
# T-36 W10 — CI parity check: CI installs only the root dependencies, so a root test that imports a client file which
# imports `three` (or any client-only package) passes locally and fails on CI. This hides client/node_modules for the
# run, then runs the same root checks as the Tests workflow (tsc + vitest), and puts the folder back even on failure.
set -euo pipefail
cd "$(dirname "$0")/.."
hidden=""
if [ -d client/node_modules ]; then
  hidden="client/node_modules.ci-like-hidden"
  mv client/node_modules "$hidden"
fi
restore() { if [ -n "$hidden" ] && [ -d "$hidden" ]; then mv "$hidden" client/node_modules; fi; }
trap restore EXIT
npx tsc --noEmit -p .
npx vitest run "$@"
