# Living Moontrail — вода, события, туземцы

## Цели (срез «как Rust vibe», не клон)

1. **Вода** — озеро / марш / речной рукав с анимацией + добыча в воде.  
2. **События** — по таймеру, настраиваются **Хранителем** (`save.moontrailKeeper`).  
3. **Туземцы** — начинают голышом → собирают → строят → объединяются в деревни.  
4. **Игрок** может: **торговать**, **ограбить**, **нанять** туземца на работу.

## Хранитель (только владелец сейва)

Меню → Настройки → блок **Хранитель заповедника**:

| Поле | Смысл |
|---|---|
| `eventsEnabled` | события мира |
| `eventIntervalSec` | базовый интервал |
| `dropRating` | 1–5 множитель лута |
| `enabledEvents.*` | какие типы крутятся |
| `nativesEnabled` | туземцы / деревни |
| `hireDurationSec` | длительность найма |
| `nativesStartNaked` | старт без одежды |

## События (v1)

| id | Зона | Дроп (база × rating) |
|---|---|---|
| `fish_run` | lake/shore | fish, bait, shell |
| `reed_bloom` | marsh | fiber, clay, bait |
| `howl_cache` | gorge | scrap, hide, shard |
| `ruin_cache` | stagcrown | scrap, stone, page chance |
| `meteor_glint` | meadow | scrap, resin, tome chance (редко) |

Маркер на земле + тост; **G** / кнопка «Собрать событие» рядом.

## Туземцы

- Состояния: `naked` → `gatherer` → `builder` → `villager` / `hired` / `hostile`.  
- Деревни: 2–3 точки (берег, луг, марш). Склад деревни, постройки (костёр → хижина → частокол).  
- **Торг:** игрок отдаёт scrap/bait/fish → получает wood/hide/fiber.  
- **Сила:** забирает часть склада, деревня → hostile на время.  
- **Найм:** платит ресурсы нужды деревни → туземец `hired` собирает в `save.homestead.inv` `hireDurationSec` секунд.

## API

`window.MoontrailLiving` — build / upd / tryInteract / tryGatherEvent / keeperEnsure / summary.

См. `living-world.js`.
