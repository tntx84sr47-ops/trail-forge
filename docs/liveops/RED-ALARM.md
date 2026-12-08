# Red main alarm (LIVEOPS S-4f65d99)

**Кратко (RU):** если на `main` покраснел деплой игры, деплой сервера, тесты или ночная проверка, GitHub сам открывает
задачу «🔴 main is red: <что>» — Виктору приходит уведомление на телефон. Пока она открыта, новая версия не доходит до
телефона. Когда тот же процесс снова зелёный, задача закрывается сама. Отменённые запуски (их заменил более новый) и
красные запуски, после которых уже был зелёный, тревоги не поднимают.

- Workflow: `.github/workflows/red-alarm.yml` (`workflow_run` on main; permissions: issues write, actions read).
- Logic: `scripts/red-alarm.mjs` (`decide`, `alarm`). Tests: `tests/liveops-red-alarm.test.ts`. They use a fake GitHub, and the decision rule is pinned.
- Local dry run (no writes): call `alarm({ GITHUB_REPOSITORY, GITHUB_TOKEN, RUN_ID, DRY: '1' }, fetchFn)` with any fetch.
  A dry run against the real repo was done through `gh api`. Old red Tests runs come out as `none`, because a newer run is green.
- One issue per workflow, never one per run. A red run after an open alarm adds a comment.
