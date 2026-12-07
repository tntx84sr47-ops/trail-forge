# QA-INBOX-1 — the owner's QA report goes straight to the studio (LIVEOPS, 2026-12-07)

## Для Виктора (RU, 30 секунд)
1. Видишь проблему → кнопка **QA** слева вверху. Снимок игры делается в этот момент сам.
2. Отметь, что не так, при желании напиши пару слов.
3. Нажми **📨 Отправить в студию** (синяя, внизу окна). Появится код вида **QA-7KQM-4XPA**.
4. Скажи или вставь в чат только этот код — по нему агент откроет весь отчёт, снимок и сможет встать в то же место.
- Нет сети — отчёт сохранится и уйдёт сам при следующем запуске (до 3 штук).
- «Мои отчёты» — список твоих кодов, там же **Удалить** (удаляется и на сервере).
- Уходит: текст отчёта (тот же, что «Скопировать отчёт»), позиция в мире, версия игры, снимок игры (галочку можно снять). Имён нет. Хранится 45 дней.
- «Скопировать отчёт» по-прежнему работает, если удобнее старым способом.

## For agents
```bash
npm run qa:pull -- QA-7KQM-4XPA            # → docs/qa/inbox/QA-7KQM-4XPA/report.md + shot.jpg (git-ignored)
```
`report.md` has the summary (build, screen, language, categories → **lane guess**, note, position, world), a **reproduce link**
(`/game/?qa=<code>`), the full tester text and the decoded TFREPORT. Open the reproduce link (local: `http://127.0.0.1:4851/?qa=<code>`,
add `&world=2` for a v2 report — the link already has it): a card shows the note, **Go to the spot** puts the solo hero where
the owner stood (same facing), **Same time & weather** sets the clock and sky, **Owner screenshot** shows his picture next to yours.

Listing every report needs the studio token: `QA_READ_TOKEN=… npm run qa:pull -- --list [--all]`. The token is a Worker
secret the owner (or whoever holds the Cloudflare login) sets once:
```bash
npx wrangler secret put QA_READ_TOKEN --config server/cf/wrangler.toml
```
Without it the list is closed (403 `list_disabled`) and single reports still work by code.

Check a running inbox end to end (posts one test report, reads it, deletes it):
```bash
npm run qa:smoke -- https://trail-forge-server.bolsshoee.workers.dev
```

## How it works
| Piece | File |
|---|---|
| Rules: schema, validation, codes, limits, eviction, delete-by-sender, TFREPORT decode | `shared/qa-inbox.ts` |
| HTTP routes (same for Cloudflare and Node) | `server/world/qa-http.ts` |
| Cloudflare: Durable Object `TFQaInbox` (own object, migration `v2`; daily alarm sweep) | `server/cf/qa-inbox-do.ts`, 3 marked lines in `worker.ts`, `wrangler.toml` |
| Node server (`npm run server:tf2`, tests): files in `<TF_DATA>/qa/` | `server/world/qa-inbox-node.ts`, 3 marked lines in `node-server.ts` |
| Phone: Send button, consent line, code, My reports, offline outbox | `client/src/ui/qa-send.ts`, 3 marked lines in `qa-tester.ts` |
| Studio: `?qa=<code>` reproduce card | `client/src/ui/qa-repro.ts` |
| Agent tool | `scripts/qa-pull.mts`, `scripts/qa-inbox-smoke.mjs` |

Routes: `POST /qa/submit` → `201 {code}` · `GET /qa/r/<code>` · `GET /qa/r/<code>/shot.jpg` · `DELETE /qa/r/<code>` (header
`x-qa-device`, only the sending phone) · `GET /qa/list` (Bearer token) · `GET /qa/health` (counts only).

Bounds (`QA_LIMITS`): text 16 000 chars, note 500, JPEG 400 KB (the phone re-encodes to fit; 960 px wide, ~60–200 KB), body 600 KB;
at most 300 reports / 40 MB / 45 days — the oldest go first; 12 reports per phone per hour, 200 per day for the whole inbox.
Codes: `QA-XXXX-XXXX`, 40 random bits from an alphabet without look-alikes (no I/O/0/1), typed in any case with or without dashes.
Privacy: the phone sends a random per-install key; the server stores only its hash (to allow delete-by-sender). No names, no
account, no IP stored. Pulled reports stay out of git.

## Evidence
- `tests/qa-inbox.test.ts` (11): validation, codes, rate limits, count/byte/age eviction, torn index, delete-by-sender, every route, CORS preflight, Node server over real HTTP across a restart.
- `tests/e2e/liveops-qa-inbox.spec.ts` (3, real touches, 956x440): RU + EN send → code → the server has note, categories, lanes, position, TFREPORT and a non-black JPEG (mean luma ≈ 95) → My reports → Delete → 404; offline → outbox → sent on the next start.
- `tests/e2e/liveops-qa-repro.spec.ts` (2): `?qa=` card, Go to the spot (≤ 1.5 m, same yaw), Same time & weather, owner picture; wrong code.
- Cloudflare: `wrangler dev` (local workerd with the real Durable Object): `scripts/qa-inbox-smoke.mjs` OK (preflight, submit, read, 250 KB shot byte-exact, delete).
- Shots: `docs/shots/liveops-qa-{open,send,code,mine}-{ru,en}-956x440.png`, `liveops-qa-offline-en-956x440.png`, `liveops-qa-repro-956x440.png`.
