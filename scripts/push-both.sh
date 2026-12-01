#!/usr/bin/env bash
set -euo pipefail
BRANCH=${1:-main}
git push origin "$BRANCH"
git push github "$BRANCH"
