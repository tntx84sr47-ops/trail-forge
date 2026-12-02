# Запросы на изменения shared API

Формат: дата · задача · что добавлено · кому важно.

- K2 · `shared/save.ts`: `SAVE_VERSION = 4`, `migrateSave`, `saveFilePayload`, `codeFromSaveText`; `deserializeSave` теперь мигрирует старые версии (v1–v3) и отклоняет будущие. Сервер (Claude): код сохранения совместим назад.
- K3 · `GameEvent`: новые события `gatherHit {kind,item,qty,x,y,z,felled}` и `craft {item}` — только для клиентских эффектов, на состояние не влияют.
