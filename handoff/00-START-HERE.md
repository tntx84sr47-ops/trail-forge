# Handoff — Moontrail + Trailstead + Science + Living + Gear + Horses + Frontier

Пакет для другого ИИ / сшивки с другим билдом Wild Trail.  
**Не переписывать игру с нуля** — вмержить модули и хуки. Канон рантайма в **этом** репо: монолитный `index.html` (Three.js r128); модули в `maps/moontrail/*.js` — источник правды для merge (после правок прогонять `scripts/apply-*.py`).

---

## Стартовый промпт (скопируй другому ИИ)

```
Репо Wild Trail (Vite :3847). Читай maps/moontrail/HANDOFF.md целиком, потом нужные *.md.
Стек: один index.html + IIFE-модули на window.* (Trailstead, TrailScience, MoontrailLiving,
TrailGear, TrailHorses, TrailFrontier). Persist: local save (homestead / gear / horses /
frontier / moontrailKeeper).
Запуск: npm install && npm run dev && npm test (ожидай 7 сьютов зелёными).
Задача: [сюда свою цель]. Не ломай существующие тесты; правки модулей → apply-*.py → index.html.
```

Дополнительно приложи (или укажи пути в репо):

1. `maps/moontrail/HANDOFF.md` — этот файл  
2. Дизайн: `SCIENCE_CRAFT.md`, `HOMESTEAD.md`, `LIVING_WORLD.md`, `GEAR_COMBAT.md`, `HORSES.md`, `FRONTIER.md`  
3. Код: `science.js`, `homestead.js`, `living-world.js`, `gear.js`, `horses.js`, `frontier.js`  
4. `INTEGRATION.md` — карта Moontrail  
5. Корневой `README.md` — запуск и клавиши  

Достаточно **ссылки на репо + ветку `main` + этот HANDOFF** — файлы уже внутри.

---

## Что уже есть

| Слой | Статус | Где |
|---|---|---|
| Карта Moontrail Preserve | готово | `height.js`, `life.js`, ground JPG, `INTEGRATION.md` |
| Trailstead (усадьба) | готово | claim / gather / craft / stash / 3D camp |
| Trail Science | готово | tech tree, WB, research, BP, discoveries, queue, wipe |
| Living World | готово | вода, события, natives (+ мигранты, дети), fauna visuals |
| TrailGear | готово | броня, vitals, hotbar, mitigation (Rust-like) |
| TrailHorses | готово | лассо, езда, труд, мясо (ArcheAge-like) |
| TrailFrontier | готово | LT, грядки, тюки, оберег (мост AA×Rust) |
| Тесты | готово | `npm test` → moontrail, homestead, science, living, gear, horses, frontier |

Вкладки усадьбы: Усадьба · Наука · Чертежи · Открытия · Снаряжение · Лошади · **Рубеж**.

---

## Файлы-источники (канон для merge)

```
maps/moontrail/
  science.js / homestead.js / living-world.js
  gear.js / horses.js / frontier.js
  height.js / life.js
  tech-tree.v1.json
  *.md (дизайн + этот HANDOFF)
scripts/
  apply-science*.py / apply-homestead.py / apply-living.py
  apply-gear.py / apply-horses.py / apply-frontier.py
  test-*.mjs
```

Встраивание: `<script>` после `save`/`persist`, либо инлайн IIFE (как сейчас в `index.html`).

---

## Минимальные хуки в ваш runtime

```js
// Отлов / gather / зоны / профиль
Trailstead.onCaptureSuccess(animalType);
TrailScience.onCapture(animalType, zoneIdOrName);
TrailScience.onGather();
TrailScience.onZone(zoneId);
TrailScience.onProfilePlayed(save.name);

// Living
MoontrailLiving.build(world);
MoontrailLiving.upd(dt);

// Gear / Horses / Frontier — ensure + tick в loop; UI через summary/renderPane
TrailGear.ensure(); TrailHorses.ensure(); TrailFrontier.ensure();
TrailScience.tick(dt);
TrailFrontier.tick(dt, { running: !!G?.running });

// Persist: весь homestead + save.gear + save.horses + save.frontier + save.moontrailKeeper
```

Клавиши (Moontrail): `G` gather · `Tab` inventory/gear · `T` доставка тюка · `WASD` ходьба/конь · hotbar `1–6`.

---

## API (кратко)

| Global | Ключевое |
|---|---|
| `TrailScience` | ensure, summary, unlock, craftWorkbench, research, BP, enqueueCraft, soft/hard wipe, TREE |
| `Trailstead` | ensure, claim, gather, craft, stash, onCaptureSuccess |
| `MoontrailLiving` | build, upd, events, natives, keeper settings |
| `TrailGear` | ensure, equip, vitals, hotbar, applyChargeDamage |
| `TrailHorses` | wild herds, lasso, ride, labor, meat |
| `TrailFrontier` | spendLabor, plant, harvest, craftPack, deliver, buildWard, payUpkeep |

Детали — в соответствующих `*.md`.

---

## Порядок вмерживания в другую игру

1. Карта Moontrail (`INTEGRATION.md`)  
2. Trailstead + экран усадьбы  
3. Science + хуки отлова/зон  
4. Living World  
5. Gear → Horses → Frontier  
6. `npm test` (адаптировать `WT_URL` в test-*.mjs при другом порте)  

---

## Сознательно не доведено

- Industrial crafter / charcoal  
- DnD на стол исследования / `strictTree` UI-флаг  
- Полный sync `homestead.js` ↔ инлайн (канон: `index.html` + модули после apply)  
- Нативный multiplayer семьи  
- Полноценный caravan PvE (сейчас риск засады в deliver)  
- Крупный рендер деревень без debug-pull (на soft WebGL далёкие natives мелкие)

---

## Проверка

```bash
npm install
npm run dev    # порт 3847
npm test       # 7 сьютов
```

---

## Лор UI

> Егеря Лунного следа не отдают знание просто так.  
> Осколки — обрывки чужих удачных отловов.  
> Страницы пишут те, кто пережил ущелье.  
> Тома — редкость марша и руин.

Рубеж: труд копят, тюк несут, оберег кормят — иначе склад гниёт.
