# Review request — Trail Frontier acceptance

GitHub target: `tntx84sr47-ops/trail-forge` **main**.  
Evidence protocol: task → test → screenshot (844×390 `*-land.png` + 390×844 `*-port.png`).

## Task → test → screenshot

| Task | Test | Screenshot |
|---|---|---|
| **R1** Non-black 3D frame (6 scenes, SwiftShader) | `tests/e2e/nonblack.spec.ts` | `docs/shots/R1-{camp,trees,lake,village,walk,lowq}-{land,port}.png` |
| **R2** Readable tent / crowns / terrain splat | `tests/e2e/r2-graphics.spec.ts` | `docs/shots/R2-{tent,crowns,terrain}-{land,port}.png` |
| **R3** Thought bubbles with phrase text | `tests/e2e/hud-markers.spec.ts` | `docs/shots/R3-thoughts-{land,port}.png` |
| **R4** Presence triangles (Adam / NPC) | `tests/e2e/hud-markers.spec.ts` | `docs/shots/R4-presence-{land,port}.png` |
| **R5** `__tf.state.activeSlot` + hotbar tap | `tests/active-slot.test.ts` + `tests/e2e/hud-markers.spec.ts` | `docs/shots/R5-hotbar-{land,port}.png` |
| **R6** STATUS P0–P6 concrete evidence rows | (doc gate) | `docs/STATUS.md` |
| **R7** OWNER_QA core gameplay loop | (doc gate) | `docs/OWNER_QA.md` |
| **Q1** Dual viewport shots for every R shot | covered by R1–R5 e2e | all `docs/shots/R*-{land,port}.png` |
| **Q2** Vitest green | `npm test` | — |
| **Q3** `__tf` probes `activeSlot` / hotbar / `sceneInfo()` | hud-markers + DECISIONS | — |
| **Q4** Soft-GL drawCalls note | `docs/perf.json` (`sceneInfo`) | — |
| **Core** move / camp / hotbar smoke | `tests/e2e/core.spec.ts` | reuses R1-camp + R5-hotbar shots |
| **A1** Craft-hint thought clouds | `tests/hints-a1.test.ts` (≥12) + `tests/e2e/a1-craft-hints.spec.ts` | `docs/shots/A1-craft-hints-{land,port}.png` |
| **C Controls/UX** L/R wish fix + floating stick + mobile HUD | `tests/controls-direction.test.ts` + `tests/e2e/stick-direction.spec.ts` | `docs/shots/C-{stick,hud,aim,settings,lefthand}-land.png` |

Checklist master: `docs/TASKS.md` (R1–R7 / Q1–Q5 closed; A1 closed; **Controls/UX closed**; A2–A8 pending owner text).

## Controls / UX (priority over A2–A8)

- Wish basis unified via `shared/math.ts` `forwardOf` / `rightOf` / `wishFromInput`.
- Client stick pass-through (no wrong remap); swipe-right look uses `yaw -= lookDx`.
- `__tf.cameraBasis()` snaps boom and returns matrix columns 0 / −2.
- Floating left stick (40% zone, 12% deadzone, 60pt, quadratic, sprint beyond ring, 1s auto-run).
- Right look pad with sense / invert Y / aim ×0.5; thumb-arc Action/Jump/Aim/Crouch; hold Action gather ring.
- Controls panel: sense, invert, button size, opacity, left-hand, auto-cam, layout editor, reset — persisted.
- iOS touch: `touch-action:none`, no callout/select/overscroll; pointerId tracking + `pointercancel`.

**влево/вправо исправлено, тест stick-direction зелёный на 8 направлениях × 4 угла камеры**

## Hard blockers (cannot close in this Cloud VM)

1. **True iPhone FPS / Metal proof** — agent shots run on Linux SwiftShader (typically 2–7 FPS). Device FPS on a real iPhone is not measurable here. Please time 30s of camp walk on an iPhone 12+ and note the FPS chip average.
2. **A2–A8 body** — not present in Claude №3 message (only A1 + Controls/UX arrived).

## Soft asks

- Confirm thought bubbles / presence triangles readable on a physical phone (DOM overlays).
- Confirm left-stick / look on a real iPhone Safari after this Controls push.

## Not blockers

- Soft-GL drawCalls >150 accepted for readable mid-range LOD (Q4 / DECISIONS) — see `docs/perf.json`.
- Quaternius GLB hero skins remain unused on medium/low (stylized rig) to avoid shard mesh.
