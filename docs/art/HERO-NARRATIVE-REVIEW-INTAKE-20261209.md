# HERO-PERF-10 — consolidated read-only integration intake
Previous b2affb78a829237a421db8649d1b1a776e150baf; #1009 / draft #1010. Owner next-agent wave #1030 / assignment 08 is proposed integration/acceptance; #935 still owns actual web review adapter and anatomy, #937 face, LEAD merges. This step supplies one read-only motion entrypoint, not a second adapter, runtime controller or another renderer. No new motions, geometry, original curves, game hot files or existing owner branches changed.

## One entrypoint
Import reviewCatalog and reviewSnapshot from data/art-manifest/hero-narrative-review-catalog.mjs. Catalog has 9 beats, inspection progress points, source joints, explicitly omitted wrists and allowed variants. 38 selections: 9 B, 3 A, 2 reduced comparisons (NOT fixes), 24 artistic age variants; head full/limited separately gives 76 review combinations. Age 14/25/42/70 reference profiles only for first six motions; not progression rules. B uses continuous original source. All durations come from existing sources. Progress is normalized 0..1, enabling same-relative-time comparisons. The function is stateless; not a gameplay transition controller, no event subscription or contact authority.
```js
const result = reviewSnapshot({
  beat: "listen", variant: "B", progress: .43, headMode: "full",
  state: { review:true, standing:true, contact:false, heldTool:false,
           mounted:false, combat:false, locomotion:false, otherOverlay:false },
  baseline: capturedLocalQuaternions, basis: verifiedLocalBases
});
```
Do not hardcode eligible state for live play; above is a controlled review example. Explicit flags must reflect actual owner state. If blocked-state or blocked-head-baseline, do not apply rotations. Invalid variant/progress or missing baseline/basis fails with exception; caller handles and restores safely. Full mode returns unclamped composed head with diagnostics. Limited mode returns optional composition-limited head only; baseline outside cap is blocked, not overridden. Complete five-anchor snapshot includes captured baseline for absent tracks, avoiding retained offsets when changing a clip; wrist omissions explicitly reported, no gear sockets animated. Capture authoritative baseline after existing poser and before sync; restore before next authoritative pose update or exit. Do not reuse previously modified baseline. No smoothing between arbitrary user-scrubbed progress/clip changes is implied. For automatic playback use existing owner clock and previously supplied fade contracts; never delay input.

## Actual tests
Executed exact re-fetched module bodies and committed audit in JS isolate, not Node CLI/browser. 38 selections x 2 head modes x 121 normalized time samples = 9196 snapshots, 120333 assertions. All five anchors unit rotations and endpoints equal captured baseline; mapped source parity except intended limited head; no mutation of baseline/basis/state; 16 blocked flag cases plus outside-head baseline and invalid input rejection. Source-derived controlled baseline (yaw .12, shoulder roll ±.08, elbow pitch -.15), identity basis only for equal-axis comparison. No actual scene graph, visual skin or actual production playback evaluated. Manifest hero-narrative-review-intake.json records exact source blobs and verification count.
```
node data/art-manifest/hero-narrative-review-catalog.test.mjs
```
## Integration acceptance / next owner
#935 / proposed agent 08: use the single entrypoint or existing exact motion functions, not both. Confirm actual joint mapping and baseline/basis; select full B first, matched same age/outfit/camera/lighting; compare A/B resolve, full/limited listen, original/reduced only as diagnosis; verify actual neck seam, shoulder/elbow deformation and hands. Use actual frames/video and owner-reviewed visual criteria. Confirm no carry/tool/mount or active overlay conflict. For any actual captured defect send exact SHA/clip/progress/asset/pose screenshot back to #1009; no more speculative animation variants needed. Native importer and device acceptance remain separate. No public deploy, main change or merge.
## Per-commit suggestions (#363)
- a0bab62d5f7f7fdbc21f5e06089122cce802abe2: consume one entrypoint, complete snapshots, explicit gates; avoid duplicate runtime.
- fa7714316bf461f2cc3cc1d3b09ae1fc195392ef: run parity tests on integration branch and verify actual captured axes before adoption.
- 595ea8245a8e4dde80d94a45f7cd7460b1dfa74a: verify exact manifest source pins; do not use moving head silently.
- This report: park further authoring until actual integration receipts or concrete defects. Route owner next-agent 08 through existing #181/#935, not a new claim. 
