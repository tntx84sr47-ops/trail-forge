# Сервер «Играть вместе» на Cloudflare — только телефон и браузер

Всё деплоится из GitHub Actions (двумя нажатиями в браузере, без командной строки). Компьютер не нужен. Бесплатного плана Cloudflare хватает с большим запасом (одна комната на 2–4 человека).

## Один раз

1. **Аккаунт Cloudflare.** Откройте https://dash.cloudflare.com/sign-up, зарегистрируйтесь (план Free, карта не нужна), подтвердите почту.
2. **Поддомен workers.dev.** В панели: *Workers & Pages* → если просит выбрать имя поддомена (`<имя>.workers.dev`), придумайте и подтвердите.
3. **Account ID.** *Workers & Pages* → справа (или в адресной строке `dash.cloudflare.com/<ACCOUNT_ID>/...`) — строка из 32 символов. Скопируйте.
4. **API-токен.** https://dash.cloudflare.com/profile/api-tokens → *Create Token* → шаблон **Edit Cloudflare Workers** → *Continue to summary* → *Create Token*. Скопируйте токен (показывается один раз).
5. **GitHub → Secrets.** В репозитории: *Settings* → *Secrets and variables* → *Actions* → вкладка **Secrets** → *New repository secret*:
   - `CLOUDFLARE_API_TOKEN` = токен из шага 4
   - `CLOUDFLARE_ACCOUNT_ID` = ID из шага 3
6. **Включить workflow сервера (один раз).** У автоматического доступа, которым ведётся репозиторий, нет права менять `.github/workflows` — поэтому готовый файл лежит в `docs/workflows/deploy-server.yml`. В GitHub (с телефона тоже можно): откройте этот файл → *Raw* → скопируйте весь текст → в корне репозитория *Add file* → *Create new file* → имя `.github/workflows/deploy-server.yml` → вставьте → *Commit changes*. (Так же по желанию добавьте `docs/workflows/e2e-multiplayer.yml` — проверку мультиплеера в CI.)
7. **Деплой.** *Actions* → **Deploy multiplayer server to Cloudflare** → *Run workflow* (после этого он сам запускается при каждом изменении `server/` и `shared/`). Без секретов job завершается зелёным с пояснением и ничего не делает.
8. **Адрес сервера.** В конце job в *Summary* напечатан адрес `https://trail-forge-server.<имя>.workers.dev`. Откройте `<адрес>/health` — должен прийти JSON с `ok: true`, версией протокола и коммитом.
9. **Прописать адрес в игре.** В репозитории откройте файл `server/cf/server-url.txt` → карандаш (*Edit*) → в конец добавьте строку с адресом из шага 8 (без `/` на конце) → *Commit changes*. Сборка Pages запустится сама и положит адрес в клиент. (Альтернатива: repository variable `TF_SERVER_URL` — работает, если в `pages.yml` взять версию из `docs/workflows/pages.yml`.)

## Как играть вдвоём

1. Первый телефон: меню → **Играть вместе** → **Создать комнату**. На экране крупный код из 6 символов.
2. Кнопка **Поделиться** отправляет ссылку `…/game/?room=КОД` (если системное меню недоступно — ссылка копируется).
3. Второй телефон открывает ссылку и сразу входит в комнату. Можно и вручную: меню → Играть вместе → ввести код.
4. В семейной комнате второй игрок может нажать **Играть за Жаклин**.
5. Телефон уснул или пропала сеть — игра сама переподключается с тем же токеном, прогресс не теряется. Если сервер недоступен дольше 20 с, появляется плашка «Играть одному».

## Что проверить, если не работает

- `<адрес>/health` не открывается → job «Deploy multiplayer server» не зелёный или токен без права *Workers Scripts: Edit*.
- Игра пишет «Сервер недоступен» → в `server/cf/server-url.txt` пусто или адрес с ошибкой, или Pages ещё не пересобрался после шага 9.
- Для проверки без пересборки добавьте в адрес игры `?server=wss://<адрес без https>/tf-ws`.
- Комнаты без игроков удаляются через 24 часа; в комнате не больше 4 игроков.

## Для разработчика

- Локально: `npx wrangler dev --config server/cf/wrangler.toml --local --port 8787`, игра: `npx vite client --port 4851`, тест: `TF_SERVER=ws://127.0.0.1:8787/tf-ws npx playwright test tests/e2e/d1-live.spec.ts --workers=1` (в CI это workflow *E2E multiplayer*).
- Ручной деплой с компьютера: `npx wrangler deploy --config server/cf/wrangler.toml`.
