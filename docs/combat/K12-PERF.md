# K12 — phone perf in fights (COMBAT, 2026-12-07)

How it was measured:
- Real client at 956x440 touch (`deviceTier() = lite`), measured against the LEAD G3 phone budget in `data/perf-budget.json` (lite: ≤ 150 draws, ≤ 200k triangles, ≥ 30 fps).
- Run by `tests/e2e/k12-fight-perf.spec.ts`; the raw numbers are in `docs/combat/k12-perf.json`.
- Each row is the worst of 4 frames: `renderer.info` draws and triangles of the whole frame (`__tf.sceneInfo`).
- **Renderer:** Chromium SwiftShader, not a phone. fps is not judged here. On every quality the software path also trims grass, reeds and undergrowth, so on a real iPhone `high` costs more than this table shows.

| quality | scene | draws | tris | Δ draws vs calm | Δ tris vs calm | combat layers | mobs / boss / shots |
|---|---|---:|---:|---:|---:|---:|---|
| low | calm-sand | 51 | 119963 | — | — | 3 | 0 / — / 0 |
| low | boss-tinnik | 48 | 116585 | -3 ¹ | -3378 ¹ | 6 | 0 / boss_tinnik / 0 |
| low | boss-thorn-queen | 44 | 113935 | -7 ¹ | -6028 ¹ | 5 | 0 / boss_thorn_queen / 0 |
| low | wolf-pack-6 | 59 | 130767 | +8 | +10804 | 4 | 6 / — / 0 |
| low | dungeon-wave-6 | 57 | 129437 | +6 | +9474 | 4 | 6 / — / 0 |
| low | shots-12 | 56 | 124407 | +5 | +4444 | 7 | 0 / — / 12 |
| high | calm-sand | 60 | 126702 | — | — | 5 | 0 / — / 0 |
| high | boss-tinnik | 58 | 119192 | -2 ¹ | -7510 ¹ | 8 | 0 / boss_tinnik / 0 |
| high | boss-thorn-queen | 55 | 116516 | -5 ¹ | -10186 ¹ | 8 | 0 / boss_thorn_queen / 0 |
| high | wolf-pack-6 | 88 | 122922 | +28 | -3780 | 6 | 6 / — / 0 |
| high | dungeon-wave-6 | 61 | 117480 | +1 | -9222 | 6 | 6 / — / 0 |
| high | shots-12 | 58 | 112446 | -2 | -14256 | 7 | 0 / — / 12 |

¹ The boss scenes are at the bosses' own arenas, so their Δ compares two different places. Read only their absolute numbers.

## Verdict
- **Every fight scene is inside the phone budget:** the worst frame is 88 draws (budget 150) and 130767 triangles (budget 200k). Nothing is over, so nothing had to be cut.
- **Creatures** are already one instanced batch per kind (`client/src/mobs/creature-view.ts`, ChatGPT lane): 6 wolves cost 1 draw call. The `high` wolf-pack frame is +28 draws over the calm frame, and only 6 of those come from combat layers. The rest is not explained yet: possibly grass, shadow cascades, or fx dust around running creatures. Even so, it stays at 88/150.
- **Combat layers** (boss model, telegraph ring, shots, sling/bow pose) add 3–8 draws:
  - one telegraph mesh per renderer;
  - shots batched by kind (12 shots of 5 kinds ≈ +4 draws);
  - boss stations are 2 instanced meshes.
- The `combat layers` column cannot see the creatures, because they live in the scene root, not in the combat layers. That is why the honest cost is the whole frame and its Δ.
- **Not measured:**
  - fps on a real iPhone;
  - a real dungeon interior (the wave row uses the root_caves + soot_fort wave mobs on open sand).
- **Owner:** to confirm on the phone, open `?fps=1` in a boss fight and read the budget line under the meter.

## K17 — real dungeon spaces (QUEUE-COMBAT-3, 2026-12-08)

- **There is no interior layer yet.** docs/world/SPACES.md defines a dungeon as a surface strip: boss room, 70 m corridor, door. So these rows are the real spaces at their real places in this world (world v1), not the open sand that K12's wave row used. Spec: `tests/e2e/k17-dungeon-perf.spec.ts`; numbers: `docs/combat/k17-dungeon-perf.json`.
- **Calm:** 14 m outside the door, looking in. **Room 0:** stepping on the door starts the run, and the dungeon itself spawns its room-0 wave; measured at the first wind-up. **Boss room:** the run is moved to its last room, so the boss leaves its hold; measured at a wind-up.
- The method is the same as K12: the worst of 4 frames, the combat layers shown minus hidden, and Δ against the calm door. Renderer: SwiftShader, not a phone.

| scene | draws | tris | combat draws | combat tris | Δ draws | Δ tris | mobs | bosses |
|---|---|---|---|---|---|---|---|---|
| low-root_caves-calm-door | 24 | 33862 | 4 | 466 | — | — | 0 | 0 |
| low-root_caves-room0-wave | 15 | 33690 | 5 | 482 | -9 | -172 | 3 | 0 |
| low-root_caves-boss-room | 27 | 36276 | 7 | 2920 | 3 | 2414 | 0 | 1 |
| low-soot_fort-calm-door | 22 | 34514 | 4 | 1246 | — | — | 0 | 1 |
| low-soot_fort-room0-wave | 13 | 34668 | 4 | 1246 | -9 | 154 | 3 | 1 |
| low-soot_fort-boss-room | 25 | 36434 | 7 | 3166 | 3 | 1920 | 0 | 2 |
| high-root_caves-calm-door | 31 | 87182 | 5 | 1466 | — | — | 0 | 1 |
| high-root_caves-room0-wave | 20 | 86946 | 5 | 1466 | -11 | -236 | 3 | 1 |
| high-root_caves-boss-room | 34 | 89516 | 7 | 3904 | 3 | 2334 | 0 | 2 |
| high-soot_fort-calm-door | 30 | 86806 | 4 | 1246 | — | — | 0 | 1 |
| high-soot_fort-room0-wave | 21 | 86976 | 5 | 1262 | -9 | 170 | 3 | 1 |
| high-soot_fort-boss-room | 32 | 88726 | 7 | 3166 | 2 | 1920 | 0 | 2 |

- **Verdict:** every row is inside the lite budget (150 draws / 200000 tris). Worst: 34 draws (high-root_caves-boss-room), 89516 triangles (high-root_caves-boss-room). Combat adds at most 7 draws and about 4k triangles: a boss, its telegraph and the station/overlay layers. Nothing to fix.
- **Room-0 frames draw fewer calls than the calm door.** The camera faces the room along the corridor, with fewer trees and props in view. The wave itself is one instanced batch per creature kind.
- **Bosses column above 0 in calm/wave rows.** A nearby open-world arena boss (Captain Soot next to Soot Fort; the previous dungeon's boss on High) was already up. Its cost is inside these numbers, so they are a little pessimistic.
- **When an interior layer lands (WORLD),** rerun this spec: it finds dungeons through `__tfB1.dg` (the space provider), so it follows the new geometry.
