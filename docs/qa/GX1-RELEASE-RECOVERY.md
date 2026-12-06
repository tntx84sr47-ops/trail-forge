# GX1 — Release recovery + QA integration

**Branch:** `cursor/gx1-release-recovery-d20c`  
**Baseline (pin):** `2202f3e7` (ACK GX on main)  
**Package tip:** `c86a2c63`

## Outcomes

| Item | Status |
|------|--------|
| Stop G833+ micro CSS/gain loop | PASS |
| Root `tsc --noEmit` | PASS |
| Client `tsc --noEmit -p client` | PASS |
| Full Vitest (with `client/node_modules`) | PASS — 2770/2770 |
| Clean Vitest (`client/node_modules` moved aside, CI-like) | PASS — 2768 pass / 2 skip |
| Fix 13 micro-era reds | PASS |
| ChatGPT `qa-tester` lab landed | PASS |
| Lead `?qa=1` hook + build SHA + diagnostics | PASS |
| Real-client `?qa=1` smoke (Playwright 956×440) | PASS — see artifacts |
| Green Pages deploy of this SHA | PENDING (feature branch; no main push yet) |
| Native iPhone/M2 | OWNER GATE |

### Browser evidence (local Vite :3847)

| Shot | Result |
|------|--------|
| `gx1-qa-hidden.png` | no `#tf-qa-tester` without flag |
| `gx1-qa-button.png` | floating **QA** visible with `?qa=1` |
| `gx1-qa-panel-open.png` | Trail Frontier QA panel + checklist |
| `gx1-qa-after-checks.png` | fail mark + note `GX1 smoke: panel opened` |

Script: `node scripts/gx1-qa-smoke.mjs` (requires client Vite on 3847).

## Code changes (this package)

- `client/src/audio/bank.ts` — seasonal/pack celebration tier → `1.0` (above craft/capture `0.98`)
- Stale vitest asserts aligned to shipped phone densify + horse `0.94` + night≥day pads + travel haptic regex
- `client/src/labs/qa-tester.ts` + `docs/art/QA-TESTER-HANDOFF.md` from ChatGPT branch
- `client/src/main.ts` Lead hook: `?qa=1` → `mountQaTester(__TF_BUILD_SHA__, diagnostics)`
- Tests: `tests/gx1-release-recovery.test.ts`, `tests/gx1-qa-tester-panel.test.ts`

## How to exercise QA panel

1. Open client with `?qa=1`
2. Tap floating **QA** (top-right)
3. Mark checks, note issues, Copy / JSON export
4. Without the flag, panel must stay hidden

## Suggestions

1. Keep this package on the feature branch until browser evidence + owner merge clearance.
2. Lead: confirm capture-phase input guard if global listeners still see panel taps.
3. Next after GX1 evidence: GX2 mobile UX system (root-cause layout, not per-selector shrink).
