# Review request — Trail Frontier acceptance

GitHub target: `tntx84sr47-ops/trail-forge` **main**.  
Evidence protocol: task → test → screenshot (844×390 `*-land.png`).

## Task → test → screenshot

| Task | Test | Screenshot |
|---|---|---|
| **R1** Non-black 3D frame (6 scenes, SwiftShader) | `tests/e2e/nonblack.spec.ts` | `docs/shots/R1-*` |
| **R2** Readable tent / crowns / terrain splat | `tests/e2e/r2-graphics.spec.ts` | `docs/shots/R2-*` |
| **R3–R5** Thoughts / presence / hotbar | `tests/e2e/hud-markers.spec.ts` + `tests/active-slot.test.ts` | `docs/shots/R3–R5-*` |
| **A1** Craft-hint thought clouds | `tests/hints-a1.test.ts` + `tests/e2e/a1-craft-hints.spec.ts` | `docs/shots/A1-*` |
| **C Controls/UX** L/R wish fix + floating stick | `tests/controls-direction.test.ts` + `tests/e2e/stick-direction.spec.ts` | `docs/shots/C-*` |
| **V1** Village model + seeded RNG | `tests/villages-v1.test.ts` (seed / hash) | `docs/shots/V-day0-land.png` |
| **V2** Utility AI gather→carry→stock | `tests/villages-v1.test.ts` (gather deposit) | `docs/shots/V-day5-land.png` |
| **V3** Staged construction + costs | `tests/villages-v1.test.ts` (stage cost / stuck without resources) | `docs/shots/V-stages-land.png` |
| **V4** Growth / tier | `tests/villages-v1.test.ts` (pop grow/starve / evaluateTier) | `docs/shots/V-day20-land.png` |
| **V5** Caravans + live prices | `tests/villages-v1.test.ts` (caravan / marketQuote) | `docs/shots/V-caravan-land.png` |
| **V6** Raids (Family no deaths) | `tests/villages-v1.test.ts` (raid loot / family) | `docs/shots/V-raid-land.png` |
| **V7** Player deliver / gift / trade | `tests/villages-v1.test.ts` (deliver/gift/trade) | `docs/shots/V-panel-land.png` |
| **V8** Offline catch-up + LOD | `tests/villages-v1.test.ts` (catchUp) | — |
| **V9** Panel / minimap / `__tf.fastForward` | `tests/villages-v1.test.ts` (≥29) + HUD village panel | `docs/shots/V-panel-land.png` |
| **Z** Page zoom lock (dbl-tap / pinch) | `tests/e2e/zoom-lock.spec.ts` | `docs/shots/Z-zoom-lock-land.png` |
| **G** Graphics art pass (ACES / splat / flora / water / camera) | `tests/e2e/g-graphics.spec.ts` | `docs/shots/G-*-land.png` + `G-style-ref-land.png` |
| **J1–J3** Jacqueline companion → first child login | `tests/jacqueline-j1.test.ts` + `tests/e2e/jacqueline.spec.ts` | `docs/shots/J-follow-land.png`, `J-firstlogin-land.png` |

Checklist: Controls/UX closed; **V1–V9 living villages closed**; **Z + G closed**; **J1–J3 Jacqueline closed**; A2–A8 pending owner text.

**J1–J3** — Jacqueline AI companion beside hero (cast/limp/🤝); Come/Stay HUD; soft TP >30 m; claim → `controller:'player'` once forever; offline sleep + invulnerable; child Hardcore blocked.

**Z** — viewport `maximum-scale=1,user-scalable=no`; CSS `touch-action`; JS blocks `gesture*` / `dblclick` / rapid double-`touchend`; `#zoomReset` if `visualViewport.scale ≠ 1`.

**G** — `docs/ART.md` + `docs/CREDITS.md`; ACES/hemi/PCFSoft/fog/sky; grass-first splat; dense instanced flora; Fresnel water; blob shadows; FOV60 / dist 5.5; high/med/low tiers; ≤150 draw calls; six land shots + style ref.

## Controls / UX

**влево/вправо исправлено, тест stick-direction зелёный на 8 направлениях × 4 угла камеры**

## Living villages (V1–V9)

- `shared/villages/*`: stock, staged builds, utility council jobs, caravans, raids, tiers, catch-up.
- Seeded `villageRng` only (no `Math.random` in village sim); same seed → same `villageHash` after `fastForward`.
- Fake free BUILD_CYCLE builders / gather-to-void / random jobs removed from `create-game` tick.
- UI: village bottom sheet (stock, project stage, relations, journal); minimap village/caravan/raid marks; `__tf.fastForward` / `goVillageCenter`.

## Hard blockers

1. True iPhone FPS / Metal proof — SwiftShader only here.
2. A2–A8 body not present in Claude №3 message.
