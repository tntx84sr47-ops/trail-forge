# GFX-BUILT-FIRE — the campfires the family builds burn too (2026-12-13, LIVEOPS claude4-b)

Follow-up of GFX-CAMPFIRE-FX (#1506). A campfire the family builds (`world/builds.ts` playerMesh: a ring of 8 stone
boxes + 2 crossed boxes, a kitchen station) showed no fire at all, day or night, right next to the burning home fire.

## Change
- `render/campfire-fx.ts` refactored: `createFireFx(scale)` = flame + embers + smoke (3 draws). The flame material and the
  ember/smoke geometry are shared, with one Points material per scale (same GLSL, so three reuses the program; `uScale`
  shrinks the particle sizes). Each flame gets its own 16-vertex geometry copy, because builds.ts disposes the geometry of
  every mesh of a dropped building.
- `attachBuiltFire(mesh, b, partial)`: only a finished `campfire` burns. Scale 0.6 (0.81 m flame) sits on the crossed
  logs (`BUILT_FIRE` in campfire-fx-model.ts) and keeps habitat plants 0.7 m away. `?firefx=0` keeps them cold.
- Effects never cast: the builds sync turns `castShadow` on for every mesh of a near building (< 24 m). A flame card
  in the shadow map would cast a square shadow, so the property is pinned to false (setter no-op); raycast is off too,
  so taps go to the building.
- Hooks: 2 marked `// ==== LIVEOPS ==== GFX-BUILT-FIRE` lines in `world/builds.ts` (import; call before `return m`
  in playerMesh). Only near LOD (playerMesh) gets the fire; mid/far impostors stay as they were.

## Cost (iPhone path, same frame, `built-fire-fx` visible vs hidden)
+3 draw calls, +8 triangles + 58 points per built campfire in view. There are no lights, and the shadow pass does not change.

## Shots (viewed)
- `docs/shots/liveops-built-fire-night-before-956x440.png` / `-night-after-`: the same spot, night. The home fire is in the background.
- `docs/shots/liveops-built-fire-day-after-956x440.png`.
