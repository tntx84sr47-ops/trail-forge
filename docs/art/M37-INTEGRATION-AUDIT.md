# M3.7 — integration audit and consolidated preview package
Audit base: M3.7 head 199131fc, main reviewed 1919bda. This is a targeted cross-module audit of the accumulated package, not line-by-line certification of every historical commit. M3.8 #851 remains draft and WD-4 native transition is not accepted. Keep this PR draft; no deployment.

## Fixed during audit
- Frame coordinator now emits explicit validated-baseline restore when an active candidate loses an acceptance/ownership gate or receives invalid frame coordinates. Prior inactive behavior could return null commands without an explicit rollback flag. Host owns actual restoration, must coordinate ownership handoff before another writer takes control.
- Owned bloom disabled by a low/medium profile now says "off", not "existing", preventing accidental legacy reactivation. External ownership remains untouched.
- A previously active X profile receiving the X rollback decision requests validated baseline restoration instead of treating Ultra as inherently safe. Stable tier not blocked by repeatedly inactive X decisions. Host retains the X session lock/rearm responsibility.
- Native adapter is now **preview-only even when production admission flags are supplied**. Earlier begin-time gates did not establish ongoing native readiness, pressure budget or ownership lease. This supersedes the production-admission description in M37-NATIVE-ADAPTER.md; do not remove until actual native host integration and WD-4/M3.8 acceptance. Require nodes in tree; static and continuous modes cannot mix during one session; clear references/history on restore. Native retiring key retains prior direction and color while fading, instead of moving a still-bright old source on a clock jump. Same-source large clock jumps still require host reset. These native edits are source-reviewed only, not parsed/executed.
- Native harness adds production-lock, mixed-mode rollback, and retiring-pose assertions. Full engine tests remain pending.

## One integration package
data/art/native/m37-integration-package.json lists 18 portable reference checks and 11 native stage files with explicit relative destinations under godot/. No copy or production mutation has been performed. Includes all sampler/adapter dependencies, diagnostics, parity JSON and calibration/capture runners.
```sh
node data/art/native/m37-integration-check.mjs --manifest-only
node data/art/native/m37-integration-check.mjs
```
New read-only Node runner checks paths/preload dependencies, then runs each portable suite in an isolated child process with a timeout. Exact native file mapping lives in JSON. After running the portable checks, WORLD may stage those files in a private review worktree (review existing files before copying), then use native import and headless command in M37-NATIVE-ADAPTER.md. Capture and calibration commands in that document and M37-MATERIAL-CALIBRATION.md. Use actual Metal driver verification and existing WD recorder; no separate benchmark system.

Verification this tranche: six latest integrated suites executed using exact committed pure JS and V8 import/IO/assertion adapters. 20 new audit assertions, 4,819 residency, 2,913 preparation, 164 continuity, 7,597 budget, 7,270 coordinator: 22,783 total PASS. Other 12 portable suites were not rerun in this tranche; their historical checks are not a fresh combined pass. Manifest independently checked against Git tree: 18 suite files, 11 native sources, 11 unique destinations, 10 explicit preloads, zero missing; 180 parity cases and both pinned source/spec Git blob IDs match. Node runner syntax checked with adapted imports only; full Node CLI, Godot parser/import/headless and Metal visual/thermal/performance NOT run. No screenshots created.

## Remaining acceptance gates (sequential)
1. WORLD private worktree: run full portable suite and native import, resolve GDScript parser/API errors, run native parity/restore and newly added native assertions. P0.
2. QA: native before/after/restored plus material rig captures, actual backend, camera, exposure, source provenance; subjective review on real game assets through M3.8, not proxy-only. P0.
3. WORLD/LEAD: one native host integrates continuous ownership/pressure/readiness and memory accounting; actual safe fallback and resource release, context loss, scene exit. No production activation of staged adapter before integration. P0.
4. Existing WD recorder: cold/warm and 30–60 min sustained actual Apple devices; frame pacing, memory, thermal, visual continuity. WD-4 and M3.8 acceptance before release. P0.
These four items are proposed LEAD intake. No new art effects requested until real integration feedback. No changes to godot/**, main, central registry or hot files; PR comment provides handoff.
