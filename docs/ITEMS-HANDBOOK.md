# ITEMS handbook: how to add an item, a recipe or a graded item safely

This is for anyone touching the ITEMS lane (owner: claude4, branch `claude/items-progression`). Every step lists the file
and the test that catches a mistake. Run the checks at the end before you open a PR.

## 0. Rules that never change

- **One writer per file.** ITEMS owns `shared/{quality,inventory,craft,weight,gather,balance,skills,economy,market,container,repair,progression}.ts`,
  its own modules (`orderbook, invariants, production, contracts, freight, resale, sidegrade, professions, crops, loot, earthworks-bill`),
  `shared/migrate/items-*`, `data/{items,gear,recipes,balance,economy}.json`, `client/src/ui/e1-ui.ts`,
  `client/src/ui/panels/items-*` and `repair-*`. Hot files (`create-game.ts`, `types.ts`, `hud.ts`, `save.ts`, …) get only
  `// ==== ITEMS ====` hook lines, at most 10 per stage, listed in the PR.
- **No firearms, no gunpowder.** `tests/b1-no-firearms.test.ts` scans the item names.
- **Nothing is ever deleted.** Broken gear stays and is always repairable. Old saves load, and unknown fields become
  defaults (`shared/migrate/items-save-guard.ts`). Family worlds lose nothing.
- **RU and EN for every visible word.** `tests/items-audit.test.ts` (audit A) fails on a missing key, a Cyrillic EN text
  or an English RU text.
- **No new coins from nowhere.** Any new source of coins or items needs a soak run (`scripts/soak-economy*`) and a test that
  pins the numbers (`tests/items-e12.test.ts`, `tests/items-i7b.test.ts`).

## 1. A plain item (stackable resource or food)

| Step | File | Notes |
|---|---|---|
| definition | `data/items.json` → `items.<id>` | `id`, `icon` (emoji, last-resort fallback), `stack`; food adds `use: { hunger, thirst, hp }` |
| name | `client/src/i18n/en.json` + `ru.json` → `item.<id>` | both languages |
| icon | `scripts/gen-icons.py` → `I['<id>'] = '<svg body>'`, then `python3 scripts/gen-icons.py` | writes `client/public/icons/<id>.svg`; a painted PNG (art lane) wins later. Without an icon the bag shows a broken image |
| weight | `shared/weight.ts` table `W` | `tests/items-e1.test.ts` requires an explicit weight for every id |
| source | where it comes from: recipe, node drop, farm, village counter | add non-recipe sources to `RAW_SOURCES` in `scripts/items-graph-core.ts` |
| graph | `node scripts/items-graph.mjs` | regenerates `docs/ITEMS-GRAPH.md`; `tests/items-recipe-graph.test.ts` compares it and fails on unreachable items, dead ends or cycles |
| price | nothing, or `data/economy.json` → `baseValue` | `itemPrice` = counter price, else `baseValue` × 4, else the cheapest recipe's inputs. Traders pay `baseValue × 0.9` with saturation |

The bag merges only *plain* rows (no `g`, `dur`, `uid`). `takeItem` / `itemQty` see the first plain row only; for totals and
multi-row takes use `plainTotal` / `takePlain` (`shared/inventory.ts`).

## 2. A recipe

`data/recipes.json` → `{ id: "craft_<x>", output, qty, cost: {id: n}, meta: { station, time, tier, unlock, cat } }`

- `station`: `none` | `campfire` | `workbench` | `workbench_2` | `furnace`. The station has to stand within 10 m, and a
  broken station refuses the craft.
- `unlock`: `start` or a station id. A standing station unlocks its recipes (`shared/craft.ts` `unlockFromBuilds`).
  The graph test checks that a gate is never below the station tier of its inputs.
- `cat`: `tools` | `clothes` | `materials` | `food` | `build`. `tools` trains the smith and `clothes` the tailor (I8); the
  same category picks the mastery input for craft odds.
- `qty: 0` with `meta.place` / `meta.farm` places a build or a farm plot instead of an item.
- Every cost id must be obtainable. `tests/items-recipe-graph.test.ts` runs a fixed point from the starter bag
  (`STARTER` in `scripts/items-graph-core.ts`) and fails otherwise.

## 3. A graded / durable item (tool, clothes, saddle)

1. `data/items.json`: `"quality": { "enabled": true, "maxGrade": 4, "durability": 100 }`. Without `enabled` the item is
   durable but always Standard.
