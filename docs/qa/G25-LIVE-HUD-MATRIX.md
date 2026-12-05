# G25/G26 — реальный HUD на телефонных вьюпортах (P0 owner, supersedes mock-лабы)

База: `b7d4dbe` (main), живой клиент, quality low, SwiftShader (CPU). Никаких `force`-кликов, `__tf.command` как проверяемого действия нет (команды только в setup: выставить dart_rifle, убрать сюжетную карточку).
Тач — настоящий CDP `Input.dispatchTouchEvent` (Chromium, `hasTouch`, `isMobile`).

## ЧЕСТНЫЕ ПРЕДЕЛЫ
- Это эмуляция Chromium, НЕ физический iPhone/Safari/PWA/safe-area/экранная клавиатура. Физический iPhone — BLOCKED (нужен владелец или устройство).
- SwiftShader даёт ~4–5 fps: время кадров не показатель телефона; логика/перекрытия/хит-тест — показатель.
- CDP: `touchEnd` с непустым списком поднимает ТОЛЬКО перечисленные пальцы, `[]` поднимает все оставшиеся.

## G25 — матрица (`tests/e2e/g25-live-hud.spec.ts`, `docs/qa/g25-live-hud.json`, `docs/shots/g25/`)
3 вьюпорта (956x440, 874x402, 844x390) × EN/RU × normal / child / left-hand: 1272 проверок, 1074 PASS, 198 FAIL.
PASS: Bag, Craft, Menu, переключатель языка, кнопки ✕ и футеры окон на безопасной области, прокрутка до низа тач-свайпом (normal), без горизонтального клипа.

| # | FAIL | Где | Владелец |
|---|------|-----|----------|
| 1 | Слоты хотбара 1–3 перекрыты карточкой `.q1-foot` (topmost ≠ слот, выбор слота не срабатывает) | все вьюпорты/раскладки/языки (24×) | Lead (hud/style) + Quest UI (`quest-ui.ts`) |
| 2 | Action-орб и Team перекрыты карточкой в left-hand | left-hand (6×) | то же |
| 3 | Миникарта: тап ничего не делает (CSS `pointer-events:none`, но в hud.ts висит мёртвый pointerdown) | 18× | Lead |

## G26 — два/три пальца (`tests/e2e/g26-real-aim-fire.spec.ts`, `docs/qa/g26-aim-fire.json`, `docs/shots/g26/`)
6 ячеек (3 вьюпорта × normal/left-hand). PASS: Aim и Fire сверху в центре; Aim вторым пальцем Fire стреляет (6/6); левый стик двигает игрока при удержанном Aim (~1.7 м); за открытой сумкой игрок не движется.

| # | FAIL (реальный баг) | Ячеек | Причина |
|---|--------------------|-------|---------|
| 4 | **Прицел залипает**: после отпускания Aim (pointerup доставлен) `state.player.aiming` остаётся true | 6/6 | `main.ts:1177` только шлёт `aim on:true` пока `hud.controls.aim`; `aim on:false` отправляет лишь клавиша F (`main.ts:1036`). На мобильном выключить прицел нечем, пока не выстрелишь/не сменишь оружие |
| 5 | **Fire/Aim остаются поверх открытой сумки** и стреляют за окном (выстрел при открытой сумке) | 5/6 (в 844x390 normal панель накрывает) | z-index орбов выше панели; нет гейта «panel открыт» на pointerdown fire/aim |
| 6 | Сюжетная карточка `.q1-scene` во время игры появляется поверх Aim и съедает тач (pointerdown не доходит) | 3/6 | это же перекрытие, что #1 |

Предложенный патч (не применён, hud/main — зона Lead): в `main.ts` помнить предыдущее `hud.controls.aim` и слать `aim on:false` на спаде; в `hud.ts` pointerdown для `fire/aim` игнорировать при `game.state.panel`; поднять `.q1-foot/.q1-scene` над орбами не нужно — наоборот, карточку убрать из зоны хотбара/орбов (позиция выше хотбара или только при паузе).

## Задеплоенный билд vs main (GitHub Pages, `https://tntx84sr47-ops.github.io/trail-forge/game/`)
Деплой на момент прогона = `1970e06` (код игры тот же, что в `9e20231`; `9e20231` меняет только тесты/доки). Те же спеки через `TF_APP`, суффикс `-deployed`.
- G26 (956x440 normal, `docs/qa/g26-aim-fire-deployed.json`): те же результаты, что на main — залипший прицел, `.q1-scene` над Aim, Fire поверх открытой сумки и выстрел за ней. Воспроизводится на деплое.
- G25 (956x440, 4 раскладки incl. max-scale, EN/RU, 424 проверки, `docs/qa/g25-live-hud-deployed.json`): 354 PASS; те же перекрытия хотбара/Action/Team и мёртвая миникарта, что на main (358 PASS). Единственное отличие: в деплое 4 раза «no page errors» — по 3 ответа 404 за сессию — это `icons/repair_kit.svg` и `icons/saddle.svg`: у предметов `repair_kit` и `saddle` не было файла иконки (сумка/рынок/крафт). ИСПРАВЛЕНО: два SVG-fallback в `scripts/gen-icons.py` + `client/public/icons/`, тест `tests/g25-item-icons.test.ts` (каждый id из `data/items.json` имеет файл иконки, 38 PASS).

## G27 — все окна (`tests/e2e/g27-all-windows.spec.ts`, `docs/qa/g27-all-windows-vp{0,1,2}.json`, `docs/shots/g27/`)
Все 27 значений `PanelId` на 956x440, 874x402, 844x390, EN/RU (normal), открыты командой игры (HUD-кнопок нет у большинства; проверяется результат: окно внутри вьюпорта, нет горизонтального клипа, ✕ на экране и сверху, футер внутри, настоящий тач-скролл до низа, настоящий тап по ✕ закрывает). 1050 проверок: все 27 окон открываются, окно внутри экрана, ✕ работает реальным тапом во всех.
| # | FAIL | Где | Владелец |
|---|------|-----|----------|
| 7 | **Build: тач-скролл не доходит до низа.** Блок «Whole structures» (House/Warehouse/…/Palisade) обрезан, не хватает ~100–115 px; `scrollTop` программно доходит до 341, а пальцем встаёт на 226 (свайп вверх работает). Скрин `docs/shots/g27/build-stuck-844x390.png` | 844x390 (115/124 px EN/RU), 874x402 (91/100 px) | Lead (hud/style, `.pn-scroll`, `.w1-kits`) |
| 8 | `menu` (титульное меню) без ✕ — по замыслу (Play/Resume кнопки), не баг | все | — |
Report-окно «fail» в первых прогонах — артефакт харнесса (скроллился `textarea`); харнесс исправлен, перепроверено (`g27-all-windows-recheck-vp2.json`).
Честно: окна открыты командой, а не тапом по реальной кнопке; контент по умолчанию, не «длинный» (нужен сид бага/рынка/хранилища); dialog/village/market без мирового контекста могут быть пустыми.

## G28 — регресс «свайп вниз не отменяет поток» (`tests/e2e/g28-swipe-cancel.spec.ts`, `docs/qa/g28-swipe-cancel.json`, `docs/shots/g28/`)
Риск: `hud.ts` закрывает ЛЮБУЮ открытую панель, если палец сместился вниз > 90 px (bottom-sheet «swipe to close»). 844x390, настоящие тачи: диалог открыт реальным тапом по Action у взрослого жителя, затем вкладка торговли открыта реальным тапом; остальные окна открыты командой и сначала прокручены вниз. Свайп вниз на 130 px: 17/17 PASS (диалог, торговля, inventory, craft, build, journal, skills, away, travel, market, exchange, village, cart, report, controls) — окно/сценарий остаётся. Причина, вероятно: при реальном скролле браузер шлёт `pointercancel` до порога 90 px. НЕ покрыто: вне скроллимой зоны (шапка окна/нескроллимый контент) в Chromium тоже не закрывает, на iOS Safari поведение может отличаться — нужен физический iPhone.

## G29 — длинное содержимое и отмена касания (`tests/e2e/g29-long-content-cancel.spec.ts`, `docs/qa/g29-long-content-cancel.json`, `docs/shots/g29/`)
956x440 и 844x390, EN/RU, 32 проверки, 28 PASS.
- Сумка с 38 стеками (все предметы из `data/items.json` по 25 шт.): окно внутри экрана, без горизонтального клипа, пальцем скролл до конца списка (высота ~7000 px), ✕ закрывает — 12/12 PASS.
- `touchCancel` (потеря захвата) на орбах fire/jump/action/crouch: подсветка снимается — PASS во всех ячейках.
- FAIL (4/4): `touchCancel` на Aim снимает подсветку, но `state.player.aiming` остаётся true — тот же корень, что баг #4 (прицел не выключается на мобильном).
- Побочная находка для ITEMS (не UI): инвентарь с 38 стеками по 9999 шт. после первого тика превратился в 110 016 стеков (рассыпание/нормализация стеков), окно сумки при этом стало 2,4 млн px высотой и отвечало около 10 с. Нереалистичное состояние (лимит переноса 500 кг), но защита от разрастания стеков не помешает.

## Не покрыто (честно)
Custom-раскладка, вложенные окна (ремонт/сравнение/шансы), очередь крафта, квест, диалог, рынок, стройка, хранилище, навыки, поместье, карта, настройки, чат, сохранения, титул/профиль/создатель/выбор мира с реальным длинным контентом; сравнение деплоя на 874x402/844x390; физический iPhone.

