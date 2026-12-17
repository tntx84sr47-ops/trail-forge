# GFX-43b — what each ITEMS decor layer costs in draw calls (2026-12-17, ITEMS claude4)

Measured by `tests/e2e/gfx-decor-draws.spec.ts` on the iPhone path (`?gpu=1`, iPhone UA, 956x440, real `setQuality`). Raw data: `docs/perf/gfx43-decor-draws.json`.
Each layer is forced on. Its group is then hidden and the frame rendered again in the same tick (`__tf.sceneInfo`: main + shadow pass), so the difference is exactly that layer's draws.
Draw counts are exact on this path. FPS is not judged (SwiftShader is not a phone). Budget: lite phone 150 calls (`data/perf-budget.json`). The shared decor budget (GFX-43a, `client/src/world/decor-budget.ts`) sheds the layers at 145, bottom of the list first.

## Frame totals (all decor forced on)

| scene | quality | frame | of which ITEMS decor | frame without decor | fits 145 without decor? |
|---|---|---|---|---|---|
| camp | low | 151 | 26 | 125 | yes |
| camp | high | 209 | 26 | 183 | **no**: all decor is shed |
| hub | low | 192 | 22 | 170 | **no**: all decor is shed |
| hub | high | 233 | 22 | 211 | **no**: all decor is shed |

The camp scene here has three extra props (a broken bench, an open stall, a full crate), so its base frame is higher than the bare camp in GFX-43a (~100 on Low). Seen from the village centre, the hub frame is over the budget on Low too: **a family member at a village never sees the hub layers (GFX-26 … GFX-35) on the iPhone path today.** Their e2e forced them on.

## Per layer (priority order: top = kept longest)

| # | layer | stage | camp draws (low/high) | hub draws (low/high) | meshes it owns now |
|---|---|---|---|---|---|
| 1 | station-broken | GFX-42b | 2/2 | 0/0 | 2 |
| 2 | crate-lock | GFX-40 | 3/3 | 0/0 | 3 |
| 3 | stall-till | GFX-41 | 3/3 | 0/0 | 3 |
| 4 | freight-wait | GFX-32 | 0/0 | 0/0 | 7 |
| 5 | order-board | GFX-33 | 0/0 | 0/0 | 8 |
| 6 | home-rack | GFX-37 | 0/0 | 0/0 | 2 |
| 7 | gear-stand | GFX-38 | 0/0 | 0/0 | 2 |
| 8 | crate-full | GFX-39 | 4/4 | 0/0 | 4 |
| 9 | repair-fresh | GFX-42c | 0/0 | 0/0 | 1 |
| 10 | work-yard | GFX-25 | 0/0 | 0/0 | 4 |
| 11 | store-goods | GFX-7 | 4/4 | 4/4 | 4 |
| 12 | hub-stall | GFX-26 | 0/0 | 5/5 | 5 |
| 13 | hub-crates | GFX-28 | 0/0 | 0/0 | 6 |
| 14 | hub-wanted | GFX-30 | 0/0 | 4/4 | 5 |
| 15 | hub-rack | GFX-27 | 0/0 | 1/1 | 1 |
| 16 | shop-awning | GFX-31 | 2/2 | 0/0 | 4 |
| 17 | price-slate | GFX-34 | 8/8 | 8/8 | 8 |

A 0 means the layer had nothing to draw in that scene: no tools in a crate, no freight waiting, no posted order, no production job, no fresh repair. "Meshes it owns now" is the layer's draw count when everything it holds is in view; the home rack and gear stand add one mesh per tool / piece shown, so theirs grows with their content.

## What the numbers say

- The whole ITEMS decor is **21–26 draws** in a busy scene. The three layers that tell the family about their own things (broken bench, crate lock, till) are **8 draws**.
- **The price slate is the most expensive layer (8 draws) and the least needed.** It is last in the priority list, so it goes first. A merge of its slates into fewer instanced draws (mine, GFX-34) is the cheapest saving in this table.
- The decor is not what puts the frame over the budget: without any decor, High camp and the hub (Low and High) are still over 145. The W10 report (`docs/perf/W10-HIGH-DRAWS-2026-12-13.md`) names the big items (shadow pass ~50, heroes ~53).

## Options (LEAD / owner decision, nothing changed here)

1. Bring the base frame under 145 (shadow pass, heroes): then all decor shows, as designed.
2. A small fixed allowance for the top of the list (e.g. the top 3 layers, ≤ 8 draws), drawn even over the budget: the family always sees a broken bench, a locked crate and money in the till.
3. Accept decor on Low camp only (today's state).

Mine, next: merge the price slate's 8 draws (GFX-34) so the decor costs less whichever option is chosen.

## Update after GFX-43c (price slate 8 → 6 draws)

The frame and its slate panels are now one vertex-coloured mesh, and the arrows and dashes are one mesh of chalk marks (a dash is the arrow's triangle made thin and laid on its side). The same e2e, re-run on the GFX-43c branch:

| scene | quality | frame | ITEMS decor | price slate |
|---|---|---|---|---|
| camp | low | 148 | 24 | 6 |
| camp | high | 205 | 24 | 6 |
| hub | low | 182 | 20 | 6 |
| hub | high | 222 | 20 | 6 |

(Frame totals also move by a few calls between runs, as the W10 report notes: villagers and animals in view differ.)
