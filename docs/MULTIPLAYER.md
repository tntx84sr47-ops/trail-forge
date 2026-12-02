# Мультиплеер Trail Frontier (владелец сервера — Claude; живой деплой — задача D1)

## Этапы
1. **Этап 1 (готов, `server/tf/`)** — комнаты по коду приглашения, профили взрослый/ребёнок, онлайн/оффлайн с последней позицией (для «спящего» персонажа), синхронизация позы 10 Гц, фразы чата только по ключам, первый вход Жаклин, Hardcore только для взрослых, сохранение на диск, переподключение по токену. Тесты: `npm run test:server`.
2. **Этап 2** — авторитетный мир на сервере: сервер крутит `shared` для всех игроков, клиенты шлют команды, получают снимки/дельты. Требует доработки `shared` (см. `docs/tasks/claude-07-multiplayer.md`, M3).
3. **Этап 3** — хостинг (бесплатный вариант выберет Claude при деплое), приглашения, защита от чужих.

## Подключение
WebSocket JSON, путь `/tf-ws` (в dev — тот же сервер Vite, порт 3847; отдельно: `npm run server:tf`, порт 3860).

## Протокол v1
Клиент → сервер:
| t | поля | смысл |
|---|---|---|
| hello | v:1, name, profile:'adult'\|'child', char:'hero'\|'jacqueline'\|'adam', token? | вход; без token — новый игрок |
| createRoom | name, mode:'family'\|'hardcore' | создать комнату (hardcore — только adult) |
| joinRoom | code | войти по коду (6 символов, без 0/O/1/I) |
| leaveRoom | — | выйти из комнаты |
| pose | x,y,z,yaw,anim,mounted | позиция, не чаще 15/с |
| say | key | фраза из data/chat.json (только ключ, без свободного текста) |
| claimCompanion | id:'jacqueline' | первый вход Жаклин: персонаж становится её навсегда |
| ping | — | проверка связи |

Сервер → клиент:
| t | поля |
|---|---|
| welcome | token, playerId, protocol |
| room | room {code,name,mode,host,companions,members[{id,name,profile,char,online,lastSeen,pose}]} |
| presence | id, online, pose? (при оффлайне — последняя поза: там «спит» неуязвимый персонаж), left? |
| poses | list[{i,x,y,z,yaw,anim,mounted}] — 10 Гц |
| said | id, key |
| companionClaimed | id, playerId |
| error | k: hello_first, protocol, no_room, room_full, hardcore_adults_only, wrong_character, already_claimed, already_yours |
| pong | at |

Ограничения: до 8 человек в комнате, 40 сообщений/с на соединение, сообщение ≤ 8 КБ.


---
# Протокол v2 (этап 2 — авторитетный мир, готов серверной стороной)

Сервер крутит `shared` (20 Гц) для каждой комнаты; клиент отправляет только команды и получает состояние. Всё v1 (комнаты, коды, токены, presence, фразы по ключам) осталось, добавлено:

**hello теперь `v:2`** (v:1 → `error protocol, need:2`).

Клиент → сервер:
| t | поля | смысл |
|---|---|---|
| cmd | c: GameCommand, seq? | команда игрока (move, action, craftQueue, buildPlace…). Сервер подставляет id отправителя и проверяет права |
| claimCompanion | id:'jacqueline' | Жаклин первый вход (превращается в команду claimJacqueline на сервере) |

Не принимаются от клиента: `newGame, importSave, exportSave, damage, attack, setQuality, setControls, setAudio, setBatterySaver, setCameraMode, openPanel` и все host-only (`setFamily, setPin…`) от не-хоста. `pose` из v1 больше не нужен: позицию ведёт сервер по `move/look/jump`.