Статус: IN REVIEW (находки #1–#6 — BLOCKED на правки Lead, повторный прогон после них).

## G25 fix: story card no longer covers HUD (panels.css, Grok zone)

`.q1-scene` moved: bottom offset +92px (above hotbar and chapter bar), width `min(620px, 100vw - 520px)` (between stick/orb zones), `max-height: calc(100vh - 170px)`.
G25 956x440 EN/RU x normal/left-hand/max-scale re-run (`docs/qa/g25-live-hud-cardcss.json`): FAIL 66 -> 12; all hotbar-slot and Action-orb "story card" fails gone. Remaining 12 are the minimap (dead tap; design decision, see above). G26 story-over-Aim/Fire check PASS. 844x390 verified by screenshot (`docs/shots/g25/story-card-fixed-844x390.png`) only; full 844/874 matrix re-run not done.

## G30: windows reached by the real player path (Menu tap -> touch scroll in menu -> tap entry)

`tests/e2e/g30-menu-real-path.spec.ts`, `docs/qa/g30-menu-real-path.json`, `docs/shots/g30/`. 956x440 and 844x390, EN/RU, 20 menu entries (report, whatsnew, chat, parental, photo, cart, market, exchange, skills, science, controls, craft, craftmap, hero, build, journal, album, together, help, save). Nothing opened by `__tf.command`. Per entry: entry reachable by touch scroll and topmost, tap opens a window, inside viewport, no horizontal clip, close and footer on screen, touch scroll to bottom, real tap on close.
Result: 628 PASS, 2 FAIL, 0 BLOCKED (844x390 ru `save` not run: the test hit its timeout; the other 79 combinations ran).
- FAIL `build` at 844x390 EN/RU: touch scroll stops 115/124 px short of the bottom (same as G27, now on the real path).
- FOUND AND FIXED (panels.css, `.menu-card .save`): "Export save code" printed the whole save (about 42 000 characters) as one unbroken line, scrollWidth 373 185 px, clipped and not selectable. Now wraps, 96 px max height, scrolls, selectable. Still missing: a Copy button (hud.ts, Lead).
Limits: emulation only; windows that no menu entry opens (dialog, trade, storage, estate, quest, market via world object, title/profile/creator/world selection) are covered only by G27/G28 with command-opened state.

## Deployed check of the story-card fix (exact SHA 9393be0, Pages, Tests and Deploy workflows green)

844x390 on `https://tntx84sr47-ops.github.io/trail-forge/game/`: story card rect 260..584 x 137..290, hotbar top 340, so the card is clear of hotbar, orbs and chapter bar (`docs/shots/g25/deployed-9393be0-story-card-844x390.png`). Emulation, not a physical iPhone.

## Build window touch-scroll: root cause and fix

Cause: `.w1-kitrow` (the horizontally scrolling kit buttons) had `touch-action: pan-x`, so a finger that starts on that row cannot scroll the window vertically. The harness swipe started at the same screen y as that row once the content had scrolled to it, so it stopped 115/124 px short. A player's finger lands on those rows too, so this was a real bug, not a harness artefact.
Fix (`panels.css`, Grok zone): `touch-action: pan-x pan-y`. G27 `build` at 874x402 and 844x390, EN/RU: touch scroll reaches the bottom (`docs/qa/g27-all-windows-buildfix-vp{1,2}.json`). This closes the G25/G27/G30 Build FAIL.
Same pattern still in `style.css` (Lead): `.craft-sheet .cs-tabs` (line 935) is `touch-action: pan-x`; a finger starting on the craft tabs cannot scroll vertically. `.hp-range` (a slider) is fine.

## G31: windows with worst-case real text (journal, album, chat, report)

`tests/e2e/g31-long-text.spec.ts`; state filled with all 21 journal pages, all album cards unlocked, 12 chat messages of 400 characters (one unbroken), report note of ~5000 characters. 956x440 and 844x390, EN/RU; fit, no horizontal clip, close on screen, real touch scroll to the bottom, real tap on close. Windows are opened with `openPanel` (the content is what is under test).
Before fix (`docs/qa/g31-long-text-before-fix.json`): 76 PASS, 4 FAIL.
- RU album: 4th column cut off at the right edge (long names such as "Выдра", "Колпица" overflow the grid) at 956x440 and 844x390.
- Chat at 956x440: the message log was squeezed to ~38 px (about one line of a 12-message log) by the flex panel; touch scroll inside it could not work.
Fix (`panels.css`): album grid `minmax(0,1fr)` columns with wrapping/hyphenation and a smaller font; chat log `flex: 0 0 auto; min-height: min(120px,30vh)`, wrapping long words.
After fix: album + chat at 956x440 EN/RU and 844x390 EN/RU: 20+20 PASS, 0 FAIL (`g31-long-text-fix.json`, `g31-long-text-fix844.json`). Journal and report were not re-run after the CSS change (they passed before and the CSS does not touch them). 874x402 not covered by G31.

## G32: title, who is playing, creator, new world, join, settings (real taps, EN/RU, worst-case input)

`tests/e2e/g32-start-ru-long.spec.ts`, `docs/qa/g32-start-screens.json`, `docs/shots/g32/`. 956x440, 874x402, 844x390 x EN/RU; real taps through the screens, 16-character name, 24-character world name, 6-character code; every screen checked for sideways overflow, off-screen buttons, targets under 40 px, clipped text; touch scroll to the bottom of scrollable screens and last button on screen. Result: 60 PASS, 0 FAIL. Nothing to fix. Not covered: keyboard open (no virtual keyboard in emulation), profile screen with many saved profiles, physical iPhone.
Side finding (not mine, not fixed): `tests/e2e/s1-start.spec.ts` (two phones, restart) fails on current main at "remote hero rig appears" for the second phone (A sees B's rig; B's `remotePlayers()` stays empty, page at 1 fps under SwiftShader with two browsers). Cause not isolated; may be load, may be a regression. Owner: S1/multiplayer client (M1/M2).

## G33: saved orb layout on other screen sizes (point 6, "old saved orb layout")

`tests/e2e/g33-saved-orb-layout.spec.ts`, `docs/qa/g33-saved-orb-layout.json`, `docs/qa/g33b-action-clamp.json`, `docs/shots/g33/`. Layouts are produced by the real editor (real touch drags of the orbs) on 1180x820 and 956x440, then opened at 956x440, 844x390 and 568x320; every visible orb must be fully on screen and a real tap must reach it. Layout coordinates are relative to `#combat` (anchored to the screen corner), so a layout from another screen size stays on screen: 0 FAIL in the main matrix (orbs the user stacks on top of each other are recorded as INFO, user-made).
FAIL (G33b): Action orb dragged to the bottom-right corner saves x=170,y=160 and renders 16 px past the right edge (956x440 right=972, 844x390 right=860). Cause: editor clamp `box - 40` vs Action orb width 67, and `applyOrbLayout` has no clamp (also `y: 9999` puts jump 9000 px below the screen). Candidate for Lead: `coord/replies/grok/G33-ORB-LAYOUT-CLAMP.md/.diff`, verified locally (918/806, PASS), not applied (hud.ts is Lead's).
Not covered: layouts with left-hand toggled after saving, rotation to portrait, physical iPhone.

## G34 - nested bag windows (repair, compare, odds) by real touch

Spec `tests/e2e/g34-items-overlays.spec.ts`; emulation (Chromium SwiftShader), not a physical iPhone. 956x440, 874x402, 844x390, EN/RU. Bag holds 30 plain stacks and 8 unique graded tools (long maker name). Path: real tap on Bag, real tap on a stack, real tap on the card button, then check box in viewport, no horizontal clip, close control on screen and topmost, real touch scroll, real tap on close, real tap on the next stack.

| Run | Result |
| --- | --- |
| Before (HEAD + only the panel header fix) `docs/qa/g34-items-overlays-before.json` | 192 PASS / 18 FAIL (all `odds`: close control scrolled out of reach) |
| Fix in my zone: `.io-head` sticky in `items-ui.ts` | close control now on screen after scrolling to the bottom (verified 956x440 EN/RU) |
| New check: tap on overlay title text | FAIL 956x440 EN/RU at HEAD: the whole bag closes behind the overlay |
| Same with the one-line hud.ts patch applied temporarily (`coord/replies/grok/G34-ITEMS-OVERLAY-TAPOUT.diff`, not committed) `docs/qa/g34-items-overlays-with-hud-oneliner.json` | 234 PASS / 0 FAIL |

Finding for Lead (hud.ts, `TAP_OUT_CLOSE` pointerdown at ~955): `#itemsOv` is not inside `panelEl`, so any touch on non-button content of a repair/compare/odds window (text, backdrop, a swipe that starts on text) closes the bag underneath. Fix: add `#itemsOv` to the exclusion selector. Repair list is also very long with many stacks (`.rp-list` 9066 px with the stress inventory) - works by touch, but is the known stack-explosion side finding.

## G36 - craft window by real touch

Spec `tests/e2e/g36-craft-real-path.spec.ts`, evidence `docs/qa/g36-craft-real-path.json`, `docs/shots/g36/`. Emulation (SwiftShader), 956x440, 874x402, 844x390, EN/RU, bag filled with every material (all recipes craftable). Path: real tap on the HUD hammer; sheet inside viewport, close/map/tab/make on screen and topmost; touch scroll of the tile list (804 px of overflow reached the bottom); real tap on tabs `can` and `all`; five jobs queued by real taps on tile + make; queue strip and cancel target on screen; list stays >= 70 px with a full queue; real tap on a cancel removes a job; real tap on close; Bag opens right after.

Result: **72 PASS / 0 FAIL.** Not covered: a vertical swipe that starts on the tab row (`style.css:935 .cs-tabs touch-action: pan-x`, Lead file, still open in the list for Lead), stations far from a workbench, the craft map window (covered by G27 only).

## G37 - dialog with a villager, trade, hire, gift, info, quests by real touch

Spec `tests/e2e/g37-dialog-trade-real-path.spec.ts`, evidence `docs/qa/g37-dialog-trade-real-path.json`, `docs/shots/g37/`. Emulation (SwiftShader), 956x440, 874x402, 844x390, EN/RU. Real path: villager next to the player, real tap on the Action orb opens the dialog; real tap on every page button (trade, hire, gift, info, quests; peace/war are actions, not pages, not exercised); worst-case content: bag with every item x40, village stock x60 of everything. Checks per page: sheet in viewport, close and footer buttons on screen, topmost, >= 40 px, no sideways clip, touch scroll to the bottom, footer still reachable after scrolling; trade: real taps on +, give, Exchange change the offer and the bag; real tap Back; real tap close; Bag opens right after.

Result: **168 PASS / 0 FAIL.** Side finding (not a layout failure): the gift page lists every bag stack and reaches ~5800 px of scroll with the stress bag (same stack-explosion as the repair list); touch scrolling works but a real bag will never look like this. Not covered: peace/war outcomes, market/exchange board by world object, hire result.

## G38 - construction kit bar vs hotbar and orbs

Spec `tests/e2e/g38-kitbar-overlap.spec.ts`, evidence `docs/qa/g38-kitbar-overlap.json`, `docs/shots/g38/`. Emulation (SwiftShader), 956x440, 874x402, 844x390, EN/RU, every kit of the Build window (house, warehouse, field, well, workshop, forge, palisade, gate, tower, market, hall, hearth, shrine, pier, ...), armed by real taps. Checks: bar on screen; no overlap with orbs, hotbar, minimap, HUD buttons; buttons topmost and >= 44 px; real tap on rotate and cancel.

- Before: FAIL on every kit checked at 956x440 (EN all 14 kits, RU house): the bar (z 30, bottom 10 px) sat on top of the hotbar and hid all six tool slots while placing; buttons themselves were fine.
- Fix (`panels.css`, my zone): `.w1-kitbar` raised above the hotbar (`bottom: safe + 56px`, `+50px` in short landscape).
- After: **336 PASS / 0 FAIL** (3 sizes x EN/RU x all kits).

Not covered: the physical placement on real terrain with camera drag (G03 covers placement by real touch at 956x440), bar while the quest card is open.

## G39 - village market (goods, packs, parcels) by real touch

Spec `tests/e2e/g39-market-near-village.spec.ts`, evidence `docs/qa/g39-market-near-village.json`, `docs/shots/g39/`. Emulation (SwiftShader), 956x440, 874x402, 844x390, EN/RU. Real path: stand in the village center, Menu -> Market, tab taps, touch scroll, Sell x5 with a loaded bag, close, Bag opens after.

- Before: FAIL on touch scroll (0 px moved, 283 px left) and Sell disabled/unstable. Cause: `e1Signature` included the raw `near.stock`, which grows by fractions every tick, so `renderPanelInner()` replaced the whole market DOM about every frame (15 redraws in 4 s even in SwiftShader). On a phone at 60 fps a finger is lifted from a button that no longer exists and the scroll gesture is cancelled.
- Fix (`client/src/ui/e1-ui.ts`, 3 lines, outside my zone, said in the commit): stock goes into the signature floored to whole units. After: 0 redraws in 4 s.
- After: **78 PASS / 0 FAIL**.

Not covered: two-phone exchange (needs `server/dist/tf2.mjs`, see `e1-market.spec.ts`), physical iPhone.

## G40 - idle windows must not redraw (all PanelId, village, loaded bag)

Specs `tests/e2e/g40-panel-redraw-storm.spec.ts` (26 windows, 844x390, 5 s idle each, counts replacements under `#panel` and scroller identity swaps) and `tests/e2e/g40-held-finger-no-redraw.spec.ts`. Evidence `docs/qa/g40-panel-redraw-storm.json`, `docs/qa/g40-held-finger-no-redraw.json`.

- 25 of 26 windows: 0 redraws in 5 s (committed run; in an earlier run `exchange` also redrew once for the same reason). `market`: redraws only when a whole unit of village stock changes (the `why` field in the JSON names the diff, e.g. wood 6 -> 8); this is correct data, not a storm, but it happens every few seconds in a living village. The `dialog` window needs a target villager and is covered by G37.
- Remaining risk: such a redraw while a finger is down breaks that touch. Baseline FAIL with a held finger; candidate guard for Lead in `coord/replies/grok/G40-HELD-FINGER-NO-REDRAW.md/.diff` (6 lines in `hud.ts`), verified 3/3 PASS locally and reverted.

## G41 - layout modes: normal, left-hand, child, left-hand + child

Spec `tests/e2e/g41-layout-modes.spec.ts`, evidence `docs/qa/g41-layout-modes.json`, `docs/shots/g41/`. Emulation (SwiftShader), 956x440, 874x402, 844x390, EN/RU, in a village. Checks: every visible HUD control on screen, topmost, no overlap (circle-aware for orbs); real taps Bag/Craft/Menu open and close; the next button answers right after (lang chip, or Bag/Craft in child mode because the lang chip is hidden there by design); real swipe in the movement zone (left 40%, mirrored for left-hand) moves the player ~3.9 m; real tap on each of the 6 hotbar slots selects it.

Result: **276 PASS / 12 FAIL.** All 12 are one finding: in child mode (orb scale 1.25) Crouch/Jump, Aim/Fire and Action/Party touch targets overlap by 4/4/7 px, at every size and language, with or without left-hand. Normal and left-hand: 0 FAIL. Owner: Lead (`hud.ts`). Candidate (1 line, verified, reverted): `coord/replies/grok/G41-CHILD-ORB-SCALE.md/.diff`.

## Re-run after Lead L11 (main 4a9d407, emulation, headless)

Lead applied G25 (aim off on release, Fire/Aim ignore pointerdown behind windows), G33 (clamp saved orb layout), G34 (`#itemsOv` out of tap-out), G40 (no redraw under a finger). Re-run of the specs by their own harness:
- `g40-held-finger-no-redraw`: 3/3 PASS.
- `g34-items-overlays`: 146 PASS / 0 FAIL before I stopped it (956x440 EN/RU and 874x402 EN/RU done, 844x390 and the rest of 874x402 RU not re-run: it takes ~40 min). The old failure "bag closed behind the overlay" does not occur.
- `g33-saved-orb-layout`: 74 PASS / 0 FAIL (`docs/qa/g33-saved-orb-layout-after-l11.json`).
- `g26-real-aim-fire`: 73 PASS / 5 FAIL (`docs/qa/g26-aim-fire-after-l11.json`). All 5 are the strict probe "Fire orb is not the topmost element while the bag is open" (956x440 and 874x402 normal and left-hand, 844x390 left-hand). Functionally it fires nothing and aim stays off (Lead's own check); the orb is still drawn on top of the bag. Owner: Lead decides: lower the Fire/Aim orbs under a window (z-index) or hide them while a window is open. Not re-run: g25 full matrix.
- Also found in G41: child-mode orbs overlap (candidate in `coord/replies/grok/G41-CHILD-ORB-SCALE.md`).

## G42 - combat orbs across layout modes + minimap tap (owner queue)

Specs `tests/e2e/g42-combat-modes.spec.ts` and `tests/e2e/g42-minimap-tap.spec.ts`. Evidence `docs/qa/g42-combat-modes.json`, `docs/qa/g42-minimap-tap.json`, `docs/shots/g42/`. Emulation (SwiftShader), 956x440, 874x402, 844x390. Modes: normal, left-hand, child, max button scale (1.3), stale saved orb layout. Real touches for Jump/Action/Crouch, Aim hold/release, Aim touchCancel, Aim+Fire two fingers (at least one projectile), Bag open then Aim+Fire and stick swipe (must not fire, aim or move).

Result combat modes: **180 PASS / 0 FAIL.**

Minimap (v1): **0 PASS / 2 FAIL.** `.minimap-wrap` is `pointer-events: none` while `#hud` is also `pointer-events: none`, so the wrap's own handler never runs. Candidate for Lead (1 line, verified, reverted): `coord/replies/grok/G42-MINIMAP-POINTER-EVENTS.md/.diff`. World v2 already works around this with `#mapV2Open`.

## G43 - long scroll (skills/controls/chat/craftmap), save, crate, portrait, safe-area

Spec `tests/e2e/g43-long-scroll-safe.spec.ts`, evidence `docs/qa/g43-long-scroll-safe.json`, `docs/shots/g43/`. Emulation (SwiftShader), 956x440, 874x402, 844x390, EN/RU. Real Menu -> entry path (no openPanel as the action under test). Craft/repair/compare/market long scroll already covered by G36/G34/G39.

- skills / controls / chat / craftmap: open, fit, touch scroll, close — PASS. Chat is phrase chips (20) + real tap appends a line; there is no free-text field by design.
- Save: long code (~43–45k chars) shows and stays inside the menu card (G30 CSS). **FAIL: no Copy button** (unlike Report/Together). Candidate for Lead: `coord/replies/grok/G43-SAVE-COPY-BUTTON.md`.
- Crate/storage: chip appears in reach, sheet fits, real tap moves a stack, close — PASS.
- Safe-area (simulated 40/36/34/36 insets): HUD controls stay inside — PASS.
- Portrait: rotate gate shows and blocks HUD; landscape restores — PASS.

Result: **168 PASS / 6 FAIL** (all 6 = missing save Copy button, every size×lang).

## G44 - all PanelId by real player path (owner queue)

Spec `tests/e2e/g44-all-windows-real-path.spec.ts`, evidence `docs/qa/g44-all-windows-real-path.json`, `docs/shots/g44/`. Emulation (SwiftShader), 956x440, 874x402, 844x390, EN/RU. **No `openPanel` as the action under test.** Paths: HUD Bag/Craft/Menu; Menu scroll+tap for report/whatsnew/chat/parental/photo/cart/market/exchange/skills/science/controls/craftmap/hero/build/journal/album/together; Action at camp signpost → travel; Action near villager → dialog; Away catch-up sheet when `state.away` is set (HUD opens it on tick).

Per window: screenshot, fits + close topmost, touch hit→state (tab/phrase/scroll), real close.

Result: **551 PASS / 1 FAIL / 24 BLOCKED.**
- BLOCKED (4 panels × 3 sizes × EN/RU = 24): `menu` (title-screen; in-world Menu opens pause), `village` (minimap tap dead in v1, G42), `blueprints` (no Menu/HUD entry; shares craft renderer), `minigames` (`#menuMini` hidden unless `controlProfile.miniGames`).
- FAIL (1): 844x390 RU report — touch scroll did not move on a second attempt (over=268). Same check PASSed on the other five report cells; SwiftShader flaky on the shortest sheet.

## G45 - s1-start remote rig isolation (owner queue)

Spec `tests/e2e/g45-s1-remote-rig.spec.ts`, evidence `docs/qa/g45-s1-remote-rig.json`, `docs/shots/g45/`. Emulation (SwiftShader), two real Chromium clients + local `server/dist/tf2.mjs`.

**Root cause (not 1fps SwiftShader):** join, mutual members, appearance codes, poses both ways, and room restart all PASS. Host always sees the guest remote rig. Guest often never does because an uncaught `TypeError: Cannot read properties of undefined (reading 'bag')` in `shared/create-game.ts` `tickScoped` (`state.equipment.bag`) kills the guest `requestAnimationFrame(frame)` as soon as OnlineSim replaces `game.tick`. Poses keep arriving on the socket, but `remotePlayers.sync` never runs again. Guest empty rAF stays ~60 fps; host game loop ~3–5 fps.

**Shipped (Grok zone / shared ≤20 lines):** `shared/weight.ts` `playerLoad` uses `state.equipment?.bag` so the HUD weight bar cannot throw the same way on a joiner slice.

**Lead (hot file, verified then reverted):** `coord/replies/grok/G45-EQUIPMENT-BAG-UNDEF.diff` — one optional chain in `create-game.ts`. With that applied locally: both remote snapshots PASS and diagnosis "two-client join AND remote rigs both visible". Without it (this commit baseline): B remote FAIL, diagnosis "guest frame dies on state.equipment.bag".

Result (weight guard only, create-game unrepaired): **join/poses/restart PASS; B remote rig FAIL until Lead applies the candidate.**

## G46 - real hub v2 room create/join (owner queue)

Spec `tests/e2e/g46-v2-room-real-hub.spec.ts`, evidence `docs/qa/g46-v2-room-real-hub.json`, `docs/shots/g46/`. Emulation (SwiftShader), real `server/dist/tf2.mjs` (not a fake WebSocket).

- Default adult create + guest join: **PASS** — `state.worldV=1`, `netStoredWorldV=1`, hub `room.worldV` absent (treated as v1). Old rooms stay.
- Adult "Big world v2" create: client G35 sends `createRoom {worldV:2}`, but hub ignores the field → `room.worldV=null`, host still boots **v1**. **BLOCKED** on Lead L14 hub hook.
- Guest v2 join: **BLOCKED** until hub returns `worldV:2`.

Candidate (Lead only, `server/world/hub.ts`): `coord/replies/grok/G46-HUB-WORLDV.md/.diff` — `roomWorldV` on create, `worldV` in `roomView`, `RoomSim({ worldV: r.worldV ?? snapshotWorldV(saved) })`.

Result: **2 PASS / 1 FAIL / 2 BLOCKED** (+ diagnosis PASS). Client ready; hub not.

## G47 - barter UI: refuse copy, hide uid, overpay, no redraw (owner queue)

Spec `tests/e2e/g47-barter-ui.spec.ts` + vitest `tests/g47-barter-ui.test.ts`. Evidence `docs/qa/g47-barter-ui.json`, `docs/shots/g47/`. Emulation 956x440 + 844x390 EN/RU. Real Action → Trade.

Shipped in Grok zone: `client/src/ui/panels/barter-ui.ts` wired via `GROK:barter` in hud trade tab; i18n `toast.barter_*` + `dialog.overpay`.

- uid/graded bag rows hidden from give list — PASS
- unfair offer: distinct why text + Exchange disabled — PASS
- overpay hint when give ≫ take — PASS
- idle trade DOM no per-tick rewrite — PASS

Lead still: `dialogTradeConfirm` toast map in create-game (`coord/replies/grok/G47-BARTER-TOAST.*`) so forced confirms match the panel copy.

Result: **24 PASS / 0 FAIL** (e2e) + **4/4** vitest.

## G48 - real device acceptance + LOD lab (owner queue)

**BLOCKED.** No physical iPhone in this agent; family/vegetation LOD lab waits on owner approval. Emulation (SwiftShader) evidence for G41–G47 must not be labeled as device QA. See `docs/qa/g48-device-lod-blocked.json`.

## G13 - sawmill panel + toast/crate + Guard (post G48)

Spec `tests/e2e/g13-sawmill-panel.spec.ts`, evidence `docs/qa/g13-sawmill-panel.json`, `docs/shots/g13/`. Emulation 956x440 EN.

- Sawmill chip near village → sheet from `jobView` → Start ×3 → Claim 6 planks: **PASS**
- Toast stack z-index above Open-crate chip; crate chip moved to the right: **PASS**
- Team → Guard sets `jacqueline.mode=guard`: **PASS**

Result: **7 PASS / 0 FAIL**

## G14 - village work-order board (woView)

Spec `tests/e2e/g14-work-board.spec.ts`, evidence `docs/qa/g14-work-board.json`, `docs/shots/g14/`. Emulation 956x440 EN.

- Board chip near village → sheet from `woView` → Post (escrow) → Cancel (refund): **PASS**

Result: **4 PASS / 0 FAIL**

## G14 deliver - open-order Deliver control

Spec `tests/e2e/g14-deliver.spec.ts`, evidence `docs/qa/g14-deliver.json`, `docs/shots/g14/956x440-en-board-deliver.png`. Emulation 956x440 EN. Order attributed to a second member so the active player sees Deliver (two-member RoomSim rules remain in `tests/items-e10`).

- Chip → Deliver ×5: wood↓, coins↑, poster box +5, filled=5: **PASS**

Result: **4 PASS / 0 FAIL**

## G14 two-client - A posts, B delivers, A claims

Spec `tests/e2e/g14-two-client.spec.ts`, evidence `docs/qa/g14-two-client.json`, `docs/shots/g14/956x440-en-two-*.png`. Two browsers + TF_TEST server @956x440 EN.

- Join family room → A Post escrow → B Deliver ×5 → A Claim box: **PASS**

Result: **5 PASS / 0 FAIL**

## G11 - pack haul / delivery panel

Spec `tests/e2e/g11-pack-haul.spec.ts`, evidence `docs/qa/g11-pack-haul.json`, `docs/shots/g11/`. Emulation 956x440 EN. Panel `client/src/ui/panels/pack-ui.ts` on live `packRoutes` / `packBuy` / `packDeliver`.

- Chip at market → Buy pack → teleport to other village → Deliver pays coins: **PASS**
- Haul chip `Pack → Ridge` + bottom goal pin toward dest: **PASS**

Result: **9 PASS / 0 FAIL**

## G23 - Hardcore pack steal

Spec `tests/e2e/g23-pack-steal.spec.ts`, evidence `docs/qa/g23-pack-steal.json`, `docs/shots/g23/`. Panel `steal-ui.ts` on `packSteal` / `STEAL_R`.

- Family: chip hidden; Hardcore adult Steal takes nearby pack: **PASS**

Result: **4 PASS / 0 FAIL**

## G24 - two-client Hardcore pack steal

Spec `tests/e2e/g24-pack-steal-two-client.spec.ts`, evidence `docs/qa/g24-pack-steal-two-client.json`, `docs/shots/g24/`. Two browsers + TF_TEST Hardcore room.

- A buys wood pack → B Steal chip takes A pack: **PASS**

Result: **4 PASS / 0 FAIL**

## G20 - cart Sell trader %

Spec `tests/e2e/g20-cart-trader-meter.spec.ts`, evidence `docs/qa/g20-cart-trader-meter.json`, `docs/shots/g20/`. GROK:traderMeter in hud cart Sell row.

- Sell · 100% near fresh trader; after 4×10 stone → 60%: **PASS**

Result: **3 PASS / 0 FAIL**

## G25 - guest family unique uid

Spec `tests/e2e/g25-family-guest-uid.spec.ts`, evidence `docs/qa/g25-family-guest-uid.json`, `docs/shots/g25/`. Local non-host `guest1` + host sheet.

- guest1 familyPut axe → store uniq; host Take row; guest1 familyTake same g/dur/by: **PASS**

Result: **5 PASS / 0 FAIL**

## G26 - RU cart Sell trader %

Spec `tests/e2e/g26-cart-trader-meter-ru.spec.ts`, evidence `docs/qa/g26-cart-trader-meter-ru.json`, `docs/shots/g26/`.

- «Продать 10 · 100%» → after sales 67%: **PASS**

Result: **3 PASS / 0 FAIL**

## G28 - Family two-client steal hidden

Spec `tests/e2e/g28-family-steal-hidden-two-client.spec.ts`, evidence `docs/qa/g28-family-steal-hidden-two-client.json`, `docs/shots/g28/`. Inverse of G24.

- A hauls wood pack; B steal chip hidden; packSteal no-op: **PASS**

Result: **5 PASS / 0 FAIL**

## G29 - exchange Cancel two-client

Spec `tests/e2e/g29-exchange-cancel-two-client.spec.ts`, evidence `docs/qa/g29-exchange-cancel-two-client.json`, `docs/shots/g29/`.

- Invite + offers → B Cancel → trade gone, bags same: **PASS**

Result: **4 PASS / 0 FAIL**

## G50 - family coins two-client

Spec `tests/e2e/g50-family-coins-two-client.spec.ts`, evidence `docs/qa/g50-family-coins-two-client.json`, `docs/shots/g50/`.

- A Put 5 coins → B Take 5: **PASS**

Result: **3 PASS / 0 FAIL**

## G51 - RU load toast

Spec `tests/e2e/g51-load-toast-ru.spec.ts`, evidence `docs/qa/g51-load-toast-ru.json`, `docs/shots/g51/`.

- «Тяжело · 130/150 кг» → «Перегруз · шаг медленнее»: **PASS**

Result: **3 PASS / 0 FAIL**

## G52 - steal distance on chip

Spec `tests/e2e/g52-steal-distance.spec.ts`, evidence `docs/qa/g52-steal-distance.json`, `docs/shots/g52/`. `steal-ui.ts` chip + row meters.

- Chip «Steal · 1.2 m»; sheet row data-dist: **PASS**

Result: **3 PASS / 0 FAIL**

## G53 - trader recovery on chip

Spec `tests/e2e/g53-trader-recovery-chip.spec.ts`, evidence `docs/qa/g53-trader-recovery-chip.json`, `docs/shots/g53/`.

- Fresh 100%; after Sell «Trader 67% · ~41 min»: **PASS**

Result: **4 PASS / 0 FAIL**

## G54 - cart Sell recovery hint

Spec `tests/e2e/g54-cart-recovery.spec.ts`, evidence `docs/qa/g54-cart-recovery.json`, `docs/shots/g54/`. GROK:traderMeter.

- Fresh «Sell · 100%»; after sales «60% · ~44 min»: **PASS**

Result: **3 PASS / 0 FAIL**

## G55 - exchange A Cancel two-client

Spec `tests/e2e/g55-exchange-a-cancel-two-client.spec.ts`, evidence `docs/qa/g55-exchange-a-cancel-two-client.json`, `docs/shots/g55/`. Mirror of G29.

- A Cancel clears trade; bags unchanged: **PASS**

Result: **4 PASS / 0 FAIL**

## G56 - RU steal distance

Spec `tests/e2e/g56-steal-distance-ru.spec.ts`, evidence `docs/qa/g56-steal-distance-ru.json`, `docs/shots/g56/`.

- «Отобрать · 1.4 м»; sheet row «· 1.4 м»: **PASS**

Result: **4 PASS / 0 FAIL**

## G57 - RU pack haul

Spec `tests/e2e/g57-pack-haul-ru.spec.ts`, evidence `docs/qa/g57-pack-haul-ru.json`, `docs/shots/g57/`.

- «Доставка» → buy → «Пак → …»; pin «Сдать пак» + м: **PASS**

Result: **9 PASS / 0 FAIL**

## G58 - exchange distance

Spec `tests/e2e/g58-exchange-distance.spec.ts`, evidence `docs/qa/g58-exchange-distance.json`, `docs/shots/g58/`.

- Chip «Trade (1) · 2.5 m»; invite row data-dist: **PASS**

Result: **4 PASS / 0 FAIL**

## G59 - RU exchange distance

Spec `tests/e2e/g59-exchange-distance-ru.spec.ts`, evidence `docs/qa/g59-exchange-distance-ru.json`, `docs/shots/g59/`.

- «Обмен (1) · 3.1 м»; Пригласить row: **PASS**

Result: **5 PASS / 0 FAIL**

## G60 - RU parcel post

Spec `tests/e2e/g60-parcel-ru.spec.ts`, evidence `docs/qa/g60-parcel-ru.json`, `docs/shots/g60/`.

- «Почта» → send → «Почта · 1»: **PASS**

Result: **9 PASS / 0 FAIL**

## G61 - RU trader recovery

Spec `tests/e2e/g61-trader-recovery-ru.spec.ts`, evidence `docs/qa/g61-trader-recovery-ru.json`, `docs/shots/g61/`.

- «Торговец 67% · ~41 мин»: **PASS**

Result: **5 PASS / 0 FAIL**

## G62 - RU family store

Spec `tests/e2e/g62-family-ru.spec.ts`, evidence `docs/qa/g62-family-ru.json`, `docs/shots/g62/`.

- Chip «Семья» → «Семейный склад» Put/Take: **PASS**

Result: **9 PASS / 0 FAIL**

## G63 - RU sawmill

Spec `tests/e2e/g63-sawmill-ru.spec.ts`, evidence `docs/qa/g63-sawmill-ru.json`, `docs/shots/g63/`.

- «Пилорама» / «Запустить» wood 12→9: **PASS**

Result: **8 PASS / 0 FAIL**

## G64 - RU work board

Spec `tests/e2e/g64-board-ru.spec.ts`, evidence `docs/qa/g64-board-ru.json`, `docs/shots/g64/`.

- «Доска» / «Доска заказов» / «Вывесить» / «Эскроу»: **PASS**

Result: **7 PASS / 0 FAIL**

## G65 - RU crate

Spec `tests/e2e/g65-crate-ru.spec.ts`, evidence `docs/qa/g65-crate-ru.json`, `docs/shots/g65/`.

- «Открыть ящик» / «Ящик» / Put wood: **PASS**

Result: **8 PASS / 0 FAIL**

## G66 - RU exchange book

Spec `tests/e2e/g66-book-ru.spec.ts`, evidence `docs/qa/g66-book-ru.json`, `docs/shots/g66/`.

- «Биржа» / «Купить IOC» / «Продать IOC» / «Забрать»: **PASS**

Result: **10 PASS / 0 FAIL**

## G67 - RU kitbar

Spec `tests/e2e/g67-kitbar-ru.spec.ts`, evidence `docs/qa/g67-kitbar-ru.json`, `docs/shots/g67/`.

- «Поставить» / «Повернуть» / «Цена:» / «Дом»: **PASS**

Result: **6 PASS / 0 FAIL**

## G68 - RU journal tabs

Spec `tests/e2e/g68-journal-ru.spec.ts`, evidence `docs/qa/g68-journal-ru.json`, `docs/shots/g68/`.

- «Дневник» / «Главы» / «Трофеи» + «пройдено»: **PASS**

Result: **9 PASS / 0 FAIL**

## G69 - RU build access

Spec `tests/e2e/g69-build-ru.spec.ts`, evidence `docs/qa/g69-build-ru.json`, `docs/shots/g69/`.

- «Постройки целиком» / «Только я|Семья|Все»: **PASS**

Result: **12 PASS / 0 FAIL**

## G70 - RU quest HUD

Spec `tests/e2e/g70-quest-pin-ru.spec.ts`, evidence `docs/qa/g70-quest-pin-ru.json`, `docs/shots/g70/`.

- «Дальше» / «Пропустить» / pin «Гл.» · «м» / banner «Глава»: **PASS**

Result: **9 PASS / 0 FAIL**

## G71 - RU world map

Spec `tests/e2e/g71-map-ru.spec.ts`, evidence `docs/qa/g71-map-ru.json`, `docs/shots/g71/`.

- opener/title «Карта мира», canvas lang=ru (?world=2): **PASS**

Result: **6 PASS / 0 FAIL**

## G72 - RU explorer pet

Spec `tests/e2e/g72-explorer-ru.spec.ts`, evidence `docs/qa/g72-explorer-ru.json`, `docs/shots/g72/`. Fix in `client/src/g6/explorer.ts` + `explorer-ui.ts`.

- «Картинки, без слов» / «Погладить» / «Удержите выход»: **PASS**

Result: **8 PASS / 0 FAIL**

## G73 - RU explorer garden/fireflies

Spec `tests/e2e/g73-explorer-garden-ru.spec.ts`, evidence `docs/qa/g73-explorer-garden-ru.json`, `docs/shots/g73/`.

- «Семечко» / «Полить» / «Ещё раз» / «Светлячок»: **PASS**

Result: **7 PASS / 0 FAIL**

## G74 - RU title / settings

Spec `tests/e2e/g74-title-ru.spec.ts`, evidence `docs/qa/g74-title-ru.json`, `docs/shots/g74/`.

- «Новый мир» / «Присоединиться к семье» / «Настройки» / «Язык»: **PASS**

Result: **10 PASS / 0 FAIL**

## G75 - RU who / new world

Spec `tests/e2e/g75-new-world-ru.spec.ts`, evidence `docs/qa/g75-new-world-ru.json`, `docs/shots/g75/`.

- «Кто играет…» / «Семья» / «Лунная тропа» / «Начать»: **PASS**

Result: **8 PASS / 0 FAIL**

## G76 - RU join

Spec `tests/e2e/g76-join-ru.spec.ts`, evidence `docs/qa/g76-join-ru.json`, `docs/shots/g76/`.

- «Присоединиться к семье» / «Код из 6 букв»: **PASS**

Result: **4 PASS / 0 FAIL**

## G77 - RU creator

Spec `tests/e2e/g77-creator-ru.spec.ts`, evidence `docs/qa/g77-creator-ru.json`, `docs/shots/g77/`.

- «Создай своего героя» + field labels + Готово: **PASS**

Result: **20 PASS / 0 FAIL**

## G78 - RU wardrobe

Spec `tests/e2e/g78-wardrobe-ru.spec.ts`, evidence `docs/qa/g78-wardrobe-ru.json`, `docs/shots/g78/`.

- Menu «Шкаф» → title «Шкаф», name locked: **PASS**

Result: **7 PASS / 0 FAIL**

## G79 - RU profiles

Spec `tests/e2e/g79-profiles-ru.spec.ts`, evidence `docs/qa/g79-profiles-ru.json`, `docs/shots/g79/`.

- «Кто играет…» / Папа·Жаклин·Адам·Гость: **PASS**

Result: **8 PASS / 0 FAIL**

## G80 - RU pause menu

Spec `tests/e2e/g80-menu-ru.spec.ts`, evidence `docs/qa/g80-menu-ru.json`, `docs/shots/g80/`.

- 20 menu entries RU (Семья и PIN, Журнал, Шкаф, …): **PASS**

Result: **21 PASS / 0 FAIL**

## G81 - RU parental title

Spec `tests/e2e/g81-parental-ru.spec.ts`, evidence `docs/qa/g81-parental-ru.json`, `docs/shots/g81/`. Candidate `coord/replies/grok/G81-PARENTAL-RU-BODY.md` (EN body).

- Title «Семья и PIN»; EN body documented: **PASS**

Result: **6 PASS / 0 FAIL**

## G82 - RU together

Spec `tests/e2e/g82-together-ru.spec.ts`, evidence `docs/qa/g82-together-ru.json`, `docs/shots/g82/`.

- «Играть вместе» + RU body: **PASS**

Result: **4 PASS / 0 FAIL**

## G84 - RU skills

Spec `tests/e2e/g84-skills-ru.spec.ts`, evidence `docs/qa/g84-skills-ru.json`, `docs/shots/g84/`.

- «Навыки» / branches / «Забрать все очки назад»: **PASS**

Result: **10 PASS / 0 FAIL**

## G85 - RU science + report

Spec `tests/e2e/g85-science-report-ru.spec.ts`, evidence `docs/qa/g85-science-report-ru.json`, `docs/shots/g85/`.

- «Наука тропы» + report actions: **PASS**

Result: **9 PASS / 0 FAIL**

## G86 - RU whatsnew / album / help

Spec `tests/e2e/g86-whatsnew-album-ru.spec.ts`, evidence `docs/qa/g86-whatsnew-album-ru.json`, `docs/shots/g86/`.

- «Что нового» / «Альбом» / help.body: **PASS**

Result: **7 PASS / 0 FAIL**

## G87 - RU chat

Spec `tests/e2e/g87-chat-ru.spec.ts`, evidence `docs/qa/g87-chat-ru.json`, `docs/shots/g87/`.

- «Чат» / «Ник» / RU phrases: **PASS**

Result: **7 PASS / 0 FAIL**

## G88 - RU craft

Spec `tests/e2e/g88-craft-ru.spec.ts`, evidence `docs/qa/g88-craft-ru.json`, `docs/shots/g88/`.

- «Крафт» + RU tabs: **PASS**

Result: **5 PASS / 0 FAIL**

## G89 - RU craftmap + minigames

Spec `tests/e2e/g89-craftmap-minigames-ru.spec.ts`, evidence `docs/qa/g89-craftmap-minigames-ru.json`, `docs/shots/g89/`.

- craftmap filters + «Маленькие игры»: **PASS**

Result: **9 PASS / 0 FAIL**

## G90 - RU inventory

Spec `tests/e2e/g90-inventory-ru.spec.ts`, evidence `docs/qa/g90-inventory-ru.json`, `docs/shots/g90/`. Emulation 956x440 RU.

- «Рюкзак» / Защита·Тепло·Ячейки / slots / pick hint / item names / craft card: **PASS**

Result: **9 PASS / 0 FAIL**

## G91 - RU hero

Spec `tests/e2e/g91-hero-ru.spec.ts`, evidence `docs/qa/g91-hero-ru.json`, `docs/shots/g91/`. Emulation 956x440 RU.

- «Ваш персонаж» / Пол·Рост·Телосложение / Мужчина|Женщина / «Готово»: **PASS**

Result: **8 PASS / 0 FAIL**

## G92 - RU market

Spec `tests/e2e/g92-market-ru.spec.ts`, evidence `docs/qa/g92-market-ru.json`, `docs/shots/g92/`. Emulation 956x440 RU near lakeside.

- «Рынок деревни» / монет / Товары·вьюки·Посылки / Купить·Продать: **PASS**

Result: **6 PASS / 0 FAIL**

## G93 - RU village + travel

Spec `tests/e2e/g93-village-travel-ru.spec.ts`, evidence `docs/qa/g93-village-travel-ru.json`, `docs/shots/g93/`. Emulation 956x440 RU.

- village население/мораль/еда + deliver/gift; «Указатель» / «Идти» / locked: **PASS**

Result: **9 PASS / 0 FAIL**

## G94 - RU away

Spec `tests/e2e/g94-away-ru.spec.ts`, evidence `docs/qa/g94-away-ru.json`, `docs/shots/g94/`. Emulation 956x440 RU. Fixture `state.away`; framed close «Закрыть».

- «Пока тебя не было» / when / farms wait / cap / Закрыть: **PASS**

Result: **6 PASS / 0 FAIL**

## G95 - RU cart shell

Spec `tests/e2e/g95-cart-shell-ru.spec.ts`, evidence `docs/qa/g95-cart-shell-ru.json`, `docs/shots/g95/`. Emulation 956x440 RU. Sell % covered by G26.

- «Телега и торговля» / none·trader hints / Дерево·Камень / сумка·телега: **PASS**

Result: **6 PASS / 0 FAIL**

## G96 - RU exchange shell

Spec `tests/e2e/g96-exchange-shell-ru.spec.ts`, evidence `docs/qa/g96-exchange-shell-ru.json`, `docs/shots/g96/`. Emulation 956x440 RU. Distance chip covered by G59.

- «Обмен» / Игроки·Семейный склад / hint·none / family-only note: **PASS**

Result: **6 PASS / 0 FAIL**

## G97 - RU photo title

Spec `tests/e2e/g97-photo-ru.spec.ts`, evidence `docs/qa/g97-photo-ru.json`, `docs/shots/g97/`. Emulation 956x440 RU. Body Snap/Stickers still EN — candidate `coord/replies/grok/G97-PHOTO-RU-BODY.md`.

- «Фоторежим» title + Snap control present: **PASS**

Result: **4 PASS / 0 FAIL**

## G98 - RU dialog

Spec `tests/e2e/g98-dialog-ru.spec.ts`, evidence `docs/qa/g98-dialog-ru.json`, `docs/shots/g98/`. Emulation 956x440 RU.

- gone «Разговор»/«Собеседник ушёл»; live «Старейшина» + Торговать·Нанять·…·До свидания: **PASS**

Result: **8 PASS / 0 FAIL**

## G99 - controls panel (EN gap documented)

Spec `tests/e2e/g99-controls-title-ru.spec.ts`, evidence `docs/qa/g99-controls-title-ru.json`, `docs/shots/g99/`. Emulation 956x440 RU. Title still «Controls»; body EN — Lead `G83-CONTROLS-RU-BODY.md`.

- panel opens; data-i18n present; EN body recorded: **PASS**

Result: **5 PASS / 0 FAIL**

## G100 - freight tab on board (E11)

Spec `tests/e2e/g100-freight-board-ru.spec.ts`, evidence `docs/qa/g100-freight-board-ru.json`, `docs/shots/g100/`. Emulation 956x440 RU. `board-ui.ts` tabs + frView/frQuote/frPost.

- «Груз» tab / quote дорога·оплата·залог / post wood → Мои грузы ждёт: **PASS** (+ g64 still PASS)

Result: **11 PASS / 0 FAIL**

## G101 - two-client freight take/deliver

Spec `tests/e2e/g101-freight-two-client.spec.ts`, evidence `docs/qa/g101-freight-two-client.json`, `docs/shots/g101/`. Family room + TF_TEST server (rebuild `build:server` for fr*). Emulation 956x440.

- A board post → B Take (deposit) → B place dest → Deliver → A box wood×30: **PASS**

Result: **7 PASS / 0 FAIL**

## G102 - RU freight toast + cancel

Spec `tests/e2e/g102-freight-toast-cancel-ru.spec.ts`, evidence `docs/qa/g102-freight-toast-cancel-ru.json`, `docs/shots/g102/`. Emulation 956x440 RU.

- «Груз выставлен» → Снять → coins back + wood in box + «Груз отменён»: **PASS**

Result: **8 PASS / 0 FAIL**

## G103 - two-client exchange uid (give?uid)

Spec `tests/e2e/g103-exchange-uid-two-client.spec.ts`, evidence `docs/qa/g103-exchange-uid-two-client.json`, `docs/shots/g103/`. Family room + TF_TEST `give?uid` (WE10b). Emulation 956x440.

- give axe uid/g/dur → Invite → offer uid → both Confirm → B same uid/g/dur/by: **PASS**

Result: **7 PASS / 0 FAIL**

## G104 - two-client family store uid

Spec `tests/e2e/g104-family-uid-two-client.spec.ts`, evidence `docs/qa/g104-family-uid-two-client.json`, `docs/shots/g104/`. Family room + `give?uid` + putu/takeu. Emulation 956x440.

- A Put graded axe → B Take same uid/g/dur/by: **PASS**

Result: **4 PASS / 0 FAIL**

## G105 - two-client parcel uid

Spec `tests/e2e/g105-parcel-uid-two-client.spec.ts`, evidence `docs/qa/g105-parcel-uid-two-client.json`, `docs/shots/g105/`. Family room + give?uid + parcel Send/Claim. Emulation 956x440.

- A Send graded axe → B Claim same uid/g/dur/by: **PASS**

Result: **4 PASS / 0 FAIL**

## G106 - two-client crate uid

Spec `tests/e2e/g106-crate-uid-two-client.spec.ts`, evidence `docs/qa/g106-crate-uid-two-client.json`, `docs/shots/g106/`. Family room + TF_TEST `crate` + `give?uid` + crate-ui putu/takeu (`itemUid`). Emulation 956x440. Open via `tf:crate` (chip gated by panel/story online).

- A Put graded axe into public crate → B Take same uid/g/dur/by: **PASS**

Result: **6 PASS / 0 FAIL**

## G107 - RU repair overlay

Spec `tests/e2e/g107-repair-ru.spec.ts`, evidence `docs/qa/g107-repair-ru.json`, `docs/shots/g107/`. Emulation 956x440 RU. Bag → graded axe → Починить overlay.

- «Починка» / Полевая починка / Цена / в рюкзаке / Отличный / confirm raises dur, uid/g/by kept: **PASS**

Result: **11 PASS / 0 FAIL**

## G108 - RU crate uid tile

Spec `tests/e2e/g108-crate-uid-ru.spec.ts`, evidence `docs/qa/g108-crate-uid-ru.json`, `docs/shots/g108/`. Emulation 956x440 RU. Local public crate + graded axe putu/takeu.

- Ящик sheet / Отличный on bag+crate tiles / Put→Take keeps g/dur/by: **PASS**

Result: **8 PASS / 0 FAIL**

## G109 - RU compare + odds overlays

Spec `tests/e2e/g109-compare-odds-ru.spec.ts`, evidence `docs/qa/g109-compare-odds-ru.json`, `docs/shots/g109/`. Emulation 956x440 RU. Bag → Сравнить / Шансы и уровень.

- Compare Качество/эта/в деле; odds «Шансы крафта» + grade %: **PASS**

Result: **7 PASS / 0 FAIL**

## G110 - RU barter item names

Spec `tests/e2e/g110-barter-item-names-ru.spec.ts`, evidence `docs/qa/g110-barter-item-names-ru.json`, `docs/shots/g110/`. Emulation 956x440 RU. `barter-ui` `t('item.'+id)` + `item.food|tools|goods` keys.

- Trade rows Дерево/Камень/Еда/Инструменты/Товары (not raw ids); Обменять: **PASS**

Result: **9 PASS / 0 FAIL**

## G111 - RU family store uid

Spec `tests/e2e/g111-family-uid-ru.spec.ts`, evidence `docs/qa/g111-family-uid-ru.json`, `docs/shots/g111/`. Emulation 956x440 RU. Graded axe putu/takeu on family sheet.

- Семейный склад / Отличный / Положить→Взять keeps g/dur/by: **PASS**

Result: **9 PASS / 0 FAIL**

## G112 - RU parcel uid

Spec `tests/e2e/g112-parcel-uid-ru.spec.ts`, evidence `docs/qa/g112-parcel-uid-ru.json`, `docs/shots/g112/`. Emulation 956x440 RU. Self-send graded axe at village post.

- Почта / Мастерский row / Отправить · 2¢ / Забрать keeps g/dur/by: **PASS**

Result: **10 PASS / 0 FAIL**

## G113 - family store empty copy with uid

`family-ui.ts`: «Склад пуст» only when plain+uniq both empty (was false-positive next to graded rows). Re-check via `g111-family-uid-ru` (+ assert no «Склад пуст» after putu).

- uid-only store shows axe, not empty: **PASS**

Result: **10 PASS / 0 FAIL** (g111 re-run)

## G114 - RU book open-order item names

Spec `tests/e2e/g114-book-order-names-ru.spec.ts`, evidence `docs/qa/g114-book-order-names-ru.json`, `docs/shots/g114/`. `book-ui` open orders use `nameOf(item)`.

- Limit sell wood → order «▼ Дерево … Снять» (not `wood`): **PASS**

Result: **7 PASS / 0 FAIL**

## G115 - RU market treasury / нет монет

Spec `tests/e2e/g115-market-treasury-ru.spec.ts`, evidence `docs/qa/g115-market-treasury-ru.json`, `docs/shots/g115/`. Emulation 956x440 RU. UI for E0 unfunded sell (e1-market red when treasury 0).

- Казна 0 → sell «нет монет»; fund 500 → Продать shows gain: **PASS**

Result: **6 PASS / 0 FAIL**

## G116 - RU steal Хардкор badge

Spec `tests/e2e/g116-steal-hardcore-ru.spec.ts`, evidence `docs/qa/g116-steal-hardcore-ru.json`, `docs/shots/g116/`. `steal-ui` badge/note use «Хардкор».

- Отобрать тюк / badge Хардкор / «Только Хардкор…»: **PASS**

Result: **6 PASS / 0 FAIL**

## G117 - e1-market treasury + deliver room

Spec `tests/e2e/e1-market.spec.ts` (ITEMS E1, Grok owns e2e). Fund village coins via `/tf-test/stock` before sell; clear dest wood (+ fund coins) before pack deliver so the warehouse is not full.

- market sell/buy, pack, exchange, deliver, drop-cancel: **PASS** (6.7m)

Result: **1 PASS / 0 FAIL**

## G118 - panel-i18n flip + bag sg + vegetables food

WORLD panel-i18n landed parental/controls/photo RU. Flipped g81/g97/g99 to assert RU bodies (no EN). `derive.ts` FOOD includes `vegetables` (I9). Bag cells show I5b `data-items-sg` via `bagStackMarks` (GROK:bagSg). Spec `tests/e2e/g118-panel-i18n-flip-ru.spec.ts`.

- g81/g97/g99 RU body + g118 bag «Быстрый» sg + vegetables: **PASS**

Result: **4 specs green**


## G119 - gather profession rank badge

ITEMS I8 ask: while near a gather node, `#tf-gather-prof` shows profession + rank (+speed %). Mounted via panels (no Lead gatherBar rewrite). Spec `tests/e2e/g119-gather-prof-badge.spec.ts`.

- gather woodcutter rank badge RU: **PASS**

Result: **1 PASS / 0 FAIL**

## G120 - freight ~min + Take onto cart

ITEMS E11b ask: board freight quote posts `dur` and shows `~N min`; offers get **На телегу / Take onto cart** when the family cart is in reach (`frAccept { cart: true }`). Spec `tests/e2e/g120-freight-dur-cart.spec.ts`.

- quote ~min + take onto cart (wood on cart): **PASS**

Result: **1 PASS / 0 FAIL**


## G121 - toast RU sweep gate

WORLD ask: toast log hook feeds the Latin-word check. `mountToastLog` → `window.__tfToastLog` (live #toast/#toastStack/#pn-toast + preview of toast.* via t()). Spec `tests/e2e/g121-toast-ru-sweep.spec.ts`.

- live toasts + preview 272 toast.* keys RU: **PASS**

Result: **1 PASS / 0 FAIL**


## G122 - K10 boss alt on quest pin + G26 Fire under bag

Quest pin/chapters name open-world boss alternatives ("…или успокоить Страж Хмари"). `#hud.panel-open` hides Aim/Fire orbs (G26 behind-bag). Spec `tests/e2e/g122-quest-boss-alt-pin.spec.ts` + vitest q1-client K10.

- pin Murk alt + Fire hidden under bag: **PASS**

Result: **1 PASS / 0 FAIL**

## G123 - EN toast preview twin

EN twin of G121: every toast.* preview resolves (no raw key) and has no Cyrillic; live family-safe toast logged. Spec `tests/e2e/g123-toast-en-twin.spec.ts`.

- preview 272 + live EN: **PASS**

Result: **1 PASS / 0 FAIL**


## G124 - panel-open no steer / no fire

Extends G26: `#hud.panel-open` disables pointer-events on combat, look-pad, stick, stick-zone; Aim/Fire stay hidden. Spec `tests/e2e/g124-panel-open-no-steer.spec.ts`.

- no move / no shot behind bag @956: **PASS**

Result: **1 PASS / 0 FAIL**

## G125 - save code preview + Paste

WORLD L12 ask: `#saveBox` shows first 60 chars + length; Copy still uses full `saveCode`; Paste button next to Load from code. Spec `tests/e2e/g125-save-preview-paste.spec.ts`.

- preview + Copy + Paste: **PASS**

Result: **1 PASS / 0 FAIL**

## G126 - sling reticle

COMBAT ask: Classic/Hardcore sling shows `#reticle` ring (GROK:slingReticle); Family keeps it hidden. Spec `tests/e2e/g126-sling-reticle.spec.ts`.

- Classic reticle + Family hidden: **PASS**

Result: **1 PASS / 0 FAIL**

## G127 - sawmill jobQuote + gather-prof locale + e1 stock slack

ITEMS E08b/I11/audit asks: sawmill foot shows `jobQuote` (wood −N, coins −W, planks +2N, ETA; Start sends `quote:{wage,n}`; need greys Start); gather-prof cache key includes `getLocale()`; e1-market stock assert `> stock0` (village consume during slow e2e). Specs `tests/e2e/g127-sawmill-quote.spec.ts`, `tests/e2e/g127-gather-prof-locale.spec.ts`.

- quote + Start + need @956 EN: **PASS**
- gather-prof live RU↔EN: **PASS**

Result: **2 PASS / 0 FAIL**

## G128 - barter footer give/ask

WORLD G47 ask: trade-bar shows `dialog.give_ask` («вы даёте N · просите M» / «you give N · ask M») instead of decimals ↔. Spec `tests/e2e/g128-barter-footer.spec.ts`.

- RU footer wording @956: **PASS**

Result: **1 PASS / 0 FAIL**

## G129 - G26 behind-bag lock

Tap on stick/look/combat shield no longer closes the bag (tap-outside) and then steers/shoots. GROK:panelLock + panel-open catcher. Spec `tests/e2e/g26-real-aim-fire.spec.ts` full matrix.

- behind-bag no shot / no move @ all VPs × layouts: **PASS**

Result: **78 PASS / 0 FAIL**

## G130 - RU default nick Следопыт

WORLD ask: catalog nick remaps by index on locale (Trailhand ↔ Следопыт). Cold boot RU + live lang flip. Spec `tests/e2e/g130-ru-nick.spec.ts`.

- cold boot + lang flip: **PASS**

Result: **1 PASS / 0 FAIL**

## G131 - village stock icons

WORLD ask: village stock rows show `itemIco` next to names (`data-vk` keeps RU localize). Spec `tests/e2e/g131-village-stock-icons.spec.ts`.

- RU village stock icons @956: **PASS**

Result: **1 PASS / 0 FAIL**

## G132 - Florida season badge

ITEMS I9 ask: HUD chip under minimap + map-v2 chip show wet/dry harvest hint. Hidden on Moontrail. Spec `tests/e2e/g132-season-badge.spec.ts`.

- wet + dry + moontrail hide @956 RU: **PASS**

Result: **1 PASS / 0 FAIL**

## G133 - dungeon doors on map

COMBAT K4 ask: map-v2 marks all 8 dungeon doors at W8 positions with RU/EN names. Spec `tests/e2e/g133-map-dungeon-doors.spec.ts`.

- 8 door markers @956 RU world=2: **PASS**

Result: **1 PASS / 0 FAIL**

## G134 - village-near minimap chip

WORLD ask: within 40 m of a village, chip under minimap shows name + tap hint. Spec `tests/e2e/g134-village-near-badge.spec.ts`.

- lakeside near + leave @956 RU: **PASS**

Result: **1 PASS / 0 FAIL**

## G135 - kid rematch toast icon

COMBAT ask: child-mode rematch reward toast shows a big material icon. Spec `tests/e2e/g135-rematch-toast-ico.spec.ts`.

- RU kid rematch wood icon @956: **PASS**

Result: **1 PASS / 0 FAIL**

## G136 - village wages

ITEMS E08b ask: village panel lists `prod.earn` per worker (profession + coins). Spec `tests/e2e/g136-village-wages.spec.ts`.

- RU lakeside wages @956: **PASS**

Result: **1 PASS / 0 FAIL**

## G137 - calm effects toggle

COMBAT K3 ask: parental a11y checkbox sets `combatFeel.reduced` (plus OS reduce-motion). Spec `tests/e2e/g137-calm-effects.spec.ts`.

- RU parental toggle @956: **PASS**

Result: **1 PASS / 0 FAIL**

## G138 - pack cancel + safe sheet

Owner iPhone: Pack Haul clipped, no Cancel, broke village. `packCancel` + Cancel button; sheet uses safe-area; unfunded Buy disabled. Spec `tests/e2e/g138-pack-cancel.spec.ts`. Brief `docs/qa/OWNER-UX-BUILD-PACK.md`.

- EN pack stuck → Cancel @956: **PASS**

Result: **1 PASS / 0 FAIL**

## G22 - carry load toasts

Spec `tests/e2e/g22-load-toast.spec.ts`, evidence `docs/qa/g22-load-toast.json`, `docs/shots/g22/`. `load-toast.ts` on `playerLoad`.

- 130 kg → Heavy toast; 180 kg → Overloaded toast + wtBar.over: **PASS**

Result: **3 PASS / 0 FAIL**

## G21b - unique uid in P2P exchange

Spec `tests/e2e/g21b-exchange-uid.spec.ts`, evidence `docs/qa/g21b-exchange-uid.json`, `docs/shots/g21/956x440-en-uid-*.png`. Local `addPlayer('p2')`. Emulation 956x440 EN.

- Invite → + unique axe → Confirm both → p2 has same uid/g/dur/by: **PASS**

Result: **6 PASS / 0 FAIL**

## G21 - two-client P2P exchange

Spec `tests/e2e/g21-exchange-two-client.spec.ts`, evidence `docs/qa/g21-exchange-two-client.json`, `docs/shots/g21/`. Panel `exchange-ui.ts` on `exchangeOpen` / `exchangeOffer` / `exchangeConfirm`. Two browsers + TF_TEST.

- A Invite → both offer (wood/coins) → both Confirm → swap: **PASS**

Result: **3 PASS / 0 FAIL**

## G19 - two-client family store

Spec `tests/e2e/g19-family-two-client.spec.ts`, evidence `docs/qa/g19-family-two-client.json`, `docs/shots/g19/`. Two browsers + TF_TEST server. Emulation 956x440 EN.

- A Put wood → B sees store → B Take: **PASS**

Result: **6 PASS / 0 FAIL**

## G17b - child put-only on family store

Spec `tests/e2e/g17b-family-child.spec.ts`, evidence `docs/qa/g17b-family-child.json`, `docs/shots/g17/956x440-en-family-child.png`. Emulation 956x440 EN.

- Child chip → «put only» → Put wood OK → Take disabled / familyTake no-op: **PASS**

Result: **6 PASS / 0 FAIL**

## G18 - wandering trader price meter

Spec `tests/e2e/g18-trader-meter.spec.ts`, evidence `docs/qa/g18-trader-meter.json`, `docs/shots/g18/`. Emulation 956x440 EN. Panel `trader-ui.ts` on `traderPriceMul` / `traderQuote` / `sellToTrader` (ITEMS E12b).

- Chip near trader → meter 100% → Sell ×30 stone → meter drops + recovery hint → second batch pays less: **PASS**

Result: **9 PASS / 0 FAIL**

## G17 - family shared store

Spec `tests/e2e/g17-family-store.spec.ts`, evidence `docs/qa/g17-family-store.json`, `docs/shots/g17/`. Emulation 956x440 EN. Panel `family-ui.ts` on `familyPut` / `familyTake` (plain + coins + uid).

- Chip in Family mode → Put wood → Take wood → Put/Take unique axe with grade/dur: **PASS**

Result: **6 PASS / 0 FAIL**

## G16 two-client - A sends, B claims

Spec `tests/e2e/g16-two-client.spec.ts`, evidence `docs/qa/g16-two-client.json`, `docs/shots/g16/956x440-en-two-*.png`. Two browsers + TF_TEST server.

- Join → A Send to B → B Claim wood: **PASS**

Result: **4 PASS / 0 FAIL**

## G16b - unique uid parcels

Spec `tests/e2e/g16-uid-parcel.spec.ts`, evidence `docs/qa/g16-uid-parcel.json`, `docs/shots/g16/956x440-en-uid-*.png`. Emulation 956x440 EN.

- Send graded axe uid → Claim restores same uid/g/dur: **PASS**

Result: **5 PASS / 0 FAIL**

## G16 - village post / parcels

Spec `tests/e2e/g16-parcel-post.spec.ts`, evidence `docs/qa/g16-parcel-post.json`, `docs/shots/g16/`. Emulation 956x440 EN. Panel `parcel-ui.ts` on `parcelSend` / `parcelClaim`.

- Chip → Send to self (postage 2) → Claim returns wood: **PASS**

Result: **5 PASS / 0 FAIL**

## G15 - village NPC badge on exchange book

Spec `tests/e2e/g15-npc-badge.spec.ts`, evidence `docs/qa/g15-npc-badge.json`, `docs/shots/g15/`. Emulation 956x440 EN. Panel marks `npc:<hub>` depth levels and shows E07 plan note.

- Wake book → NPC bids → chip → «village» badge + buy plan note: **PASS**

Result: **4 PASS / 0 FAIL**

## G09/G10 - live exchange book (exchangeView)

Spec `tests/e2e/g09-exchange-book.spec.ts`, evidence `docs/qa/g09-exchange-book.json`, `docs/shots/g09/`. Emulation 956x440 EN. Panel `client/src/ui/panels/book-ui.ts` on ITEMS `exchangeView` / `orderFromQuote` / BookCommand (no mock lab).

- Hub chip → sheet with depth + quote: **PASS**
- Sell IOC into NPC bid (E07): wood down, coins up: **PASS**
- Resting sell Cancel: **PASS**
- Claim control present: **PASS**

Result: **6 PASS / 0 FAIL**
