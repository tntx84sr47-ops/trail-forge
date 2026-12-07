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
