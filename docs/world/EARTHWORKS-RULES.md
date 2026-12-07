# Earthworks rules: where and how a player may reshape the ground (proposal for Viktor)

P0 S-20275a6 (owner batch 1 Q2, 2026-12-07); it also folds in S-3ec4b20 (cap 1024 + save-size check, Q8) and S-5d0d5d9 (buffer around trees and decor). WORLD lane, W15.

**Status:** this is a proposal only. Earthworks stay **OFF**: since W15, a single switch in `shared/world/earthworks-hook.ts` (`setEarthworksFeature`) is off on every phone and every room server. A dig command, even from a modified phone, changes nothing and shows a calm "not here" toast. LEAD brings this page to Viktor, and nothing turns the feature on until he answers section 9.

## Кратко для Виктора (RU)

- **Копать можно только в мирах v2** и только на свободной земле.
  - Нельзя на дорогах, у рек и озера, у воды, в лагере, деревнях, у подземелий, мостов, фонарей, арен и мест квестов.
  - Нельзя рядом с чужими постройками, грядками, деревьями для рубки, находками и любым игроком (в том числе офлайн).
- **Ограничения одного проекта:**
  - максимум 24×16 м;
  - уклон не больше 12 %;
  - земля никогда не уходит глубже 3 м и не поднимается выше 3 м от исходной, даже если копать слоями.
  - Это уже работает в коде (проверено тестом).
- **Лимит на мир:** 1024 участка по 16 м (около 100 больших проектов) и не больше 900 КБ в сохранении (ваше решение Q8).
- **Копают только взрослые.** Детский профиль получает мягкое «попроси взрослого». PIN не нужен (Q3).
- **Отмена.** Взрослый может вернуть землю на любом участке к исходной.
  - Материалы при этом не возвращаются, иначе «копать-отменять» печатало бы камень.
  - Кнопка «вернуть весь мир к исходной земле» тоже есть в предложении.
- **Безопасность мира:**
  - исходная земля никогда не меняется: раскопки хранятся отдельным слоем;
  - испорченный слой не ломает мир: мир грузится с исходной землёй;
  - обновление игры не трогает раскопки.
- **Включение:** по умолчанию выключено в каждом мире. Взрослый включает «Земляные работы» в настройках конкретного мира.
- **Нужно ваше решение:** 5 вопросов «да/нет» в разделе 9.

## 1. Goal: a player can never destroy the world

"Destroy" covers five things:

1. **cut off a place** the story needs (roads, bridges, quest sites, villages, dungeons);
2. **flood or drain water** (lake, rivers, the shore);
3. **trap or bury someone**, including an offline character, who is invulnerable and must never be moved;
4. **break a save**: a huge or damaged layer that will not load, or that makes the world unplayable on a phone;
5. **mint materials** by digging and undoing.

Every rule below exists to stop one of these. A rule that does not protect against any of the five should be relaxed, not added.

## 2. What exists today (code, not plans)

The engine is built and tested, but nothing in the UI sends a dig command.

| piece | file | state |
|---|---|---|
| Sparse height layer: 16 m tiles of whole-centimetre offsets, never touching the authored ground | `shared/world/terrain-delta.ts` | done (WE10a) |
| Live ground per game (base + layer); one stable `heightAt` | `shared/world/terrain-live.ts` | done (WE10b) |
| Protection test on the whole footprint polygon plus a 2 m blend band | `terrain-delta.ts` `footprintProtection` | done |
| Bill, escrow and the one atomic commit (ITEMS) | `shared/earthworks-bill.ts` | done (E15) |
| Game command `earthwork` and room/guest sync | `shared/world/earthworks-hook.ts`, `create-game.ts` hook | done (WE10c/d) |
| **Feature switch, OFF everywhere** | `earthworks-hook.ts` `setEarthworksFeature` | **W15 (this stage)** |
| **±3 m absolute cap and save-size check** | `earthworks-hook.ts`, `terrain-delta.ts` | **W15 (this stage)** |
| Preview UI (drag a rectangle, see the bill) | — | not started (Grok) |
| Authored places in the protection set (quest sites, region finds, props) | `earthworks-hook.ts` `earthPlaces` | **W16** |
| Restore ground: `relaxDelta` + `earthRestore` command (area or whole world; adults; behind the switch) | `terrain-delta.ts`, `earthworks-hook.ts` | **W16** (no button yet) |
| On-load clean-up of earthworks under authored places | `earthworks-hook.ts` `guardLoadedGround` | **W16** |
| Per-world "earthworks allowed" setting, restore buttons | — | not started (Grok, section 8) |

