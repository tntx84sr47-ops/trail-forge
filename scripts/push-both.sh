#!/usr/bin/env bash
# Rebase on the public mirror first, then push it (the CI source), then the internal remote.
# A rebase conflict stops the script before anything is pushed, so the two remotes cannot diverge.
set -euo pipefail
BRANCH=${1:-main}
git pull --rebase github "$BRANCH"
git push github "$BRANCH"
git push origin "$BRANCH"
