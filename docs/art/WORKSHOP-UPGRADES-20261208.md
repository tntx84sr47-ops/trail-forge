# WORKSHOP-UPGRADES — owner direction 2026-12-08

Status: owner requirement accepted; tuning below is a proposal for ITEMS/LEAD/WORLD, not live mechanics. ART owns the visible add-ons and inspection lab.

## Three independent progression axes

- Existing bench shell: workbench I / II / III, existing queue-size rule (8–14). Do not confuse shell with equipment technology tiers T1–T5 or product quality grades Standard–Legendary.
- Installed gear: vise, rack, loom, leather frame, grindstone, anvil; each with five visual tiers. Four physical slots (front, back, left, right); loom, leather frame, anvil share the left slot. Specialization matters. Replace an old module instead of stacking it; old unit returns to inventory, subject to authoritative capacity checks. Broken module remains installed and visible but gives no benefit.
- Maker: actual profession XP/rank and character level already exist. Keep earned XP, existing skill branches, grade distribution, item caps and deterministic output rolls.

## Proposed tuning for the simulation owners (not implemented)

| Installed tier | Rate multiplier of matching module | Station contribution (normalized target for one healthy matching module) |
|---|---:|---:|
| T1 | 1.00 | .20 |
| T2 | 1.10 | .40 |
| T3 | 1.22 | .60 |
| T4 | 1.38 | .80 |
| T5 | 1.55 | 1.00 |

One matching primary module is enough to establish capability. Secondary compatible modules can improve throughput within a cap, not create bonus rolls. Suggested station score: base shell + equipment capacity interpolated toward 1 using module tier and condition; preserve existing unmodified bench behavior when no module is equipped. ITEMS must derive from the current craftOutput station implementation, not apply a second .30 weight.

Current masteryScore already weights profession .45, station .30, materials .15 and level .10, then condition; existing craftDistribution rolls grade once. Keep Legendary exactly 75% at full mastery when grade cap permits. No extra random grade roll. Higher station score raises high-grade chances through existing distribution. Recipe/item tech tier is a separate unlock/cap: a high-quality T1 cannot become a T5 by lucky roll. If owner means random output technology tier, require a separate design and approval; default is recipe-determined technology, probabilistic quality.

For speed: proposed single rate = existing rate × capped matching-module factor × profession factor (e.g. +5% per rank, cap +25%), global cap 2.0x base, only if authorized. Example 60s craft with T5 matching module and rank 5: 60/(1.55*1.25) = 31.0s, before other existing perks. Broken module gives multiplier 1, not 0; avoid double counting condition across both station score and global condition. Pin maker, station UID, eligible recipe and paid materials at enqueue; choose explicit rule for removal/repair during running job (pause or recompute remaining work, not retroactive free progress), keep existing refund and batch invariants. Do not multiply XP by speed or queue length; grant only actual completed units, once. Validate offline and multiplayer deterministic outcomes. Existing professions: smith, tailor, woodcutter, miner, forager; craftProf currently omits weapons category, horse and trade, and materials/build feed smith. ITEMS should audit those mappings before adding eight professions or changing XP rules. Character level stays independent.

## UI and visibility

Inspect bench: shell tier, fitted module/slot/tier/condition, recipe compatibility, actual craft duration, existing grade odds preview, profession progress and reason for locked output tier. Compare candidate vs installed with explicit deltas. No new currency or resource cost without ITEMS economy review. All five equipment tiers should have achievable path in starter region, not identical cost or time. No automatic items for a cosmetic prop. Do not show furniture in the way of a player's hands; distinguish a decorative bench from installed upgrade.

ART modules workshop-attachment-spec.ts / workshop-installed-equipment.ts consume an authoritative snapshot. Mount on finished bench near mesh, after suppressing overlapping decorative clutter. One merged draw for equipment; count in station budget, release before LOD swap. Module visuals T1–T5 are first-pass geometry, not approved final textured art. Inspect real before/after with original bench geometry and equal lights/camera. Do not label mockup or reference as live screenshot.

Acceptance: no stats from incompatible/broken modules; same recipe at unchanged mastery baseline; monotone grade odds and time for upgraded matching gear; no extra XP or reroll; save/load stable, duplicate install rejected; accessible Family controls and repair; real iPhone 844x390 / 956x440 and MacBook M2 comparison with frame/call census. Lead owns actual integration and suggestions regeneration.

## Owner clarification (2026-12-08, subsequent message)

No guaranteed output tier or grade. The owner explicitly wants a meaningful, potentially expensive capital investment in workshop equipment: better equipment plus earned profession experience and character progression increases the *probability* of high-quality results and improves throughput, not a guaranteed outcome. Keep the established 75% Legendary at full mastery for eligible items and existing recipe technology gates. Investment costs and upgrade recipes must be set by ITEMS/ECONOMY after testing expected value, demand, material sinks, and time saved; do not invent a currency price in ART. Model an investment payback from incremental expected sale margin and additional usable output, net of depreciation/repair, with actual market prices and demand; no assumed infinite buyer demand. Permit costly high tiers if economically worthwhile over a sustained career. Display odds before/after with the actual authoritative distribution and a cost/benefit preview; no fake percentage or random reroll. Do not claim implemented simulation until ITEMS/LEAD wire and validate it.
