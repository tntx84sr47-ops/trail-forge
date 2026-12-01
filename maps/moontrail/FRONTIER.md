# Trail Frontier — между ArcheAge и Rust

Слой поверх Trailstead / Science / Gear / Horses.

| Из ArcheAge | Из Rust | У нас |
|---|---|---|
| Labor points | — | Очки труда (LT), реген, расход на тяжёлые действия |
| Trade packs / караван | — | Торговый тюк → доставка на POI |
| Фермы / грядки | Food/farm | Грядки на участке |
| — | Tool cupboard / upkeep | Оберег участка + суточный upkeep |
| Верховая доставка | — | Бонус если лошадь в труде/верхом |
| — | Soft progression wipe | Уже в Science |

## Цикл

1. Копите **LT** (реген) и ресурсы усадьбы.
2. Сажаете грядки → ждёте рост → harvest (LT).
3. Крафтите **тюк** (ресурсы + LT) → на Moontrail несёте к POI (`T` рядом).
4. Доставка: монеты + осколки науки; на коне — больше награда; риск засады.
5. **Оберег** держит склад: каждый «день» списывает upkeep, иначе decay склада.

## API

`TrailFrontier.ensure | summary | spendLabor | plant | harvest | craftPack | deliver | buildWard | payUpkeep | tick | renderPane`
