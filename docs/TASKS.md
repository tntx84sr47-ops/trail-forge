# Trail Frontier — master task checklist

Protocol: closed only with in-repo evidence (test name, `docs/shots/<id>-*.png`, or log). Mock ≠ done.

## P0–P6
- [x] Closed previously with evidence in docs/shots, docs/perf.json, vitest/playwright (see git history)

## P8 — In-game feedback (owner phone-first) — DO FIRST
- [x] **P8.1 Report problem** — pause menu button; packs screenshot + last 200 console lines + sanitized `__tf.state` + build sha + screen + quality into ≤6KB base64 code; Copy / Save screenshot / Copy error log
  - Evidence: test `tests/bug-report.test.ts`; shot `docs/shots/P8-report.png`
- [x] **P8.2 Global onerror toast** — «Error, tap to report»
  - Evidence: `window.onerror` → `hud.showErrorReportToast()` in `client/src/main.ts`
- [x] **P8.3 What's new + version**
  - Evidence: `data/changelog.json`; menu UI; shot `docs/shots/P8-whats-new.png`

## P9 — Safety & parental controls
- [x] **P9.1 Chat** — quick phrases/emoji only (`data/chat.json` RU/EN); no free text/links/uploads; nicknames from list
  - Evidence: `tests/parental.test.ts` free-text rejected
- [x] **P9.2 Profiles child/adult + parent PIN** (Hardcore, settings, purchases, external links)
  - Evidence: parental tests PIN gate; shot `docs/shots/P9-parental.png`
- [x] **P9.3 Break reminder 45m + quiet hours** (PIN-configurable)
  - Evidence: `tests/parental.test.ts` break/quiet
- [x] **P9.4 No analytics SDKs; Google Fonts local**
  - Evidence: no remote font/analytics URLs in client; fonts under `client/public/fonts/`
- [x] **P9.5 CI photo ban** — script rejects `*.jpg` >300KB outside allowlist
  - Evidence: `scripts/check-no-photos.mjs` in `npm test`