Gap found while writing this page: the room server's command filter (`server/world/room-sim.ts` `DENIED`) did not block `earthwork`. A modified phone could therefore have dug in a v2 room. W15's switch closes that, with the command off at the game level, so the server needs no change.

## 3. Where digging is allowed (zones)

Allowed: **open land in a v2 world, inside the play wall**, that touches none of the protected things below.

The test covers the whole rectangle plus its 2 m blend band, not sample points:
- roads and rivers are tested as polylines;
- everything else is tested as a circle around its centre.

| protected thing | keep-out distance (from the rectangle + blend band) | source | why (section 1) |
|---|---|---|---|
| play wall | ±990 m | `WORLD2_PLAY_HALF` | 4 |
| authored roads | half width + road band + 2 m | `model.roads` | 1 |
| rivers | half width + 4 m | `model.rivers` | 2 |
| lake | radius + 12 m | `lake`, `lakeRadius` | 2 |
| ground near water | any post lower than waterline + 0.6 m | `waterLevel` | 2 |
| camp (spawn) | 25 m | `camp` | 1, 3 |
| villages | radius + 10 m | `model.villages` | 1 |
| dungeon entrances | 30 m | `model.dungeons` | 1 |
| bridges | half length + 6 m | `model.bridges` | 1, 2 |
| points of interest | radius + 5 m | `model.poi` | 1 |
| lanterns | 8 m | `model.lanterns` | 1 |
| boss arenas | radius + 5 m | `model.bossArenas` | 1 |
| every member, online **or offline** | 4.1 m | `earthCircles` | 3 |
| any build or storage (anyone's) | 3 m | `state.builds` | 3 |
| farms | 2 m | `state.farms` | 5 |
| live resource nodes | 1.5 m | `state.resources` | 5 |
| quest sites (W16) | radius + 8 m | `questSitesV2` | 1 |
| region finds (W16) | claim reach 6 m + 3 m | `regionFinds` | 1 |
| region props: village and find clusters (W16) | 3 m (S-5d0d5d9) | `regionProps` | 1 |

The 3 m rule for decor (S-5d0d5d9) means a project never has to re-place a find or a prop. Decor near a project's edge already follows the live ground (`decor-ground.ts`, W13).

Two things are deliberately not in the table:
- **Signposts** stand inside the camp and village zones already.
- **Decorative trees** are drawn by each phone, and their number depends on the graphics quality, so no server can know where they stand. Choppable trees are resource nodes and are protected. A decorative tree inside a finished project must be hidden or re-grounded by the client when the layer changes. That is a WORLD render follow-up before enabling.

**Modes:** these zones are the same in Family, Classic and Hardcore. They protect the world, not people, so Hardcore gets no exception.

## 4. How much: shape, depth and budget

| rule | value | enforced in | state |
|---|---|---|---|
| R1 rectangle size | 2–24 m long, 2–16 m wide | `EW.maxLength/maxWidth` (quote) | done |
| R2 slope | grade ≤ 12 %, crossfall ≤ 5 % | `EW.maxGrade/maxCrossfall` | done |
| R3a edge step | ≤ 3 m between the new level and the ground just outside | `edgeSurvey` (quote) | done |
| **R3b absolute depth / height** | ground never ends more than **3 m** below or above the authored ground, however many projects are stacked | `EARTH_ABS_MAX` (hook) | **W15** |
| R4 water | no post may end below waterline + 0.6 m (no new ponds, no draining) | `footprintProtection` | done |
| R5 one world, one layer | only v2 worlds; v1 worlds are frozen forever (A4 rule) | quote + hook | done |
| **R6 budget** | ≤ **1024** tiles of 16 m (about 100 large projects) and ≤ **900 KB** of stored layer per world | `DELTA_MAX_TILES`, `DELTA_MAX_BYTES` | **W15** (owner Q8) |
| R7 cost | labour for every m³; stone for fill the cut did not cover; stone + plank for every metre of high edge; a pick in the bag. No item ever appears from digging. | `earthworkBill` | done |
| R8 pace (proposal) | at most 20 committed projects per world per real day in a shared room | — | to add |

Why R3b was needed: R3a measures the step at the edge. A narrow cut placed **inside** an earlier cut stands on that cut's floor, so R3a alone let a player dig a pit 3 m deeper on each pass. `tests/world-w15-earthworks-rules.test.ts` reproduces this: the bill accepts the nested cut, and the guard refuses it.

The budget in practice: a 20×8 terrace touches 2–4 tiles. A full world (1024 tiles) stores about 800 KB, and a `sanitizeDelta` round trip of that size is tested. A layer over either cap is refused **whole** when loaded and the world keeps its authored ground. It is never cut down, because a cut list would flatten the tiles that were dropped.

## 5. Who may dig

- **Adults only.** A member whose profile is `child` gets "ask a grown-up" (`toast.earth_child`). This is already in the quote.
  - There is no PIN (owner Q3); the profile the family chose is enough for now.
  - The rule is revisited together with PINs before release.
- **In a shared room:** only members of the world's family. A visitor in someone else's room cannot dig. *(To add: the room knows who owns the world.)*
- The toddler (Q5) is a member like any other: he is a protected circle and can never be buried.

## 6. Undo and repair (no destruction, no minting)

- **No refund undo.** A finished project is not "undone" for its materials. Otherwise "dig, undo, dig" would print stone (EARTHWORKS-1 rule, already in the bill).
- **Proposed "restore ground here" (adult, free, no refund).** This returns the authored ground exactly inside a rectangle, with a 2 m ramp to the kept work around it, so no cliff is left. It is built (W16 `earthRestore`); there is no button yet.
  - Every offset only shrinks toward 0, so a restore can never raise, dig, mint or break anything.
  - It uses the same protection: it refuses if a build or a player stands in the tile. Nothing is ever moved under someone.
- **Proposed "restore the whole world's ground" (adult, world settings, confirm twice).** This empties the layer, and the world is exactly as authored.
- **Builds are never deleted by a ground change.** Projects keep away from builds (3 m), and a restore that would move a build is refused. This matches "broken gear is always repairable" and Q7 (no collapse outside Hardcore).

## 7. Existing worlds and updates

- **Default OFF in every world.** An adult turns on "Earthworks" in that world's settings. A world that never turns it on keeps its authored ground forever.
  - Proposal for existing v2 family worlds: allowed, but only after this toggle, because the family chooses it.
- **Updates never touch the layer.** It stores height *offsets* in its own save field (`terrainDelta`), separate from the authored terrain (`data/terrain-v2.json`), so a game update cannot overwrite a family's work.
- **If an update moves a protected place** onto an old project (for example a new quest site), the tiles that overlap the new keep-out zone are removed when the world loads. The authored ground returns there, and the family sees one line: "the ground near X was restored for a new place". *(Built in W16: `guardLoadedGround`, once per loaded layer, with a 2 m ramp. The one-line message is a UI follow-up. This follows "family worlds are never broken by updates".)*
- **Damaged layer:** `sanitizeDelta` refuses it whole and the world loads on its authored ground. It never throws, so the save still opens.

## 8. Order of work before Viktor can switch it on

1. **WORLD:** protection set, restore and the update clean-up are done (W16). Still to do: hide or re-ground decorative trees inside a changed tile on the phone.
2. **ITEMS:** move R3b and R6 into `earthworkQuote` itself, so the preview never offers a project the command will refuse. Today the hook refuses it.
3. **Grok (UI):**
   - the per-world "Earthworks" toggle;
   - the drag-rectangle preview with the bill (`earthCtxForGame` + `earthworkQuote`);
   - the restore buttons;
   - RU/EN text for the refusal reasons.
4. **COMBAT (rooms):** only the world's family may send `earthwork` in a room, and the R8 pace limit.
5. **LEAD:** after Viktor says yes, turn the switch on for worlds whose toggle is on.

## 9. Questions for Viktor (yes / no)

1. **Rules:** may digging work as described in sections 3–4 (open land only, ±3 m, 24×16 m per project, 1024 tiles per world)?
2. **Existing worlds:** may a family turn earthworks on in a world it already plays (v2), using that world's toggle? *(Proposal: yes; off by default.)*
3. **Who:** adults only, children ask a grown-up? *(Proposal: yes.)*
4. **Restore:** may an adult return the ground to the original for free, without getting materials back? *(Proposal: yes.)*
5. **Visitors:** in someone else's room, may a visitor dig? *(Proposal: no; only the world's family.)*
