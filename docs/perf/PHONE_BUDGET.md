# Phone graphics budget (GX-BUDGET) — FLOW…LIFE

Cap: **146 draws** (same trip as `DrawGovernor` in `quality.ts`). Goal: keep the FLOW→LIFE stack (`#1531`…`#1548`) on an iPhone High frame **without turning off sun shadows**.

Toggle: `?budget=0` restores the old shadow-kill path and disables GX shedding.

## Ladder (shed first → last)

| # | Layer | Typical draws | What it drops |
|---|---|---|---|
| 1 | `life` | ≤3 | flocks / insects / distant fauna |
| 2 | `night-flies` | 1 | fireflies (stars/moon stay) |
| 3 | `atmo` | 1 | rain splash sheet |
| 4 | `landwet` | 1 | rapid mist |
| 5 | `flow-rapids` | ~3 | rapid sheet / spray / splash |
| 6 | `flow-mirror` | ~2 | FLOW3 aux mirror |
| 7 | `wet` | 0 | tent/cloth wet ALU |
| 8 | `fauna-thin` | ~8 | `fauna.pressure=3` |
| 9 | `decor-thin` | ~12 | undergrowth + reeds + sky cloud billboards |
| 10 | `quality-medium` | ~20 | High → Medium (last resort) |

Triggers: draws > **138** soft / **146** hard, or real FPS < **42** (SwiftShader FPS ignored). Restore under **125** draws and FPS ≥ **50**.

## Measured table (956×440, `?gpu=1&world=2&mem=1`, High)

Source: `docs/perf/phone-budget-scenes.json` + e2e `tests/e2e/phone-budget.spec.ts`.

| Camera | Before draws / tris / texMB | After draws / tris / texMB | Shed level | Shadows |
|---|---|---|---|---|
| Camp (day) | 131 / 693k / 129 | 145 / 1043k / 158 | 1 | on |
| Forest | 210 / 638k / 179 | 140 / 669k / 179 | 0* | on |
| Lake | 177 / 447k / 158 | 101 / 356k / 158 | 0* | on |
| River + rain | 55 / 265k / 158 | 57 / 266k / 158 | 0 | on |
| Night camp | 199 / 864k / 158 | **143** / 709k / 158 | 9 | on |

\*Forest/lake “after” can land under the cap from sector cull timing at level 0; night proves the ladder (decor-thin) while **sun shadows stay on**.

## Viktor — check on a real iPhone

Open the Pages build (or local `:4851`) landscape 956×440-ish, High, clear weather unless noted:

1. **Camp day** — `?gpu=1&world=2` — look at tent + meadow. Shadows under trees stay. Compare `?budget=0` (may kill sun shadows if over 146).
2. **Forest** — walk west into trees. If FPS dips, undergrowth/reeds may thin (decor-thin); shadows remain.
3. **Lake** — stand on the bank. Mirror may drop first under load (`?flow=0` forces old lake).
4. **River in rain** — `?gpu=1&world=2` + rain (or wait for weather). Mist/splash shed before shadows.
5. **Night camp** — clear night. Stars stay; fireflies may go; undergrowth may hide; **sun/moon light still casts**.

Per-layer A/B (stack with `?gpu=1&world=2`):

| Layer | Off toggle |
|---|---|
| Budget governor | `?budget=0` |
| Life | `?life=0` |
| Night | `?night=0` |
| Atmo | `?atmo=0` |
| Wet / landwet | `?wet=0` |
| Flow | `?flow=0` |
| Climate | `?climate=0` |

Shots: `docs/shots/phone-budget-{camp,forest,lake,river-rain,night}-{before,after}-956x440.png`.

## Code

- `client/src/render/phone-budget-model.ts` — pure ladder / caps
- `client/src/render/phone-budget.ts` — runtime shed + `__tfPhoneBudget`
- Hook in `main.ts` (`GROK:budget`) — prefers shedding over `DrawGovernor.shadowsOff`
