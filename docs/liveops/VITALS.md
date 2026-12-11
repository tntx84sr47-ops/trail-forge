# Hub vitals in /health (LIVEOPS S-06d3063, S-d5d2fa3, S-d9e4140, S-893717a)

**Кратко (RU):** сервер теперь сам говорит, как ему живётся. Откройте `/health`:
`pumpAvgMs` — сколько миллисекунд занимает один шаг всех живых миров (норма — единицы мс);
`pumpGapMs` — как часто шаги реально идут (норма ≈ 50; 100+ значит, сервер не успевает);
`slowRoomMs` — самый медленный мир за последние 10 минут; `rosterRestored: true` — при старте список миров был повреждён
и открыт из копии (ничего не потеряно, но стоит посмотреть логи). `snapMaxBytes` — размер самого большого мира,
`estStoreBytes` — примерно сколько места занимают все миры вместе с копиями (×5). Коды миров в `/health` не показываются: это ключ входа.

## Fields (added to the existing /health JSON, Node and Cloudflare)
| field | meaning |
|---|---|
| `pumps` | pump steps since the hub started |
| `pumpMs` / `pumpAvgMs` / `pumpMaxMs` | last / smoothed / max (last 10 min) time of one pump, ms |
| `pumpGapMs` | smoothed time between pump starts (the timer is 50 ms) |
| `pumpClock` | `ok`; `idle` (no live room yet); `frozen` — Cloudflare Workers do not advance the clock while code runs, so per-pump time reads 0 there; trust `pumpGapMs` instead |
| `slowPumps` | pumps that took ≥ 30 ms |
| `slowRoomMs` | slowest single room step in the last 10 min (a room's first 5 steps build its world and are not counted) |
| `slowRooms` | rooms that were logged as slow |
| `snapRooms` / `snapMaxBytes` / `snapTotalBytes` | worlds saved since start; the biggest and the sum of their latest snapshots (S-159782a) |
| `estStoreBytes` | `snapTotalBytes` × 5: the live snapshot + 3 hourly backups + 1 daily copy per room (an estimate; a refused world makes no backups) |
| `physWorlds` / `physCap` | Jolt physics worlds in use vs the per-process cap (C-A4 phys-cap: the next one would abort the WASM heap) (S-9d2a22f) |
| `physErrorRooms` | live rooms whose physics failed to start or broke (`phys.stats.error`); a count, no codes (S-a7e5db5) |
| `tiers` / `worldVs` / `worldVDefault` / `roomsV2` | device tiers and world versions this server speaks, the default for a client that sends none, and how many rooms are v2 (S-4b24883) |
| `clients` | open connections per engine: `{ web, godot, other }` from the hello field `client` (absent = web) (S-94906cd) |
| `rosterRestored` | the room roster (`meta`) was damaged at start and opened from `meta:bak` (COMBAT VQ2-b) |

Slow rooms are logged (private server log, not /health) as `[tf2] slow room <code>: <ms> ms in one step (>= 30)`, at most
once per room per 10 minutes. A world whose snapshot passes 4 MB is logged once: `[tf2] big world <code>: N MB (x5 copies stored)`.

Measured on the Node server (one family room, this container): pump 2.6 ms avg, gap 50.3 ms, slowest room step 12.3 ms. A new v2 world: snapshot 289 KB, ≈ 1.4 MB stored with its copies. With `TF_PHYS=1`: physWorlds 1 / physCap 8, pump 7.2 ms avg, and one real slow step (44.5 ms) after warm-up — physics is the heavy part.

Code: `server/world/hub-vitals.ts` (read only; never changes a room). Hooks in `server/world/hub.ts` marked `==== LIVEOPS ==== S-06d3063`.
Tests: `tests/liveops-hub-vitals.test.ts`.

## Телефон тоже видит задержку сервера (S-c9aa539)
Ответ сервера на `ping` теперь несёт `gap` — то же `pumpGapMs` (реальное время между шагами комнаты): `{ t: 'pong', at, gap }`. Если два ответа подряд дают больше 150 мс (ответы приходят примерно раз в 10 с), телефон один раз показывает «Сервер перегружен — движения могут дёргаться, это не телефон», не чаще раза в 10 минут. Старый сервер без `gap` — ничего не показывается.
Код: `client/src/net/server-busy.ts`; тесты: `tests/liveops-server-busy.test.ts`, `tests/e2e/liveops-server-busy.spec.ts`.

## Сколько минут за сутки сервер был перегружен (S-2e1101b)
`/health` → `busyMin24h`: сколько минут за последние 24 часа живая комната шла с паузой между шагами больше 150 мс (тот же порог, при котором телефоны показывают «Сервер перегружен»). Минута считается один раз, сколько бы медленных шагов в ней ни было; без живых комнат ничего не считается. Число живёт в памяти сервера: после перезапуска (или когда Cloudflare усыпляет экземпляр) счёт начинается с нуля. Только число, без кодов комнат.

`/health` → `busyMax24h` (S-e974f0b): самая длинная серия минут «перегружен» подряд среди тех же суток. `busyMin24h` 12 и `busyMax24h` 12 = один долгий затык; `busyMin24h` 12 и `busyMax24h` 1 = двенадцать коротких рывков. На карточке `?health`: 1 — зелёный, 2–5 — жёлтый, больше — красный.

## Отказы «слишком много миров» за сутки (S-1271376)
`/health` → `worldCapRefusals24h`: сколько раз за последние 24 часа сервер отказал в новом мире, потому что у игрока их уже 5 (S-225f37e; ничего не удаляется). Если число растёт — семьям тесно в 5 мирах. Живёт в памяти: после перезапуска с нуля.

## Медленная физика комнат (S-5a9dd2c)
`/health` → `physSlowSteps`: сколько комнат с физикой Jolt (TF_PHYS=1) сейчас тратят в среднем больше 2 мс на шаг персонажей (среднее за последнюю секунду, `RoomPhysStats.stepUs`). `physStepUsMax` — самый медленный такой шаг в микросекундах. Без физики оба 0. Если `physSlowSteps` > 0 долго — серверу тесно, комнаты начнут «тормозить».

## Проверка сервера после выкладки (S-2ba4ab4)
После каждой выкладки сервера (deploy-server.yml) и в ночном прогоне `scripts/health-soak.mjs` держит одно соединение 20 секунд (без комнаты, ничей мир не трогает) и дважды читает `/health`. Если `pumpGapMs` > 100 мс в обоих чтениях — выкладка красная: сервер не успевает. Без соединения насос стоит (`pumpClock: idle`, 0), поэтому раньше проверка этого не видела. 0 после выдержки или нет связи — только предупреждение.

## Карточка сервера для владельца (S-74384f6 + S-740b41b)
Открой игру с `?health` (например `…/game/?health`) — справа сверху появится карточка «Сервер»: главные числа `/health`, обновляются каждые 10 секунд. Первыми рядом стоят «минут „сервер перегружен“ за сутки» и «отказов „уже 5 миров“ за сутки». Цвета: 0 — зелёный, 1–10 — жёлтый, больше — красный; шаг сервера: ≈ 50 мс зелёный, до 100 жёлтый, больше — красный (та же граница, что у проверки после выкладки); медленная физика или ошибка физики > 0 — красный. Рамка карточки — по худшему числу. ✕ закрывает. Только числа: ни кодов комнат, ни игроков.

## Ночная проверка на коде Cloudflare (S-cf268a5)
Ночной прогон (Nightly live) теперь проверяет не только Node-сервер, но и настоящий код Cloudflare-воркера (server/cf/worker.ts и Durable Object) — локально через `wrangler dev` (workerd, без аккаунта и без выкладки): d1-live (протокол и версия в `/health`, «сервер недоступен» — игра идёт одна) и проверка шага сервера (`pumpGapMs`) с одним соединением.

## Ночная проверка ящика QA-отчётов (S-6db7044)
Nightly live каждую ночь отправляет один тестовый QA-отчёт (`npm run qa:smoke`) и на Node-сервер, и на настоящий код Cloudflare (Durable Object ящика, через `wrangler dev`): отправка, чтение, снимок, удаление. Если ящик сломается, ночной прогон покраснеет раньше, чем потеряется настоящий отчёт владельца.

Та же карточка открывается из родительского меню: «Семья и PIN» → «Профиль и PIN» → «🩺 Сервер: состояние» (S-7b9e677), без перезагрузки игры.

## /admin/vitals — какие комнаты (S-0d4f95d)
`/health` показывает только числа. Для поддержки владелец может спросить, КАКИЕ комнаты тормозили:
`curl -H "Authorization: Bearer $TF_ADMIN_TOKEN" https://<сервер>/admin/vitals` (тот же токен, что у копий миров и `/admin/invariants`; без токена — 403).
Ответ: `slowRooms` — комнаты с шагом ≥ 30 мс за последние сутки (код, мс последнего такого шага, время ISO; свежие первыми, не больше 50) и `physRooms` — каждая комната с физикой: шаг персонажа в мкс, `slow` (> 2000), ошибка Jolt. Счёт живёт в памяти сервера (после перезапуска пусто).
