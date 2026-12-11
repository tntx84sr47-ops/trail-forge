# W2-05 CORE gate: aggregate backup journal capacity

Status: HOLD for owner review; new cross-module evidence, no runtime changes. Base a34c5461ad03992463c057b7cd5e502d228c12ec; core patch 1f3186e30b4b9fe11b3e55ef25668deec0e7e669. Actual extracted functions of exact hourly 648c1bfcf895767632936955e9a879ad084f2653, pre e8fb744505f752c4a4264581b5ead170cdc1f467, CF 3542ce7da84fac946fe5780017be9f1fc4ebf5a3 executed together in V8 with TS annotations erased, modeled Map storage and 128-key batch limit. Synthetic large strings, not valid serialized game worlds, not provider runtime. 9/9 matched expected capacity outcomes; 5 explicitly fail rotation, 4 rotate successfully. All 9 keep the primary bytes; all failed rotations leave old ring untouched, no pending marker and zero backing writes during the failed operation.

| Ring | Each snapshot UTF-16 units | Quoted stress payload | Journal UTF-16 units | Actual outcome |
|---|---:|---|---:|---|
| hourly | 4000000 | no | 12000034 | rotates |
| hourly | 4230000 | no | 12690034 | rotates |
| hourly | 4240000 | no | 12720034 | refuses |
| hourly | 3000000 | yes | 18000031 | refuses |
| hourly | 2200000 | yes | 13200031 | refuses |
| pre | 6300000 | no | 12600140 | rotates |
| pre | 6350000 | no | 12700140 | refuses |
| pre | 4000000 | yes | 16000138 | refuses |
| pre | 3000000 | yes | 12000138 | rotates |

Adapter limit: 127 chunks x 100000 UTF-16 units = 12700000 logical value units. Journals serialize 3 or 2 full snapshots; JSON escaping expands them. Single snapshot fits while aggregate staging fails. This is availability/backup freshness risk, not observed data loss. Hourly failure in saveRoomLocked occurs after primary write, can leave dirty retry and skip daily; pre migration failure can block opening on new build; normalization path catches errors. These are source-derived consequences, not integrated runtime executions. Current owner smoke worlds ~102KB do not cover this limit.

## Proposed design and gate (not implemented)

Owner choose separate immutable per-rotation staging keys for each full snapshot plus small manifest committed last, serialize same room, recover idempotently from manifest, preserve legacy pending journal reader. No destructive slot write before manifest commits. Garbage-collect orphan staging only after explicit inventory and validate reference generation; keep keys bounded and handle crashes before/after each staging write, commit, slot replacement, stamp, manifest deletion. Need cover deletion/reservation/inventory paths and downgrade policy. Alternatively enforce a measured safe maximum snapshot before world admission with clear user-facing failure, not silently disable backups. Do not simply increase 128-key batch count. Require actual workerd boundary cases with large valid snapshots including quote/backslash/Unicode, primary/old ring conservation, daily freshness, migration fail-closed and retry. Check real max save sizes and journal expansion on approved host before rollout.

No full game/compile/workerd run; local git DNS failure reproduced and wrangler absent. No new integrated runtime candidate, no main/CI/deploy. Do not treat 9/9 as integrated pass or count as 49 acceptance. #363 size-aware journal staging and explicit backup freshness gate.
