# Agent01 — dungeon cache invalidation independent of membership policy

Main inspected b917448ec9f5253737b8c1142247550a9e6b65f6. Prior map membership policy receipt a055c218 remains separate. No filtering or gameplay changes.

## Actual isolated replay
Fetched DungeonArtView.update and place methods (29bdfae3dedc8bd2348d295cce9d26b94a8c65a3), V1_SPACES.dungeons (80cc28d7aa7b0c0e2b9d1249cf8f58027cc0bc95), authored map (566090decf33fca3904b9d5405588c851125fda9), arenas (d189762ee70e22e906891083170af9a03dc956a5), dungeonArtLayout (e18084e081334c6bbeb3717c68776c91b25c2158) and encounter definitions (f4d270f5d9c05f6cafd27edee47e2e71b521672b). Executed extracted method bodies and layout/definitions in V8 after TS erasure, actual authored arenas and entrances, fake room objects, disposal counters, fixed synthetic heightAt, V1 provider reused even for synthetic v2 identity probe. 16 calls per state. All eight entries remain available throughout; no map filter, no changes to combat. Flooded shrine has 73 placed modules.

| Map | Seed | Version label | Synthetic ground Y | Old door Y | Candidate door Y | Old wrong modules | Candidate wrong modules |
|---|---:|---:|---:|---:|---:|---:|---:|
| Moontrail | 42 | 1 | 10 | 9.9 | 9.9 | 0 | 0 |
| Florida | 42 | 1 | 20 | 9.9 | 19.9 | 73 | 0 |
| Moontrail | 42 | 1 | 10 | 9.9 | 9.9 | 0 | 0 |
| Moontrail | 43 | 1 | 12 | 9.9 | 11.9 | 73 | 0 |
| Moontrail | 43 | 2 | 14 | 9.9 | 13.9 | 73 | 0 |

Original 2/5 states match fresh layout and grounding, candidate 5/5. 219/365 mismatched module records vs 0/365. Original 0 disposal calls, candidate 4 room and 4 relief disposal calls. Same visible room ID in all steps. This is not actual terrain, v2 layout generation, GLTF/Three disposal, GPU memory, full game or hardware proof. Seed/version in-page transitions not proven reachable.

## Exact proposed addition for LEAD review
Private worldKey = '' on existing class. Add after const st = game.state, before existing player position/distance loop; preserve existing tick gate, thresholds and room membership:
```ts
const key = st.worldV + '|' + st.seed + '|' + st.mapId;
if (this.worldKey !== key) {
  for (const [id, room] of this.rooms) {
    const r = this.relief.get(id);
    if (r) disposeDungeonRelief(r.group);
    room.dispose(); this.stats.released++;
  }
  this.rooms.clear(); this.relief.clear(); this.worldKey = key;
}
```
Keep existing group, cumulative counters, flags and build/dispose routines. Owner decide immediate invalidation before throttled gate if transition-frame stale geometry is material; same-map resets/earthwork revision remain distinct questions. Existing #1039 private-run gate remains blocked. Test actual supported in-page map change with same active dungeon identity and real heightAt, inspect current module geometry and disposal, no owner saves; WORLD/COMBAT map membership decision stays separate. Suggestions #363: narrow cache invalidation first; no parallel provider or renderer; do not claim measured GPU benefit. No main/runtime/CI/merge/deploy changes.
