# Reports from the phone → the developers (LIVEOPS VQ3 report transport)

**Для Виктора (RU, коротко).** Нашёл проблему в игре → нажми **QA** (слева вверху) → отметь, что не так, напиши пару слов → **📨 Отправить разработчикам** → прочитай, что уйдёт → **Отправить**. Игра покажет **код отчёта** вида `D8CJ-Z48J-Y2WX` → «Скопировать код» → вставь код в чат агенту. Агент сам откроет отчёт (текст, место в мире, NPC рядом, ошибки игры и снимок экрана). То же есть в **Пауза → Сообщить о проблеме → 📨 Отправить разработчикам**. «Забрать отчёт» удаляет его с сервера. В детском профиле отправить может только взрослый: PIN родителя, а если PIN не задан — удерживать «Отправить» 1,5 с.

## What is sent, and what never is
- Sent (only after the Send tap on the consent sheet): the QA report text (build, screen, place in the world, nearest NPCs with their work state, auto flags, console errors, the TFREPORT pack), the categories, the note, and — if the box stays ticked — a ~420 px JPEG of the game canvas (never the camera).
- Never: the nickname, age, chat, saves, contacts, IP address. E-mail addresses are masked in all text; phone-like numbers in the typed note (client and server both mask).
- Kept at most 30 days; at most 200 reports and 24 MB in all, the oldest go first. A phone may send 5 reports in 10 minutes and 30 a day; the server takes 400 a day.
- Offline: the report waits on the phone (at most 3, without screenshots) and goes the next time the sheet opens.

## For agents: read a report
```bash
node scripts/reports-pull.mjs D8CJ-Z48J-Y2WX --shot
```
Prints the report (plain text) and saves the screenshot to `docs/qa/reports/<code>.jpg`. Default server: `server/cf/server-url.txt` (the released game's server); `--server <url>` for another. The code is the key: anyone with the code can read that one report, nobody can list them without the owner token. If your session's network blocks the workers.dev host, ask the owner to paste the text from `https://<server>/report/<code>?format=text`.

Owner only (all reports, newest first): `REPORTS_TOKEN=… node scripts/reports-pull.mjs --list`. The token is a Worker secret: `npx wrangler secret put REPORTS_TOKEN --config server/cf/wrangler.toml` (unset = listing is off; reading by code still works).

## HTTP API (both servers)
| Method | Path | Who | Result |
|---|---|---|---|
| POST | `/report` | the game, after consent (`consent: true`, `device` key) | 201 `{id, code}`; 400 no consent / bad body; 413 too big; 429 rate limit |
| GET | `/report/<code>` | anyone with the code | report JSON (no device key, no screenshot) |
| GET | `/report/<code>?format=text` | anyone with the code | plain text for agents |
| GET | `/report/<code>/shot` | anyone with the code | `{shot: dataUrl}` |
| DELETE | `/report/<code>` | the sending phone (`x-tf-device`) or the owner token | 200 |
| GET | `/reports[?since=ms]` | owner token (`Authorization: Bearer`) | list of metadata |
| GET | `/reports/health` | anyone | counts and caps, no content |

## Where the code is
- `server/reports/report-store.ts` — the whole logic (validation, caps, retention, rate limits, codes, auth), pure; tests `tests/vq3r-report-store.test.ts`.
- `server/cf/reports-do.ts` — Cloudflare Durable Object `TFReports` (own migration `v2`, apart from the hub `TFHub`); `server/cf/worker.ts` routes `/report*` to it.
- `server/reports/node-reports.ts` — the Node server route (`<TF_DATA>/reports/*.json`).
- `client/src/net/report-send.ts` — endpoint, device key, outbox, send/withdraw; tests `tests/vq3r-report-send.test.ts` (client ↔ real store).
- `client/src/ui/report-send-sheet.ts` — the consent sheet; hooks in `client/src/ui/qa-tester.ts` and `client/src/ui/hud.ts` (LIVEOPS block).
- e2e `tests/e2e/vq3-report-send.spec.ts` (real touches, 956x440, real Node server); shots `docs/shots/vq3-report-*.png`.

## Checked
- vitest: store 13 tests, client 6 tests.
- `wrangler deploy --dry-run` binds HUB + REPORTS; `wrangler dev` (local workerd): POST with a 200 KB screenshot (stored in 100 KB chunks), CORS preflight for POST/DELETE, read by code, text form, shot, owner list, delete by device key — all as above.
- Not checked: the live Cloudflare deploy (CI deploys on main; the first deploy applies migration v2).
