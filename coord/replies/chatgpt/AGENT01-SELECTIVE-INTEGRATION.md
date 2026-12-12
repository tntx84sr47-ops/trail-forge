# Agent01 — selective private integration handoff

Current inspected main: 2ee77438a1297afbc0b66291e5c954e6ae73aebf. Existing draft #1039; no owner hook approval observed. LEAD alone owns runtime application/merge; #337 public release freeze and separate deploy paths must be verified by owner. Do not deploy.

## Ordered independent trials (do not stack before individual acceptance)

| Trial | Exact input | Gate / rollback |
|---|---|---|
| L0 | unchanged models.ts a91f20780d019b32fe944c555e93ffee771be2ce | baseline private #1039 test; intentionally fails transient recovery. |
| L1 | AGENT01-MODEL-KIT-RETRY.patch at 1bb73eec8443f49b4da2cb364332e5edbfda9690 | owner applies in disposable private checkout after pin check; rerun same test. Reverse patch to restore. |
| R1 | #1021 head fe449f5acb4d49553ccf9f2d6ec7a18d8bb84278, only three GLBs below | existing locked T-45 / QA-A, existing #1021 selective instructions, WORLD placement approval, actual screenshots. Restore original blobs. Do not alter manifest, material, geometry, loader or baseline allowances. |
| S1–S4 | #1028 / #1029 / #1033 / #1041 | M37 owner/QA-D/PERF direct private A/B; not this lane's implementation. Bounded shadow candidate may increase caster workload. |

## Actual independent binary intake
Fetched six actual base64 GLBs through GitHub at the pins above, decoded and parsed header/chunks and JSON/accessor layouts in V8. Byte-by-byte comparison and exact Float32 clamp checks on current main originals vs candidates. Existing models.ts loadOne uses material.name as parts key and rockMaterial uses vertexColors=true. Each candidate retains material name rock, POSITION/NORMAL/COLOR_0/TEXCOORD_0 count 960, 320 nonindexed triangles; JSON metadata identical, no changed bytes outside COLOR_0, every resulting component equals min(1, original) and is finite in [0,1]. Independent contract check, NOT a second validator, formal T-45 closure or visual acceptance.

| Asset | Original blob | Candidate blob | Bytes | Changed components | Changed bytes |
|---|---|---|---:|---:|---:|
| rock_a | 7c65790c051f469d70df2857251572e36ee1a6ee | d1db81e829d29c3e724567558acaa67b55d93b38 | 43380 | 1017 | 2979 |
| rock_b | 09282508be76228485c62f428ae1bbaa4616ae6e | 16ba520b89ab64e5cfbe5cd95c56bed03f5edc37 | 43384 | 927 | 2718 |
| rock_c | 486f5c937e21df6f136478da04312aaa556ea7ca | bccbdb3959446bf6cd37a169568da19736c37a44 | 43380 | 963 | 2835 |

Total 2907 color components, 8532 changed bytes, zero changed outside COLOR_0. Original max 1.0989941358566284, new max 1. No measured render or GPU costs.

## Owner private runner
After checking clean disposable worktree and exact base, fetch review branch and copy only the opt-in test and patch to private checkout (do not apply patch to main). Existing private Vite at 127.0.0.1:4851. Check hash with git hash-object client/src/render/models.ts; must equal a91f20780d019b32fe944c555e93ffee771be2ce. Run baseline with TF_AGENT01_INTAKE=1 npx playwright test tests/e2e/agent01-model-kit-intake.spec.ts; preserve report even if fails. Apply with git apply --check and git apply using exact patch (not executed in this connector pass); run both tsc checks and the same opt-in test, save receipt and screenshots. Reverse with git apply -R --check then git apply -R; verify original blob. Use separate worktrees or restart server between variants; record actual build SHA, map, viewport, quality, browser and raw results. The test is authored, not executed against game. For R1 use existing M38-P0-ROCK-INTEGRATION-INTAKE.md in #1021, no duplicate exporter or validator. Full CI, actual private scene, Mac and iPhone remain unverified. Prior isolated fetch receipt is not game evidence.

## Next action / Suggestions (#363)
LEAD: approve exact L1 hook and private runner. QA-A/WORLD: run locked T-45 and approve three-blob R1 replacement; QA-F: actual paired captures and exact build evidence on Golden Scene after WORLD approval. Keep L1 and R1 separate: loading reliability vs vertex color conformance. No more proxy tests unless needed for a specific observed failure. Current statuses: L1/R1 BLOCKED pending private integration, no DONE. No runtime changes, merge or deploy.
