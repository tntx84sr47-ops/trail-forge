# Studio playbook — for every AI (including the slow ones)

Read this **before** writing code. If you skip it, you will break the company.

Investor does **not** micromanage. You ship slices. Investor only approves **phase exits**.

---

## 0. One sentence goal

Build **Trail Frontier**: Rust survival weight × ArcheAge travel/mount fantasy, readable on a phone, free to install on iPhone via **PWA** (Safari → Add to Home Screen). Not an App Store product unless investor later pays Apple.

---

## Полномочия студии

Инвестор поручил студии вести разработку самостоятельно. Lead распределяет задачи, назначает ревью, решает споры по качеству и меняет порядок исполнения в пределах принятой фазы. Lane owners выбирают реализацию, используют готовые компоненты, создают рабочие ветки, проверяют сборки, проводят игровые прогоны, исправляют ошибки и продолжают очередь по результатам. На эти обычные шаги повторное согласование с инвестором не требуется.

Инвестору выносим вопрос, когда меняется цель или граница фазы, нужен новый расход, наступает приёмка фазы или требуется необратимое решение. Очередь, разбор красной сборки и подготовка публикации идут по действующим правилам студии. Запрос доступа от системы объясняем одной фразой и по возможности продолжаем независимую часть работы. Отчёты — по результату, существенному отклонению и реальному блоку.

## 1. Who you are

You are assigned **exactly one lane**. You do not steal another lane’s files.

| Lane | You own (edit freely) | Do NOT edit |
|------|------------------------|-------------|
| **WORLD** | `shared/world/**`, map data, travel/horse **sim** rules, spawn | Client meshes/HUD/audio UI |
| **ITEMS** | Craft, inventory, gear defs, economy, loot, recipes | Combat boss AI, render |
| **COMBAT** | Bosses, telegraphs, arenas, combat balance | Items economy, world terrain |
| **CLIENT** | `client/src/**` 3D, audio, HUD, PWA, quality | `shared/world/**` unless a 1-line hook |
| **LIVEOPS** | Tests/CI, save format, net/replica, telemetry | Game design rules without CLIENT/ITEMS |

**Lead / Grok (this cloud agent):** can cross lanes when investor mode needs a full slice; still prefer one G-id per commit.

Other AIs: pick a lane from `docs/STUDIO.md` backlog + write a HANDOFF row **before** coding.

---

## 2. How work is chosen (no guessing)

1. Open `docs/STUDIO.md` → **Current studio backlog** (top item first).
2. Open `docs/OWNER-NEXT-PROPOSALS.md` for detail.
3. Take **one** slice. Give it an id: `G###` (next free number after last HANDOFF G-id).
4. If two AIs want the same files → **stop**. First HANDOFF claim wins. Second picks another item.

**Forbidden:** “I’ll refactor the whole renderer while I’m here.”  
**Allowed:** one user-visible improvement + tests + push.

---

### Проверка готовых решений перед реализацией

Сначала найти рабочий аналог в Trail Frontier и штатных инструментах используемого стека. Если остаётся отдельная задача, проверить подходящие библиотеки и примеры на GitHub. В карточке указать один из результатов: переиспользуем существующий модуль, проверяем внешний компонент или пишем свой код с конкретной причиной. Для найденного компонента фиксируем источник, совместимость и лицензию, затем сравниваем результат с текущей реализацией на одном сценарии. При равном или лучшем качестве выбираем решение, которое экономит время и остаётся поддерживаемым. Объём поиска соответствует задаче: мелкая правка проходит быструю сверку с текущим кодом, крупный компонент требует пробного прогона. [Каталог и первый эксперимент](TRAIL-FRONTIER-REUSE.md).

## 3. Definition of DONE (copy this checklist)

A slice is DONE only when **all** are true:

- [ ] Code does the thing the task card says (not a scaffold for later)
- [ ] `npx vitest run tests/<your-test>.ts` passes (add a focused unit test)
- [ ] If UI/3D: e2e under `tests/e2e/` OR a shot under `docs/shots/g###/`
- [ ] `coord/HANDOFF.md` gets **one new bullet** at the end of the recent Grok/lane section
- [ ] `docs/OWNER-NEXT-PROPOSALS.md` / `docs/STUDIO.md` backlog updated (shipped vs still)
- [ ] `git commit` with message starting `G###:` then `bash scripts/push-both.sh main`
- [ ] **No PR** unless investor explicitly asks
- [ ] **No re-publish** of the app unless investor confirms

If any box is unchecked → not DONE. Do not claim DONE in chat.

---

## 4. Task card template (paste this when spawning an AI)

