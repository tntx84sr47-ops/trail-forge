# Trail Gear & Combat — Rust-like loadout for Wild Trail

Слой **снаряжения / виталов / хотбара / управления** под Trailstead.  
Не копия Facepunch 1:1: адаптировано под **отлов + усадьба**, без PvP-ядра.

---

## 1. Слоты (как в Rust)

| Слот | Назначение |
|---|---|
| `head` | Шляпа / капюшон / шлем |
| `chest` | Куртка / жилет / нагрудник |
| `legs` | Штаны |
| `feet` | Ботинки |
| `hands` | Перчатки |
| `back` | Рюкзак / плащ |
| `mainhand` | Дротикомёт / нож / топор |
| `offhand` | Фонарь / сеть / щит-заслон |
| `belt` | Поясная сумка (ёмкость) |

**Хотбар:** 6 ячеек (клавиши `1`–`6`).  
**Инвентарь:** 24 ячейки (карманы + рюкзак).  
**Tab** — открыть панель снаряжения (в раунде и в усадьбе).

---

## 2. Параметры брони (референс Rust)

Каждый предмет брони несёт:

| Поле | Смысл | Диапазон |
|---|---|---|
| `soft` | Защита от «мягкого» (клыки, когти, charge) | 0–50 |
| `hard` | Защита от твёрдого (камень, лом, тупой удар) | 0–50 |
| `projectile` | Защита от дротиков/стрел (на будущее PvE) | 0–50 |
| `cold` | Сопротивление холоду Moontrail | 0–40 |
| `wet` | Сопротивление сырости/маршу | 0–30 |
| `mobility` | Штраф к скорости / sway прицела | 0–0.35 |
| `warmth` | Бонус тепла | 0–20 |
| `cond` / `maxCond` | Прочность (ломается → слот пустеет) | 0–100% |

Итоговая защита = сумма слотов, soft-cap 85% урона.  
Формула урона charge: `raw * (1 - soft/100)` с минимумом 15% пробития.

---

## 3. Виталы игрока

| ID | Старт | Смысл |
|---|---|---|
| `hp` | 100 | Здоровье; 0 → нокдаун раунда (−очки, выход) |
| `stamina` | 100 | Дыхание / рывок; Shift жрёт stamina |
| `hunger` | 100 | Падает в раунде; <20 → −hp tick |
| `thirst` | 100 | Падает быстрее; <15 → sway↑ |
| `cold` | 0 | Растёт ночью / у воды без брони |
| `bleeding` | 0 | После сильного charge; тикает hp |

Еда/вода из инвентаря (jerky, canteen) на хотбаре.

---

## 4. Тиры крафта снаряжения

| Тир | Набор | Ресурсы | Soft≈ |
|---|---|---|---|
| 0 | Тряпьё (cloth) | fiber | 5–8 |
| 1 | Шкура (hide) | hide, fiber | 12–18 |
| 2 | Дерево / кость | wood/bone, hide | 20–28 |
| 3 | Лом / «roadsign» | scrap, hide | 32–45 |

Оружие в `mainhand` линкуется к `save.weapon` (lesnik/sokol) или melee (`knife`, `hatchet`).

---

## 5. Управление (схема)

| Клавиша | Действие |
|---|---|
| Tab | Инвентарь / кукла |
| 1–6 | Хотбар |
| LMB / Space | Прицел + выстрел (есть) |
| RMB / E | Снять прицел (есть) |
| R | Перезарядка (есть) |
| Shift | Задержка дыхания / stamina (есть) |
| G | Gather / события Moontrail (есть) |
| Q | Быстрый слот / предыдущее оружие |
| F | Использовать предмет с хотбара (еда/вода) |

Мобильность брони влияет на `sway` и расход stamina.  
Полный WASD-локмоушен — отдельный этап; множители уже считаются в `TrailGear.modifiers()`.

---

## 6. API

```js
TrailGear.ensure()
TrailGear.summary()
TrailGear.modifiers()          // { soft, hard, projectile, cold, wet, mobility, warmth, captureBonus, bagSlots }
TrailGear.equip(uid, slot)
TrailGear.unequip(slot)
TrailGear.moveToHotbar(uid, i)
TrailGear.useHotbar(i)
TrailGear.craft(recipeId)
TrailGear.applyChargeDamage(raw)
TrailGear.tick(dt, ctx)
TrailGear.toggleInv()
TrailGear.renderHud()
TrailGear.renderPane()
```

Сохранение: `save.gear = { worn, bag, hotbar, vitals, learned }`.

---

## 7. Графика

- **Бумажная кукла** в панели: слоты вокруг силуэта + цвет тира.
- **Хотбар** внизу раунда (Rust-style).
- **Виталы** слева: HP / stamina / hunger / thirst / cold.
- **3D-превью** манекена в усадьбе (простые меши по worn).
- Иконки предметов — CSS glyph + цвет материала.

---

## 8. Связи

- Charge животных → `applyChargeDamage` вместо голых −150 очков.
- `Trailstead` ресурсы (`fiber`, `hide`, `scrap`, `wood`, `bone`, `cloth`).
- `TrailScience` может позже гейтить тир-3 рецепты.
- Wipe: soft — vitals/cond; hard — bag+worn сброс (как знания).
