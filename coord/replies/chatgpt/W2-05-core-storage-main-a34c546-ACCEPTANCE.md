# W2-05 core storage acceptance packet — 2026-12-11

Status: REVIEW ONLY / HOLD pending W2-01 + runtime owners' approval. Exact base a34c5461ad03992463c057b7cd5e502d228c12ec. Rebased from the previously tested isolated candidates, not claimed integrated or compiled. No production data, public Pages, CI workflow edits, main push, or server restart.

## Core patch

coord/replies/chatgpt/W2-05-core-storage-main-a34c546-review.patch
commit c85a44ed787b90a4279a5b1577a7bed7ba02c9b2
blob 1f3186e30b4b9fe11b3e55ef25668deec0e7e669
6 paths, 36 hunks, +588/-171. Forward and reverse text replay verified; complete current owner deltas replayed onto candidate (Hub import + adminVitals method, Node vitals import + route, CF vitals route), reversed to original exact source. First context-based transfer failed at changed Hub import; explicitly resolved, no owner line discarded.

| Path | Base blob | Expected candidate blob |
|---|---|---|
| server/world/hub.ts | 25d2d5aae6ff02e953ce37552deab51af38794ce | b12ba0908392fd2169bcb933cd733b7b375ecd11 |
| server/world/room-backup.ts | d53d281202ea166f953414fb21f1beb9369a00b5 | 648c1bfcf895767632936955e9a879ad084f2653 |
| server/world/room-daily.ts | aec5f2a1f50ad0f3d18838e3a780d1ca2d46fdce | 6e705bc98cc887c298099862e06a5bdf3814e775 |
| server/world/room-premigrate.ts | 94112c54a375e7df220ffa2b4a960cd2303a3722 | e8fb744505f752c4a4264581b5ead170cdc1f467 |
| server/world/node-server.ts | fc9540a668265f76d794879a6ff3e73d93171f82 | 9227f1aaef4cd860a075be5f4b17b800a33995c1 |
| server/cf/worker.ts | 21ec007ce12477c879da3305fafed21bcf921d75 | 3542ce7da84fac946fe5780017be9f1fc4ebf5a3 |

## Approved private host only

Use disposable clean checkout of exact base. W2-01 owns creation of single integrated runtime candidate; do not apply onto moving main or the historical B candidate (already has part of this chain). No push to main.

```sh
set -eu
test "$(git rev-parse HEAD)" = "a34c5461ad03992463c057b7cd5e502d228c12ec"
test -z "$(git status --porcelain)"
PATCH=/absolute/path/to/review.patch
test "$(git hash-object "$PATCH")" = "1f3186e30b4b9fe11b3e55ef25668deec0e7e669"
test "$(git rev-parse HEAD:server/world/hub.ts)" = "25d2d5aae6ff02e953ce37552deab51af38794ce"
test "$(git rev-parse HEAD:server/world/room-backup.ts)" = "d53d281202ea166f953414fb21f1beb9369a00b5"
test "$(git rev-parse HEAD:server/world/room-daily.ts)" = "aec5f2a1f50ad0f3d18838e3a780d1ca2d46fdce"
test "$(git rev-parse HEAD:server/world/room-premigrate.ts)" = "94112c54a375e7df220ffa2b4a960cd2303a3722"
test "$(git rev-parse HEAD:server/world/node-server.ts)" = "fc9540a668265f76d794879a6ff3e73d93171f82"
test "$(git rev-parse HEAD:server/cf/worker.ts)" = "21ec007ce12477c879da3305fafed21bcf921d75"
git apply --check "$PATCH"
git apply "$PATCH"
test "$(git hash-object server/world/hub.ts)" = "b12ba0908392fd2169bcb933cd733b7b375ecd11"
test "$(git hash-object server/world/room-backup.ts)" = "648c1bfcf895767632936955e9a879ad084f2653"
test "$(git hash-object server/world/room-daily.ts)" = "6e705bc98cc887c298099862e06a5bdf3814e775"
test "$(git hash-object server/world/room-premigrate.ts)" = "e8fb744505f752c4a4264581b5ead170cdc1f467"
test "$(git hash-object server/world/node-server.ts)" = "9227f1aaef4cd860a075be5f4b17b800a33995c1"
test "$(git hash-object server/cf/worker.ts)" = "3542ce7da84fac946fe5780017be9f1fc4ebf5a3"
git diff --check
```

Owner verifies diff exactly six paths and creates private candidate commit; no public ref. Use locked dependencies. Run root/client typechecks per package scripts and `npm run check:fast`, then existing `npm run restore:dry-run` (local workerd only, fresh store) on baseline and candidate; keep logs including exact SHA and exit code. Run original QA05 37+12 acceptance after W2-01 transfers and verifies test overlays, with runner `node coord/replies/chatgpt/W2-05-run-all.mjs "$(git rev-parse HEAD)"` (inspect its marker schema before run). Add the retained crash gates, actual room lifecycle and invariant/ledger checks; no production restore workflow. Stop on missing deps, wrong SHA, unexpected diff, failed tests or host unavailability. Baseline workerd3/3 from #1354 does not prove candidate.

## Explicitly excluded / independent owner review

- Economy archive guard f8e2d9a, diagnostic changes 267eab7/d1922c0, actor guard 7f6c282: rebase separately, verify actual engine.
- ACK durability 9e747ec and batch admission 07ce085: protocol, retry, abuse and sustained load gates before consideration.
- CF manifest format 3ee6824: migration/rollback, actual provider transaction behavior and size/CPU gates.
- Core still needs legacy code inventory, actual adapter corruption/recovery and performance validation; the owner must assess aggregate journals against 127 chunk limit. No exact-once guarantees across manual rollback.
- Full repository unavailable in current container: git DNS failure, wrangler absent. Do not report this as a failing runtime test; it is an execution blocker.

Previous isolated receipts remain separately scoped; do not sum as a full integrated pass.