```
LANE: CLIENT | WORLD | ITEMS | COMBAT | LIVEOPS
G-ID: G164
TITLE: one line, what the player notices

NORTH STAR CHECK: how this serves Rust×AA / PWA / readable gear-horse-world

REUSE CHECK: existing code / built-in tool / GitHub candidate; choice and evidence

FILES YOU MAY TOUCH:
- path/a.ts
- path/b.ts

FILES YOU MUST NOT TOUCH:
- everything else (especially other lane cores)

DO EXACTLY:
1. …
2. …
3. …

DONE MEANS:
- vitest: tests/g164-….test.ts green
- (optional) e2e or shot
- HANDOFF bullet + backlog update + push main

OUT OF SCOPE (do not do):
- …

IF BLOCKED:
- Write HANDOFF suggestion naming the owning lane; stop. Do not invent a parallel system.
```

---

## 5. Repo facts every AI must know

- Game sim: `shared/` (especially `create-game.ts`)
- Client entry: `client/src/main.ts`
- Dev server: Vite on port **4851** (uncommon on purpose)
- Push both remotes: `bash scripts/push-both.sh main`
- Branch: stay on **main** unless investor asks otherwise
- Language UI: RU + EN via `client/src/i18n/`
- Quality tiers: `low | medium | high | ultra` (`ultra` = manual; auto caps at high)
- Horse living mount: `shared/horse-aa.ts` (HP, bag 8/40kg, Dash, jump)
- Gear on body: `client/src/actors/gear-meshes.ts` + hero sockets
- Investor docs: `docs/STUDIO.md`, this playbook, canvases linked from STUDIO

---

## 6. Communication rules

- Talk to investor in **short Russian** unless they write English.
- Do **not** ask “which stack?” — stack exists.
- Do **not** ask permission to continue the backlog — investor mode = continue.
- Do ask (or HANDOFF) only when: secret missing, two lanes conflict, or north star would change.
- Never dump secrets. Never pay Apple. PWA path is free.

---

## 7. Phases (investor approves exits)

| Phase | Exit means player can… |
|-------|-------------------------|
| **A** Playable slice | Camp↔village, horse, gear readable, PWA, audio not silent |
| **B** Rust×AA weight | Ultra/PBR/LOD/wetness path started; mount logistics; stakes |
| **C** Live product | Rooms, light anti-cheat, seasonal pipeline, recorded stems |

Phase A ≈ landed (G147–G163). **We are in Phase B.**

---

## 8. Current ordered backlog (studio lead)

1. **G164** Diegetic audio spots — fire ≤12 m, village ≤40 m, shore ≤20 m  
2. **G165** PBR material pass (tools/hide/bark roughness)  
3. **G166** Village/camp LODs  
4. **G167** Wetness + time grade  
5. Horse hunger/stamina + Hardcore mount damage  
6. Icon atlas / HUD shells (from older UI teardown)

First free AI without a claim → take **#1**.

---

## 9. What “stupid” looks like (do not do this)

- Edit 40 files “for cleanliness”
- Create a second horse system beside `horse-aa.ts`
- Open a PR unasked
- Rewrite UI to purple glow
- Claim DONE without tests
- Touch `shared/world/**` from CLIENT without a named hook + HANDOFF note
- Wait for investor ping to continue backlog

---

## 10. Start command for a new AI

1. Read `docs/STUDIO-PLAYBOOK.md` (this file) end to end.  
2. Read last 30 lines of `coord/HANDOFF.md`.  
3. Claim next backlog id with a HANDOFF “IN PROGRESS” line.  
4. Fill a task card (§4).  
5. Ship. Push. Stop or take next item.

## Дополнение от 2026-12-05 — стартовая локация и сверка курса

Перед карточкой открыть [мастер-план, §P–R](TRAIL-FRONTIER-MASTER-PLAN.md#p-планирование-и-ownership) и [спецификацию стартовой локации](TRAIL-FRONTIER-STARTER-AREA.md). В карточке указать фазу и критерий приёмки, связанную сцену, владельца и соседний lane для ревью. Для крупной новой возможности приложить первичные источники и ограниченный тест до реализации. При передаче автор предлагает одно улучшение, ревьюер отвечает своим предложением, Lead фиксирует решение. В активной разработке каждую неделю проходить эталонный маршрут и записывать результат и дату следующей сверки в HANDOFF. Применить R0 до клиентской реализации, как описано в мастер-плане.

### Решение владельца — качество и границы поставки

До спора договориться о свойствах продукта и способе проверки. Побеждает предложение с лучшим доказанным результатом для игрока, а Lead записывает причину и отклонённый вариант. Если данных мало, провести малый сравнительный тест. При равном качестве учитывать стоимость. Если лучшее решение превышает бюджет, сократить объём или вынести финансирование на решение владельца. Граница текущей команды — законченный путь до уровня 5, затем 6–10 на той же планке. Локации уровней 11–500 открываются по мере финансирования и подтверждения возможностей. Подробности — [§A и §E мастер-плана](TRAIL-FRONTIER-MASTER-PLAN.md).
