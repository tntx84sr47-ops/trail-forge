# Client → shared/ API requests

Client talks to the game **only** through `createGame` / `command` / `tick` / `state` / `events` / `heightAt`.
Until Claude lands `shared/`, we use `src/mock-game.ts` with the same surface.

## Needed for later stages (not blocking G1)

1. `game.canPlace(buildableId, pose)` → `{ ok, reason? }` for build ghost (G4)
2. Capture hit events with `{ zone, distance, animalId, score }` (G2)
3. Inventory / hotbar snapshots in `game.state` (G2)
4. `buildables.json` / `recipes.json` loaders via shared data paths (G2/G4)
5. Horse mount state machine events (G5)

G1 mock already provides: heightfield, move/look/jump/crouch, camera mode, character swap, time of day, camp/lake anchors.
