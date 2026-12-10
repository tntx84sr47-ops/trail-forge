# HERO-PERF-16 — exact pose-write lifecycle hazards
Previous 0602289407c71a48e3c1a643a1e3ba7356cfa62b. #1009/#1010. #935 latest inspected PR head still 57155776cef6825831f523ba825ad0601dbb9cd6, no new cumulative proof or narrative integration receipt found. Continue only authored-motion consumer review; no edits to actual Poser, other overlays, owner lab, assets, gameplay or integration branches. 

## Exact Poser.apply regression
Read owner pose.ts df17b92ffc8bb74e8b9223b46d947c60805a42de. apply() writes full shoulder/head Euler angles but only elbow.rotation.x. Executed exact method body in genuine Three r187 core blob 0ee9b6d588348c3177b91d6093cfe8b167778db8 with synthetic Group anchors and explicit source-derived idle/next target values. Not full Poser.update, actual rig construction or gameplay. Original nine B gestures, 121 progress samples each; three basis fixtures. Identity basis test shows **no** elbow leakage; present source gestures rotate elbow X only. Tilt .1 or .3rad around Y is hypothetical basis mismatch stress, not measured actual web basis. If an adapter applies quaternion offsets then lets Poser overwrite x alone, out-of-axis offsets can persist. Restore captured full baseline before authoritative apply() prevents it.
| Basis tilt | Samples with residual >1e-5deg, no restore | Max deg | After restore |
|---:|---:|---:|---:|
|0|0/1089|0|0|
|.1rad|1071/1089|5.81017|0|
|.3rad|1071/1089|17.28806|0|
Worst greeting progress .4166667, physical positive-X elbow. 42471 joint checks on restored cases. This is not evidence of current live bug; do not change Poser to clear all axes without owner approval. Preserve full quaternion baseline even when current source seems one-axis. Source body copied for diagnostic test; no actual full game runtime.

## Existing Idle overlay restore order
Owner exact idle-life.mjs 3fbe7438f59bad6e5af14319417753efeb6585db and hero-idle-overlay.ts 9513205d957a2ed9e84bc2a48541eee9917d27d6 (mechanically stripped TS syntax, actual class logic). Genuine Three Group/quaternion, five dwell values × five motion times × three existing original beats; compare two restore orders. Deliberately coexist scratch narrative offset with idle overlay to test cleanup; this is excluded by current gate, not proposed live behavior. All 75 wrong-order cases preserve unintended idle offset, max 1.193608deg; all 75 reverse-application-order cases restore exactly, 900 comparisons. 
Actual lab currently restores idle then cinematic before rig.update; both are existing owners. If a future narrative overlay was applied last, it must be removed first **before** other overlays restore, and never capture already-modified joints as the next authoritative baseline. Existing reviewEligible excludes otherOverlay, contact, locomotion etc. Do not weaken gate. For paused/frozen/exit paths ensure cleanup too; owner decides lifecycle hook. This is a concrete regression fixture for potential adapter implementation, not actual observed bug in owner code. 
## Repro
```
node data/art-manifest/hero-narrative-poser-restore.test.mjs
node data/art-manifest/hero-narrative-overlay-order.test.mjs
```
Executed fetched/extracted function bodies in JS isolate; Node CLI not run. 3267 sampled pose cases plus 150 order scenarios; 43371 comparison checks. No model, actual integrated hero, browser, native, Apple device or public release run. 
## Suggestions per commit
- 637d2a8346b9dc1bc6594f9c6152e6ead4f5bded: retain successful identity case as control, don't call partial-axis write a demonstrated defect.
- fb18c2c5e28327e3e417d90fb69f387ae0ee3cff: use full captured baseline restore and actual verified bases, keep synthetic stress explicitly labeled.
- 50f6549d93af99618b28eeb4fccaa3df6dd5660f: reverse-order cleanup on switch, pause, exit and cancel; maintain otherOverlay exclusion, no parallel runtime.
- This report: #935/08 apply these fixtures only in existing adapter intake, include exact actual captured joint names/bases and screenshots; cumulative proof gap remains from PERF-15. No more speculative variants; next meaningful milestone actual integrated matched playback. 