## P10 — Port legacy content
- [x] **P10.1 docs/PORTING.md** table old→new→status→evidence
- [x] **P10.2 data/*.json + shared/** for science, gear, horses, homestead, pets, natives
- [x] **P10.3 /legacy/** tower + Pets/Adam buttons — `legacy/index.html`

## P11 — Family parent+child
- [x] **P11.1 Co-op** shared base/storage; large child hints; Helper send goal/gift
  - Evidence: `tests/parental.test.ts` helper gift; shot `docs/shots/P11-coop-child.png`
- [x] **P11.2 Pet Luna** follow/fetch/find/help capture; feed/walk
  - Evidence: pet tick + `petCommand` tests
- [x] **P11.3 Photo mode** frames/stickers → Album in IndexedDB only
  - Evidence: `client/src/save/photo-album.ts`; shot `docs/shots/P11-photo.png` 844×390

## P12 — Audio, a11y, auto-quality
- [x] **P12.1 CC0 audio** wind/water/footsteps/birds/night/UI + 3 loop tracks; volume/mute; start after first touch
  - Evidence: `client/public/assets/audio/*`; `Ambience` unlocks on first pointerdown
- [x] **P12.2 A11y** text size, contrast, one-hand, colorblind, vibrate
  - Evidence: `tests/p12-a11y-audio.test.ts`
- [x] **P12.3 Auto quality** FPS 10s → high/med/low; battery <20% / background → 30fps saver
  - Evidence: auto-Q + batterySaver in `client/src/main.ts`; command tests

## Final delivery (after P8–P12)
- [x] Live game link + 5×1-min owner phone QA script — `docs/OWNER_QA.md`

## Acceptance rework (Claude stage reject) — R1–R7

Protocol: task → code → test → browser 844×390 + 390×844 → `docs/shots/<id>-*.png` (open & confirm non-black) → commit → push → check → next. No owner questions.

- [x] **R1 Non-black 3D frame** — headless Chromium + SwiftShader must show a non-black world canvas from world entry. Evidence: `tests/e2e/nonblack.spec.ts` (6 scenes); shots `docs/shots/R1-*.png`
  - Evidence: `tests/e2e/nonblack.spec.ts` passed; 12 shots `docs/shots/R1-{camp,trees,lake,village,walk,lowq}-{land,port}.png`
- [x] **R2 Readable world graphics** — A-frame tent (not cone), tree crowns visible above trunks, terrain splat not flat mono. Evidence: shots `docs/shots/R2-*.png` + visual assert in nonblack/graphics check
  - Evidence: `tests/e2e/r2-graphics.spec.ts`; `docs/shots/R2-{tent,crowns,terrain}-{land,port}.png`; tent group `camp-tent` ≥5 children; unlit crowns + splat attribute (not vertexColors)
- [x] **R3 Thought bubbles** — NPC/companion bubbles in DOM with non-empty phrase text. Evidence: test + `docs/shots/R3-*.png`
  - Evidence: `tests/e2e/hud-markers.spec.ts`; `docs/shots/R3-thoughts-{land,port}.png`
- [x] **R4 Presence triangles** — on-screen presence markers for Adam + nearby ally/NPC. Evidence: test + `docs/shots/R4-*.png`
  - Evidence: `tests/e2e/hud-markers.spec.ts`; `docs/shots/R4-presence-{land,port}.png`
- [x] **R5 Hotbar active slot** — `window.__tf.state.activeSlot` (and hotbarIndex) readable; tap/equip switch confirmed by test. Evidence: `tests/e2e/hotbar-slot.spec.ts` or vitest + shot `docs/shots/R5-*.png`
  - Evidence: `tests/active-slot.test.ts` + `tests/e2e/hud-markers.spec.ts` + `tests/e2e/core.spec.ts` (command + pointerdown slot 4); `docs/shots/R5-hotbar-{land,port}.png`
- [x] **R6 STATUS P0–P6 concrete** — replace «prior shots» with named files/tests per row. Evidence: `docs/STATUS.md`
- [x] **R7 OWNER_QA core loop** — script covers move/strafe, gather, hotbar swap, tent/crowns visible, non-black world — not only PIN/chat/photo. Evidence: `docs/OWNER_QA.md`

## Quality gates — Q1–Q5

- [x] **Q1 Dual viewport shots** — every R that needs a shot has both `*-land.png` (844×390) and `*-port.png` (390×844) non-black
  - Evidence: `docs/shots/R1-*.png`, `R2-*.png`, `R3-*.png`, `R4-*.png`, `R5-*.png`
- [x] **Q2 Vitest green** — `npm test` passes on the branch tip
  - Evidence: 178 tests passed (includes `tests/active-slot.test.ts`)
- [x] **Q3 __tf probe fields** — `activeSlot`, `hotbar`, `hotbarIndex`, `sceneInfo()` documented in DECISIONS / used by e2e
  - Evidence: `docs/DECISIONS.md` R5 row; e2e hud-markers + nonblack/sceneInfo
- [x] **Q4 Draw budget note** — soft-GL may exceed 150 drawCalls for readability; record current `sceneInfo` in `docs/perf.json`
  - Evidence: `docs/perf.json` drawCalls 292 @ medium camp soft-GL
- [x] **Q5 REVIEW_REQUEST** — blockers (true iPhone FPS proof unavailable in this VM) listed in `docs/REVIEW_REQUEST.md`
  - Evidence: `docs/REVIEW_REQUEST.md`

## Acceptance Claude №3 — A1–A8

Protocol: task → code → test → open screenshot & verify → commit → push GitHub main. No owner questions. Do not weaken owner requirements via DECISIONS.md.

- [x] **A1 Craft-hint thought clouds** — hero cloud ≤3 lines: «Можно сделать сейчас» (affordable + station) + «Цель» have/need/missing; tap icon opens craft; tap cloud pins/cycles goal; others show goal icon only; chat = separate speech bubble 4s. Logic: `shared/hintsFor` vitest ≥12. Evidence: `tests/hints-a1.test.ts`; `tests/e2e/a1-craft-hints.spec.ts`; `docs/shots/A1-craft-hints-{land,port}.png`
  - Evidence: `tests/hints-a1.test.ts` (14 cases); e2e passed; shots opened — land shows «Можно» icons + «Цель: 🛖 Палатка» + «Hi!» speech; port shows same cloud
- [x] **Controls/UX (priority over A2–A8)** — L/R wish fix (`forwardOf`/`rightOf`); floating stick; look swipe; mobile HUD/settings/lefthand. Evidence: `tests/controls-direction.test.ts`; `tests/e2e/stick-direction.spec.ts` (8×4 + swipe + multitouch); `docs/shots/C-{stick,hud,aim,settings,lefthand}-land.png`
  - влево/вправо исправлено, тест stick-direction зелёный на 8 направлениях × 4 угла камеры
- [x] **V1–V9 Living villages** — economy, staged builds, utility AI, growth, caravans, raids, player quests, catch-up, panel. Evidence: `tests/villages-v1.test.ts` (29); `docs/shots/V-{day0,day5,day20,stages,caravan,raid,panel}-land.png`
- [x] **Z Zoom lock** — viewport meta, CSS touch-action, gesture/dbltap preventDefault, zoom-reset banner. Evidence: `tests/e2e/zoom-lock.spec.ts`; `docs/shots/Z-zoom-lock-land.png`
- [x] **G Graphics** — ART.md palette/light rules; ACES/hemi/PCFSoft/fog/sky; grass splat; flora/water/camera/quality tiers; ≤150 draw calls. Evidence: `tests/e2e/g-graphics.spec.ts`; `docs/shots/G-{camp,forest,lake,village,sunset,florida}-land.png` + `G-style-ref-land.png`; `docs/ART.md`; `docs/CREDITS.md`
- [x] **J1–J3 Jacqueline companion** — AI follow until first child login; Come/Stay; claim once; offline sleep. Evidence: `tests/jacqueline-j1.test.ts`; `tests/e2e/jacqueline.spec.ts`; `docs/shots/J-{follow,firstlogin}-land.png`
- [ ] **A2–A8** — remaining body not present in Claude №3 message; will run immediately when pasted

## Claude №6–7 — done

- [x] K1–K7 (PWA, saves, action feel, signposts/horse, child mode, away report, skills)
- [x] M1–M3 (multiplayer client stage 1, shared multi-player API)
- [x] Q2–Q5 (building, trade route, Florida seasons/photos, procedural sound) — Q1 covered by earlier gates
- [ ] Multiplayer stage 2 (authoritative server wired to client) — Claude's zone

## Claude №8 — R1–R5 — done
- [x] R1 stale e2e specs updated · [x] R2 craft/backpack/swim e2e + shots · [x] R3.1–R3.5 known issues · [x] R4 emoji → SVG icons, RU «Действие» · [x] R5 lighting/atmosphere (before/after shots; real-iPhone FPS not measurable here)

## Claude №11 — M4, R9, M5
- [x] Patches 01–12 · [x] M4 worldTick/playerTick · [x] R9 set-7 art (screens, sky, ribbons, building pictures, UI kit, HUD bar icons)
- [x] FPS overlay `?fps=1` (phone number pending from owner) · [x] M5 multiplayer client on protocol v2 (guest build/world-AI limits in REVIEW_REQUEST)

## G1 — World render overhaul — done (phone FPS not measurable here)
- [x] 0 `?bench=1` + BEFORE numbers · [x] 1 ground · [x] 2 water · [x] 3 vegetation (wind, trample, imposters) · [x] 4 light/atmosphere · [x] 5 weather · [x] 6 quality (Auto/saver)
- [ ] Audio patches `audio-1-A1.patch`, `audio-2-A2-stage1.patch`: not received — please re-attach

## D1 — Multiplayer Live
- [x] **D1-A** deploy-server workflow in docs/workflows (green skip without secrets; owner copies it to .github/workflows), `/health`, `server/cf/server-url.txt` → `VITE_TF_SERVER`, `?server=` override — `.github/workflows/deploy-server.yml`, `tests/e2e/d1-live.spec.ts` (health)
- [x] **D1-B** Play together UI: big code, Share/copy, `?room=` auto-join, claim Jacqueline, reconnect, unreachable → solo, RU/EN, limit 4, TTL 24 h — `tests/d1-hub-limits.test.ts`, `tests/d1-client.test.ts`, e2e `d1-live`; shots `docs/shots/D1-*.png`
- [x] **D1-C** e2e vs `wrangler dev` (`docs/workflows/e2e-multiplayer.yml`), traffic measurement (`docs/MULTIPLAYER.md`: 14.3 / 18.8 KB/s per player at 2 / 4), `docs/DEPLOY-CLOUDFLARE.md` (phone + browser only)

## E2E repair (D1 follow-up)
- [x] b2-levelup, k3-action-feel (Action is hold-to-work: specs now hold the finger), r4-icons en/ru (toasts recorded by an observer, gathering toast comes when the hold ends), h12-windows (real bug: double tap on ✕ leaked to the Craft button under it, fixed in `hud.ts`; spec sends the double tap as one burst)
  - Evidence: full `npx playwright test --workers=1` = 76 passed, 1 skipped (K1 PWA production-build spec skips itself without a prod build)

## S1 — iPhone landscape (17 Pro 874×402, Pro Max 956×440)
- [x] Safari page zoom blocked (gesture*, multitouch, 16 px inputs, visualViewport reset) — `screen-fix-iphone` patch
- [x] Name plates ("Jacqueline · companion") slide off the action hint / gather card; edge plates respect left/right safe-area — `tests/e2e/s1-iphone-landscape.spec.ts`, shots `docs/shots/S1-iphone-*.png`
- Not verified: real Safari/Dynamic Island (Chromium reports safe-area 0), pinch/zoom behaviour on a real iPhone

## Third patches (A2 stage 2, G3 buildings/villages/camp, G2 animations)
- [x] Applied 13 commits (tsc, vitest 508/508).
- [x] Bench before/after (`docs/RENDER.md`); hill draw calls 154 -> 148 via `FAUNA_MESH_BUDGET`.
- [x] Edge-arrow overlap on 956x440 / 874x402 (S1 e2e covers world plates and edge arrows).
- [x] Swipe on a name plate turns the camera (H1 e2e).
- [x] Full e2e: 73/78 first run, 5 triaged and fixed; affected files re-run green.

## G4 applied
- [x] g4-part1, g4-part2 (particles, fxlab, album cards, loading screens, horses, flipbooks); bench max 147 calls; K3 shake restored.
- [ ] fourth-P1-stage0.patch: waiting for the file.

## O1 — story slice (prologue, chapter 1, chapter 2), profiles, museum, little games
- [x] `shared/story.ts` + `shared/profiles.ts`: Crossroads Lantern, Iva's page, mistlings, moon fawn x2, Marta (bridge or deal), Il (boat then net, solo/sequential), lake brightening, diary "Lantern at the bottom". 16 unit tests (`tests/o1-story.test.ts`).
- [x] Client: `client/src/story/story-world.ts` (lantern, stream, bridge/rope, boat, net, lazy Marta/Iva/fawn/Il), `client/src/ui/o1-ui.ts` (card, prompt with Il's rhythm, profile cards, museum grid, three little games).
- [x] e2e `tests/e2e/o1-story.spec.ts` (real CDP touches) = QA01–QA16 (`docs/o1/QA.md`) at 956x440 and 874x402.
- [ ] Not O1: Lake Lantern (chapter 3), quest engine/rewards (Q1), rights/storage (W1), art/sound (G5-ART, G6), album/loading/horses (U1). Mini-games are plain plates until art arrives.
- Not verified: real GPU, real iPhone (SwiftShader only).

## O1 co-op (family on two phones)
- [x] Server-side story for two players: per-owner story card, two simultaneous Il stations, station handover on leave, AI-companion helper, idempotent rewards, local-only control profile, legacy save migration. 11 unit tests on `RoomSim` (`tests/o1-coop.test.ts`).
- [x] e2e `tests/e2e/o1-coop.spec.ts`: two browser contexts against `node server/dist/tf2.mjs` (TF_TEST=1): prologue -> chapter 2 together with real touches, boat and net at the same time, one phone drops mid-Il and returns. Needs `npm run build:server` first (port 3874).
- [x] `docs/DEPLOY-RU.md`: Cloudflare server launch from an iPhone, step by step.
- [ ] Not verified: two real phones, real network latency, Cloudflare Durable Object (only the Node build of the same `RoomSim` was run here).
- [x] (done below under "O1 by canon") The canon files were already on `main` (owner applied them), so the patch files were never needed.

## O1 by canon (data/story/*.json)
- [x] Iva's pages in O1 are `iva_01` (read at the Crossroads Lantern) and `iva_04` (after Il) straight from `data/story/journal.json`: table values `@canon:page:<id>` are resolved at render time (`client/src/i18n/canon.ts`), so there is no copy to drift.
- [x] Dialogue checked against `data/story/act1-dialog.json`: every card line is now a canon line (`@canon:line:<scene>:<i>`) with the canon speaker (Dad, Jacqueline, Adam, Marta, Timothy the fisher, the fisher's wife, the ferryman). Iva is no longer a ghost NPC: until the finale she is only a diary page (canon). Narrator lines that are not dialogue stay as `story.*` texts.
- [x] Optional quest `cast_signatures` ("Signatures on Jacqueline's cast"): Marta, the fisher's wife (Timothy), Adam's drawing (new Little Explorer game "Adam's sun"), then the cast comes off at the campfire into the museum (`signed_cast`). No timer. State `story.cast`, hook `jacquelineCastOff(state)`.
- [x] Loading tips: the boot screen in `client/index.html` shows a random tip from `data/story/tips.json` (RU/EN as the game, injected by `client/vite.config.ts`).
- [ ] Not done on purpose: night defence and rope/boat recipes (`ch1_night`, second line of `ch1_done`) belong to Q1; the Lake Lantern (chapter 3) is not developed.
- [ ] Open: the 3D model of Jacqueline has the cast on her LEG, the canon text says ARM ("одной рукой", "рука как новенькая"). The text is canon and unchanged; the owner decides which one to change. The leg cast mesh is not hidden when the cast comes off (needs the art owner).

## E1 — trade and economy on the server
- [x] `shared/market.ts`: live village prices from real stock (adapter `villageMarket`), buy/sell quotes that move per unit, trade packs with route hint, atomic two-player exchange, family store, village-chest parcels, `txId` idempotency. 19 unit tests (`tests/e1-market.test.ts`) over `RoomSim`: price determinism, no buy/sell loop profit, repeat/drop do not dupe, packs Family vs Hardcore, whole-swap failure, save/load.
- [x] Client: `client/src/ui/e1-ui.ts` (market: Goods / Packs / Parcels; exchange: Players / Family store), menu buttons, auto-open of the exchange for the invited phone, RU+EN texts with kid variants.
- [x] e2e `tests/e2e/e1-market.spec.ts`: two browser contexts, 956x440, real CDP touches: sell at the market, repeated txId charges once, buy a pack, Family refuses a steal, direct exchange with a stale confirm, deliver the pack, phone drop cancels the exchange. Screenshots `docs/e1/*.png`.
- [ ] Not E1 (other authors): W1 rights and warehouses (hooks: `villageMarket`, `canUseFamilyStore`), Q1 quests, B1 combat, art and sound.
- [ ] Open: NPC barter dialog is still a separate price system; 4 villages per map; no pack drop on death, no NPC raiders; no in-world market stall art.
- Not verified: real GPU, real iPhone, two real phones, real network latency, Cloudflare Durable Object (only the Node build of RoomSim).

## T-12 — S1 start of game (title, profiles, creator, worlds, chat)
- [x] `tests/e2e/s1-start.spec.ts` (new phone -> creator -> world -> second phone joins by code -> both see each other's look; restart keeps the world), `s1-chat.spec.ts`, `s1-sizes.spec.ts` (844x390 / 874x402 / 956x440); unit: appearance, hub, client net, profiles
- [ ] Not done: drawing of eyes/face/hat/backpack/cast/freckles/accent (T-13 art), mirror in camp, world export, offline world upload, mode switch after creation
- Not verified: real iPhone, real GPU, QR scanning, Cloudflare DO

## T-22 — Q1 client (scene card, main-quest pin, gold ring, chapter banner, Chapters tab)
- [x] `client/src/ui/panels/{q1-data,quest-ui,chapters}.ts`; unit `tests/q1-client.test.ts` (9); e2e `tests/e2e/t22-quest-ui.spec.ts` (real touches, 956x440, chapter 3 -> scene -> chapter 4 pin, Chapters tab, Iva diary tab still there); shots `docs/shots/t22-*.png`
- [ ] Needs the lead: engine stall for steps whose goal is `scene:<id>` (see docs/requests.md, T-22)
- Not verified: real iPhone, real GPU (SwiftShader only)

## T-23 — W1 client (crate, access, kits, change log, landmark plate)
- [x] `client/src/ui/panels/{crate-ui,build-ext,landmark-ui,rights-view}.ts`; unit `tests/w1-client.test.ts`; e2e `tests/e2e/t23-crate-rights.spec.ts` (two phones: kid puts / cannot take, parent takes, access toggle, kit picker, change log); shots `docs/shots/t23-*.png`
- [ ] Not covered by e2e: landmark plate and the red "too close to a landmark" chip, kit footprint colours (code only). Online, `buildKit` needs the host's ghost (non-host phones cannot place kits yet)
- [ ] E1 `canUseFamilyStore` -> `can()` one-liner is in `shared/market.ts` (lead-owned file), not done by me

## World 2 spawn
- [x] `shared/world2-spawn.ts` (`spawnWorld2Resources`, `spawnWorld2Animals`) + `tests/world2-spawn.test.ts`; not wired into `create-game.ts` yet (hot file, see docs/requests.md)

## T-29 — E2E smoke suite
- [x] `tests/e2e/t29-smoke.spec.ts` (956x440, real CDP touches, 5 tests, ~2 min on SwiftShader): aim (dart rifle: hint clouds empty, centre dot within 2 px of 50%/50%, Aim+Fire shown, `aimTargetId` = a deer placed 12 m on the shoulder-camera ray, real tap on Fire raises `captureScore`), drops (hold Action 4.5 m from a tree: the first pile appears while the bag is unchanged, stays when the player walks 8 m away, walking onto it adds exactly its qty), tap-outside (craft, bag, pause close by a real tap on the world), build names (every `[data-b]` label translated, no raw id/underscore, Cyrillic only in RU; language flipped by tapping the chip), creator (open from the menu by touch, change hair and top colour, Done saves `tf.heroLook.v1`, survives a reload). Screenshots `docs/shots/t29-*.png`.
- How to see it: `npx playwright test tests/e2e/t29-smoke.spec.ts --workers=1` with the client dev server on 4851.
- Not verified: real iPhone/GPU. The tests pin the deer and re-apply the pitch every 20 ms (the SwiftShader game runs at ~3 fps); they prove browser correctness, not feel.
- Tooling note: a long-running `vite` dev server can keep serving a stale `shared/*.ts` after `git pull --rebase` (it served a create-game.ts without ground drops). If an e2e disagrees with a unit test, restart the dev server first.

## Perf pass (queue v2 #5)
- [x] `docs/qa/PERF-PASS-GROK.md` + `docs/bench/grok-956x440-72aa4e9.json` + `docs/qa/perf-offenders.cjs`; fix list only, no render code changed (T-30/T-27 belong to others)
- How to see it: `node docs/qa/perf-offenders.cjs` with the dev server on 4851
- Not verified: real GPU/phone frame times
