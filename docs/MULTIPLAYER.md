# Мультиплеер Trail Frontier (владелец сервера — Claude)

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
