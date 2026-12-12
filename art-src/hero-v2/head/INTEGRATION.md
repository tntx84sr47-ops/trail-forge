# Explicit starter review integration

Use only after LEAD reviews H02 builder proposal c553e8f957ac79e746e80f6e325fa1c8a2fd5301 and H03 draft #1409. The H03 combined builder candidate is Git blob d1230556b9972eaf72454df9ed2505c7a67f0138 (not installed; LEAD is sole writer of scripts/hero/build_hero_g1.py). It is derived from the H02 proposal, not current main. The helper in this directory is blob 1026ce215d7d7de9fa859603415073822a458d4a. Review the diff, reconcile H05's separate mesh/eye requirements and H10's current rig fixes; do not blindly replace a newer builder. Run the actual existing Blender executor with a new output directory:

```sh
$BLENDER_PY scripts/hero/build_hero_g1.py -- /tmp/h03-starter-review starter-review art-src/hero-v2/head/starter-neutral-01.delta.json
````

The helper re-reads the pinned raw base and eight exact macro targets, checks the exact starter preset and exact 3018-row H03 layer, then returns a fresh full source before any joint calculation, pose bake, or topology changes. It never receives previously morphed geometry, and never writes to the exported GLB. No explicit layer means original H02 behavior. The separate filename prevents overwriting an unmodified starter output. This is a provisional artist layer, not a final sculpt; do not apply the twelve target weights a second time. H05/H10 consume the actual resulting source-order OBJ and receipt. H16 review actual Blender/game captures. No automatic merge or default. The proposed builder has only been text-anchor checked, not compiled/executed in Blender.
