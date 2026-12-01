# Trail Frontier — daily status

Timezone labels: America/New_York.

Updated: **2026-12-01 15:32 ET**

| Task | Status | Evidence |
|---|---|---|
| P0 boot / Pages `/game/` | Done | `client/` Vite app; Pages workflow; live `/game/` |
| P1 world mesh / GLB forest | Done | `client/src/render/terrain.ts` (splat + unlit crowns + A-frame tent); `glb-forest.ts`; `docs/shots/R2-*.png`; `tests/e2e/r2-graphics.spec.ts` |
| P2 controls / `__tf` | Done | `tests/controls-strafe.test.ts`; `tests/stick-strafe-hud.test.ts`; `__tf.activeSlot` / `sceneInfo` |
| P3 shared createGame | Done | `shared/create-game.ts`; `tests/shared-core.test.ts` (72) |
| P4 vitals / labor / trade | Done | `tests/p4-labor-trade.test.ts`; `tests/p4-loop.test.ts` |
| P5 Florida / album | Done | `tests/album-florida.test.ts` |
| P6 audio beds | Done | `client/public/assets/audio/*`; `tests/p12-a11y-audio.test.ts` |
| P8 feedback | Done | `tests/bug-report.test.ts`; `docs/shots/P8-*.png` |
| P9 parental | Done | `tests/parental.test.ts`; photo CI; local fonts |
| P10 porting | Done | `docs/PORTING.md`; `data/*`; `legacy/` |
| P11 family | Done | coop/pet/photo IDB; `docs/shots/P11-*.png` |
| P12 a11y/audio/AQ | Done | `tests/p12-a11y-audio.test.ts` |
| R1 non-black | Done | `tests/e2e/nonblack.spec.ts`; `docs/shots/R1-*.png` |
| R2 graphics | Done | `tests/e2e/r2-graphics.spec.ts`; `docs/shots/R2-{tent,crowns,terrain}-{land,port}.png` |
| R3 thought bubbles | Done | `tests/e2e/hud-markers.spec.ts`; `docs/shots/R3-thoughts-*.png` |
| R4 presence triangles | Done | `tests/e2e/hud-markers.spec.ts`; `docs/shots/R4-presence-*.png` |
| R5 activeSlot | Done | `tests/active-slot.test.ts`; hud-markers e2e; `docs/shots/R5-hotbar-*.png` |
| R6 STATUS concrete | Done | this file |
| R7 OWNER_QA core | Done | `docs/OWNER_QA.md` |
| Q1–Q5 | Done | dual shots; vitest 178; probes; `docs/perf.json`; `docs/REVIEW_REQUEST.md` |

Vitest: **178**. Soft-GL drawCalls may exceed 150 for readability — see `docs/perf.json` / Q4.
