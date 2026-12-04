# G02 — scene cost matrix on the real client (main, no opt-in flags)

Who/when: Grok, 2026-12-04. Spec: `tests/e2e/g02-scene-matrix.spec.ts` (`npx playwright test tests/e2e/g02-scene-matrix.spec.ts --workers=1`, dev server `TF_TEST=1 npx vite --port 4851`, about 3 minutes). Raw data: `docs/qa/g02-scene-matrix.json`. Screenshots: `docs/shots/g02-scene-<id>-956x440.png`.

Setup: 956x440 touch viewport, quality `low`, headless Chromium on **SwiftShader (CPU)**, state pinned each 100 ms (weather, time of day), 40 frames per scene after 6 s settle. Calls/triangles/geometries are exact `renderer.info` numbers of one render of the scene; p50/p95 are SwiftShader ms per frame and only compare scenes with each other. **This is not a phone GPU and says nothing about phone FPS; no thermal run.**

| scene | calls | triangles | geometries | p50 / p95 ms (SwiftShader) | top 3 by triangles |
|---|---|---|---|---|---|
| camp (12 m from the fire toward the lake, looking at it) | 94 | 120,869 | 230 | 233 / 250 | trees 5c/60k, terrain 1c/12k, undergrowth 6c/11k |
| forest (densest 30 m tree cell near camp) | 118 | 111,585 | 290 | 250 / 267 | trees 5c/43k, terrain 1c/12k, char-hero-adult 14c/11k |
| shore (86 m from the lake centre) | 67 | 128,227 | 335 | 217 / 233 | trees 5c/78k, terrain 1c/12k, reeds 3c/11k |
| lakeside village centre +9,+9 | 123 | 133,477 | 387 | 250 / 267 | trees 5c/78k, terrain 1c/12k, char-hero-adult 14c/11k |
| camp, rain | 95 | 119,055 | 444 | 233 / 250 | trees 5c/60k, terrain 1c/12k, undergrowth 6c/11k |
| camp, night (0.03) | 85 | 118,123 | 446 | 233 / 250 | trees 5c/60k, terrain 1c/12k, undergrowth 6c/11k |
| camp, rain + night | 106 | 123,415 | 460 | 233 / 267 | trees 5c/60k, terrain 1c/12k, undergrowth 6c/11k |
| Hermit Crab arena, 12 m from the boss | 39 | 113,201 | 451 | 133 / 150 | trees 5c/78k, terrain 1c/12k, char-hero-adult 14c/11k |

Textures stay at 46 in every scene; JS heap 57.5 MB at the end of the run (one sample).

## Findings
1. Budgets hold in every scene: max 123 calls (village, under the 135 ceiling that G6 uses) and 133k triangles, against the 150 call / 1.5M triangle limits used in T30 QA. Low quality draws far fewer triangles than the gfxlab (T30: 470-770k).
2. Triangles are dominated by `trees` (5 calls but 43-79k triangles: 60-70% of the frame at shore/village/boss). Terrain is a constant 12.8k. The hero rig is a constant 14 calls / 11.6k triangles and Jacqueline 8 calls / 1.5k, so a party of N characters costs about 14+8(N-1) calls.
3. Draw calls are dominated by several top-level groups with no name: in the forest and village scenes two unnamed groups cost 17-38 calls each plus `g6-village-life` (23-24 calls). They cannot be assigned to an owner from the scene graph. A scene-graph audit needs a `name` on every top-level group.
4. Weather and time of day do not show a clear call cost: camp 94, rain 95, night 85, rain+night 106. The +/-20 spread between runs also comes from wandering animals/NPCs and the pinned-state timing, so it cannot be attributed to rain or night from one sample each. Rain streaks in the screenshot are thin and mostly invisible at this size; night is correctly dark but still readable.
5. Boss scene is the cheapest here (39 calls) because the Hermit Crab arena sits on a beach with few props; `b1-bosses` adds 5 calls / 2.3k triangles. Cost of the boss telegraph and hit effects during an attack is NOT measured (the boss idled in these frames).
6. SwiftShader frame time follows pixel/call load: 133 ms at the boss arena vs 217-250 ms elsewhere. Meaningless for a phone except as a ranking.

## NOT done
- No physical device and no GPU timing; no sustained/thermal run; `medium`/`high` quality not measured; one sample per scene.
- Overlays under load: HUD stays visible in the shots, but no automatic overlap check (reticle, plates, dialogs) was run here.
- Boss during an attack/telegraph, crowd of remote players, 2-client load, interior of a built estate are not included.
- The unnamed top-level groups were not traced to source files.

## Top offenders (by cost) and owner
1. Trees (instanced glTF forest): 43-79k triangles. Owner: WORLD/graphics. Candidate: stronger LOD for the far tier (see T30 notes).
2. Unnamed top-level groups (17-38 calls each in forest/village): owner unknown until named. Candidate: name them, then merge static meshes.
3. Village life (`g6-village-life`) 23-24 calls: owner G6 lane; T31B light rig already measured at about 1 call per extra (see G02-LITE-VILLAGERS.md).
4. Hero rig 14 calls / 11.6k triangles: owner client avatar. Candidate: a lower-call rig for far/remote players.
5. Terrain 12.8k triangles: constant, not a problem.

Suggestions: (1) name every top-level scene group so the audit can assign owners; (2) run this spec on an iPhone through a tunnel (`TF_APP=...`) and add `medium`; (3) extend with a boss attack and a 4-player party; (4) add an automatic HUD overlap check under load.
