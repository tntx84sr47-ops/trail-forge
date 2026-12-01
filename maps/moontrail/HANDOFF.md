# Handoff — Moontrail + Trailstead + Trail Science

Пакет для сшивки с основной игрой Wild Trail / другим билдом.  
**Не переписывать игру с нуля** — вмержить модули и хуки.

---

## Что уже есть в этом репо

| Слой | Статус | Где |
|---|---|---|
| Карта Moontrail Preserve | готово | `MAPS` moontrail, `height.js`, `life.js`, ground JPG |
| Trailstead (усадьба Rust-like) | готово | claim / gather / craft / stash / 3D camp |
| Trail Science | готово | tech tree, WB I–III, research, BP, discoveries, craft queue, soft/hard wipe |
| Тесты | готово | `npm test` (moontrail + homestead + science) |
| Дизайн | `SCIENCE_CRAFT.md`, `HOMESTEAD.md`, `DESIGN.md`, `UX.md` |

Игрок: меню → **Усадьба** → вкладки Усадьба / Наука / Чертежи / Открытия.

---

## Файлы-источники (канон для merge)

```
maps/moontrail/
  science.js          ← TrailScience API (встраивать / бандлить)
  homestead.js        ← Trailstead API (может отставать от index — сверять)
  height.js           ← MoontrailHeight
  life.js             ← landmarks / ambient
  tech-tree.v1.json   ← данные дерева (дублируются в science.js TREE)
  SCIENCE_CRAFT.md    ← полный дизайн
  HANDOFF.md          ← этот файл
  INTEGRATION.md      ← карта
scripts/
  apply-science.py / apply-science-finish.py / apply-homestead.py
  test-science.mjs / test-homestead.mjs / test-moontrail.mjs
```

В **этом** проекте логика **инлайнится в `index.html`** (монолит Three.js).  
Для вашей игры предпочтительно: подключить `science.js` + `homestead.js` как `<script>` **после** `save` / `persist`, либо скопировать IIFE.

---

## Минимальные хуки в ваш runtime

```js
// 1) После успешного отлова
Trailstead.onCaptureSuccess(animalType);
TrailScience.onCapture(animalType, zoneIdOrName);

// 2) После gather / KeyG
TrailScience.onGather();

// 3) Смена зоны на Moontrail
TrailScience.onZone(zoneId); // mistpine|meadow|gorge|marsh|stagcrown|shore|lake|…

// 4) Конец раунда (семейный бонд)
TrailScience.onProfilePlayed(save.name);

// 5) Тик очереди крафта (если нет Trailstead.upd)
TrailScience.tick(dt);           // в game loop
TrailScience.setQueuePaused(true/false); // вне экрана усадьбы

// 6) Persist
// science живёт в save.homestead.science — сохраняйте весь homestead
```

UI: либо перенесите панели из `#homestead` (вкладки `hsTabs`), либо перерисуйте на своих компонентах через `TrailScience.summary()`.

---

## API `window.TrailScience` (кратко)

| Метод | Назначение |
|---|---|
| `ensure()` / `summary()` | save + снимок UI |
| `unlock(nodeId)` | узел дерева за shard/page/tome |
| `craftWorkbench(1\|2\|3)` | верстак |
| `convertShards()` | 10 → 1 page |
| `research(sampleId)` | стол исследования |
| `learnBlueprint` / `copyBlueprint` / `archiveBlueprint` | BP |
| `enqueueCraft` / `cancelCraft` / `tick` | очередь (max 3) |
| `softWipe()` | знания+открытия остаются |
| `hardWipeScience({newSeason:true})` | новый сезон, BP→scrap |
| `rollPoiLoot('ruins'\|'howl')` | POI лут |
| `TREE` `BRANCHES` `DISCOVERIES` `SCIENCE_RECIPES` | данные |

Save: `save.homestead.science` — схема в `SCIENCE_CRAFT.md` §11.

---

## Порядок вмерживания в вашу игру

1. Карта Moontrail (`INTEGRATION.md`) — если ещё нет.  
2. Trailstead (`homestead.js`) + экран усадьбы.  
3. `science.js` после Trailstead + хуки отлова/зон.  
4. UI вкладок Наука / Чертежи / Открытия.  
5. Прогнать `scripts/test-science.mjs` (адаптировать `WT_URL`).  
6. Баланс — только таблицы в `SCIENCE_CRAFT.md` §2–§12.

---

## Что сознательно не доведено (можно позже)

- Industrial crafter / charcoal fuel  
- Drag-and-drop на стол исследования  
- Строгий `strictTree` UI-флаг в настройках сезона  
- Полный sync `homestead.js` ↔ инлайн (сейчас канон — `index.html` + `science.js`)  
- Нативный multiplayer семьи (сейчас local save + family stash)

---

## Проверка качества

```bash
npm install
npm run dev          # :3847
npm test
```

Ожидание: moontrail + homestead + science smoke — зелёные.

---

## Лор для копирайта UI

> Егеря Лунного следа не отдают знание просто так.  
> Осколки — обрывки чужих удачных отловов.  
> Страницы пишут те, кто пережил ущелье.  
> Тома — редкость марша и руин.

---

*Передавайте этот файл + `SCIENCE_CRAFT.md` + `science.js` другому ИИ как входной пакет.*


---

## Living World (вода / события / туземцы)

Файлы: `living-world.js`, `LIVING_WORLD.md`

- `MoontrailLiving.build(world)` после MoontrailLife
- `MoontrailLiving.upd(dt)` в loop
- KeyG: событие → вода → ноды усадьбы
- Настройки: `save.moontrailKeeper` (Хранитель в Settings)
- Туземцы: trade / raid / hire / bond / care через `#nativeBar`
- Мигранты + персоны/статы + дети (infant→adult) — см. `LIVING_WORLD.md`


## TrailGear (снаряжение / бой)

Источник: `gear.js`, дизайн: `GEAR_COMBAT.md`. Вкладка Усадьба → Снаряжение. Tab в раунде. Хуки: charge → `applyChargeDamage`, vitals tick, hotbar 1–6.


## TrailHorses

`horses.js` + `HORSES.md` — дикие лошади, лассо (ArcheAge), навыки животноводство/катание, езда WASD, труд усадьбы, мясо.


## TrailFrontier (ArcheAge × Rust)

`frontier.js` + `FRONTIER.md` — LT / грядки / тюки / оберег. Вкладка **Рубеж**. Клавиша `T` — доставка.
