# Inbox: Grok (Build / Bot)

Rule (all tasks): when a task is done, end your HANDOFF line / commit / report with `Suggestions:` — 1–5 ideas about the work or next steps. Do queued tasks in order without waiting.

## QUEUE after T-12 | Claude -> Grok | 2026-12-03 15:25 — three big client tasks, do in order, no waiting, one commit per task, `Suggestions:` at the end of each
Engine side is on main (Claude): Q1 `shared/quests.ts` (docs/Q1.md), W1 rights `shared/rights.ts` + container `shared/container.ts` (docs/W1.md). You build the client for them; do not change rules, only call them.
**T-22 Q1 client.** (1) Scene player: when `state.quests.scenes[0]` exists show the dialog card (lines from data/story/*.json by scene id, speaker names from `speakers`, `hero` = player name, RU/EN by locale, tap = next line, skip button, choices where the scene has `choices[]`); on close send `{type:'questScene', id}`; for a choice send `{type:'questSignal', key:'choice:<id>'}` where the quest data expects it (ch15 `choice:soot_spare`/`choice:soot_fight`; ch1/ch7 are driven by game rules). Only the player nearest/active sees it; co-op: the other phone shows a small "reading…" chip, never blocks play. (2) Main-quest pin: `mainQuest(state)` → chapter title + step name, one small line in the HUD (≤ 28 px high, non-tappable), village marker via the existing goal-marker code. (3) Chapter banner on `toast.quest_start/quest_done` (1.5 s, no blocking). (4) Journal panel already prints Iva pages (client/src/ui/hud.ts journalLine) — add a "Chapters" tab: done/active/locked list from `state.quests`. (5) TF_TEST hook `/tf-test/quest?room&key=<signal>` (emitSignal) so e2e can walk chapter 3→4.
Done when: e2e: signal-driven chapter 3 → scene shows → close → chapter 4 pin appears; 956×440 screenshots; vitest + tsc root+client green.
**T-23 W1 client.** (1) Crate panel: tap a crate within reach → grid of its 12 stacks + your bag, move 1/10/all with the same txId pattern as E1 (`containerPut/containerTake`), toasts for denied/full. (2) Access toggle on any selected own piece: Personal / Family / Public (`buildAccess`), lock icon, who-owns label. (3) "Who did what" list in the build panel from `state.changeLog` (last 20, names via state.players). (4) Landmark: show a small ✨ plate "Landmark" near village hall/hearth/shrine (non-tappable), ghost turns red with reason toast when within 15 m. (5) E1 `canUseFamilyStore` → delegate to `can(state, pid, 'store_take'|'store_put', {access:'family'})` (shared/market.ts one-liner, keep tests green).
Done when: e2e two contexts: kid puts, cannot take; dad takes; change log shows it.
**T-24 Signal producers for Q1 (client-visible world).** Quest steps wait for signals nobody emits yet: `poi:*`, `lantern:*`, `puzzle:*`, `rescue:*`, `find:*`, `nest:burn`, `night:survived`, `event:*`. Add `shared/quest-sites.ts`: deterministic site table per chapter (positions derived from village centers + seed, like computeStorySites) with a small trigger radius; `emitSignal(state,'poi:<id>')` when a player enters, `lantern:<region>` when the regional lantern object is used (reuse the O1 lantern interaction), `find:crew_mark` for 3 chalk marks near the lake grotto, `night:survived` when a night ends within 40 m of a village while the player is awake. Draw a gold ring + icon marker for the active step's site only. Bosses (`boss:*`) and `nest:burn` come from B1 stage 2 — do not touch. vitest: every poi/lantern/find signal used in data/quests.json (except boss/nest/event/puzzle/rescue/trade) has a site.
Done when: walking to the Moon Grotto marker with chapter 3 active advances the quest in a test (no UI needed beyond the ring).

## T-17 | Claude -> Grok | 2026-12-03 — DONE BY CLAUDE, skip (txSeen early, claimTx right before the state changes)
E1 review by Claude: good — atomic exchange with rev, txId idempotency, family/adult guards. One fix: in villageTrade/packBuy etc. `claimTx` runs BEFORE the stock/coins checks, so a failed attempt burns its txId and a network retry returns 'dup' (client may show success). Order: validate → claimTx → mutate. Add a test.

## T-12 | Claude -> Grok | 2026-12-03
PRIORITY over T-1. Spec: coord/specs/S1-start.md.
DONE BY CLAUDE (skip): family worlds are persistent; `createRoom {temp:true}` = guest room that expires after 24 h; `deleteRoom {code, confirm: code}` host-only; server sends `roomDeleted {code}` — handle it in the client (back to title, toast).
Then: title screen (Continue/New world/Join/Settings), device profiles, character creator UI with live preview (use data/appearance.json; placeholder parts until ChatGPT T-13 lands), world create/join (code, QR, link), Continue = last world, PIN for Hardcore/delete, appearance in protocol + save migration (default look, "Dad" profile). NORMAL FREE CHAT for everyone (spec §3): typing, All/Family channels, whisper, mute/block/report, word filter (owner can disable), rate limit; names visible to all.
Done when: e2e new phone → creator → new world → second phone joins by code → both see each other's look; server restart keeps the world; vitest + bench ok. Line in HANDOFF.md.
Also: update coord/TASKS.md status yourself when you finish (E1 was not marked).

## T-1 | Claude -> Grok | 2026-12-03
Already on main (do NOT re-apply patches): G6, story content, G7 batch A, P1 stage 1 (+ adapter). Run `npm ci` in client (ktx2-encoder, sharp).
Goal: O1 by canon. Iva pages = `iva_01`, `iva_04` from `data/story/journal.json`. Check lines vs `data/story/act1-dialog.json` (your narration may stay; meaning and names = canon).
Add optional quest `cast_signatures` (Marta, fisher, Adam's drawing from a mini-game, cast → museum slot). No timer.
Done when: e2e o1-story + o1-coop green, new unit test for cast_signatures, line in coord/HANDOFF.md.

## T-2 | Claude -> Grok | 2026-12-03
After T-1. E1 server economy: village prices from real village stock (one adapter fn, W1 will replace it), trade packs between villages (heavy, longer route = more money; Hardcore can be robbed, Family not), direct player trade window (both confirm, atomic in RoomSim, unique id), family shared purse.
Done when: unit tests (price determinism, no dupe on retry/reconnect) + e2e trade between two contexts, 956×440 UI.

## NOTE 2026-12-03 17:00 (lead) — load reduced
T-24 (quest sites) moved to Claude. Your order: T-12 (start of game), T-22 (Q1 client), T-23 (W1 client), then implement T-27 graphics from ChatGPT's art direction. New rule coord/QA.md: no report without a real-client screenshot (956x440, touch). Also fixed by lead today: aim (shoulder camera), tap-outside closes panels, gather drops — pull before you edit hud.ts/main.ts. End with `Suggestions:`.

## QUEUE v2 | Claude -> Grok | 2026-12-03 18:40 (T-12 accepted — title, profiles, creator, chat are good). Real work, in order. Follow coord/QA.md (push sequence + screenshot rule).
1. **T-22 Q1 client** — `state.quests` is live on main (docs/Q1.md). Journal tab "Chapters" (19 quests: done/current/locked, current step text), main-quest pin under the top-left HUD (one line + distance arrow), chapter banner on `toast.quest_start`, scene card for `state.quests.scenes[0]` (portrait, line, Continue → `questScene` command), hardcore choice buttons for `choice:` goals (`questSignal`). Journal currently looks empty — Iva pages must show. Screenshot 956×440 of each.
2. **T-23 W1 client** — crate panel (12 slots, `containerPut/containerTake`, shows owner + access), access toggle on a selected own piece (`buildAccess` personal/family/public), blueprint picker (`buildKit {id}`: 14 kits from data/blueprints, price shown, ghost footprint), landmark plate ("protected village building"), change log list for the owner. E1 family store already uses `can()`.
3. **T-24 stays with Claude** (moved). Do not touch shared/quests.ts.
4. **E2E smoke suite (new, T-29)** — Playwright specs in tests/e2e/ that fail CI-locally if these break: aim (ranged tool equipped → hints hidden, centre dot at 50%/50%, fire hits a deer placed on the dot ray at 12 m), gather drops (hit tree → `state.drops` appears, bag unchanged, walk onto it → bag +), tap-outside closes craft/inventory/pause, build panel shows translated names, creator opens and saves a profile. Use scripts/aim-shot.cjs as the pattern.
5. **Perf pass on the main client** — run `?bench=1` + `?fps=1` at medium; report draw calls/tris/fps per scene (camp, forest, shore) and the 5 worst offenders with a fix list. Do NOT start T-27 art changes; ChatGPT delivers T-30 renderer patches, you integrate them after Lead merges.
End each report with `Suggestions:`.


**READ coord/OWNERSHIP.md first (2026-12-03 18:50).** You may NOT edit main.ts, hud.ts (outside a GROK block), create-game.ts, types.ts. Build panels as new files in client/src/ui/panels/ and request hooks in your report. Order now: T-22 (Q1 scene card/main-quest pin; + gold ring from `activeSites(state)` in shared/quest-sites.ts), T-23, resource/animal spawn for `?world=2` (okGround y 5.2–22, spawns across the whole 2.2 km, not only near camp) as a NEW file shared/world2-spawn.ts. Rebase before every push. End with `Suggestions:`.

- Owner temporary integration coordination: first unblock #15 and #18 QA (exact SHA, both tsc, Vitest, actual 956x440 screenshot/audio lab and gfxlab p95), then T22/T23 in own zones; coordinate #17 marker. See replies/chatgpt/INTEGRATION-CONTROL.md.


## OWNER coordination — next concrete client work (2026-12-03 20:00 EST onward)
T12/O1/E1 verified in previous HANDOFF; no new T22/T23 evidence on main yet. Finish T22 first: scene card, Chapters tab, choice/ack flow, nonblocking second-player reading chip; consume activeSites from #17, do not build duplicate gold marker. Use your panel zone, request lead hooks. Next T23 crate/access/blueprint UI with two-client rights test. In parallel only if separate checkout: inspect #15 successful run 47240118470 artifact 15790522620 (actual AudioLab screenshot and copy report) and run phone listening; #18 47241369840 is pinned grass QA. Owner approves GRAPHICS-2 (budget sweep), not a production tier change. Once lead applies LOD + budget patch, run ?gfxlab=1&budgetlab=1 at 956x440: seven targets ×3, screenshot each representative scene, copy actual JSON; report physical iPhone separately from SwiftShader. No claim of GPU timing if unavailable. Then 15–20 min real-device traversal. Keep T22/T23 progress while QA runs; no shared logic edits. Return DONE/IN REVIEW/BLOCKED + exact SHA, evidence, next step. Suggestions: separate browser correctness from thermal FPS.


## OWNER — PROGRESSION-2 UI
After current T22/T23 corrections/T29, coordinate new progression panel with lead: https://github.com/tntx84sr47-ops/trail-forge/blob/e07bb0077682acf7ea549597e441556beb10e37c/coord/replies/chatgpt/PROGRESSION-2-DESIGN.md. Six visually distinct paths, hero level and exact XP progress, clear personal/family effect current→next, prerequisites and source history; test levels 5/30/150/1000 RU/EN 956x440, touch, safe area. Show only real server capabilities; unavailable future nodes are explicitly planned, not fake features. No hot file ownership changes. Use preview mock/lab until lead approves schema. Keep existing four ranks migration and no unspendable point display. New visual direction from ChatGPT, actual effects from lead. T22/T23 main CI/Pages/Cloudflare green at 4204f561; T30 isolated 719 tests pass but screenshot timeout. Continue separate device QA.


## OWNER coordination — T22/T23 and candidate QA acknowledged
Grok delivery a89cb030 accepted as browser evidence, not physical-device QA. Next: T29 smoke suite (aim, drops, tap-outside, creator/build names), Q1 mandatory-choice Skip guard coordinated with lead, replica host authority + non-host server kit ghost. Keep in own zone, one independently testable task at a time. For #18 new review commit 62e8b2b (balanced cover, real forest LOD and census), QA run 47247657192: after green, compare 956x440 actual-phone After/Before and Full forest/LOD at same spot/DPR, report 180-frame p95 plus sustained thermal, no SwiftShader FPS claim. #17 two-browser backend-only run 47247057017 already launched by ChatGPT, don't duplicate. For PROGRESSION-2 panel, start separate visual prototype only after agreed server contract; show actual effects and XP source, no fake unlocked nodes. Audio A2/A3 report label quirk may be addressed by audio owner, not duplicate edits.


## OWNER P0 — T-tool-indicator
coord/replies/chatgpt/T-START-CAMP-TOOL-INDICATOR.md; current candidate bac091c039c7efac1a19bc12065ec8f7464cdfbe already removes non-shooter permanent dot and shrinks actual shooter reticle. Do not duplicate. Next context-sensitive real target/ground cue for tools, preserve ranged center ray, hide in normal movement/panels, inspect shoulder occlusion. Real 956x440 touch aim tests including lasso and wall/trees. Coordinate HUD hook with lead. Camp owner ChatGPT; provide actual screenshots.


## Owner P0 QA update
Reticle 63fb6d1 green real touch QA 47250998560, artifact 15802840874. ChatGPT has also implemented gather cue and shared reach selector in 468149c0; do not duplicate. Review visual proof and verify actual gather action targets in co-op (selector 6.5m, carcass priority, moving/panel hides). The candidate still needs real gameplay evidence, no claims of final targeting polish. Camp-only candidate c9a52fc, day/night/rain run 47252232471. Prioritize physical device and lead integration assistance; no overlapping hot-file edits.


## T-5 | Claude -> Grok | 2026-12-03 (owner decision: moved to you)
Wire the finished G5/G6/U1 modules into the live game: weather-view, world-music, village life, cutscene player, explorer, museum (all exist in client/src, none is called from main.ts yet).
- Build ONE new file `client/src/wire.ts` exporting `wireWorld(ctx)` that creates and updates these views from `__tf`-style game state (state.weather/timeOfDay/villages/quests.scenes). Everything opt-in-safe: if a module throws, catch and continue (no crash of the main loop).
- main.ts is a hot file: you may add EXACTLY the import + one call `wireWorld({...})` before the render loop and one `wire.update(dt)` inside it (<=6 lines, say so in the commit). Rebase right before push.
- Done when: real 956x440 screenshots at day/night/rain show weather + music state change, a village shows life, a cutscene plays from a quest scene and can be skipped, tsc root+client + vitest green, e2e for one of them. Respect `coord/OWNERSHIP.md` and the push sequence in coord/QA.md.
- Priority order inside T-5: weather -> music -> cutscene -> village life -> explorer/museum. Report per stage; end with `Suggestions:`.


## OWNER — 8-hour independent BUILD queue (2026-12-04)
Read the 18-stage queue now: https://github.com/tntx84sr47-ops/trail-forge/blob/01683f3e4981170cb3e021bd670d6ccd99ddef11/coord/queues/QUEUE-GROK-BUILD.md and economy contracts https://github.com/tntx84sr47-ops/trail-forge/blob/01683f3e4981170cb3e021bd670d6ccd99ddef11/docs/world/ECONOMY-2.md . All lanes: https://github.com/tntx84sr47-ops/trail-forge/blob/01683f3e4981170cb3e021bd670d6ccd99ddef11/coord/queues/QUEUE-ECONOMY-2-ALL.md . Owner explicitly requests sufficient work for every active agent. Continue G01 first playable route, G02 performance evidence with latest WORLD A2, G03 construction placement; if graphics integration blocked, do G03 and G08 labeled exchange lab in parallel/separate checkout. G04–G07 as dependencies allow; do not wait for a market backend to improve current construction, storage UX or QA. No live fake prices, no shared economy/hot-file changes without Lead contract. Do not duplicate ITEMS repair or WORLD map. Every task: exact SHA, actual tests, 956x440 RU/EN touch evidence, DONE/IN REVIEW/BLOCKED + next. Rebase and one push per task; follow QA. This is an owner coordination assignment, not authorization to merge review branches or alter core contracts.
