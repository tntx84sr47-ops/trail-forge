# Agent 10 — native host intake (P0-2, review only)

Owner: WORLD provides host/integration; QA-E #880 decides native import; QA-F #881 decides matched visual evidence; LEAD controls registry and merge. This is a consolidated execution handoff, not a new runner or acceptance framework. No deployment, migration or owner device request. Do not use real family saves.

## Actual evidence / current blocker

Base main 0fd362e0eb1ac2a96e9cb4c12236347c5e46bf9f. Linux x86_64, Node v22.16.0; actual command -v godot/godot4 returned nothing, actual git ls-remote returned DNS failure. No native execution here. Existing WORLD historical Godot 4.5.1 evidence: docs/qa/WB3-GODOT-EXPORTS.md; current host availability unconfirmed.

Upstream Tests run 48465167857, job 148876934740, exact head 9927a1da7c0746f5c1b320eca370e803ac4c2222: actual log 46 glTF files, 15931 validator errors, 24 warnings, 0 new, 0 failing; 1258 Vitest files passed, 4 skipped. Playwright listing only. This is baseline admission, not defect-free assets or native acceptance. Latest inspected 0fd362e Tests 48468727400 pending, Pages 48468727167 in progress; earlier main 40b4340e Pages 48467703423 success, Tests 48467703386 in progress. LEAD note: existing Pages trigger is main push; public release pause not established. This doc-only branch does not trigger main-push deployment.

## M37 first execution — reuse the existing runner

Correct source pin 17d8477fd86116f8893cb24236464ac346365624 (NOT the erroneous 41-character spelling in ART checkpoint), runner blob e282e2361f8b03d99cd39dd5fabfa18c8d70750b. WORLD staged pin c58a69474fd064d1fb5027bc399e5552cd23c738. Previous intake independently verified 11/11 manifest source/staged blob pairs at doc-only descendant b70baf32272bf14d7a75ba6a7c43aa174051275b. See #880 comment 7574315937. Use two distinct clean disposable checkouts, exact pins, fresh evidence directory outside both checkouts. No owner save, server or public deploy. Obtain Godot executable from approved existing WORLD host; do not use untrusted download.

From exact ART checkout:
```sh
git rev-parse HEAD
git -C "$WORLD_REVIEW_ROOT" rev-parse HEAD
"$GODOT" --version
node data/art/native/m37-run-golden-batch.mjs --mode=preflight --godot="$GODOT" --world-root="$WORLD_REVIEW_ROOT" --source-commit=17d8477fd86116f8893cb24236464ac346365624 --world-commit=c58a69474fd064d1fb5027bc399e5552cd23c738 --out="$NEW_EVIDENCE_DIR"
```
Use absolute executable/path variables; parent of NEW_EVIDENCE_DIR exists, leaf does not. Retain engine-version.log, import.log, golden-load.log, native-parity.log and batch-report.json. First real failure to owner, no further speculative source changes. Headless PREFLIGHT_PASS is not graphics acceptance. On approved macOS Metal host only, repeat exact command with --mode=capture and a new directory; preserve actual matched before/after/restored triples, report and pixel evidence. No device verdict on Linux/software.

## M38 separate trial

Original 90f35c947370f6cf8997dc58ea011d760633cdcd; corrected descendant 1e449e8cfa3331e3c3b6a49879b027c9d19e00d8 requires WORLD/LEAD approval. Existing intake docs/art/M38-NATIVE-MINIMAL-REVIEW-INTAKE.md and M38-P0-NATIVE-ADMISSION-INTAKE.md at corrected pin. Six WORLD input blob IDs matched existing intake, no Godot hook in that branch. Reuse existing export/verification commands verbatim, 100m first, trusted independently obtained manifest digest (not supplied by untrusted package), separate output paths. Do not stack M37/M38.
- Existing world.gd 944aa819 L129–135 terrain references (all 75 LOD nodes, 25 with nolod); L201–205 lake and L238–242 rivers (4 total). Exclude collision L136–147, trees and houses. main.gd d860dd71 L75–81 build after add_child/load. Retain controller until restore. WORLD alone changes host hooks.
- Existing 100m candidate: 42 blocks, 82,594 triangles, 2,700,820 binary bytes. This is package size/geometry, not FPS. Candidate has no explicit per-node distance LOD; compare normal legacy LOD vs candidate separately from diagnostic nolod. Same shadows policy, camera, resolution, backend, time, seed and scene.
- Stage without changing legacy visibility; terrain-only, terrain+static water, restore. Verify identity, original mixed visibility, collider and hero contact. Reject invalid manifest, missing nodes, root queued/free, reparented candidate, removed original. Latch first restore failure; second idempotent true does not prove recovery. Dynamic water remains disabled until actual UV2/CUSTOM0 readback and actual GPU shader compilation.

## WD-4 evidence intake (reuse existing bench)

Source inspection #873 comment 7574526598: unknown requested scene silently dropped when at least one valid; <10 frames merely warning; build defaults dev and top-level report lacks full SHA. Do not accept exit0 alone. Use existing bench, retain raw stdout/stderr and process status plus independently verified exact checkout SHA, method/driver/adapter/OS, actual viewport/internal resolution, quality, requested and returned scene names, duration, LOD/shadows, scene/seed/camera, first restore status. All expected scenes present exactly once per intended loop; reject missing, duplicate, fallback, too-few-frames or incomplete receipt. WORLD/PERF own narrow corrections to current bench, not a competing gate. On approved larger batch/release only (#1046); no per-PR device request.

## Suggestions and resume

1. WORLD #873: provision existing approved Godot 4.5+ host and run M37 preflight first; supply first failure or full raw receipt.
2. ART #936: correct existing checkpoint SHA typo; M38 #941: preserve approved pin and existing adapter, no new variant.
3. QA-E #880: actual native import, channels and rollback verdict; QA-F #881: matched actual images; LEAD reconcile before any merge. Baseline glTF errors remain; QA-A retest corrected assets through locked validator.
4. LEAD #337: verify release freeze separately; no deployment from this lane.

Status: BLOCKED native host, static/source intake complete. No actual Godot, Metal, browser or hardware execution in this pass. No game/CI changes. Next exact step is M37 command above, then separately approved M38. Rollback: abandon this review-only document branch; no runtime effect.