2. Wearables: `data/gear.json` (`slot`, `armor`, `warmth`, `mobility`, `bagSlots`, `ru`, `en`) and `"gear": "<slot>"` in items.json.
   Hotbar tools that wear on use: `DURABLE_TOOLS` in `shared/repair.ts`.
3. Crafting makes **one row per item** with `uid`, `g`, `dur` and `by` (`repair.ts` `craftOutput`). The roll is
   `quality.ts` `craftDistribution`, which gives exactly 75 % Legendary at full mastery (owner decision; pinned by tests).
4. Repair material: `repairMaterial(id)` (wood for tools, hide for leather). Cost scales with grade (`REPAIR_COST_MULT`).
5. Resale value comes for free from `shared/resale.ts` (cost value × grade value × condition).
6. Checks:
   - `tests/items-i5.test.ts`: catalog validator, odds sum to 1 and rise with mastery.
   - `tests/items-fuzz.test.ts`: no dupes and no lost uids across every transfer.
   - `tests/items-i7.test.ts`: a counter item always costs more than a trader pays back.

**Never** turn a graded or durable row into a plain stack. Every transfer moves the whole row (uid, grade, condition,
maker, variant). `shared/invariants.ts` (`checkInvariants`, `ledger`, `ledgerDiff`) is the safety net: call it in your test
after every command sequence.

### Variants (I5b) and crops (I9)

- **Sidegrade:** `data/items.json` `sidegrades: { swift|sturdy|steady: { effect, durability, stamina } }`, set with
  `itemRefit` at a workbench (`shared/sidegrade.ts`). A variant must be a trade-off: one gain and at least one cost
  (`tests/items-i5b.test.ts`). It is stored as `sg` on the row and on `equipQ[slot]`; `itemMax(id, g, sg)` includes it.
- **Graded food:** a stack with `g` 0..2 and no uid (`shared/crops.ts` `addCrop`). It merges only with the same grade.
  The core `useItem` takes plain rows only, so graded food is routed through `itemsCommand` (`eatCrop`). Graded stacks
  cannot be sold to a trader: `sellToTrader` counts plain rows only. This is intended, because a harvest must not mint coins.
- **Moving graded stacks (I9b):** send `g` with `containerPut` / `containerTake`, `familyPut` / `familyTake` or `parcelSend`.
  - A crate keeps them as graded slots, the family store keeps them in `market.family.graded`, and a parcel carries them in `parcel.row`.
  - Without `g`, only plain rows move.
  - The ledger counts them as `id#g`, so a lost or forged grade fails conservation.

## 4. New state or save fields

- Put the field where the save already carries it (`state.skills[id].xp`, plot fields on `farms[]`, row fields). Or add a
  hook line in `shared/save.ts` (hot file).
- Teach `shared/migrate/items-save-guard.ts` what a valid value is: wrong types are dropped and unknown variants become plain.
- Add a fixture or round-trip test (`tests/items-i10.test.ts` style). An old save without the field must load and play.

## 5. Panels (client)

- Strings only through `t()`. Dynamic keys (`'items.sg.' + x`, `` `toast.refit_${x}` ``) must be listed in `DYNAMIC` in
  `tests/items-audit.test.ts`, or audit A fails. Toasts need a `.kid` text too (`tests/r3-kid-toasts.test.ts`, ≤ 48 chars).
- Per-frame checks (`update`, `bagChanged`, `e1Signature`) must not build strings or arrays. Use `hashInto` / `hashRows`
  from `client/src/ui/panels/items-sig.ts` (audit B).
- Root tests must not import client files that import `three`. `items-sig.ts` has no imports for that reason.
- Touch targets are at least 36–44 px high. Check 956x440 RU and EN screenshots by eye before you claim a visual result.

## 6. Checks before a PR

```bash
npx tsc --noEmit -p .
```

```bash
npx tsc --noEmit -p client
```

```bash
npx vitest run
```

```bash
npm run check:photos
```

```bash
node scripts/items-graph.mjs
```

```bash
npx playwright test tests/e2e/items-<stage>.spec.ts tests/e2e/t29-smoke.spec.ts --workers=1 --trace off
```

Then add a line at the end of `coord/HANDOFF.md`, update the T-37 row in `coord/TASKS.md`, and list the hot lines in the PR.
