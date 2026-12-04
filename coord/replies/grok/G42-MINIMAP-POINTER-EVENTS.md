# G42 candidate for Lead: minimap tap dead in world v1

File: `client/src/style.css` `.minimap-wrap` (Lead's zone, not applied by me). Patch: `G42-MINIMAP-POINTER-EVENTS.diff`, 1 line.

Why: `#hud` is `pointer-events: none`, and children that should be tappable set `pointer-events: auto`. The minimap wrap still has `pointer-events: none`, so its own `pointerdown` in `hud.ts` (collapse / open village) never fires. WORLD already scoped this; world v2 works around it with `#mapV2Open`.

Verified by `tests/e2e/g42-minimap-tap.spec.ts` at 844x390: FAIL `pointer-events=none`, FAIL real tap does nothing (`panel=null`, not collapsed). With `pointer-events: auto` the same tap collapses or opens the village panel (verified locally, then reverted).