Сервер → клиент:
| t | поля | смысл |
|---|---|---|
| snap | tick, state | полное состояние при входе (~75 КБ). Дальше только frame |
| frame | from,to,set:[[путь,значение]],del:[путь] | дифф состояния 4 Гц. Путь через `/`, например `animals/12/x`, `slices/kid/vitals/hp`. Применять `applyWire(state, frame)` из `server/world/wire.ts` |
| ev | list: GameEvent[] | события: fx/звуки для всех; toast/craft/capture только тому, кто их вызвал |
| poses | list[{i,x,y,z,yaw,anim,mounted}] | позиции всех участников 10 Гц (включая спящих оффлайн) |
| ack / reject | seq / seq,reason | ответ на cmd (reason: denied, rejected) |
| companionClaimed | id, playerId | Жаклин стала игроком навсегда |

Особенности:
- Интерес (AOI): животные, NPC и караваны дальше 50 м от игрока, а также запасы деревень, обновляются раз в 5 с; близкие — каждый кадр. Числа округлены до сотых. В реальном тесте: ~20 КБ/с на клиента при двух игроках.
- Игра на сервере ставится на паузу, когда в комнате нет никого онлайн; оффлайн-участник спит на месте и неуязвим.
- Свой персонаж на клиенте: пока без предсказания (задержка = пинг). Предсказание — задача M5 (`docs/tasks/claude-11-multiplayer-m4.md`).

## Запуск
- Node: `npm run server:tf2` (порт 3861, данные `server/data/tf2`). Тесты: `npx vitest run tests/room-sim.test.ts tests/hub-v2.test.ts`.
- Cloudflare (бесплатно): `server/cf/` (Durable Object `TFHub`, SQLite, один объект на все комнаты). Локально: `npx wrangler dev --config server/cf/wrangler.toml --local`. Деплой — по инструкции владельцу в `docs/DEPLOY-CLOUDFLARE.md`.


## D1 — «Играть вместе» на живом сайте

- Сервер: Cloudflare Worker + Durable Object `TFHub` (SQLite), деплой из GitHub Actions (`docs/workflows/deploy-server.yml`, копируется в `.github/workflows/` владельцем), шаги для владельца — `docs/DEPLOY-CLOUDFLARE.md`. Адрес сервера клиент берёт так: `?server=` → `VITE_TF_SERVER` (файл `server/cf/server-url.txt` или repository variable `TF_SERVER_URL`) → тот же хост `/tf-ws`.
- `GET /health`: `{ ok, game, protocol, commit, maxPlayers, emptyRoomTtlHours, rooms, players, ... }`; commit = короткий SHA деплоя.
- Лимиты: **4 игрока** в комнате (`room_full`), комната без игроков живёт **24 ч** (проверка при входе и каждые 6 ч по alarm Durable Object), потом удаляется вместе с миром.
- Ссылка-приглашение: `…/game/?room=КОД`. Страница сама входит в комнату (один перезапуск в мир сервера), параметр убирается из адреса.
- Переподключение: токен и комната в localStorage; обрыв → попытки 1/2/5/10 с, возврат на вкладку/сеть — сразу; молчание сервера >20 с → переподключение. Первый вход, не удавшийся дважды, → сообщение и игра в одиночку; уже вошедший, потерявший связь >20 с, видит плашку «Играть одному».
- Второй игрок может занять Жаклин (`claimCompanion`): в семейной комнате доступно гостю (не хосту), пока Жаклин управляется ИИ.

### Трафик на игрока (сервер → клиент + клиент → сервер)

Замер: `node scripts/measure-traffic.mjs ws://127.0.0.1:8791/tf-ws 60 <игроков>` — боты по протоколу v2 против `wrangler dev`, все **непрерывно** бегают/прыгают (худший случай; обычная игра тише). 60 секунд, после первого снимка.

| игроков | frame, КБ/с | poses, КБ/с | всего на игрока, КБ/с | цель ≤ 20 |
|---|---|---|---|---|
| 2 | ~11,9 | ~1,8 | **14,3** | да |
| 4 (лимит комнаты) | ~14,8 | ~3,3 | **18,8** | да |

До оптимизации было 16,95 (2) и 23,9 (4). Что сделано: животные/жители/караваны отправляются с точностью 10 см / 0,1 рад (`roundWire` в `server/world/wire.ts`, на телефоне они интерполируются), позы игроков — с 2 знаками. Первый снимок мира при входе — разовые ~50 КБ. Замер на локальном workerd, не на реальной сети Cloudflare.
