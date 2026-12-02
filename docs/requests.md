# Запросы на изменения shared API

Формат: дата · задача · что добавлено · кому важно.

- K2 · `shared/save.ts`: `SAVE_VERSION = 4`, `migrateSave`, `saveFilePayload`, `codeFromSaveText`; `deserializeSave` теперь мигрирует старые версии (v1–v3) и отклоняет будущие. Сервер (Claude): код сохранения совместим назад.
- K3 · `GameEvent`: новые события `gatherHit {kind,item,qty,x,y,z,felled}` и `craft {item}` — только для клиентских эффектов, на состояние не влияют.
- K4 · `GameState.discovered`, команды `travel {to}` и `callHorse`, панель `travel`, `shared/travel.ts` (signposts, discovery); `mount` подзывает ручную лошадь в радиусе 160 м; к 10-й минуте (simTime ≥ 600) гарантирована приручённая лошадь.
- K5 · `GameState.childMode`, `walkTarget`; команды `setChildMode {on}`, `walkTo {x,z}` (только в детском режиме; сбрасывается стиком/панелью/прибытием/25 с). Сохраняется в сейве (`childMode`). Выбор Жаклин включает детский режим.
- K6 · `shared/away.ts` (`AwayReport`, `AWAY_CAP_SEC`), `GameState.away` (не сохраняется), панель `away`; `Game.catchUp()` теперь возвращает `AwayReport`; `importSave` сам догоняет симуляцию, если с последнего сохранения прошло ≥ 180 с (деревни, грядки, труд; лимит 3 игровых дня = 360 с симуляции).
- K7 · `shared/skills.ts`, `GameState.skills` (ранги по членам семьи, сохраняются), команды `spendSkill {branch}` и `resetSkills`, панель `skills`; `playerTrade(..., priceBonus)`, `marketQuote(..., priceBonus)`, `deliverToProject(..., mul)`.
