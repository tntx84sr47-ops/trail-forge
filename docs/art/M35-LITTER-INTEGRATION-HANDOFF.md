# M35-LIT-14 — consolidated offline review handoff

PR #956 targets #849; draft, no main or Godot runtime edits. Canonical ownership still needs LEAD reconciliation. Independent QA #874 retains ownership. Scope is local litter geometry and material prototypes, not overall game readiness.

## Package
[M35-LITTER-INTEGRATION-MANIFEST.json](M35-LITTER-INTEGRATION-MANIFEST.json) pins 93 files (2,402,454 bytes) at source snapshot c4e367ae5cf0f1a757e85f791540ee2dff2616cf. Static index audit: 5 glTF files, 47 external resource URI references, 24 MJS files, 23 literal relative module/fixture file edges plus one directory reference; no missing indexed file edges. This does not assert runtime imports, dynamic resource paths, or bytewise verification in a local checkout. Manifest itself and this handoff are intentionally not self-pinned. Older evidence refers to exact earlier source revisions; full Git history retained. External Golden metadata is pinned by blob SHA, not a local path entry.

## Compatibility repair
Screen projection previously derived Y from synthetic patch formula, ignoring actual fitted orientation. Explicit worldTransform now uses position and orthonormal basis from accepted terrain fit. Old patch path retained for comparison. 145343 directly executed JS checks: 160 anchors ×181 synthetic camera positions, legacy/explicit patch/translated patch screen equivalence, stable policy unchanged (6000 peak, 204 switches). Translation uses exported market origin, not actual full fitted market geometry. 546 further JS checks on a synthetic 12.60-degree slope and invalid transform/rejected fit; max relative area discrepancy 6.29e-13. This is a bridge, not an end-to-end runtime or rendering acceptance.

## Local checkout commands (not executed in Node in this session)
```sh
node data/art-manifest/m35-litter-package-verify.mjs .
node --test data/art-manifest/m35-litter-{contact-field,budget-policy,budget-screen,terrain-fit,regional-material,world-adapter}.test.mjs
node data/art-manifest/m35-litter-regional-export.mjs /tmp/m35-regional 128 42 dense
```
The verifier checks Git blob hashes and byte lengths for listed paths, fails closed on missing/changed entries. Manifest generated from Git tree and selective content reads; standalone verifier not yet run locally. Golden full replay, silhouette calibration replay and actual material import still require work.

## Gate order
| Gate | Owner | Evidence needed |
|---|---|---|
| G0 source review | LEAD + M3.5 | manifest verification and Node CI; resolve conflicting ownership |
| G1 terrain | WORLD | authoritative native terrain sampling, water/road/bridge masks, overlap checks |
| G2 assets | ART + native | 30 LOD meshes, normal orientation, tangents, textures, correct metre repeat and native custom mip handling |
| G3 integration | native + M3.5 | globally stable IDs, time-based rate limits, accepted world transforms, chosen geometry contact-field recomputation, no doubled AO; budget across chunks |
| G4 visual | ART + QA | matched native camera/light, smooth LOD, material swatches and actual screenshots |
| G5 profiling | independent QA | physical iPhone and M2 Mac, frame time, memory, thermal, draw submissions, repeatable captures |
| G6 release | LEAD | independently approved gates, rollback evidence; WD-4 still held |

## Fallback and outstanding defects
Keep #849 source density mesh (4514 triangles / 160 anchors) as offline reference, not approved runtime fallback. Stable E still switches hard meshes, fixed fragments excluded from screen proxy, patch-local IDs, repeated projection/candidate scans; use actual mesh geometry and world terrain to recompute contact field, do not bake into albedo. Terrain tests sampled, not continuous collision proofs. Regional materials original procedural and provisional; mip export not native import, no photorealistic acceptance. No actual Godot scene, Metal profiling or deploy performed. Next work priority G0/G1/G3, not additional cosmetic metrics. No new agent ownership claim.
