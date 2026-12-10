# Agent01 — ART-INT-3 world transition acceptance

Inspected main b917448ec9f5253737b8c1142247550a9e6b65f6. LEAD owns live dungeon/lantern adapters. Independent acceptance only, no runtime edits. Loader #1039 private-run block remains.

## Actual source trace
- client/src/main.ts 61e2a8f2164f7a7ed5f7211e44b23b53b6c21004 L477 constructs a single FindsView; L1714 updates it each frame. L1033–1055 rebuildWorld replaces terrain/water/grass/trees/reeds/undergrowth/camp on map/quality change, not FindsView. 
- client/src/render/world2/finds-mesh.ts 4c01bff4e7de1054cc7e3f885d6217f6d31eba39 owns persistent DungeonArtView and LanternArtView; both updated before find-signature early return.
- shared/create-game.ts a03d5d8a2cecab63ef4214ce0051a9a5c82acab3 L3202–3218 newGame command mutates state.mapId and terrain in the same game. Online accept in main L255–265 instead reloads page on differing seed/map; do not claim every transition leaks.
- client/src/render/world2/lantern-art-live.ts 30f6ecd1acf1f046bc66b6fd52041656b787e316: map filter skips unrelated lanterns before existing-item disposal; items keyed by id only, position written only on construction. Sites debug map also retains prior keys.
- shared/lantern-art.ts maps four Moontrail lanterns and one Florida lantern. data/world-map.json confirms actual map membership. client/src/mobs/dungeon-view.ts a4c376d3dc6fa0b3d94d990ca3dc0d74b8960c1c createLantern.dispose removes group and disposes owned resources; ridge-shrine-view.ts 080532ba54c2a3bc7cd9bb8f55d887ebc07162aa wraps disposal for shell.

## Executed isolated replay
Actual LanternArtView.update method body fetched and executed in V8; erased only TS assertion/non-null suffix. Mock views, game.heightAt, quest-site provider (uses actual authored coordinates plus synthetic seed offset), clock and flags. Eight calls per step to traverse existing tick gate. Not actual world generation, user UI, Three.js rendering or GPU allocation. Seed change is a synthetic stale-position probe, not proof of a reachable in-page seed switch.

| Step | Original items | Original x | Candidate items | Candidate x | Expected x |
|---|---|---:|---|---:|---:|
| Moontrail s42 lake | lake | 222 | lake | 222 | 222 |
| Florida s42 surf | lake, surf | 852 | surf | 852 | 852 |
| Moontrail s42 lake | lake, surf | 222 | lake | 222 | 222 |
| Moontrail s43 lake | lake, surf | 222 | lake | 223 | 223 |

Original 1/4, candidate 4/4; original zero disposals, candidate three disposal calls. Actual view disposal contract source inspected, not executed in Three. Coordinates in this table are synthetic test inputs, not actual v2 terrain/site coordinates.

## Minimal owner-only proposal
Add private worldKey = '' to existing class. Immediately after const st = game.state in the existing throttled update, compare worldV|seed|mapId. On mismatch dispose each existing view, clear items and stats.sites, store new key; leave current flag, radius, tick cadence, animation and cumulative built count unchanged. Replay used this exact added block in memory:
```ts
const key = st.worldV + '|' + st.seed + '|' + st.mapId;
if (this.worldKey !== key) {
  for (const b of this.items.values()) b.view.dispose();
  this.items.clear();
  this.stats.sites = {};
  this.worldKey = key;
}
```
Owner may choose immediate per-frame invalidation before the tick gate instead if transition-frame stale rendering matters. Earthwork revision and same-map reset identity remain separate decisions; don't rebuild every frame. No change to simulation, saves or quest flags. DungeonArtView has a similar id-keyed cache; investigate actual provider map membership before proposing same treatment.

## Acceptance and handoff
LEAD/WORLD approve exact lifecycle scope, then extend existing lead-lantern-art spec in private synthetic solo world: build lake lantern, change map via actual supported path, assert no old scene groups/sites, verify surf position matches questSitesV2, return and verify cold/lit state; use fresh test context, not owner save. Test map/seed/version boundaries only through supported lifecycle paths. Measure actual GPU trend separately if needed. Existing ART-INT-6 gate finding remains separate. No main/merge/deploy/CI changes. Suggestions #363: reuse FindsView path and existing dispose methods, reset cached objects on actual world identity change, avoid duplicate renderer. Next: owner-approved private game execution and first real failure.
