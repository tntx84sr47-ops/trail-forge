# M3.8 tranche 27 — exact export receipt verification

Parent #920 at da7f0ec9225a01fc34b9f399380fb1cd149d3332. Isolated ART review branch. No runtime, main or Godot project changes. No deployment.

## Why
Two reproducible exports can both be wrong relative to the previously recorded canonical output. The #920 repeatability runner checks its two runs against each other; the new standalone verifier separately compares all five serialized resources against the checked-in #920 reference. It rejects an internally consistent but different bundle, and reports expected/actual sizes and hashes per resource. Exact byte mismatch is a diagnostic, not necessarily semantic geometry damage: JSON formatting or floating point serialization differences can also produce a mismatch. Do not silently rewrite the reference or claim a pass. Reference trust depends on a reviewed immutable ART checkout; this is not signature verification.

## Execute from a full ART checkout
```sh
node data/art-qa/m38/water-export-receipt.test.mjs
node data/art-qa/m38/export-golden-water-staging.mjs <pinned-world-root> <fresh-staging-dir>
node data/art-qa/m38/export-water-native-payload.mjs <fresh-staging-dir> <fresh-payload.json>
node data/art-qa/m38/verify-water-export-receipt.mjs <fresh-staging-dir> <fresh-payload.json>
```
WORLD pin remains b249ea89834a10ea691bfc93f87b1e54d8f0651b (not moving main). Run #920 two-run repeatability separately if required. Preserve stdout, stderr and exit status. MATCH means all five serialized sizes/hashes agree after whole-bundle consistency verification; not a glTF validator, native renderer or gameplay acceptance. MISMATCH exits 1 with per-file diagnostics; malformed bundle exits nonzero before matching. Regular files only, manifest <=64 KiB and each other resource <=16,000,000 bytes. This checks trusted local scratch files, not a hostile concurrent filesystem.

## Actual Node evidence
Node v22.16.0 in Linux; 29 assertions, eight actual child-process CLI invocations, exit 0. Exact Git blob identity checked for the seven source/fixture files. Tests use an isolated six-vertex synthetic glTF and temporary synthetic baseline; they do not modify the canonical reference. Tested exact match, formatting-only difference, internally consistent changed glTF, corrupt/missing/symlinked sidecar, oversized manifest and wrong baseline pins. All behaved as expected. Pure comparator also isolates mismatches in each of five files and rejects invalid inventories. See water-export-receipt-evidence.json.

## Remaining blocker
Node is installed, but direct GitHub access still fails DNS (Could not resolve host: github.com). Connected GitHub file reads work; no full binary checkout transfer into local Node environment established. Godot executable absent. Canonical filesystem export/receipt verification, independent Khronos validation, Godot compile, actual rendering and Metal remain NOT RUN. No new effects or extra geometry added. WD-4 and existing QA acceptance remain required.

## Suggestions
- P0 WORLD/QA A: run the exact commands above on the pinned checkout and retain hash receipts, compare any mismatch before changing baseline. Then independent validator and QA E readback from #917.
- P0 QA F/PERF: use existing matched capture workflow on approved native renderer and actual Apple devices. No new acceptance harness.
- LEAD: append intake once, reconcile reviewed stack against current main. No merge or deploy requested.
