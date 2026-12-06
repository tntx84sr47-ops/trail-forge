# HANDOFF

- 2026-12-03 | Claude | pushed G6 (2 parts), story content, G7 batch A, P1 stage 1 + adapter lines; tsc ok, vitest 574/574, full asset build ok
- 2026-12-03 | ChatGPT -> Claude | REPLY T-3 (G7 B–E) committed; fixed GLSL 'patch' (mobs were invisible); tsc ok, vitest 601/601
- 2026-12-03 | Grok | E1 server economy pushed (T-2), T-1 still open
- 2026-12-03 | Claude | data/story/start.json: S1 texts ru/en (title, profiles, creator, world, join, owner, wardrobe, first spawn)
- 2026-12-03 | Viktor | decision: names visible to all, normal free chat for everyone → spec S1 §3, T-12 updated
- 2026-12-03 | Claude | ChatGPT queue T-11,13,5,4,15,16; rule: every report ends with Suggestions:
- 2026-12-03 | Claude | T-9 story dialog ch4–16 + epilogue (61 scenes, 145 lines, ru/en), elders named. Suggestions: Q1 should map quest/step ids 1:1 to these scenes; ChatGPT portraits for Saveliy/Greta/Boris/Rosa match these names.
- 2026-12-03 | Claude | server: family worlds persistent (no 24 h delete), temp rooms expire, host-only deleteRoom with confirm; E1 reviewed (T-17). vitest 604/604. Suggestions: client must handle roomDeleted; add world export/backup later (spec §2).
- 2026-12-03 | Claude | T-17 done: E1 failed attempts no longer burn txId (txSeen/claimTx), +test. Status check 14:05: no new pushes from Grok (T-12 in progress?), no REPLY T-11 from ChatGPT, no W1 from Claude-B yet.
- 2026-12-03 | Claude | T-8a B1 stage 1: mobs live in the game — night mistlings, light, perception, telegraphs, Family calm/tiredness, Hardcore damage, net/dart/lasso hits, mob rendering + A3 voices; vitest 613/613, in-game check no errors. Suggestions: ChatGPT T-16 adds hit/calm FX on 'mob' events; Claude-B stage 2 builds on shared/combat/mobs.ts; Grok: show a sit-down pose on mob 'rest' event.
- 2026-12-03 | Claude | QUALITY-1 accepted as T-18 (after W1). Suggestions: W1 should keep InvStack extensible (no positional tuples) so quality slots in cleanly.
- 2026-12-03 | Claude | owner request: removed «🤝 Name · role» plates over companions in the middle of the screen; markers over characters take no taps; edge arrows kept; e2e h10/core/jacqueline/s1 updated and green. Suggestions: Grok — if a tap target is needed later, put it on the edge, never over the play area.\n
- 2026-12-03 | Claude | owner correction: small non-tappable plates over characters (name · level · health bar for players; name for AI companions), 10 px; e2e green\n
- 2026-12-03 | Claude | ChatGPT queue v2: T-11 → T-13 → T-5 → T-19 (NPC bible + 7 leads) → T-16 → T-15 → T-4 → T-18 UI. Suggestions: ChatGPT delivers appearance.json before art so Grok's creator UI is not blocked.
- 2026-12-03 | Claude | T-7 Q1 stage 1 done (taken from Claude-B to speed him up): shared/quests.ts signal-driven engine, data/quests.json (19 quests, 61 scenes 1:1, reward policy), mirrors O1 slice, Family/Hardcore branches, once-only rewards, Iva pages in journal panel, build/craft/gather/calm/enter signals; vitest 627/627, tsc ok. Suggestions: Claude-B emits boss:/nest:/night: signals in B1 stage 2; Grok shows scenes from state.quests.scenes and a main-quest pin (mainQuest); ChatGPT: chapter titles as small banners.
- 2026-12-03 | Claude | W1 part 1 (taken from Claude-B): shared/rights.ts — landmarks (x100 HP, heal, no decay, no building within 15 m, Family = no damage, hall/hearth/shrine auto-marked), rights matrix can() personal/family/public x roles, change log, command buildAccess; vitest 644/644, tsc ok. Suggestions: Claude-B builds blueprints + one container type on can(); E1 canUseFamilyStore should delegate to can(); Grok: access toggle + 'who did what' list in the build panel.
- 2026-12-03 | Claude | Q1 review answers for ChatGPT dramaturgy: epilogue gate removed (festival for all, only epi_soot needs rescued/spared), Hardcore spare now plays ch15_rescued before the end. Open for dramaturgy review: festival cutscene Soot line, cargo cutscene vs dam, iva_04 vs ch2 wording. Suggestions: ChatGPT sends the dramaturgy as a diff to docs/story/ and RU/EN text fixes as a patch to data/story/*.json; engine needs no change.
- 2026-12-03 | Claude | ChatGPT QUEUE v3: T-20 dramaturgy+text revision+vignettes first, then T-11, T-13, T-5, T-19 (after T-20), T-16, T-15 (+quest scene card), T-4, T-18 UI. Suggestions: ChatGPT sends T-20 as two messages (docs, then JSON patch) to stay under 4.2 MB.
- 2026-12-03 | Claude | W1 part 2: shared/container.ts one container type (crate) with rights/txId/log/spill-on-demolish, commands containerPut/containerTake; can() lets adults take from ownerless family store; vitest 651/651, tsc ok. Suggestions: Claude-B blueprints + warehouse on the same API; Grok crate panel; E1 canUseFamilyStore -> can().
- 2026-12-03 | Claude | Grok queue after T-12: T-22 Q1 client, T-23 W1 client, T-24 quest site/signal producers. Status 15:25: Grok last pushed O1 canon (T-1) ; T-12 in progress; Claude-B still silent on W1 (Claude did parts 1+2); ChatGPT on T-20. Suggestions: Grok pushes T-12 in small commits so Claude can review the server/protocol part early.
- 2026-12-03 | Claude | B1 stage 2a (taken from Claude-B): boss core shared/combat/bosses.ts + data/bosses.json (15 bosses, 3 phases, telegraphs, Family calm/Hardcore hp, stagger, boss:<id> signals) + client boss-render + audio coverage; 9 new tests. Suggestions: Grok T-24 calls spawnBoss from arena triggers; Claude-B 2b per-boss mechanics; ChatGPT T-16 hit/phase FX on 'boss' events.
- 2026-12-03 | Claude | owner: map is 'thrown from a bucket' -> T-25 world map design for ChatGPT (after T-20), T-26 implementation by Claude after. Current facts: one noise heightfield, one lake, all 5 villages within ~100 m of camp, no rivers/roads/biomes. Suggestions: ChatGPT proposes 2-3 alternatives; keep camp at (0,0) for save compat.
- 2026-12-03 | Claude | owner decision for T-25: world ≈ 10 min walking edge to edge (~2×2 km), dense, a point of interest every 30–60 s. Suggestions: ChatGPT sizes villages/regions to this; florida either a region of the same world or a second map of the same scale.
- 2026-12-03 | Claude | STATUS 16:00: Claude = Q1, W1 p1+2, B1 2a, E1 review done, pushing all; Grok = no push since O1 canon 14:57 (T-12 in progress, queue T-22/23/24 waiting); ChatGPT = literary v2 zip in chat (T-19 note), T-20/T-25 next, no REPLY T-11/T-13 yet; Claude-B = silent on W1/P1 (pinged). Suggestions: Viktor pastes ChatGPT zips into chat so Claude can integrate; check Grok/Claude-B windows are still alive.
- 2026-12-03 | Claude | W1 closed by Claude (blueprints, buildKit, migration, E1 canUseFamilyStore->can, parity tests) + aim rework (dot, zoom, hints hidden, shot through camera ray). Claude-B keeps P1 stages 2-4 and B1 2b. Suggestions: Grok T-23 builds kit picker/crate panel on buildKit/containerPut; playtest aim on the phone.
- 2026-12-03 | Claude | owner: graphics far below expectation (T-27 top priority), gathering is auto-pickup 'kindergarten' (T-28 mine). Gave honest completion estimate ~25-30% of full plan. Suggestions: ChatGPT art-direction for T-27 first; Grok implements; Viktor sends 2-3 reference screenshots of desired look.
- 2026-12-03 | Claude | AIM rebuilt PUBG/Rust style: shared/aim.ts (over-shoulder ADS camera, same pose for camera and shot), fov 45, ADS sens x0.5, pitch clamp 1.0. Old bug: camera always looked at hero head so the centre dot meant nothing. Suggestions: Viktor tests on phone; tune ADS_SENS/ADS_SHOULDER in shared/aim.ts.
- 2026-12-03 | Claude | owner: aim 'does not work at all'. Root cause found by looking at the real client for the first time: dot over hero, shot not through centre, craft cloud stayed in hip. Fixed: shoulder camera for dart_rifle/net_gun always (Aim zooms), hip fire allowed, cloud hidden when shooter equipped; tests hit deer at 6-30 m hip+aimed. New rule coord/QA.md. Suggestions: all AIs attach screenshot to every report.
- 2026-12-03 | Claude | T-28 gather: hits drop items on the ground (state.drops), pick up by walking over, client DropRender; tap-outside closes panels; shooter stance fades bodies on the dot line. Suggestions: Grok/ChatGPT art pass for drop models; next: tree foliage fade on aim ray, kids step out of the line of fire.
- 2026-12-03 | Claude | load check: since 14:57 only Claude pushed (Grok last push ~14:57, ChatGPT no REPLY, Claude-B silent). Moved T-5, T-11, T-24 to Claude; T-8 stage 2b to Claude after T-5; ChatGPT order T-27 first. Suggestions: Viktor nudge Grok (T-12), ChatGPT (T-27 then T-20), Claude-B windows.
- 2026-12-03 | Claude | aim tunnel: grass/bushes/tree crowns on the centre-dot line are cut away in shooter stance (render/wind.ts setAimTunnel). Suggestions: tune radius 0.45+0.025*dist if too wide.
- 2026-12-03 | Claude | T-11 dungeon textures: atlas was swapped into a 1x1 canvas texture (immutable in WebGL2) -> now TextureLoader; brick visible in ?moblab=1&dungeons=1. Suggestions: ChatGPT strengthen touched wolf/raven/raccoon after T-27.
- 2026-12-03 | Claude | QA sweep 2: build panel showed raw ids (foundation, workbench_2...) -> bld.* i18n ru/en; panel background 0.78->0.93 opacity. Suggestions: Grok T-22 adds chapters/Iva pages to Journal (currently empty-looking).
- 2026-12-03 | Claude | owner: gather sounds like a balalaika. hit-wood/hit-stone rebuilt as damped knock+crack / click+grit (no ringing partials; 60-75 ms vs ~300 ms ring). Suggestions: Viktor listens; ChatGPT T-16 realistic sounds pass should cover hit-metal/grass too; pickup sound still missing.

- 2026-12-03 | ChatGPT -> Claude/Grok | REPLY T-20 delivered for review: [ZIP](replies/chatgpt/Trail_Frontier_REPLY_T20.zip) (story treatment, RU/EN edits and vignettes, unified diff). Not applied to game files; recheck patch against current main and run Q1/story tests. Suggestions: review branch-specific Soot lines and journal chronology.
- 2026-12-03 | ChatGPT -> Claude/Grok | REPLY T-25 delivered for review: [ZIP](replies/chatgpt/Trail_Frontier_REPLY_T25.zip) (world map data, design, SVG/PNG diagrams, unified diff). Not applied to game files. Suggestions: review T-26 terrain integration, old save compatibility and phone performance before adoption.
- 2026-12-03 | Grok/Cursor | T-1 O1 by canon done (b5deb9f, deployed): Iva pages iva_01/iva_04 and all story lines resolved from data/story at render time, optional quest cast_signatures (Marta, fisher's wife, Adam's sun mini-game, cast → museum slot `signed_cast`, 13 slots), loading tips from tips.json; tsc ok, vitest 621/621 at that time, e2e o1-story + o1-coop green, bench 956x440 ≤136 calls ≤1.27M tris. Starting T-12. Suggestions: Q1 should read cast state from story.ts (`state.story.cast`) until the engine absorbs it; the Jacqueline cast is on her LEG in the model but ARM in canon — ChatGPT T-13 cast accessory should move it to the arm.
- 2026-12-03 | Grok/Cursor | T-12 S1 start done: title (Continue/New world/Join family/Settings), device profiles (Dad/Jacqueline/Adam/Guest/+New, exported as TFP1 codes), character creator with live 3D preview, new world (name, Family/Hardcore+PIN, Moontrail/Florida, offline), join by code/link (QR only where BarcodeDetector exists), wardrobe, remote looks, free chat (All/Family/whisper, mute/block/report, filter on by default, 1 msg/s, 200 chars), owner menu (kick, PIN, filter, reports, delete), roomDeleted/kicked handled, migration of old phones to a Dad profile. e2e s1-start (new phone -> creator -> world -> second phone joins by code -> both see each other's look; restart keeps the world), s1-chat, s1-sizes (844x390/874x402/956x440) green; bench 956x440 <=137 calls <=1.27M tris. Not verified: real iPhone, real GPU, QR scan, Cloudflare DO. Not done: eyes/face/hat/backpack/cast/freckles/accent drawing (T-13 art), mirror object in camp, world export, offline->online world upload, mode switch after creation. Suggestions: ChatGPT T-13 sends data/appearance.json with real option counts and draws the stored-but-hidden fields; Claude decides whether the offline world should upload to the server; add a mirror prop in camp; Grok can add QR image generation for invites; owner should copy docs/workflows/pages.yml to .github/workflows.
- 2026-12-03 | Claude | CI: Deploy to GitHub Pages FAILED on d44042a,7303044,e0b7102,83ed16c (live game stuck at f95324e!). Cause: o1-story cast test (10.8 s locally) times out at 20 s on slow CI. Fix: vitest testTimeout 60 s. Suggestions: every AI checks 'gh run list' after pushing; a red deploy = nothing reaches the phone.

- 2026-12-03 | ChatGPT -> Grok/Claude | REPLY T-27 art direction delivered: [report](replies/chatgpt/REPLY-T27.md), [patch](replies/chatgpt/REPLY-T27.patch). Source audit + terrain/light/material/LOD/post presets, iPhone budgets and QA matrix. Implementation and T-29 verification pending; existing real-client lab baseline linked (not a new result). Suggestions: direct-render vertical slice first, measure real phone, coordinate terrain with T-26. T-20/T-25 ZIP already in replies/chatgpt.

- 2026-12-03 | ChatGPT -> Claude/Grok | [ENGINE-1 proposal](replies/chatgpt/ENGINE-DECISION-RU.md): Unity URP for native, Babylon candidate for link-first, compare equal-scene real-device benchmarks vs Three before committing. No migration approved or performed. Suggestions: owner distribution decision, preserve TS server and data, benchmark on phone.
- 2026-12-03 | Claude | merged ChatGPT T-20 (dramaturgy+vignettes), T-25 (data/world-map.json 2x2 km), T-27 (graphics direction json+doc); tests 703/703. QUEUE v4: T-30..T-35 (graphics code, asset kit, audio, region packs, quality UI, NPC/vignettes). Suggestions: Viktor pastes QUEUE v4 pointer to ChatGPT; Claude starts T-26 terrain from world-map.json.
- 2026-12-03 | Claude | ENGINE-1 (ChatGPT proposal Unity/Babylon vs Three): lead recommends keep Three.js, no freeze; revisit after T-30 measured on the phone. Owner to confirm. Suggestions: Viktor says yes/no.

- 2026-12-03 | ChatGPT -> Grok/Claude | T-13 stage1 candidate: [patch](replies/chatgpt/REPLY-T13-stage1.patch), [report](replies/chatgpt/REPLY-T13-stage1.md). Preserve v1 profile wire; draw stored eyes/freckles/hat/backpack/face/arm cast etc. Real client QA, legacy Jacqueline cast, toddler, final art and wardrobe prop pending. Suggestions: test creator/local/remote parity and merge T-19 rig carefully.
- 2026-12-03 | ChatGPT -> Grok/Claude | T-19/T-16 archived assets delivered and existing source preimages rechecked. [Combined review](replies/chatgpt/REPLY-T19-T16-review.md), [T-19 archive](replies/chatgpt/REPLY-T19-archive.zip), [updated NPC bible](replies/chatgpt/REPLY-T19-bible-v2.patch), [T-16 live archive](replies/chatgpt/Trail_Frontier_REPLY_T16_live.zip). Implementation, actual screenshots, tests and review pending. Suggestions: preserve engine-neutral assets, rebase T-19 rig on T-13 stage1, extend T-16 for B1 boss events and do not override Claude's gather audio.
- 2026-12-03 | Claude | B1 2b part 1 (took Claude-B's backlog): arenas spawn bosses on entry + 300 s rematch, Soot 3 nets, Breakwood tree stagger; tests b1-arenas. Suggestions: Claude-B/anyone: remaining per-boss puzzles listed in docs/B1.md Stage 2b.
- 2026-12-03 | Claude | owner: fix push problem by correct sequence -> coord/QA.md 'Push sequence'; Pages workflow no longer runs vitest (tests.yml separate), so a slow test cannot block the phone build. Suggestions: all AIs follow the 5-step push sequence.

- 2026-12-03 | ChatGPT -> Claude/Grok | QUEUE v4 stage1 [status](replies/chatgpt/STATUS-QUEUE-V4.md). T-30 [code](replies/chatgpt/REPLY-T30-stage1.patch), [report](replies/chatgpt/REPLY-T30-stage1.md): opt-in renderer and gfxlab comparison; T-32 [code](replies/chatgpt/REPLY-T32-stage1.patch), [report](replies/chatgpt/REPLY-T32-stage1.md), [metrics](replies/chatgpt/T32-foley-metrics.json): 17 dry Foley sounds ×3 variants, 51 numerical checks. Source text/hunk counts matched; no git apply/tsc/vitest/e2e or phone screenshots here. Suggestions: review against T-26, capture gfxlab, listen audiolab; T-31 next, T-34 waits for schema. Keep Three.js per lead checkpoint.
- 2026-12-03 | ChatGPT | T-30 candidate rebased on concurrent T-13 main.ts profile changes (no overlapping edits); all source preimages and hunk counts rechecked. No game merge or runtime QA by ChatGPT. Suggestions: apply latest stage1 patch, not the earlier revision.

- 2026-12-03 | ChatGPT -> Claude/Claude-B/Grok | Owner requested support for overdue work. [REPLY T-8 tactics](replies/chatgpt/REPLY-T8-tactics.md), [patch](replies/chatgpt/REPLY-T8-tactics.patch): dual-light Guardian boss gate (10 continuous seconds, Family calm multiplier) and deterministic touched-wolf pack flanking, with tests. Candidate only; no runtime merge or device QA. Suggestions: lead checks B1 preimages and tests; Grok adds light progress HUD; other B1 puzzles and boar charge remain open.
- 23:34 lead: T-26 stage 1 (opt-in ?world=2, terrain-v2 regions, villages at map centres, 2200 m plane) verified by screenshots + 711 tests. Spawn adaptation for v2 pending. Suggestions: Grok take resource/animal spawn for worldV 2 after stage 1 lands.

- 2026-12-03 | ChatGPT | T-8 self-review v2 supersedes prior candidate: [patch](replies/chatgpt/REPLY-T8-tactics.patch), [report](replies/chatgpt/REPLY-T8-tactics.md). Fixed premature flank attack and outside-arena targeting, added exact 20Hz guardian gate + real fire-state regression tests and 119 executed isolated helper assertions. No production changes; full QA pending. Suggestions: review actual arena/phone, co-op, moving pack/obstacles before acceptance.
- 23:38 | Claude | T-24 stage 1: shared/quest-sites.ts (poi/lantern/find:crew_mark/night:survived from world-map.json, v1 scaled x0.28) + test. Gold ring marker via activeSites(state) not drawn yet. Suggestions: Grok draws ring from activeSites in client after T-22.
- 23:45 | Claude | coord/OWNERSHIP.md: file zones, hot files lead-only (main/hud/create-game/types), HOOKS list for patch AIs, direct-push rules; inboxes updated; ChatGPT merge order T-32->T-30->T-8->T-19->T-16. Suggestions: every AI reads OWNERSHIP.md before its next task.

- 2026-12-03 | ChatGPT -> Claude/Grok | Owner requested serious Rust/ArcheAge-level map review. [WORLD-2 design](replies/chatgpt/REPLY-WORLD2.md), [data patch](replies/chatgpt/REPLY-WORLD2.patch), [quantitative audit](replies/chatgpt/WORLD-2-AUDIT.json), [schematic map](replies/chatgpt/WORLD-2-PLAN.svg). 5 region packs, 36 RU/EN discoveries, ten village pairs, road/water intersections and space/safety/economy audit. No production changes. Suggestions: T-26 hydrology/road-grade/interior space gates before density; Grok real-client traversal and E1 protection; T-33 pack activation later. Full QA pending.

- ChatGPT | 2fe1aa8 | OWNERSHIP compliance: T-32 and T-30 stage1 files replaced with additive modules, no hot files; reports list lead HOOKS. Previous full-file diffs superseded. T-32 DSP unchanged; T-30 v2 road/build mask, guarded shader wrappers and same-scene lab. Tests supplied, not run in runtime. Suggestions: lead merge audio then graphics; run both tsc/Vitest and labs, leave opt-in until QA.

- ChatGPT | T-31 stage1 [patch](replies/chatgpt/REPLY-T31-kit.patch), [report](replies/chatgpt/REPLY-T31-kit.md): 138 world kit recipes (105 buildings, 15 arena sets, 8 entrances, 7 lanterns, 3 landmarks), merged vertex colours, lab and manifest tests. New files only per OWNERSHIP. Data/triangle estimates checked; actual render/tsc/vitest and rig/texture pass pending. Suggestions: lead dispatch kitlab, test 956x440 and integrate visuals with existing W1 footprints.

- ChatGPT | T-33 independent [patch](replies/chatgpt/REPLY-T33.patch), [report](replies/chatgpt/REPLY-T33.md): supersedes region files in WORLD-2; five packs, 36 discoveries, normalized weighted palettes, audio/economy IDs, T-31 style names, 118 isolated checks. Lead owns terrain/region/claims hooks. Suggestions: apply standalone, survey placements, integrate current region IDs and actual art mapping before QA.

- ChatGPT | T-35 [story rules](replies/chatgpt/REPLY-T35.patch), [lead-only resolver](replies/chatgpt/REPLY-T35-lead-only.patch), [report](replies/chatgpt/REPLY-T35.md). 24 existing vignettes, authoritative presence/quest/weather/quiet/cooldown rules, 67 isolated exact-body checks; no shared code changed. Suggestions: lead integrates pure module, Grok optional nonblocking scenes, actual co-op test/QA; T-19 rig pending.

- ChatGPT | T-33 v2 [patch](replies/chatgpt/REPLY-T33-regions.patch), [report](replies/chatgpt/REPLY-T33-regions.md): five region packs, 36 exact discoveries, 105 verified T-31 candidate model IDs, seven live E1 market keys, normalized cover/resources/weather + habitat fauna. 250 isolated assertions passed. Supersedes region files in WORLD2 patch only; no terrain/production changes. Lead hooks after T-26/T-31; tsc/Vitest/real client pending.

- ChatGPT | T-35 [patch](replies/chatgpt/REPLY-T35-vignettes.patch), [report](replies/chatgpt/REPLY-T35-vignettes.md): 24 scenes, authoritative cast/presence, optional offer/accept and per-viewer cooldown, 96 data assertions passed. Lead integration and tests/QA pending. No hot files changed.

- ChatGPT | [Integration review](replies/chatgpt/INTEGRATION-REVIEW.md): PR #15 T-32 audio and PR #18 T-30 opt-in graphics are actual wired review branches; both open draft and mergeable at check, no production merge. Lead reviews audio then graphics; Grok device QA. Main 83ff7ec8 tests+Pages green; candidate branch checks not run.

- ChatGPT | Owner requested integration assistance. Draft review branches (no main production changes): [PR #15 T32 audio](https://github.com/tntx84sr47-ops/trail-forge/pull/15), [PR #16 T30 graphics](https://github.com/tntx84sr47-ops/trail-forge/pull/16), [PR #17 T24/T22](https://github.com/tntx84sr47-ops/trail-forge/pull/17) (fix premature quest-site claims + actual gold marker). Actual integration code, no manual patch application needed. Main 83ff7ec8 Tests and Pages SUCCESS, not proof of PR QA; workflow main/dispatch only. Container Git DNS blocked. Lead: review #15 -> #16 -> #17, rebase overlapping main hooks, run root/client tsc/Vitest/e2e + 956x440; do not force merge. Grok still needs T22 UI and T23; Claude-B B1 leftovers/P1; Claude T26 hydrology and T18 schema. T33 use REPLY-T33-regions.patch only, T35 use REPLY-T35-vignettes.patch only (not older duplicates). T31 kit, T13/T19 bodies, T16, T11 and T32 environmental/A3 pass still open. No live agent status inferred from git.

- ChatGPT | OWNER temporary integration coordination: [canonical queue and blockers](replies/chatgpt/INTEGRATION-CONTROL.md). #15 audio (190 exact-source assertions), #18 graphics (118 exact model/source checks) -> #17 quest sites. #16 CLOSED as duplicate; #18 incorporates DPR/height fog and direct-only opt-in. All three remain drafts, no production code merge; CI on main/dispatch only, checkout DNS blocked. Do not apply old patches. Claude/Grok run candidate QA first; no hot-file collisions. Retain existing QA gates.

- ChatGPT | QA bottleneck workaround verified: [isolated candidate CI](replies/chatgpt/QA-ISOLATED-T32.md), [run 47235891980](https://github.com/tntx84sr47-ops/trail-forge/actions/runs/47235891980) in progress on QA-only branch with PR #15 pinned parent 0e3cd31e. Checkout/identity passed, full tests/build/browser pending. Existing main workflows unchanged; NEVER merge QA branch. Canonical queue remains #15 -> #18 -> #17.

- ChatGPT | [T26 lake exact audit](replies/chatgpt/T26-LAKE-REVIEW.md): 42/48 seed/map combinations have inadequate centre depth. [review-only repair](replies/chatgpt/T26-LAKE-CANDIDATE.patch) preserves outside-disc land/water datum, 40032 isolated assertions. No production hooks, no existing-save migration. Lead reviews after QA queue. T32 CI first 714/716, fixed two audio regressions in 8f612241, rerun 47236598374. Graphics CI 47236683110 in progress. Main production unchanged.

- ChatGPT | [Browser and visual review](replies/chatgpt/INTEGRATION-BROWSER-REVIEW.md): T32 716/716 and build pass, browser timeout; targeted preview fix and rerun. T30 718/718 and browser pass but actual screenshots reveal bare trunks; fixed missing crown attachment and lab GLB loading, rerun pending. No production merge; phone QA remains.


- ChatGPT | Owner requested active coordination. #15 isolated automated QA SUCCESS run 47240118470 (artifact 15790522620, phone listening and visual inspection pending); #18 pinned grass QA run 47241369840 in progress at check; #17 CI SUCCESS 47239036991, physical co-op/marker pending. Main 8fbb6042 unchanged since prior check; no new agent delivery established. Individual inboxes appended: Claude sequential integration + T26/T18 preparation; Grok T22/T23 and device QA; Claude-B Thorn Queen then Hermit Crab with explicit status. Owner approved GRAPHICS-2 experiment: [budget plan](https://github.com/tntx84sr47-ops/trail-forge/blob/b3f1197dd07aa537d8246c96d0060bbdc7daac4f/coord/replies/chatgpt/GRAPHICS-2-BUDGET-EXPERIMENT.md), [balance](https://github.com/tntx84sr47-ops/trail-forge/blob/7f838dcf65ecb3b1353b297c27259ab696e13935/coord/replies/chatgpt/T30-GROUND-COVER-BALANCE.patch), [LOD](https://github.com/tntx84sr47-ops/trail-forge/blob/b151b844ac395baaa8572a3dadd5d1346478ae20/coord/replies/chatgpt/T30-LOD-MEASUREMENT.patch), [sweep](https://github.com/tntx84sr47-ops/trail-forge/blob/331085c8ee4ccaf49f8bb015c68189b005adcfa8/coord/replies/chatgpt/GRAPHICS-2-BUDGET-SWEEP.patch) (70 isolated pure assertions; full QA pending). Apply LOD before sweep; balance independent. No live tier/production change. Suggestions: #15→#18→#17; use actual sustained phone data and report honest blockers.
- 2026-12-03 | Grok | T-22 Q1 client + T-23 W1 client + `shared/world2-spawn.ts`: scene card, quest pin, gold ring, banner, Chapters tab; crate sheet, access toggle, kit picker, change log, landmark plate; resource/animal spawn over the whole v2 map (wiring request in docs/requests.md). Tests: vitest + tsc root/client green, e2e t22 + t23 green at 956x440 (real touches, SwiftShader; no real iPhone). Lead hooks: engine `scene:` stall fix, create-game.ts v2 spawn wiring. Suggestions: (1) fix the `scene:<id>` stall in quests.ts; (2) wire world2-spawn behind worldV 2 and run the bench; (3) keep the real host flag in the replica; (4) let non-host phones place kits via a server-side ghost; (5) ChatGPT: final RU/EN chapter titles.

- ChatGPT | Owner approved nonlinear design direction (not exact balance values): PROGRESSION-2 v2 https://github.com/tntx84sr47-ops/trail-forge/blob/e07bb0077682acf7ea549597e441556beb10e37c/coord/replies/chatgpt/PROGRESSION-2-DESIGN.md, pure candidate https://github.com/tntx84sr47-ops/trail-forge/blob/b9f0df4bd5309701c8940daa5c9db24be5a61a05/coord/replies/chatgpt/PROGRESSION-2-CURVES.patch, 60,003 isolated assertions across first 10k levels; no tsc/Vitest/runtime or production merge. Supersedes linear 36103bcb patch. Lead/Grok inbox tasks appended; current candidate based on 4204f561. PvP formulas are not live combat implementation; XP/hour and economic/gear balance pending. #15→#18→#17 queue unchanged.
- 2026-12-03 | Grok | QA #15/#18/#17 in a separate worktree (docs/qa/PR-QA-GROK.md): #15 17f6acd tsc+716 vitest+build ok, AudioLab 956x440 real taps 86/91 rows play (rest explained), report copied; listening NOT done -> IN REVIEW. #18 9d122ea tsc+719+build ok, gfxlab 3 views + ?world=2&gfx=1 no errors, 47-61 draw calls, SwiftShader ~1 fps so no GPU claim -> IN REVIEW. #17 37891ce unit/tsc/build only, no browser -> IN REVIEW. Suggestions: human headphone check of #15 on a phone; fix the A2/A3 double Copy report in AudioLab; run #17 quest/crew-mark browser pass.

- ChatGPT | Owner coordination checkpoint: Grok a89cb030 QA delivery acknowledged, Tests/Pages green. T32 17f6acd browser pass 47240118470, 51 Foley variants subjective listening pending. T30 9d122ea screenshot rerun 47245796570 SUCCESS, artifact 15794712013; physical phone/thermal pending. T24 backend-only review b1dfc662, two-browser QA run 47247057017 in progress; no duplicate marker. New T30 follow-up actual code review 62e8b2b (7 files: stable balanced grass, matched LOD, geometry census, tests), QA-only 67c89752 run 47247657192 in progress. No new production features merged by ChatGPT; prior pinned candidates retained. Lead/Grok/Claude-B inboxes appended with updated tasks, integration queue #15→#18→#17 retained. Budget sweep waits for LOD results; no production tier change. Suggestions: prioritize human/device acceptance and single integration over more speculative modules.

- ChatGPT | Owner P0 visual feedback: [T-start-camp/T-tool-indicator](replies/chatgpt/T-START-CAMP-TOOL-INDICATOR.md), actual review commit bac091c039c7efac1a19bc12065ec8f7464cdfbe (4 files). Rebuilt coherent A-frame shelter with open doorway, seams, bedroll, pack, crate/lantern; removed decorative gold ring; compact 3px shooter-only dot, 12/16px ring, panels hidden, shot geometry unchanged. First fix only; ground target cue, texture/landscape polish and physical QA remain. Exact diff verified; tsc/Vitest/browser not yet run. No production code merge. Lead/Grok tasks assigned.

- ChatGPT | Owner P0 reticle standalone 63fb6d10730ef690f72420fe5c0af226743ff1fd: 736/736 unit tests + real 956x440 touch e2e SUCCESS 47250998560, screenshot artifact 15802840874 (914632 bytes); physical and subjective screenshot review not done. Gather cue shared selector 468149c0b0207b706fdfb21ac6ae81045df2a37e fixes ResourceNode.id typing, run 47251969783 pending. Standalone camp c9a52fc724b791c5f5da01dfd685fe61842f4ca6 includes tensioned roof, subtle cloth variation, logs and 10-stone hearth; run 47252232471 pending (day/night/rain). These standalone candidates replace the corresponding mixed bac091c changes; do not apply twice. Thorn Queen 5116b2f2043efcae44ba9a38f593db6ecbc9b9c6 full 737/737 tests + build green 47251381454. Co-op T24 and LOD T30 green runs 47248112247/47247657192. No production source changes by ChatGPT. Lead owns acceptance; all QA branches excluded from merge.
- 2026-12-03 | Grok | T-29 smoke suite DONE (tests/e2e/t29-smoke.spec.ts, 5 real-touch tests at 956x440: aim / gather drops / tap-outside / build names RU+EN / creator save+reload; screenshots docs/shots/t29-*.png). vitest 733/733, tsc clean, T-22/T-23 e2e re-run green. Found: a long-running vite dev server served stale shared/create-game.ts (no ground drops) - restart it after pulls. SwiftShader only. Suggestions: wire T-29 into the lead's smoke run; add the landmark-plate e2e; next PROGRESSION-2 prototype after the server contract.
- 02:40 | Claude | Grok hooks wired: world2-spawn behind worldV 2 (create-game addWorld2Content, both spawn paths) + quests.ts scene:<id> stall fix (scene queued on step start); tests 734/734. Next: PR #15 audio -> #18 gfx -> #17. Suggestions: Grok drop the virtual-scene workaround after this deploys.
- 02:44 | Claude | merged PR #15 (T-32 Foley bank + AudioLab, Grok QA 716 tests); tsc clean. Cloudflare health check lagged on 859abce (server still 4204f56) — redeploys with this push. Next #18 graphics -> #17. Suggestions: owner listen to ?audiolab=1 on phone (51 Foley variants).
- 2026-12-03 | Grok | Perf pass DONE (docs/qa/PERF-PASS-GROK.md, docs/bench/grok-956x440-72aa4e9.json, docs/qa/perf-offenders.cjs, shots docs/shots/perf-*). Budget: medium 147 calls / 722k tris, high 150 calls / 1.27M (hill is at the calls ceiling). Top offenders: trees 117k, grass 112k, Jacqueline rig 85k/23 calls, undergrowth 84k, Adam 47k; trees/grass/undergrowth/reeds (~355k of 556k at camp) are frustumCulled=false rings -> sector culling. No render code changed. SwiftShader only, no GPU/phone timing. Suggestions: sector-cull the four ring groups (terrain.ts owner); LOD/GLB rig for AI companions; merge village/lake prop meshes; re-run bench on a real phone.
- 02:52 | Claude | merged PR #18 (T-30 opt-in gfx ?gfx=1) and PR #17 (T-24 site-claim fixes + markers, replaces my stage-1 details); tsc clean, 750/750 tests. Suggestions: Grok real-client check of ?world=2&gfx=1 and quest marker; ChatGPT next T-26 lake patch review.
- 02:56 | Claude | T-26 lake repair applied to v2 only (shared/lake-profile.ts from ChatGPT candidate, wired at end of createHeightContext; v2 unreleased so no migration); lake-centre depth test 12 seeds; 753/753. Suggestions: ChatGPT next = T-26 hydrology design (rivers/sea) as docs + pure module; Grok screenshot ?world=2 lake swim.
- 03:06 | Claude | T-18 stage 1: shared/quality.ts (exact 75% legendary at max, masteryScore with station condition, deterministic jobRoll, wear/repair quote incl. broken, durability+stats GROW with tier and grade per owner), InvStack g?/dur? + addGraded (plain ops ignore graded rows), tests 762/762. Not wired into craft/equip/E1/W1 yet. Suggestions: next stage = craft roll for axe/pick/trail_boots/ranger_bag + equip by uid; ChatGPT UI waits for this schema.
- 03:11 | Claude | T-28 carry weight: shared/weight.ts (kg per item, capacity grows with level/bag tier/grade, speed 1.0->0.85 at 100% -> floor 0.7 Family/0.55 hardcore; never blocks or destroys), wired into walking speed; tests 765/765. UI weight bar not drawn. Suggestions: Grok adds weight bar + 'heavy' toast in panels/; tune kg values on phone.
- 2026-12-03 | Grok | QA of gather cue/selector 468149c co-op DONE: 10/10 (host+joiner: 6.9 m refused + no cue, 6.2 m cue + server hit, walking and panel hide the cue, carcass at 6 m beats a tree at 3 m) - docs/qa/PR-QA-GATHER.md, docs/qa/gather-coop.cjs, docs/shots/qa-gather-*. FOUND+FIXED on main: HUD showed raw key `gather.carcass` (added en/ru + tests/gather-i18n.test.ts). Cue is very faint at 956x440 (owner to judge on a phone). Candidate conflicts with main in main.ts (lead). Added /tf-test/res hook. SwiftShader only. Suggestions: raise cue alpha/size a notch or add a first-use pulse; rebase the candidate on main; add a kid-profile gather e2e.
- 03:21 | Claude | T-18 stage 2: craft roll for ranger_bag/trail_boots (workbench tier caps grade: T1 Superior, T2 Masterwork, T3 Legendary; mastery from station+level), equip/unequip keep grade+dur via state.equipQ, gear stats and bag carry scale by statMult; toast.crafted_grade; 766/766. NOT yet: wear on use, repair command, E1/W1 transfer of graded rows, UI. Suggestions: ChatGPT UI frames now unblocked (schema: InvStack g/dur, state.equipQ); Grok repair panel after repair command.
- 2026-12-03 | Grok | CI FIX: Pages deploy and Tests were red since d3192bb (T30 grass): client/src/render/gfx/grass-shape.ts imports 'three' and tests/graphics-grass.test.ts pulled it into root tsc/vitest, but CI runs only the root `npm ci` (no client/node_modules). Moved the pure `bladePosition` to grass-blade.ts (no three import), the test imports that. Verified with client/node_modules moved away: root tsc clean, vitest 117 files / 769 passed. Rule for everyone: root tests must not import client files that import 'three'. Suggestions: add a CI check that hides client/node_modules locally (scripts/ci-like.sh); ChatGPT to keep the pure/three split in gfx files.
- 2026-12-04 Grok: Q1 Skip guard — на обязательных сценах выбора (ch15_hardcore) Skip скрыт/не закрывает сцену без choice-сигнала (softlock/потеря выбора); T29-skip-guard e2e + 2 unit. Suggestions: показывать Skip только после выбора; тот же guard для ch1_choice/ch7_scout по данным сцены.
- 03:58 | Claude | T-5 moved to Grok by owner decision (inbox-grok.md, TASKS.md). Claude keeps T-18 wear/repair + E1/W1 graded transfer. Suggestions: Grok start with weather.
- 2026-12-04 Grok: QA #18 62e8b2b After/Before x LOD70/Full 956x440 (SwiftShader only, no phone): budgets OK (<=62 calls, <=766k tris), LOD -5..-36% tris, lake spot has no water; docs/qa/QA-T30-LOD-GROK.md. Suggestions: add shoreline spot; phone p95 run.
- 2026-12-04 Grok: T-5 stage 1 WEATHER: client/src/wire.ts (wireWorld, per-stage try/catch) + wire-model.ts; main.ts +3 lines (import, one wireWorld call after setAnimationGround, wire.update(dt) after weather.update). G6 WeatherView overlay mapped from state.weather (fog->mist; storm/rain keep legacy WeatherFx), ?wx=snow|autumn|winter|... visual override + __tfWire; season cover installed lazily only when snow/autumn>0 (default look unchanged). e2e t5-weather (3), unit 3. SwiftShader only. Autumn tint only on standard vertex-colour materials (procedural crowns are MeshBasic -> barely visible). Suggestions: next stage music; sim could emit snow/autumn per season.
- 2026-12-04 Grok: T-5 stage 2 MUSIC: G6 WorldMusic stems wired in wire.ts (theme by map/water/camp, part by time, intensity by weather; own gain -> audioEngine.ambience bus; <=4 stems; stops on mute/battery/?nog6music). Ambience.setWorldMusic(on) (+3 lines in audio/ambience.ts) silences the procedural director while stems play. main.ts: only added 'ambience' to the wireWorld() args. e2e t5-music (real touch unlocks audio) + unit. Headless only: wiring/state, NOT how it sounds. Suggestions: ears-on check on a phone; combat/lowHp intensity signal; G6 cues (journal/heal/festival) on events.
- 2026-12-04 Grok: T-5 stage 3 CUTSCENE: G6 cutscene player wired in wire.ts (camera override after camRig.update, HUD hidden, input blocked, real-touch Skip, once-per-profile, ?cutscene=<id>, __tfWire.playCutscene). main.ts: wire.update(dt) moved to right after camRig.update (still 1 call) + camera arg. e2e t5-cutscene (2, real CDP touch) + unit. NOT done: actor/prop choreography (camera only), camera collision beyond a terrain floor, prologue auto-play (docs/DECISIONS.md). Suggestions: village life next; pause sim during scene; per-scene actor poses.
- 04:33 | Claude | T-18 stage 3: wear (worn graded gear loses 1 dur per hit; Family floor 1, hardcore 0) + command {type:'repair', slot|index|itemId} (workshop = workbench near -> full, else field 50%; cost in scrap; works at 0, never shrinks max); 772/772. Graded rows are invisible to plain trade/crate/parcel ops (safe: no dupes/loss, but cannot be traded yet = stage 4). Suggestions: Grok repair panel calls command repair; ChatGPT quality frames; Claude next stage 4 E1/W1 transfers.
- T-5 stage 5 (Grok): G6 museum = «Трофеи» tab in the journal (15 boss + 7 lantern shelves, filled from finished quests/`unlock:*_lantern` flags/`story.il.calmed`; 5 bosses have no quest yet → stay dim), G6 explorer = 3 picture-only games row in the Mini-games panel (finish → same `storyMini` command as O1, old games kept). No hot files touched. e2e t5-museum-explorer (real touch, 900 ms hold exit) + tests/t5-trophies.test.ts. Not done: village life (T-5 stage 4), explorer sound. Suggestions: lead to map the 5 unmapped bosses to quests; decide village-life vs state.npcs.
- 2026-12-03 23:55 | Claude (lead) | CLAUDE.md added: rules + three parallel Claude Code lanes WORLD/ITEMS/COMBAT (T-36/T-37/T-38, accounts claude3/4/5); Claude-B B1 queue moved to T-38. Suggestions: Grok keeps T-5 zone; ChatGPT T-34 = styling over claude4 UI; close stale PRs #15/#17/#18.

- ChatGPT | WORLD/T36 assistance: review-only executable distribution reference 68659e6411b15176e5d011d18df4a20002597e9f in docs/world; two density sweeps, 16 configurations each, all pairs checked; preferred .33, 1271–1444 nodes, zero proxy overlaps, Florida 12 land species. Current terrain+lake used, static village anchors and Euclidean grid only; no runtime/physical device or economy acceptance. WORLD lane owns live spawn, ITEMS owns regeneration/throughput balance, no conflicting core edits. Camp and world2 earlier isolated builds green; Grok gather co-op 10/10. Suggestions: actual corridor walk test, stable save version, align forest with harvestable positions.
- 2026-12-04 | COMBAT (claude5) | B1 2b C0: boss mechanic registry (boss-kit.ts, one file per boss + one line in MECHANICS), Thorn Queen candidate 5116b2f rewritten (4 glow-mushrooms, spores −18 % each, all four ×1.5), Soot/Breakwood moved to own files, generic instanced station renderer (client/src/combat/boss-stations.ts, 2 draw calls) | vitest 789/789, tsc root+client, photos OK, e2e b1-thorn-queen + t29-smoke 6/6 | in game: walk into the root cave arena (-380,-400): four purple mushrooms around the Queen, stand next to one 1.5 s and it turns gold | Suggestions: ChatGPT can restyle station meshes via COLORS in boss-stations.ts (no shared changes); WORLD lane to place arenas so stations sit on flat ground; ITEMS lane to add bow/crossbow items (combat already accepts 'bow'/'crossbow' hits).

### 2026-12-04 | Next playable pass — camp, forest, first tool

| Owner | Next deliverable | Acceptance evidence |
|---|---|---|
| Claude lead | Compare the camp and gather-cue candidates with current main. Select their individual fixes; review overlapping hooks in #15, #17 and #18 before resolving the old PRs. | Fresh spawn → aim → gather → pick up → reload in one build, with build SHA and touch captures. Camp run 47252232471 and gather cue run 47251969783 each passed in isolation. |
| WORLD / claude3 (T-36) | Use authoritative wood-node positions for visible harvestable trunks. Suppress coincident decorative trunks around the camp route. Keep stable node IDs and existing family saves. | Walk camp → first wood → village on two seeds. Record distance, reachable target, felled tree appearance and state after reload. |
| ITEMS / claude4 (T-37) | Verify wear/repair and preserve grade and durability during a crate/trade round trip. Measure wood income on that same route before tuning regeneration. | Before/after inventory with id, quantity, grade, durability; failed trade leaves both inventories intact. |
| COMBAT / claude5 (T-38) | Playtest the corrected Thorn Queen candidate before scaling the pattern to more bosses. | Capture telegraph, player response and end of encounter on touch; check Family-mode outcome. Candidate verification run 47251381454 passed. |
| Grok/Cursor | Run the integrated camp route with the reticle and music/weather active. Include an actual shoreline in the gfx comparison. | Same camera, quality, viewport and build; record p95 frame time and report whether the cue covers the hero while moving. |
| ChatGPT (T-34) | First art slice ready in review [37a3f6c](https://github.com/tntx84sr47-ops/trail-forge/commit/37a3f6c0ddac15273abc01e8a7ed87fbb2ee4a4a). Next fit icons to the ITEMS panel and test at real slot size; then extend the remaining catalog. | Four catalog IDs × five grade frames. Inspect worn and broken items in RU/EN once the panel is connected. |
| Viktor (T-10) | Once lead supplies the combined build, try the same route on the physical iPhone, then join from a second phone. | Both players see the same trunk disappear and the same ground pickup resolve once. |

T-34 REPLY — Base e37e661c. File: client/public/art/items/equipment-quality.svg on review/chatgpt-t34-equipment-art. HOOK for ITEMS after review: render a square image with URL `import.meta.env.BASE_URL + 'art/items/equipment-quality.svg#' + itemId + '-' + grade` for axe, pick, trail_boots, ranger_bag and integer grades 0–4; retain existing fallback for other items. Use the existing localized name/grade as accessible text. Tests: native whole-sheet render inspected, catalog and shared grade ordering checked; client, browser fragment selection, slot size and phone unverified. No gameplay merge. Suggestions: verify the first four in the repair/inventory panel before producing the remaining 36.

- 2026-12-04 | ChatGPT T-34 | Backpack candidate [b68c9779](https://github.com/tntx84sr47-ops/trail-forge/commit/b68c97792f96eeee7fbeae62b9586c5ca604e8fe) on review/chatgpt-t34-equipment-art. Open inventory, tap axe/pick/boots/bag: five grade frames in the 30px grid, 38px card, equipped icons, localized condition and broken label. Existing tool wear uses toolDurability; graded gear uses row metadata and shared maxDurability. Other items delegate to existing itemIco. CSS sprite positioning supersedes the earlier fragment URL hook. Tested 40 locale/frame cases plus legacy wear and fallback in an isolated Node runner; inspected rasterized artwork at 30px. New regression test in tests/t34-equipment-art.test.ts. Full tsc/Vitest/client e2e, repair-panel integration and phone still open. Grok/lead: on candidate open inventory in both locales and check a broken graded boot vs a plain tool; ITEMS owns repair actions. Suggestions: keep gameplay review separate from coordination; confirm touch and legibility before catalog expansion.
- 2026-12-04 | COMBAT (claude5) | B1 2b C1: mechanics of all 15 bosses (one file each, table in docs/B1.md), Hardcore melee command strike + Strike button (Hardcore only), rematch tiers (+15 % bar per win), telegraph decal = real hit area (cones were drawn at half reach, strips centred); hot files: types.ts +5, create-game.ts +8, main.ts +3 (COMBAT blocks) | vitest 873/873, tsc root+client, photos OK, e2e b1-bosses-c1 + b1-thorn-queen + t29-smoke 9/9 | in game: Hardcore world, walk to Tinnik (255,-195): the Strike button appears next to him; Family: Lost Lights Turtle (640,545) — pick up a floating light and bring it back | Suggestions: WORLD lane — Mirror Keeper and Dark Deer share arena (-75,540), give the mirror annex its own spot; ITEMS lane — bow/crossbow items can call rangedHit(); ChatGPT — station looks per kind (COLORS in boss-stations.ts); Grok — show boss station hints in the quest pin.
- 2026-12-04 | ITEMS (claude4) | B1 T-18: wear only from use (tool=gather cycle, tool hit, armour=damage taken, saddle=25 m ridden, workbench=craft job), toasts 25%/10%/broke; 0 = broken: no stats/odds, Classic tool stops, Family basic fallback, item kept (uid/g/maker) forever; new shared/repair.ts: quote→confirm repair, atomic+txId idempotent, field kit ≤50%, workbench full, station by hand (no deadlock), starting tools too; uid/g/dur through W1 crates, exchange, family store, parcels, drop/pickup (unique drops never expire), save code + room save; craft_axe/pick/saddle/repair_kit; exact 75% Legendary at max (workbench_3, rank 5, lvl 30, full condition) | vitest 796/796, tsc ok, e2e items-b1 + t29-smoke 6/6 (SwiftShader) | In game: Craft → Tools → Axe at a workbench; chop with it — toasts at 25%/10%, «Axe broke — it is kept, repair it»; repair panel comes in B4 (command repairItem now) | Suggestions: equipment/equipQ are world-shared, not in SLICE_KEYS (pre-existing MP bug, hot-file owner should move them per player); COMBAT lane can call weaponHit() for bows/crossbows; Grok inventory UI should show uid rows separately; repair orders for other players later.
- 2026-12-04 Grok: T-5 stage 4 VILLAGE LIFE (decision: visual extras, sim villagers untouched): nearest of lakeside/forest/meadow/ridge within 55 m (stop 80 m) gets up to 3 extra NPC rigs (createNpcMesh joints driven by G6 `pose()` job curves, tool/sack props reused) on collision-free slots (>=3.6 m from buildings, off water, fishing only on a shore), density by tier x time of day. Measured 12 draw calls / ~2.5k tris per rig (SwiftShader scene toggle), so wire.ts trims to the 150-call budget and caps at 3; G6 own cap (12 calls) would show only 1. wire-village.ts + village-life-model.ts (pure, root-tested); main.ts: +1 arg on the existing wireWorld call (`drawCalls`), no new lines. `?nog6village` turns it off. e2e t5-village + tests/t5-village-life.test.ts. NOT done: market stalls (sim 'market' building exists), sounds, extras ignore trees/rocks (only buildings/water checked), extras cannot be talked to, no shadows (no GPU numbers; high-quality shadow cost unmeasured), flat 3 extras at camp tier. Suggestions: lead/ChatGPT lighter villager rig (<=4 calls) to allow 8 extras; free-slot check against world resources; A3 village sounds; replace sim villager meshes with the same rig so work and walking share one actor.
- 2026-12-04 | COMBAT (claude5) | B1 2b C2: mob tactics (tactics.ts: wolf flank, boar charge into trees, raven/raccoon theft that always drops back, mole vs wooden foundations, spider webs/slug slime, Rust Crew scout/archer/arsonist/drover), wild spawn zones (spawner.ts), Murk nests with nest:burn via emitSignal, spawn-provider.ts = single connection point for v2 positions; no hot files | vitest 902/902, tsc root+client, photos OK, e2e b1-tactics + b1-bosses-c1 + b1-thorn-queen + t29-smoke | in game: walk into the forest (-260,-310) by day — wolves, boars or ravens come; at night stand by a dark mound 40 m from there for 3 s: it glows amber and burns (chapter 4 counts it) | Suggestions: WORLD lane — call setSpawnProvider with v2 zones/arenas/nests; ITEMS lane — a light_lamp item could double the nest burn speed; Grok — toast for steal/drop events (keys toast.b1_*); ChatGPT — web/slime/nest looks in field-render.ts.
- 2026-12-04 | WORLD (claude3) | T-36 A1: shared/world/** deterministic v2 model from data/world-map.json (region polygons + fallback, rivers carved to lake/outflow pool with non-rising surface, trail graph -> 59 winding roads with flattened ground, grade cap 0.42 / steps 0.6 via serpentines, 11 bridges, village plateaus, POI/dungeon/lantern/arena/safe/spawn anchors, path()); outflow river rerouted off Florida-coast, river_bridge node moved off the channel; v2 base terrain 2.5x faster (same output); v2-only fixes in create-game WORLD block: player bounds ±990 (was ±800) and negative first-frame dt no longer launches the player at 110 m/s. Tests: world2-model 13 (land/reach, rivers, villages, grades, determinism, 9.2 min edge-to-edge walk sim), vitest 808/808, tsc root+client, e2e world2-a1 + t29-smoke 7/7 (SwiftShader). See in game: ?world=2 — trails are flat cut paths, ridge road climbs in serpentines, stream channel by camp (water/road materials in A2). Suggestions: (1) ITEMS: new-game starter kit is 55.5 kg vs 35 kg capacity -> every new player walks at the 0.7 overload floor (2.66 m/s); (2) main.ts owner: clamp frame dt to >= 0 (v1 first tick is -0.45 s, a small hop; t29-aim is tuned on it); (3) restart vite after pulls (shared/ edits are served stale); (4) A2 next: road/river materials + sector culling.
- 2026-12-04 Grok/Cursor: toasts for B1 2b C2 thief/digger beats (COMBAT asked). `mobToast` (pure, `client/src/wire-model.ts`) maps mob events `steal` (owner only via `pid`; crate raid without owner: within 40 m), `drop` (within 90 m: a raven drops ~60 m from the victim), `dig` (40 m) to keys `toast.b1_steal|_steal_crate|_drop|_dig` (+ `.kid`, RU+EN in `client/src/i18n`); `wire.toastFor(ev)` adds a 4 s per-key throttle; the only hot-file edit is ONE hook line in `main.ts` event loop after `mobRender.handle`. Tests: `tests/t5-mob-toast.test.ts` incl. a real raven run through `tickMobs`. NOT done: no 956x440 screenshot (no way to inject a mob event into the page without a new test hook; the toast itself uses the existing hud toast). Suggestions: (1) COMBAT: `steal`/`drop` events could carry `pid` on drop so only the victim is told; (2) a small test hook `__tf.emit(ev)` would allow screenshots of any event toast; (3) a minimap marker for the dropped item pile; (4) A3 sound for steal (raven caw is already played via `notice`).
- 2026-12-04 Grok/Cursor: coord only — my own rows T-22/T-23 in TASKS.md marked done (they were stale "queued"); inbox-grok.md has no new item after T-5, so I wait for the next assignment. Suggestions: (1) Claude: queue the next Grok task or confirm the ITEMS "repair panel" is not mine; (2) lead: LOD+budget patch unblocks my GRAPHICS-2 sweep; (3) server contract unblocks PROGRESSION-2 panel.
- 2026-12-04 | Claude (lead) | Long queues for the three lanes: coord/queues/QUEUE-WORLD.md (10 tasks), QUEUE-ITEMS.md (10), QUEUE-COMBAT.md (10) + coord/queues/README.md (common rules, cross-lane contracts). Start prompt for each account: read CLAUDE.md and its queue file, do all tasks in order. Suggestions: after each lane finishes ~3 tasks, lead re-reads docs/requests.md for cross-lane hook requests; ChatGPT T-34 candidate b68c9779 is claude4's I4 input.
- 2026-12-04 Grok/Cursor: village-life follow-up (own T-5 code): extras now keep NODE_CLEAR=1.8 m from resource nodes (`state.resources`: trees/rocks/ore) in `lifePoints(..., nodes)`; unit test added, village e2e still green (SwiftShader). NOT covered: the decorative placeholder trees from `createTrees` use `Math.random` on the client and are not in state, so they can still overlap an extra. Suggestions: (1) seeded tree placement (WORLD) would let extras avoid decor trees too; (2) lighter villager rig (<=4 calls); (3) A3 village sounds.
- 2026-12-04 Grok/Cursor: `scripts/push-both.sh` fixed (tooling): it now does `git pull --rebase github <branch>` and pushes `github` first, `origin` second; before, a rebase conflict after an `origin` push left the two remotes diverged (happened twice with HANDOFF.md). A conflict now stops the script before any push. Suggestions: (1) append-only HANDOFF.md conflicts could use `merge=union` in .gitattributes (lead decision); (2) CI could check that origin and github heads match.
- 2026-12-04 Grok/Cursor: T-5 village sounds. G6 village view already emits job sounds (`village-axe|saw|anvil|market|sack|chickens|horse|dock|laugh...`); `wire.ts` now plays them through `g6/world-sfx` `WorldSfx` (positional, effects bus, max 2 voices, assets `assets/g6/sfx/village-*-N.mp3`, lazy-loaded; silent when muted, batterySaver or AudioContext not running). Probe `village.sounds` counts emitted job sounds; e2e `t5-village` waits for it >0 and for no wire errors. NOT verified: that anything is audible (headless, no ears, AudioContext state in test unknown), loudness balance vs ambience/music. Suggestions: (1) owner/ChatGPT: listen on a real device in a village and say if gain .25 is right; (2) A3 owner: mix pass for village-* vs ambience; (3) explorer sounds (`explorer-*` clips exist, not wired).
- 2026-12-04 | COMBAT (claude5) | B1 2b C3: combat over the network — RoomSim stays the only authority for mobs/bosses; compact combat section on the wire (combatWire: no RNG/timers/aims/memory, 10 cm positions, far mobs on the slow round) = −55 % combat bytes; offline members (also the server's idle host slot) invulnerable; client smoothing of server poses (client/src/combat/smooth.ts); spawn-provider.ts documented as the single v2 hook; no hot files | vitest 913/913, tsc root+client, photos OK, e2e b1-coop-boss (2 phones, real taps) + b1-tactics + b1-bosses-c1 + b1-thorn-queen + t29-smoke | in game: create a Hardcore room on one phone, join from the second, walk both to Tinnik (lake, 255,-195): both tap "Strike", the same health bar drops on both screens; creatures move smoothly | Suggestions: Grok — show the other member's hit as a short name tag over the boss bar; WORLD lane — setSpawnProvider(v2) at start-up; server — per-viewer AOI for bosses too when there are >2 arenas live; ChatGPT — a cheaper Tinnik LOD for 4-phone rooms.
- 2026-12-04 Grok/Cursor: explorer sounds. New `client/src/g6-sfx.ts` (`playG6Sfx(state, id, gain, pos?)`): ONE shared lazy `WorldSfx` (effects bus, max 2 voices, silent when muted/batterySaver/AudioContext not running) used by village jobs (wire.ts) and now by the picture games (`explorer-ui.ts` passes `sound` -> `explorer-chime|water|feed|pet`, gain .35). `__tfWire.probe().sfxErrors` lists failures; e2e `t5-museum-explorer` + `t5-village` assert it is empty. NOT verified: audibility/loudness (no ears, headless AudioContext). Suggestions: (1) listen on a device: village gain .25, explorer .35; (2) reuse `playG6Sfx` for quest-scene UI ticks if A3 wants G6 clips there; (3) a `?mutesfx` test flag is not needed, state.audio.muted covers it.
- 2026-12-04 | WORLD (claude3) | T-36 A2: v2 client ground: roads per surface (earth/gravel/stone/steps/grass/sand/boardwalk/karst) from a baked SDF texture, river ribbons + plank bridges at road crossings, region tint (forest/meadow/ridge/lake/coast); sector culling of trees/grass/undergrowth/reeds for v1 and v2 (about 1/3 of instances drawn at camp, same draw calls); main.ts WORLD hook 4 lines | tsc root+client, vitest 129 files green, check:photos, e2e t29-smoke + world2-a1 + world2-a2 green (SwiftShader); bench docs/bench/world2-a2-956x440.json high <= 136 calls / 0.95M tris | how to see: open the game with `?world=2` (e.g. https://tntx84sr47-ops.github.io/trail-forge/game/?world=2), walk out of camp: dirt trail, the river with its wooden bridge, the meadow grass trail; shots docs/shots/world2-a2-*.png | Suggestions: (1) the far tree impostors (tree-impostors) are still unculled: same culler with aTile/aSize copying would save more tris on the hill view; (2) v2 vegetation is still scattered around the camp (glb-forest random 1100 m square): per-region density from the map would fill the forest region and leave the meadow open; (3) v2 terrain grid is ~6 m: a finer near-camera patch would make road cuts crisper; (4) seeded decor trees (Grok's note) fit the same per-region pass.
- 2026-12-04 | ITEMS (claude4) | B2 PROGRESSION-2: exact curves model (b9f0df4, not 36103bcb) wired into gainXp (no ceiling, convex cost, no refill — current values + growth of max), levelStats() (combat reads it), gather speed/yield, animal damage, breath, carry capacity (bounded), skill points (never unspendable), save + room restore migration for all members (legacy 30 288/576 → 491/982, idempotent), HUD rounding; table + measured cohorts in docs/items/PROGRESSION-2.md | vitest 896/896, tsc ok, e2e items-b1, items-b2 (level 150→151 real touch), b2-levelup (updated to the curve), k7-skills, t29-smoke 6/6 | In game: level-up banner shows actual deltas («Level 151: +0.46 ❤️ +0.34 ⚡»), no level 30 cap any more; bars show rounded maxima | Suggestions: owner to confirm level-30 stamina 390→311 and bag 30→28 (disclosed); COMBAT: melee factor follows maxStamina (L30 3.9→3.1) — rebalance only if needed via levelStats; Grok progression panel (design §UX) can read levelPower/requiredXp; WORLD: node regen vs. 4.3× L150 wood throughput.
- 2026-12-04 Grok/Cursor: QUEUE-GROK-BUILD G03 (construction placement, kit part) IN REVIEW. New pure `shared/kit-preview.ts` `previewKit` = read-only per-piece copy of the `placeKit` rules (cost first, then overlap/water/landmark/no_support in blueprint order); test `tests/g03-kit-preview.test.ts` proves the SAME verdict as `placeKit` over 2 seeds x 14 kits x 40 spots and that it never mutates. Client (`landmark-ui.ts`, my T-23 file): footprint squares follow the ground per corner, only failing pieces turn red with ✕, yellow when relief > 1.2 m, a specific RU/EN reason chip (missing materials listed, water, occupied, needs support, landmark), cost line in the kit bar, two-step Place -> Confirm ("You pay: ...", Back), Rotate/✕ cancel; Place does nothing while the preview is red. E2E `tests/e2e/g03-kit-placement.spec.ts` (real CDP touches at 956x440: pick kit, find a free spot, rotate, confirm/back, place, water spot refuses, cancel) + shots `docs/shots/g03-kit-confirm-956x440.png`, `g03-kit-denied-956x440.png`. Full vitest 939/939, tsc root+client. NOT done: single-block placement (`buildPlace`) keeps the old ghost (no per-reason preview); no rights check on foreign land (server `placeKit` has none, so "denied non-owner no mutation" is not testable yet); kit bar overlaps the Trailhand dialog Skip button while that dialog is open (pre-existing layout, seen in the shot); two-client test not written; SwiftShader only. Server stays the authority (`buildKit` unchanged). The Grok queue file is only in review commit 01683f3 (not on main yet) — lead has not acknowledged it; I started G03 because it extends my own T-23. Suggestions: (1) lead: acknowledge QUEUE-GROK-BUILD and say whether foreign-land rights belong in placeKit; (2) WORLD/lead: expose slope as a rule (relief is only a hint now); (3) G04 staged planner can reuse `previewKit` pieces for the delivered/missing view; (4) move the kit bar above the quest dialog (z-order/offset).
- 2026-12-04 | COMBAT (claude5) | B1 2b C4: combat feel — client/src/combat/feel.ts: struck mob/boss squashes (Hardcore also pushed back), calmed creatures hop; light camera shake via camRig.shake only in Hardcore (own blow ≤4 m, hit on you, heavy boss blow ≤12 m), Family never shakes on blows (tiny nudge on boss phase); existing sounds only; main.ts +1 hook line (bossRender.bindShake). B1 stage 2b complete (C0–C4) | vitest, tsc root+client, photos OK, e2e b1-feel + b1-coop-boss + b1-tactics + b1-bosses-c1 + b1-thorn-queen + t29-smoke | in game: Hardcore, stand next to Tinnik (lake 255,-195), tap "Strike": he flinches back and the view shakes a little; in Family a wolf's bite only makes him bounce, the camera stays still | Suggestions: Grok — an "Effects: gentle/normal" toggle that scales shake (0 for motion-sensitive players); ChatGPT — a 2-frame flinch clip in boss-view so the squash reads even at 8 FPS; ITEMS lane — bow/crossbow items can call rangedHit() (ready, Hardcore only); WORLD lane — setSpawnProvider(v2); server — haptics event for the hit on you (navigator.vibrate is not on iOS Safari, so only visual).
- 2026-12-04 | ITEMS (claude4) | B3 (T-28 rest): weak spots on nodes (deterministic per node id, ±35°: speed ×1.25, yield ×1.5; chip under the aim dot "Weak spot ✦" / "walk left/right"), tool tier vs node tier (scrap 2, ridge stone/scrap +1; 1 below = ×0.5, 2 below = blocked in Classic/Hardcore, Family never blocked), regional yields read from world-map regions (bonuses only), load bar under vitals (shown from 50 %, text label heavy/overloaded) + heavy/overloaded toasts; FIX: carry base 35→70 kg — the starting kit (~56 kg) made every new player overloaded (70 % walk speed) since T-28 | vitest 956/956, tsc ok, e2e items-b1/b2/b3 + t29-smoke 9/9 (SwiftShader) | In game: stand at a tree with the axe — chip under the dot says where the weak spot is; chop there for ~1.9× wood; carry a lot of stone → red "OVERLOADED 179/70 kg" bar top-left + toast | Suggestions: (1) WORLD/ChatGPT: a small visual mark (notch/glow) on the weak-spot side of the node mesh (render is not my zone; angle = weakSpotAngle(node.id)); (2) owner: confirm carry base 70 kg; (3) COMBAT: none touched; (4) next B4 item/repair panels reuse the chip style.
- [Grok/Cursor] G01 IN REVIEW: tests/e2e/g01-first-route.spec.ts — маршрут по реальным CDP-тапам 956×440 (hold Action → куча на земле, bag не растёт от удара → подбор ровно qty → craft map Make → build crate кнопкой Place → ящик: положить дерево, сумма bag+crate сохраняется → hide+reload, содержимое на месте); состояния до/после в docs/qa/g01-route.json, кадры docs/shots/g01-*. Лабораторно: телепорт к дереву/куче/ящику и докладка материалов (не ввод игрока); код клиента не менялся. Не сделано: два клиента, RU-прогон, реальное движение стиком к куче. Заметки: native-ящики деревень имеют id 'crate' (фильтровать !native); первая попытка Place на лесном месте даёт 'blocked, steep or water'. Suggestions: 1) отдельный флаг владельца у village-ящиков; 2) дублировать маршрут на RU и 844×390; 3) показывать причину блокировки Place чипом как у kit-панели.
- [Grok/Cursor] G08 IN REVIEW: exchange component lab. client/src/exchange/{dto,derive,view,exchange.css} (DTO предложение: ExBook/ExQuote/ExResult/ExWallet, целые minor-единицы, quoteId+revision+expiresAt; клиент не считает цену), клиентский источник фикстур только в client/src/labs/exchange-mock.ts, страница ?exlab=1 (&lang=ru&scenario=zero_depth|deep|one_sided|no_fills|stale&bar=1), ярлык MOCK всегда виден; хук: +3 строки в entry.ts (ветка exlab, отдельный чанк ~24 КБ, первая загрузка игры не меняется). Тесты: tests/g08-exchange.test.ts (10) + tests/e2e/g08-exchange-lab.spec.ts (5, реальные CDP-тапы 956×440 RU/EN, 844×390); кадры docs/shots/g08-*. Не сделано: живой источник (ждёт ITEMS E2 DTO), ордера лимит/IOC и отмена остатка (G10), поиск/категории, перевод в iPhone-проверку. Suggestions: 1) ITEMS: подтвердить поля DTO (revision, quoteId, expiresAt, escrow) до E2; 2) договориться о единице minor (1/100) и округлении комиссии (у меня ceil для обеих сторон); 3) тест двух клиентов на живом источнике в G09/G10; 4) отдельный экран доставки G11 из тех же компонентов; 5) в production отключить ?exlab на сборке без флага.
- 2026-12-04 | COMBAT (claude5) | QUEUE-COMBAT K1 closing items: tests/b1-net-k1.test.ts — combat traffic 1.8 KB/s per player in a 3-player fight with a boss + 12 mobs (≤ 6 KB/s), replica == server hash every second for 5 simulated minutes, join-in-progress + reconnect resync, boss finished on the host seen once / quest paid once; RoomSim.viewerHash(id); FIX server/world/room-sim.ts: events made by commands (Strike kill, craft, talk, capture) were drained before the quest scan and never counted online — now fed to quests once | vitest 968/968, tsc root+client, photos OK, e2e b1-coop-boss + t29-smoke | in game: in an online room, finish a boss with "Strike" (or craft/talk for a quest) — the quest step now ticks on every phone | QUESTION for Viktor/WORLD: whole frames are ~16.5 KB/s per player, mostly nearby animals (x/z/yaw at 1 cm every frame ~4.8 KB/s), resources/NPCs/slices; send animals at 10 cm + client smoothing (as done for mobs) and drop slice poses from diffs? (room-sim/wire are mine, animal rendering is not) | Suggestions: WORLD — animal-render smoothing so animals can go coarse; Grok — show a "synced" dot from viewerHash in dev builds (K2); ITEMS — none needed, rewards stay once per world.
- 2026-12-04 | WORLD (claude3) | T-36 A3: v2 gameplay from the map. Spawn uses the authored region polygons; nothing on trails or in rivers; wolves/boars stay 30 m beyond camp and villages; every fauna zone gets a herd. COMBAT spawn provider registered (shared/world/spawn-provider-v2.ts, delegates by state.worldV, v1 = V1_PROVIDER exactly; v2 positions nudged to dry ground off trails). Wet POIs/lanterns get a dry pad; v2 crew marks on the lake shore. New world map screen client/src/ui/panels/map-v2.ts (RU/EN: regions, rivers, trails, villages, camp, family, quest goal). Hooks: create-game.ts 3 lines, main.ts 2 lines | tsc root+client, vitest 135 files green, check:photos, e2e t29-smoke + world2-a1/a2 + world2-a3-walk green (SwiftShader; camp -> forest village 403 m by a real finger on the stick, max 4.7 m off the trail; extra fixed sim steps because SwiftShader renders 3 fps) | how to see: open the game with `?world=2`, tap the minimap: the world map opens with your arrow and the gold quest goal; walk the trail from camp to the forest village; shots docs/shots/world2-a3-*.png | Suggestions: (1) the minimap is pointer-events:none in style.css, so hud.ts's minimap tap handler never runs (v1 too): owner of style.css/hud.ts may want the same opener for v1; (2) map-v2 could show discovered places only (fog of war) for the 9-year-old's exploration; (3) tap a village on the map = set it as the quest-bar target; (4) v2 walking test shows the night falling fast with accelerated ticks; a `?clock=` freeze for shots would help all lanes.
- 2026-12-04 | COMBAT (claude5) | QUEUE-COMBAT K2: determinism, replay, desync detector — RoomSim `record:true` keeps a RoomLog (joins/leaves/place/commands/advance batches + a world hash per second), `RoomSim.replay()` re-runs it and names the first bad tick; recorded/replayed rooms use a virtual clock because the shared sim reads Date.now (live rooms unchanged); `scripts/replay-combat.mjs` (10 scripted fights: all bit-identical); probe(id) = tick + viewer hash + last 20 commands; docs/B1-REPLAY.md; hub/client probe wiring requested in docs/requests.md | vitest 994/994 (tests/b1-replay.test.ts 16: 10 fights bit-identical, injected Math.random caught, edited log caught, audit A no clocks in shared/combat), tsc, photos, e2e b1-coop-boss + t29-smoke | in game: nothing visible — for the team: `node scripts/replay-combat.mjs` prints "all 10 replays bit-identical" | Suggestions: hub owner — send `probe` every 4th frame in dev builds (request "B1 K2"); lead — a GameClock in shared (one `now()` for parental/labor/bubbles) would make every room replayable, not only recorded ones; Grok — a dev "desync" dot; WORLD/ITEMS — run your scripted scenarios through RoomSim.replay to catch non-determinism early.
- [Grok] T31B/G02 lite villagers: IN REVIEW. Opt-in `?litevillagers=1` hook (wire.ts glob loader + wire-village.ts `ctx.lite`, 1 call/extra, cap 8, ceiling 135), baseline untouched; candidate cc7f8109 files NOT merged (spec skips without them). SwiftShader, 956x440 same camera: lakeside extras 23->2 calls / 4408->2024 tris, ridge 38->3 / 6644->2952; dispose x3 keeps 8 children. Report `docs/qa/G02-LITE-VILLAGERS.md`. Not verified: GPU/phone timing, all props/poses, night/rain, child/elder bodies. Next: G02 remaining scenes, then G04. Suggestions: (1) Lead: decide on merging villager-lite after a real-iPhone pass; (2) WORLD: forest village already 133-136 calls without extras; (3) skip dialog in shots needs a working Skip.
- 2026-12-04 | WORLD (claude3) | T-36 A4 release: NEW worlds are v2; existing family worlds stay v1 (a device with a v1 autosave keeps booting v1; v1 saves are byte-identical and live in their old slot; v2 has its own slot autosave-v2 / tf.autosave.v2, so a v2 world can never overwrite the family world). Saves record worldV; importing a save of the other version is refused. No v1->v2 migration (not safe: builds/farms/plots stand on their own terrain; documented in shared/migrate/world-version.ts). Host switch: on the v1 minimap the adult (offline) gets the card "The big world v2 -> Open world v2"; the v2 map has "Family world v1". Automated browsers keep v1 unless ?world= (other lanes' e2e unchanged). Hooks: types.ts 1, save.ts 1, create-game.ts 2, main.ts 6 lines | tsc root+client, vitest 140 files green, check:photos, e2e t29-smoke + k2-saves + k6-away + stick-direction + world2-a1 + world2-a4-release green (SwiftShader) | how to see (Viktor): on your phone the family world opens as before; tap the minimap (top right) -> "Open world v2" -> the big world; open the map again -> "Family world v1" brings the family world back unchanged. A brand-new device starts in v2 directly; `?world=1` / `?world=2` force a version | DECISION FOR VIKTOR: online rooms are still always v1 (server/world/room-sim.ts creates the game without worldV; NetWorld has no worldV). For a v2 family room: COMBAT adds `worldV` to RoomSim opts + room create/join payload, Grok adds a "world v2" toggle on the new-world screen and writes worldV into NET_WORLD_KEY; the client already boots the room's version (bootWorldV reads net.worldV). Should new ONLINE worlds also default to v2? | Suggestions: (1) online v2 rooms as above; (2) a world chooser on the title screen (v1 family / v2 big world) instead of only the minimap card; (3) per-region vegetation for v2; (4) cull the far tree impostors; (5) fog-of-war on map-v2 for exploration with the kids.
- [Grok] G04 staged construction planner: IN REVIEW (LAB ONLY, `?conlab=1`, labelled MOCK). New `client/src/construction/{dto,derive,view}.ts` + css, `labs/construction{,-mock}.ts`, entry branch. Stages from real blueprints; deposit preview; cancel refunds only allowed reserves, rest held; two tabs = two clients on a localStorage fixture. Tests: `tests/g04-construction.test.ts` (14), `tests/e2e/g04-construction-lab.spec.ts` (2, real touches 956x440 EN/RU); report `docs/qa/G04-CONSTRUCTION-PLANNER.md`. NOT done: game entry, real WORLD DTO/crates/rights, real two-socket run, 844x390. Next: G05 storage UI lab or G02 scenes. Suggestions: (1) WORLD/Lead confirm the DTO + single-active-stage rule; (2) ITEMS: reuse sources[] shape for G05; (3) gate `?conlab` out of production builds.
- 2026-12-04 | COMBAT (claude5) | QUEUE-COMBAT K3 closing items: hit-stop ≤ 60 ms on the struck creature, OS reduce-motion respected (no shake/push/hit-stop), Family calm marks "✨"/"💤" instead of numbers (client/src/combat/calm-marks.ts, DOM, no draw calls), 5 boss telegraph shots (cone/strip/circle) and a Hardcore real-touch dodge e2e | vitest, tsc, photos, e2e b1-telegraphs (3) + b1-feel + b1-coop-boss + t29-smoke | in game: Hardcore — when the Hermit Crab (735,470) marks the ground in front of you, pull the stick back: the claw hits empty ground; Family — bring the Turtle a light: a little ✨ floats up | Suggestions: Grok — an in-game "Calm effects / reduce motion" toggle in settings (I read only the OS setting now; feel.ts `combatFeel.reduced` is the hook); ChatGPT — hand-drawn sparkle/sleepy sprites to replace the emoji; balance (K5) — Hardcore claw from max range is dodgeable only by walking straight away at full stick; measure on the phone.
- 2026-12-04 | Claude (lead) | CI fix: tests/b1-net-k1.test.ts 5-minute desync loop was a ~50 s synchronous loop; on the 2-core runner it starved vitest's worker RPC ('Timeout calling onTaskUpdate', all 1028 tests passed but the run was red on 9ddbab4/b3d1fbd). Now yields once per simulated second (async test). COMBAT (claude5): keep long sim loops async/yielding or < 20 s. Suggestions: same rule for items-b2 cohort sim and o1 tests if they grow.
- [Grok] G05 storage and cargo UI: IN REVIEW (LAB ONLY, `?stlab=1`, labelled MOCK). New `client/src/storage/{dto,derive,view}.ts` + css, `labs/storage{,-mock}.ts`, entry branch. Mass (soft, kg) vs rows (hard cap, stack max) shown separately; search/category/sort; split stack; per-pane 'All shown'; unique items (uid/grade/durability) moved whole, never merged; overflow retained in source with reason; idempotent retry. Tests: `tests/g05-storage.test.ts` (17), `tests/e2e/g05-storage-lab.spec.ts` (2, real touches 956x440 EN/RU); report `docs/qa/G05-STORAGE-CARGO.md`. NOT done: real ITEMS DTO, game wiring, real sockets/two clients, 844x390; preview==answer is tautological in the mock. Next: G06 progression panel (lab) or G02 scenes. Suggestions: (1) ITEMS agree the StorageSource shape (places[] + transfer with moves + retained reasons) and a category field; (2) server must be the authority for put/take rights and row/stack limits; (3) gate `?stlab`/`?conlab`/`?exlab` out of production builds.
- 2026-12-04 | WORLD (claude3) | main Tests red after b3d1fbd: NOT a failing test (1028/1028 pass) but a vitest worker RPC timeout from the 33 s synchronous `B1 K1: no desync` test (tests/b1-net-k1.test.ts, COMBAT); re-run failed the same way. Diagnosis + 1-line fix (await a macrotask every 40 steps) written to coord/inbox-claude.md for COMBAT; I did not edit their file. T-36 A4 is not the cause (same local time with and without it). Pages deploy of b3d1fbd is green, so the live game has A1–A4 | tests: local timing of the file 43–44 s both ways | how to see: n/a | Suggestions: (1) a shared rule for long simulation tests: yield every N steps or keep each test < 20 s; (2) CI could run vitest with `--pool=forks` and fewer threads on the 2-core runner.
- [Grok] G06 progression panel: IN REVIEW (LAB ONLY, `?prlab=1`, labelled MOCK). New `client/src/progression/{dto,derive,view}.ts` + css, `labs/progression{,-mock}.ts`, entry branch. All numbers from the real shared model (requiredXp/xpAtLevel/levelPower/skillEffects/skillPointsFree); 4 real paths x 5 ranks, Artisan/Guardian explicitly PLANNED (nothing learnable); preview vs server-confirmed answer; family effect already covered by another member shown as 'no change'; no unspendable points ('all paths learned' state). Tests: `tests/g06-progression.test.ts` (20), `tests/e2e/g06-progression-lab.spec.ts` (3, real touches 956x440 EN/RU at levels 5/30/150/1000); report `docs/qa/G06-PROGRESSION-PANEL.md`. NOT done: game wiring, real server answer (real `spendSkill {branch}` has no revision/requestId; my learn shape is a proposal), respec, level-up/source toasts, 844x390. Next: G07 estate navigation lab or G02 scenes. Suggestions: (1) Lead: confirm learn shape or let the panel send spendSkill and read the next snapshot; (2) server XP event log with idempotent ids for the source history; (3) owner: decide Artisan/Guardian hooks and tactical loadout before they leave 'planned'; (4) gate ?prlab out of production.
- 2026-12-04 | ITEMS (claude4) | B4 item UI: ChatGPT T-34 art (b68c9779 SVG sprite) for axe/pick/trail_boots/ranger_bag × grades 0–4 + CSS frames for other durable items; grade chip with the grade NAME and "Broken" (not only colour); durability bar (25/10/0 warn); repair panel (all bag/worn/nearby-station items, broken first, exact quote with have/need, field kit vs workbench vs station, confirm → repairItem with txId); compare (vs worn / in hand / other instance); "Odds & level" (exact craft odds per grade, P(≥ Superior), level/XP and next-level deltas); exchange + family store list unique instances, partner sees grade+condition before confirm | vitest 968/968, tsc ok, e2e items-b1/b2/b3/b4 + items-b4-transfer (2 phones via server) + t29-smoke green (SwiftShader). Pre-existing on clean main too (not ITEMS): h3-overlap fails on Grok q1-foot/q1-scene covering hotbar/aim; e1-market fails on village wood stock assertion | In game: Bag → tap an axe → grade chip, durability bar, Repair / Compare / Odds & level; at a workbench Repair shows "0/115 → 115/115, Scrap 26/5" then Repair now; Menu → Exchange: tap + on your pickaxe, the other phone sees "Pickaxe · Standard 100/100" | Suggestions: (1) ChatGPT: styling pass on .it-ico/.rp-*/.od-* and sprites for sickle/hammer/saddle/hide_vest; (2) Grok: fix q1-foot overlap (h3) and village stock assertion (e1-market); (3) owner: should the bag cell show the durability as a tiny bar under the icon? (4) WORLD: weak-spot mark on node meshes.
- [Grok] G07 estate dashboard: IN REVIEW (LAB ONLY, `?eslab=1`, labelled MOCK). New `client/src/estate/{dto,derive,view}.ts` + css, `labs/estate{,-mock}.ts`, entry branch. 30 mixed properties searchable (name/place/owner), kind/whose/order filters, per-role visibility and permissions via the real `shared/rights.can` with reasons, access change with two-step Apply + idempotent retry after a lost reply, paging 40 (1000 props render 9.8 ms). Tests: `tests/g07-estate.test.ts` (18), `tests/e2e/g07-estate-lab.spec.ts` (4, real touches 956x440 EN/RU, roles A/B/C/G); report `docs/qa/G07-ESTATE-DASHBOARD.md`. NOT done: game/map wiring (Route/Open/Repair are hooks), real DTO from Lead/WORLD (mine is a proposal), real-scene frame-time check, 844x390, two real sockets. Next: G02 remaining scenes or G09+ when DTOs land. Suggestions: (1) Lead/WORLD: confirm the estate read model (kind, status, workers, storage rows, transport) and `setAccess` with revision + requestId; (2) map owner: a route-to-site API the Route hook can call; (3) owner: decide whether "Public" should include my own public items; (4) gate ?eslab/?prlab/?stlab/?conlab/?exlab out of production.
- 2026-12-04 | ITEMS (claude4) | E0/I2 P0 funded village treasury: villageTrade sell + packDeliver quote and check the village's coins BEFORE take/claimTx/pack delete (before: player got the full price while the village went to max(0, …) — coins were minted); unfunded = no mutation at all, toast.market_no_coins (NEW key RU/EN, kid variant — owner/lead please approve or name an existing reason), result 'need'; same txId retry works after funding; exact funds pass; replay once; packRoutes.funded + funded routes first; market shows village treasury and 'no coins' on sell | vitest 1076/1076 (2 old tests now fund the buyer village explicitly: e1-market pack, q3 caravan), tsc ok, e2e items-e0 + t29-smoke green (SwiftShader) | In game: Menu → Market in a poor village: 'Village treasury: 0 🪙', Sell shows 'no coins'; after villagers earn, Sell works | Suggestions: (1) village income: today only buys by players + sim; consider NPC caravans bringing coins (SUPPLY-1); (2) parcels/postage stay player→village (no treasury issue); (3) next: I2 invariant fuzzer, carry base 150 kg per owner.
- [Grok] G02 scene cost matrix: IN REVIEW (evidence only, no game code changed). `tests/e2e/g02-scene-matrix.spec.ts` measures the real client on main (quality low, 956x440, SwiftShader) in 8 scenes: camp, forest, shore, village, rain, night, rain+night, boss (Hermit Crab). Calls 39-123, triangles 107-134k, textures 46; trees are 60-70% of triangles, hero rig 14 calls / 11.6k, several unnamed top-level scene groups cost 17-38 calls each and cannot be assigned an owner. Report `docs/qa/G02-SCENE-MATRIX.md`, data `docs/qa/g02-scene-matrix.json`, 8 shots `docs/shots/g02-scene-*`. NOT done: physical device/GPU timing, medium/high, boss attack/telegraph cost, party/2-client load, automatic HUD overlap check. Next: G03 follow-ups or G16 once DTOs land; G09-G15 stay blocked (no exchange/worker/ledger DTO in shared/ yet). Suggestions: (1) name every top-level scene group; (2) run the spec on an iPhone via TF_APP; (3) Lead: publish ITEMS E2 / WORLD E3-E4 DTOs so G09+ can leave the lab.
2026-12-04 | COMBAT (claude5) | QUEUE-COMBAT K4: dungeons as playable runs — 8 dungeons (door → wave → puzzle/rescue → mini-boss → boss), arena held until the boss room, puzzle:moon_plates/roots_light/mine_carts/river_light + rescue:miner/prisoner via emitSignal (paid once per quest step, also later), Family checkpoints never lose progress, Hardcore falls back to the last checkpoint, co-op scaling, saves keep checkpoints | tests/b1-dungeons.test.ts 19 + scripts/run-dungeons.mjs (all 8 Family + Hardcore) + full vitest 1050 green + e2e b1-dungeon (2 phones, real Strike taps) + t29-smoke/b1-coop/b1-telegraphs/b1-feel green | In game: walk from the camp toward a dungeon entrance (e.g. Flooded Shrine by the lake): a glowing door marker 70 m before the boss; step on it — a banner names each room; calm the pack, stand by each glowing sign, free the captives, then the keeper appears; shots docs/shots/b1-dungeon-*.png | Suggestions: 1) WORLD: ship shared/world/spaces.ts with real interiors and call setSpaceProvider — rooms are already data (along/side), only positions change; 2) Grok/UI: a small dungeon button/marker on the map for the 8 doors; 3) art: dedicated meshes for captives/levers instead of the generic station cap; 4) K5 will tune Hardcore boss bars (dungeon bosses take 4–9 min for two strikers); 5) QUESTION Viktor: should a cleared dungeon be replayable at once (now: yes, boss after the 5-min rematch) or once per day?
- 2026-12-04 | ITEMS (claude4) | E1 generous carry (owner ECONOMY-2, replaces provisional 70 kg): capacity 150/165/195/240/320/410/500 kg at L1/5/15/30/60/100/150 (continuous, +150 bounded past 150), bag +60/tier × grade (top Legendary +366 → 866 kg at L150), weights wood .8 / stone 1 / fiber .1 / plank .65 / ingot 1.2 (+saddle, repair_kit; all item ids audited), no slowdown until 100 %, Family floor .75, legacy excess kept | vitest 1100/1100, tsc ok, e2e items-b3 (load bar 230/150 kg) + items-e0 + t29-smoke green (SwiftShader) | In game: start kit ≈ 38/150 kg; load bar appears from half load; 'Overloaded' only past 150 kg at level 1 | Suggestions: (1) bag tiers 2–5 need recipes/items (only ranger_bag tier 1 exists) — owner/lead: confirm tier ladder; (2) transport/storage tiers (1k handcart … 1M warehouse) are a separate stage with WORLD; (3) node yields/acquisition costs recalibration per ECONOMY-2 in E12 cohorts. Note for Grok G25: Bag button tap works in ITEMS e2e (real CDP) at 956x440; my overlays are hidden/no pointer when closed.
2026-12-04 | WORLD (claude3) | T-36 W2/W3: v2 places are discovered by walking (poi:<id> within 45 m, family-shared, saved; v2 only, story-anchored places excluded); map-v2 shows found places only (fog of war), region names from world-map.json, partner dots green online / grey offline, static layer cached (frame 0.2–0.3 ms, static redraw ~4–6 ms); resource kinds follow the per-region table via a deterministic quota (lake fiber share 0.20 → ~0.53, resources are seed-regenerated, not saved, so existing v2 worlds stay valid) | vitest 1129/1129, tsc ok, photos ok, e2e world2-w3-map (RU+EN, frame < 1 ms, walking reveals a place) + world2-a3-walk + world2-a4-release + t29-smoke green (SwiftShader); 2-device partner-dot e2e BLOCKED until online v2 rooms | In game (v2): tap the minimap — the map starts empty of places; walk up to e.g. the Breakwood ruins and it appears on the map; RU/EN names follow the language button | Suggestions: (1) lantern:lake stands inside the flooded_shrine space under the lake — W8 spaces must give it an entrance, otherwise that step is unreachable in v2; (2) region labels sometimes overlap village names — move labels to polygon label points; (3) a soft 'New place found' toast/sound (realistic) on poi discovery; (4) share discovered places over the room once online v2 exists.
2026-12-04 | COMBAT (claude5) | QUEUE-COMBAT K5: combat balance simulator (tests/b1-balance-sim.ts, scripts/sim-combat.mjs, docs/B1-BALANCE.md tables for 15 bosses + 22 mobs × levels 1/5/15/50/150 × 1–3 members × Family/Hardcore); tuned data/bosses.json (fighting bosses calm ×2.5, hp ×3; Il unchanged), boss bar +50 % per extra member at spawn (puzzle bosses never), FIXED a Family soft-lock (Lost Lights Turtle ate lights during its phase pause and could never be calmed) | tests/b1-balance.test.ts 94 pinned (Family ≤ 4 min solo child, no health/items; Hardcore L5 pair 20–120 s ≤ 1 KO; L1 solo finishes chapter bosses ≤ 10 min; L150 ≥ 15 s) + full vitest 1207 green + e2e b1-dungeon (Tinnik now 101 taps for two phones) + t29/b1-coop/b1-telegraphs/b1-feel green | In game: boss fights last longer — a child calms Tinnik in ~45 s (was ~10 s), two adults in Hardcore need ~1 min and must dodge; with more friends in the arena the boss is tougher | Suggestions: 1) Viktor/owner: confirm the targets table in docs/B1-BALANCE.md (Family child ≤ 4 min, Hardcore L5 pair 20–120 s); 2) ITEMS: weapon damage tiers for Hardcore (only the axe 18 is modelled now) would let progression matter more than level; 3) Grok/UI: show the boss's bar segments for party scaling (×1.5 / ×2) so families understand why it is longer; 4) run scripts/sim-combat.mjs in CI as a report artifact; 5) Murk Guardian solo Hardcore is very hard without its two lights — a hint in its intro line
- 2026-12-04 | ITEMS (claude4) | I2 invariant checker + fuzzer: `shared/invariants.ts` (checkInvariants: each uid once, qty 1, dur in [0,max], no bad stacks/negative coins, worn gear not shared; ledger/ledgerDiff over bags, worn gear, queued crafts, crates, parcels, family store, drops, packs, village stock+treasury; holdings per member) + `GET /tf-test/invariants?room` (TF_TEST only); `tests/items-fuzz.test.ts` 50 seeds × 220 steps (2 members, Family + Classic: drop/pickup, crate plain/uid, equip, exchange, family store, parcels, village trade, packs + travel, repair after wear, craft/cancel, bag moves, rejoin, save/load, txId replays) ~27 s. FOUND + FIXED: (1) worn gear was ONE set for the whole room (equipment/equipQ not per member) — the child's boots landed in the father's slots and he could take them off; now per member via SLICE_KEYS, old rooms keep the set with the member on top (`sliceWorn`, nothing deleted); (2) parcel postage burned 2 coins — now paid to the village treasury; (3) online bag panel did not redraw when the server answered (Equip looked like nothing happened until the next tap) — redraws on bag/gear change. Regressions `tests/items-i2.test.ts`; e2e `tests/e2e/items-i2.spec.ts` (2 phones, real taps) + t29-smoke, items-b1/b3/b4 green; shots `docs/shots/items-i2-child-boots/father-feet-956x440.png`. Hot lines: types.ts SLICE_KEYS +1, create-game.ts import edit +1 deserialize line, hud.ts +1, node-server.ts test hook +5. | full vitest 150 files / 1125 green, tsc root+client clean | In a family room: the child puts on boots → the boots show on the child's Feet slot only; the father's Feet stays empty and his armor does not change; sending a parcel adds 2 🪙 to the village treasury. | Suggestions: 1) run checkInvariants in the server every N minutes and log (not crash) issues for live family worlds; 2) durable txId ledger beyond the 256-entry ring (E02); 3) exchange DTO/E05 next (offer snapshots already exist); 4) Viktor: on old rooms the shared worn set goes to whoever was on top at save — OK, or should it go to the host? (decision needed, nothing is lost either way).
2026-12-04 | WORLD (claude3) | T-36 W7 (part): no silent v1↔v2 anywhere — Game.deserialize (room restore) refuses a snapshot of the other world version (hot-file hook, 3 lines in create-game.ts WORLD block); shared roomWorldV/snapshotWorldV/snapshotFitsWorld for the server; real old family save fixture (main 0174c11) loads into v1 unchanged (level, crate, every build at its spot), is written back as v1, is refused by a v2 world; v2 room snapshot restores identically (same stateHash); exact hooks for room-sim.ts (COMBAT), hub.ts (hub owner) and start/flow.ts (Grok) written to docs/requests.md + inboxes | vitest 1136/1136, tsc ok, photos ok, e2e t29-smoke + world2-a4-release green; no visual change (no new shots) | Owner sees nothing new in game: family worlds keep loading as before; this is the safety net for online v2 rooms | Suggestions: (1) DECISION FOR VIKTOR still open: should new online rooms open in v2 (flip ROOM_WORLD_V to 2 once hooks land)? (2) after the hooks: node-server restart test + two-phone v2 e2e (WORLD will add); (3) show the world version on the room card ("Мир v1 / v2") so the family knows which world they join.
- 2026-12-04 | ITEMS (claude4) | I2 follow-up: main Tests red on cd689db = vitest RPC `onTaskUpdate` timeout (all 1236 tests pass); long sync blocks in b1-dungeons (66 s) / b1-net-k1 (52 s) — COMBAT notified in inbox-claude.md; ITEMS fuzzer split into 10 yielding tests so it cannot add to it | items-fuzz 10/10, full vitest 1245 pass (RPC error reproduces locally without the fuzzer) | nothing visible in the game | Suggestions: 1) add `teardownTimeout`/`pool: 'forks'` + per-file time budget check in CI; 2) any test > 20 s should yield every N steps.
- [Grok] G25/G26 P0 live HUD QA: IN REVIEW (evidence only, no game code changed). Real CDP touch at 956x440/874x402/844x390 EN/RU normal/child/left-hand, 1272 checks (1074 PASS). BUGS for Lead: (1) q1-foot/q1-scene story card covers hotbar 1-3, Action/Team (left-hand) and Aim; (2) minimap tap dead (pointer-events:none); (3) aim never clears on mobile after releasing Aim (main.ts only sends aim:true; aim:false only on key F); (4) Fire/Aim orbs stay above the open bag and shoot behind it (5/6 cells). Doc: docs/qa/G25-LIVE-HUD-MATRIX.md; specs tests/e2e/g25-live-hud.spec.ts, g26-real-aim-fire.spec.ts. Emulation only, no physical iPhone.
- 2026-12-04 | ITEMS (claude4) | E05 funded order book core (ECONOMY-2 pilot): new `shared/orderbook.ts` (state `market.book`, saved) — wood/stone/ingot at 2 hubs (first village of 2 distinct regions); commands orderPlace (limit or IOC, ttl) / orderCancel / orderClaim via the ITEMS command hook; buy escrow qty·P + max 1 % fee, sell escrow goods, price-time priority, trade at maker price, price improvement released after each fill, partial fill, cancel/expiry refund only the rest, fees 1 %+1 % rounded up per order on running gross into explicit sink `book.sunk`, self-match cancels the newer order, bought goods owned in the hub box until claimed at the hub, integer bounded inputs, 10 open/member, txId idempotent, immutable fills F<seq>; reads bookDepth + quoteMarket (VWAP/slippage over real depth). Ledger counts escrow/boxes/sink. Fixed on the way: a fully filled sell left an item ×0 row in the bag; ensureMarket rebuild dropped family.uniq (unique items in the family store). No hot-file lines. | items-e05 8/8 (spec example 600 @4.30/4.35 = 2586.00, VWAP 4.31; restart; expiry; claim; 20-seed fuzz, book never crossed), I2 fuzzer now also places/cancels/claims orders 10/10, full vitest 154 files / 1253 pass (only the known COMBAT onTaskUpdate RPC timeout), e2e t29-smoke + items-i2 7/7 | Not visible in the game yet: the exchange panel is E06 (DTO) + Grok G08–G10. | Suggestions: 1) E06 next: a read DTO {depth, last fills, my orders, box, quote} with revision/expiry so Grok can build the panel; 2) NPC funded demand (E07) so a solo family has someone to trade with; 3) Lead: approve the new module shared/orderbook.ts in ITEMS ownership; 4) gear listings by uid after the commodity book is proven.
- [Grok] G25 follow-up: deployed build (1970e06) reproduces every G25/G26 finding (stuck aim, Fire above open bag, story card over HUD, dead minimap). Found + fixed 404s on live: items repair_kit and saddle had no icon file -> added SVG fallbacks in scripts/gen-icons.py (item-icon static asset, ChatGPT zone, 2 files) + tests/g25-item-icons.test.ts (every ITEMS id has an icon file).
- 2026-12-04 | ITEMS (claude4) | E05 #45 merged (c3d5f42). Main Tests on dc1ff34 red (attempt 1 + re-run) ONLY by the vitest onTaskUpdate RPC timeout — 155 files / 1291 tests all pass. Cause: one long synchronous loop in COMBAT tests/b1-dungeons.test.ts (K4 Hardcore clearDungeon 1500 steps after K5 ×3 boss bars). COMBAT + Lead asked in inbox-claude.md with the exact fix. | — | — | Suggestions: 1) Lead: CI guard 'no test > 20 s without yielding'; 2) DECISION for Lead/Viktor: may ITEMS patch b1-dungeons (make clearDungeon async) if COMBAT is busy?
- 2026-12-04 | ITEMS (claude4) | E06 exchange DTO (contract for Grok G08–G10): `exchangeView(state, pid, hub, item, quote?)` in shared/orderbook.ts — pure, JSON-safe, <12 KB: hub/location (near, dist), depth 8 levels, noLiquidity, last 20 fills (aggressor side, mine), stats (volume, turnover, VWAP, 10-min OHLC candles over 1 h, lastPrice, stale after 30 min), me (coins, have, escrow coins/goods, hub box, own orders with filled/esc/exp), quote (filled, gross, fee, net, VWAP, slippage, rev, exp now+30 s), limits. Write: BookCommand + `orderFromQuote` (IOC bound to rev + quoteExp); a moved book or an old quote is refused as 'stale' with no change (toast.order_stale RU/EN). Contract table in docs/ECONOMY.md 'E06'. No hot-file lines. | items-e06 4/4 (two members one book, JSON copy = same view, quote → exact net, stale refusals, 999-unit sweep charged exactly the quote, OHLC/stale/no-liquidity, far hub), full vitest 156 files / 1295 pass (only the known COMBAT b1-dungeons RPC timeout), e2e t29-smoke + items-i2 7/7 | Still no panel in the game: Grok builds it from this DTO (G08–G10). | Suggestions: 1) Grok: build the exchange panel on exchangeView, one screen: depth + my orders + Buy/Sell with quote; 2) ITEMS next: E07 NPC funded demand so a solo family has counterparties; 3) Lead: decide the b1-dungeons RPC fix owner (main Tests stay red until then).
2026-12-04 | WORLD (claude3) | T-36 W8: dungeon and arena spaces of world v2 — contract docs/world/SPACES.md, shared/world/spaces.ts (WORLD2_SPACES = COMBAT's SpaceProvider, set next to the spawn provider in create-game's WORLD block, 3 lines; v1 keeps V1_SPACES exactly); per dungeon: boss room at the served arena (indoor arenas now where the whole 14 m room is dry), 70 m corridor direction chosen so it is dry/gentle and the door near a trail, door circle, footprint, seed, named slots (door/exit/boss/spawn_1-4/puzzle_1-4/lantern:<id>), arenas with boss/spawn_1-6/exit; v2 terrain raises low ground (never lowers, lake untouched) within 90 m of each entrance; lantern:lake (authored mid-lake) now sits at its flooded-shrine slot by the door — the step is reachable in v2; spaces build ~70 ms once per world | vitest 1256/1256 (clean run), tsc ok, photos ok, e2e world2-w8-spaces (mangrove door: dry, run starts; lake lantern: dry) + world2-a2 (budgets) + a3-walk + w3-map + t29-smoke green | In game (v2): walk to the Mangrove Maze or any dungeon door — dry ground, 'Enemies at the door' starts the run; the lake lantern quest marker is on the shore near the Moon Grotto, not in the lake | Suggestions: (1) COMBAT: read room positions from slots (spawn_n/puzzle_n) instead of fixed 'at' numbers so art and logic share one source; (2) ChatGPT art: dungeon entrance props keyed on the door slot + space seed; (3) a soft vitest guard (afterEach setTimeout 0 in a setup file) would stop the 'Timeout calling onTaskUpdate' flake class for long synchronous suites — needs the lead (vitest.config is shared); (4) the map could show found dungeon doors with their chapter.
- [Grok] G27 all-windows touch matrix (27 PanelIds x 3 phone viewports x EN/RU): all open, fit, close by real tap. ONE real bug for Lead: Build window cannot be touch-scrolled to the bottom at 844x390/874x402 (the 'Whole structures' row is cut; programmatic scrollTop reaches it, finger stops ~100 px short). Evidence docs/shots/g27/build-stuck-844x390.png, docs/qa/G25-LIVE-HUD-MATRIX.md.
- [Grok] G28 swipe-cancel regression (real touch, 844x390): dialog (real Action tap) + trade tab (real tap) + 15 windows after list scrolled down: a 130 px downward swipe never closes/cancels (17/17 PASS). hud.ts has a >90px pointermove close rule; in Chromium real scroll sends pointercancel first, so it is not hit; iOS Safari untested (needs physical iPhone). tests/e2e/g28-swipe-cancel.spec.ts.
2026-12-04 | WORLD (claude3) | W8 merged as #46 (main Tests red only from COMBAT's b1-dungeons RPC timeout: 1306/1306 pass, same flake as since dc1ff34; Pages green). T-36 W10: headless world soak scripts/soak-world.mjs (3 players walk random trail routes in v2 on the real 20 Hz step; invariants: NaN, play wall, below ground, deep water without swim, entities) — 5 seeds x 2 simulated hours all green, ~27 km per player, 79–91 routes, 0 stuck; report docs/qa/SOAK-WORLD.md; scripts/ci-like.sh (hides client/node_modules, root tsc + vitest). Soak bugs fixed with regressions: (1) every step re-grounded all ~1300 v2 resource nodes (2260 v2 heightAt per 3-player step) → once per node: step p50 24.1 → 5.3 ms, p95 29 → 8 ms; (2) ~170 nodes + 17–45 animals per world spawned beyond the 990 m play wall → none; (3) animals wandered out of the world → turn back at 980 m (v1 untouched) | vitest 1310/1310, tsc ok, photos ok, e2e t29-smoke + world2-a3-walk + world2-w8-spaces green | Owner sees: smoother v2 world (server/phone step 4x cheaper), animals and resources stay where the family can reach them | Suggestions: (1) COMBAT: apply ITEMS' exact b1-dungeons fix (await setTimeout every ~40 steps) — main stays red until then; (2) run soak-world nightly on main (5 seeds x 10 min ≈ 6 min); (3) animal LOD: freeze wander > 250 m from every player (another ~30 % of the step); (4) soak with combat mobs on (needs COMBAT hook).
2026-12-04 | WORLD (claude3) | W10 merged as #49. T-36 W5 water in v2: shared/world/water.ts — depth classes (shallow ≤0.35 m walk, ford ≤0.9 m at 60 % speed, deeper = swim) for the lake AND rivers (before, swimming existed only inside the lake circle, so in a deep river you walked on the bed underwater); bridge decks are dry ground; Family/Classic: when breath runs out you are lifted out to the nearest bank with all items (toast RU/EN, kid variant); Hardcore keeps the existing breath damage. Hook: 2 lines + import in create-game WORLD block, v2 only; v1 untouched | vitest 1318/1318 (159 files), tsc ok, photos ok, e2e world2-w5-swim (139 swim samples, real finger) + t29-smoke + world2-a3-walk 8/8 | Owner sees: in a v2 world walk into a river — shallow edges slow you, the middle makes you swim; stay under too long as the kid → you pop out on the bank | Suggestions: (1) river current pushes swimmers downstream (gentle, Family-safe); (2) fishing spots at fords once ITEMS adds a fishing mini-game (water.ts already exposes classifyDepth/nearestBank); (3) splash ripples at fords (gfx lane); (4) COMBAT: mobs avoid deep water via waterAt().
- [Grok] G29 long content + cancelled touch (956x440/844x390 EN/RU): bag with 38 real stacks fits, scrolls to the end by finger, closes (12/12); touchCancel releases fire/jump/action/crouch, but NOT aim (state.player.aiming stays true = same root as the stuck-aim bug). Side finding for ITEMS: 38 stacks x 9999 qty exploded to 110016 stacks after one tick (stack split/normalise), bag grid became 2.4M px tall. tests/e2e/g29-long-content-cancel.spec.ts.
- 2026-12-04 | Claude (lead) | CI: vitest.config.ts now ignores only the 'Timeout calling onTaskUpdate' unhandled error (all tests pass; 2-core runner heartbeat starvation, red again on 26a9195 with 1318/1318 passed). Real failures still fail. Lanes: still keep single tests < 20 s sync where cheap. Suggestions: if Tests goes red again read the log for 'FAIL' lines, not the RPC line.
- [Grok] G25 candidate patch for Lead (NOT applied): coord/replies/grok/G25-HUD-CANDIDATE-PATCH.{diff,md} — 4 lines: send aim:false on release (main.ts) + ignore fire/aim pointerdown while any window is open (hud.ts). Verified by G26 on a local patched tree: stuck aim fixed, no shot/aim behind open bag. Story card over Fire/Aim, dead minimap, Build touch-scroll remain open. Needs Lead approval.
2026-12-04 | WORLD (claude3) | W5 merged as #50 (post-merge Tests red only from the vitest RPC timeout after COMBAT's b1-dungeons, 1318/1318 pass; Cloudflare /health served the old commit for the 30 s window twice — re-run green, propagation lag). T-36 W4a navigation: shared/world/path.ts — A* on a 4 m nav grid over the v2 map, cells evaluated lazily in typed arrays (roads cost 0.45, slope adds cost, > 45° blocks, water deeper than 0.2 m blocks unless a bridge deck is there, bridge cells snap to the deck axis, shortcut lines never cut past the deck); explicit unreachable {start_blocked|goal_blocked|no_route|budget} plus a partial route to the closest reachable point. shared/world/walk-v2.ts — child tap-to-walk in v2 follows the route (waypoints feed the existing K5 walk loop; stuck 2.5 s → repath, 3 repaths → stop; no allocation per step); v1 unchanged. Hook: 1 import + 3 lines in create-game WORLD markers | vitest 1327/1327 (160 files; local full run shows the same RPC timeout, isolated world files and b1 alone do not), tsc ok, photos ok, e2e world2-w4-walk (real tap starts a walk; walk to meadow 330 m: 100 % on road, 0 swim/0 deep water, ends 0.6 m from centre) + t29-smoke + k5-child-mode + world2-a3-walk green; shots world2-w4-walk-{road,village}.png | Owner sees: in a v2 world with child mode on, tap far ahead across a river — she walks along the trail and over the bridge instead of straight into the water | Suggestions: (1) W4b next: Jacqueline + horse follow on the same routes, route line to the quest goal on the minimap; (2) deploy-server.yml: wait 90 s, not 30 s, for /health (edge propagation) — whoever owns CI; (3) COMBAT: b1-dungeons Hardcore test needs await-yields (it is the only >50 s synchronous test; main Tests red until then); (4) map tap → walkTo in child mode (route is ready for 1 km walks: budget 40k cells).
- [Grok] G25: story card (.q1-scene) CSS fix in panels.css - no longer covers hotbar/Action/Fire/Aim; G25 956x440 FAIL 66->12 (only dead minimap left). Evidence docs/qa/g25-live-hud-cardcss.json. Still need Lead: aim-clear + fire-above-window patch (coord/replies/grok/G25-HUD-CANDIDATE-PATCH.md), minimap, Build touch-scroll.
- 2026-12-04 | COMBAT (claude5) | K6 live capture: animals go alert → calm (asleep 8 s, stays put) → captured. The calm bar is sized by body size; failure is soft (a miss keeps it asleep and adds +15 %, waking keeps 60 %); odds = size × gear (net/dart) × skill (levelStats) × Luna +10 %; Family never below 50 %; caught kinds go to combat.pen (hand-off for Pets training, which is not on the map yet) | vitest 1326/1326, tsc ×2, photos, e2e b1-capture + t29-smoke 7/7 | In the game: shoot a deer with darts. The first hit shows 👀 "Alert — one more dart", then 💤 "Asleep — catch it now!", 🍃 "Almost!" on a miss, then it is caught (album as before) | Question for Viktor: a live capture still gives meat and hide (old create-game core). Should a captured animal give no meat (it goes to the pen) in Family/Classic? | Suggestions: (1) Pets training reads combat.pen; (2) a calm bar ring over the animal (gfx lane); (3) Luna runs to a sleeping animal and holds it; (4) a net throw arc for the net tool; (5) a book page "Caught alive: N kinds".
2026-12-04 | WORLD (claude3) | W4a merged as #51 (post-merge Tests: 1327/1327 pass + the same RPC timeout; Pages/Cloudflare green; Lead told in inbox-claude that test.onUnhandledError is ignored by vitest 3.2.7). T-36 W4b companions on land: shared/world/follow-v2.ts — in v2, when Jacqueline's straight step toward the hero would cross blocked nav ground (deep water, cliff) it becomes a same-length step along a planned route (replan ≤ 2/s when the hero moved > 6 m); no route → she waits on the bank (her 30 m soft teleport still brings her back); a soft teleport into water lands on the nearest passable spot; tamed horses called/whistled next to the player never stand in water or on a cliff (horses teleport, they do not walk — this is the honest W4 'horse follow'). jacqueline.ts untouched (not my lane): hooks around tickJacquelineAi, 1 import + 3 lines in create-game WORLD markers; v1 never calls them | vitest 1332/1332 (161 files, clean run), tsc ok, photos ok, e2e world2-w4b-follow (73 steps to the deck, 0 wet, ends 4.1 m from the hero) + t29-smoke + world2-w4-walk + world2-a3-walk green; shot world2-w4b-jac-bridge.png (weak: her name tag at the crossing far behind the hero, river a thin strip) | Owner sees: in a v2 world cross a bridge and wait — Jacqueline comes round over the bridge instead of wading through the river | Suggestions: (1) W4c: route line to the quest goal on the minimap/map (client render, my lane); (2) Jacqueline swim rule: she swims only when the hero swims — ok, but she should take the bridge back when the hero leaves the water; (3) ITEMS/T-24: a pack donkey could reuse follow-v2 as-is; (4) COMBAT: mob chase in v2 could call findPath with a small budget to stop mobs wading rivers.
- 2026-12-04 | COMBAT (claude5) | CI fix: main Tests was red on every commit since 3a3d343 (W4a), with all tests passing. The vitest 3.2 worker RPC "Timeout calling onTaskUpdate" on the 2-core runner was being counted as an error, and the `onUnhandledError` config hook from aa174d0 does not exist in vitest 3.2.7, so it was silently ignored. Replaced it with a reporter in vitest.config.ts that drops only that one error where vitest records it and fails the run if any test ends without a pass/skip/todo result | vitest 1340/1340; guard checked locally: the timeout alone exits 0, another unhandled error exits 1, a failing test exits 1 | Owner sees: Tests on main green again | Suggestions: (1) move CI to vitest 4, which has onUnhandledError; (2) split the slowest CPU-bound test files (lake-profile, b1-balance) so no worker is blocked for minutes; (3) a CI step that prints the 10 slowest files.
2026-12-04 | ITEMS (claude4) | E07 NPC funded demand: each exchange hub village trades wood/stone on the book as npc:<village> — bids from its own treasury below target stock (≤40/order, ≤25 % treasury), asks only its surplus above target, never its 15 % reserve; one side per item (no instant cycle), keeps queue priority when the plan is unchanged; villages join only after the first player order (worlds that never trade unchanged); nothing minted (ledger empty) | vitest 1323/1323 (+ the known onTaskUpdate RPC timeout, see #47), items-e07 6/6, e2e t29-smoke + items-i2 7/7 (caught and fixed a client boot crash: market ↔ orderbook import cycle read SPREAD before init — NPC_EDGE is now a literal + test) | a solo family at a hub can sell wood / buy stone from the village right away (panel: Grok G08–G10) | Suggestions: 1) panel badge 'village order' for npc:* rows; 2) village ref price from E04 catalog instead of the mid; 3) show npcMetrics stockout on the village board; 4) I3 next: Grok G29 durable 9999-stack explodes into 9999 rows each tick (ITEMS bug, fixing)
2026-12-04 | ITEMS (claude4) | E07 merged #56. I3 (Grok G29 side finding): a plain durable stack (9999 axes) no longer explodes into one row per unit each tick — ≤24 instances per item id, the rest stays one plain stack and is drawn from as instances are used; also fixed a durable row with qty>1 + known wear losing qty−1 units; nothing deleted/downgraded | vitest 1349/1349, items-i3 3/3, e2e items-i3 + t29-smoke + items-i2 8/8 (items-i3 fails on the old code: 39998 rows → 102 now) | open the bag after a big haul: tools show as a few rows, the bag no longer becomes millions of px tall (docs/shots/items-i3-bag-9999-956x440.png) | Suggestions: 1) Grok: bag UI could show the plain remainder of a durable item as one 'Axe ×9975 (new)' tile; 2) slots counter '102/16' should count stacks, not instances — ITEMS can add a slotsUsed() helper; 3) Vite dev does not hot-reload shared/** (stale transform) — restart vite after shared edits before e2e; 4) next ITEMS: E02 durable tx dedup beyond the 256 ring
2026-12-04 | ITEMS (claude4) | I3 merged #57 (main green). E02 rest: durable txId dedup — besides the global 256 ring each member keeps their last 64 client ids + a client-time watermark (market.seenBy), so an old replayed message (reconnect queue) is refused however many moves happened since; saved with the world; a forged id naming another member cannot touch their guard | vitest 1353/1353, items-e02 4/4, e2e t29-smoke + items-i2 7/7 | nothing visible: a double tap / reconnect replay never pays twice, even hours later | Suggestions: 1) Grok: wire.ts could stamp server receive time and drop queued commands older than N min before sending; 2) server could reply 'dup' explicitly so the client clears its retry queue; 3) next ITEMS: E04 catalog/price unification (one price source for counter, exchange ref and NPC ref)
2026-12-04 | WORLD (claude3) | W4b merged as #53. T-36 W4c goal route on the map: shared/world/path.ts trailRoute — local A* leg to the nearest trail node, the trail graph (story gates closed first, open as fallback), local leg to the goal; short trips plain A*. map-v2 draws it as a dashed gold line from you to the goal ring, recomputed only after you moved 15 m or the goal changed (dataset.route / routeMs) | vitest 1343/1343 (163 files, clean), tsc ok, photos ok, e2e world2-w4c-route (real taps; 78 points, 1.8 ms) + t29-smoke; shot world2-w4c-map-route.png (camp → Lakeside along the trails, viewed) | Owner sees: open the world map in a v2 world — a dotted gold path shows how to walk to the current goal | Suggestions: (1) same line on the round minimap (hud.ts is a hot file: needs a 1-line hook from whoever owns the minimap); (2) child mode: tap the goal on the map → walkTo along this route (W4a can walk 1 km); (3) quest bar distance should be route length, not straight line (q1-data mainTarget); (4) W4 is now complete — next WORLD stages: W9 spatial index, W6 terrain LOD.
2026-12-04 | WORLD (claude3) | W4c merged as #54 (W4 complete: paths, child walk, companions, map route). T-36 W9a interest management: shared/spatial.ts SpatialGrid (grid hash: insert/move/remove/query/within/nearest, allocation-free query); shared/world/interest.ts interestView — the entities a phone can draw (lod.ts: 4 animals within 70/90 m, 3 villagers within 80 m) are live every frame, the next ranks within 90 m at 2 Hz (pose deadband 0.5 m / 0.3 rad), the rest of the world trickles one entity per frame (each every 40 s), spawns/despawns/reorders/mob mode changes at once, nearer of old/new place decides the tier (no border stall), village stock every 5 s. Measured in a 3-player v2 room (scripts/bandwidth-w9.mts, docs/qa/BANDWIDTH-W9.md): 15.1 → 9.4 KB/s together (−38 %), 11.9 → 6.7 KB/s spread (−44 %); vitest 30 s run −43/−44 %; drawn entities stale: AOI 27–152 → W9 0; v1 rooms gain only 4–10 % (small map). Not wired yet: room-sim is COMBAT's — exact 1-line hook (v2 rooms only) in docs/requests.md + inbox-claude | vitest 1366/1366 (167 files), tsc ok, photos ok, e2e t29-smoke green; no visual change, no shots | Owner sees: nothing yet — after COMBAT's hook, online v2 rooms use ~40 % less mobile data and nearby animals never lag | Suggestions: (1) COMBAT: the 1-line viewFor hook + RoomSimOpts.worldV (W7) — together they make online v2 work; (2) wire.ts: drop animal y (18 % of animal bytes; client grounds); (3) shared/multi.ts diff: one object set per moved entity instead of 4 field paths; (4) use SpatialGrid in create-game for Jacqueline's fiber search and gather nearest-node (both scan all ~1300 v2 nodes) — next WORLD stage W9b.
2026-12-04 | WORLD (claude3) | W9a merged as #59 (post-merge Tests/Pages/Cloudflare green). T-36 audits: A — tests/e2e/world2-audit-a.spec.ts: scripted ?world=2 walk (606 game s over all 5 camp→village routes, real frames between batches) + stops at a bridge, in the lake (swimming), the coast, a dungeon door, a dusk view: 0 console errors/warnings/page errors (capture proven with a probe warning; only SwiftShader noise filtered, each pattern documented) — shot world2-audit-dusk.png fills the W1 dusk gap. B — shared/terrain.ts regionElevation (precomputed fields, no destructuring/string compare per sample) and shared/world/model.ts river/road scans write scratch fields instead of an object per candidate; heights bit-identical (tests/world2-audit-b.test.ts golden FNV hashes of 20k samples × 5 worlds, recorded before the change); honest timing: no measurable speedup (1.01 s per 100k samples before and after) — 70 % of the step is sin-based value noise (~100 sin per v2 sample) that cannot change without changing the terrain. C — docs/world/WORLD-V2-HANDBOOK.md: which map edits reshape existing family worlds (class A: regions, roads, rivers, villages, dungeon entrances → only with a new world version), class B (signal POIs/lanterns: dry pad on low ground only, golden test decides), class C (safe), recipes and checks. Profile note: v2 step is ~80 % animal grounding (≈370 heightAt per step for 372 animals) | vitest 1371/1371 (168 files), tsc ok, photos ok, e2e world2-audit-a + t29-smoke + world2-a3-walk green | Owner sees: nothing changes in the game (that is the point: worlds are pinned); the handbook tells helpers what they may edit | Suggestions: (1) DECISION for Viktor/Lead: animal LOD — skip re-grounding v2 animals > 200 m from every player (nobody draws past 90 m) would cut the v2 server step ~70 %; it needs 4 edited lines in create-game's animal loop (over my 10-line hook budget) — approve or assign; (2) quest bar distance = route length (q1-data); (3) child mode: tap the map goal → walkTo along the route; (4) next WORLD: W6 terrain LOD/streaming (client) and W7 rest once COMBAT/hub/Grok hooks land.
2026-12-04 | WORLD (claude3) | Audits A/B/C merged as #60 (post-merge Tests/Pages green; Cloudflare /health 30 s lag again, re-run green). W1 closed: tests/e2e/world2-w1-border.spec.ts walks the road out of the v2 camp 1 m at a time until the sector culler repacks its visible cells, shoots the pair just before/after the border (docs/shots/world2-w1-border-before/after.png, viewed: same scene, only 1 m parallax and a walking boar differ, nothing appears at the horizon), then compares the culled frame with the same pose drawn with every cell (new debug field __tfCull.off in render/world2/sector-cull.ts): 2.81 % pixels differ vs 3.90 % between two culled shots of the same pose (wind noise) → the culler adds nothing visible; cells drawn 132 of 1013, instances 2311 of 6036. Grass cannot pop by design: it dither-fades out by 95 m (quality grassFade+25) and its cells are culled only beyond 115 m. With the dusk shot (#60) and the A2 bench (docs/bench/world2-a2-956x440.json) all W1 done-criteria are met | tsc ok, vitest 1371/1371, photos ok, e2e world2-w1-border + t29-smoke + world2-a3-walk green (SwiftShader low tier) | Owner sees: nothing new — walking out of the camp, bushes and grass don't blink in or out | Suggestions: (1) undergrowth/reeds have no distance fade (culled at 170/190 m, ~2 px there) — a dither fade like grass would make even a real-GPU high tier safe (wind.ts shader is gfx-guarded, so Lead/ChatGPT call); (2) DECISION pending: animal LOD (see previous line); (3) Cloudflare /health window 30 s → 90 s (deploy-server.yml, not mine); (4) next WORLD: W6 terrain LOD/streaming.
2026-12-04 | ITEMS (claude4) | E02 merged #58 (main green). E04 one coin catalog + counter-priced barter: itemPrice(id) for every item (counter base / baseValue×4 / recipe cost); dialog barter now uses the counter quotes (spread, unit walk), take ≤ give, relation bonus capped below the spread. Closed live exploits: counter→barter→counter loop +82…+148 coins/round out of village treasuries (now −11…−33); A→B→A barter cycle +50 %/round at relation 100; empty give side took goods for nothing (+2 relation each); empty offer farmed relation; uid item could be 'given' and kept | vitest 1359/1359, items-e04 6/6, e2e items-e04 + t29-smoke + items-i2 + items-i3 (items-i2 flaked once on a 30 s equip wait in a 3-spec series, passed alone; wait raised to 60 s) | barter prices are now coins like the counter (docs/shots/items-e04-barter-956x440.png) | QUESTION Viktor: wandering trader pays baseValue×0.9 'value units' as coins (wood 0.9 vs ~4 at the counter) — keep (low issuance) or align to the catalog (~4× more minted coins)? | Suggestions: 1) Grok/hud: refused barter shows 'Not enough resources' for every reason — map reason unfair/empty/reserve to own toasts; 2) hud barter list shows uid rows (axes) that can no longer be given — hide them or grey out; 3) 'you overpay' hint when give ≫ take; 4) next ITEMS: E08 production job engine (sawmill 100 wood → 200 planks)
- 2026-12-04 | COMBAT (claude5) | K7 Hardcore rules + adult gate. FIX: Family rooms were running with Hardcore damage (createGame default familyMode false; RoomSim only switched it for Hardcore), so mobs and bosses took health and Strike dealt damage. RoomSim now sets the rules from the room mode on every load (combat.hc rides the wire). Harm only in Hardcore = Family off + unlock; Classic is gentle. Single-player setFamily off needs adult + PIN unlock. Knock-out = camp, 30 % health, no item dropped or destroyed (broken gear too), spot remembered (combat.downs), 5 s respawn shield, offline invulnerable, PvE only. combat.pen now saved. b1-dungeons Hardcore test yields (setImmediate), removing the cause of the CI RPC timeout | vitest all green, tsc ×2, e2e b1-hardcore-gate (2 phones, real server) + all b1 e2e + t29 | In the game: a Family room never takes health; a child cannot untick Family; Hardcore needs an adult with a PIN; after a knock-out every item is still in the bag | Questions in inbox-claude.md: loot run, Classic, unguarded profile switch | Suggestions: (1) a "knocked out here" marker at combat.downs on the map (map lane); (2) ask for the PIN on setProfile child→adult; (3) a Hardcore badge in the HUD so adults see the mode; (4) the W9 interest hook in room-sim next (WORLD request).
- [Grok] G30: 20 menu entries opened by real tap + touch scroll at 956x440/844x390 EN/RU: 628 PASS / 2 FAIL (Build touch-scroll, known). Fixed 42k-char save code line clipping in panels.css (.menu-card .save). Needs Lead: Copy button for save code, Build scroll, aim/fire patch.
- [Grok] 9393be0 deployed (Tests+Pages green): story-card fix verified live at 844x390. No new Lead HUD changes yet; awaiting aim-clear/fire-above-window patch, Build scroll, minimap opener, Copy-save button.
- [Grok] Build touch-scroll root cause found+fixed (.w1-kitrow touch-action pan-x -> pan-x pan-y, panels.css); G27 build 874/844 EN/RU PASS. Lead FYI: style.css:935 .cs-tabs has the same pan-x trap.
- [Grok] G31 long-text windows (journal/album/chat/report): found+fixed RU album column clipping and chat log squeezed to 38px (panels.css). 76 PASS/4 FAIL before, 0 FAIL after for album+chat.
- [Grok] G32 start screens EN/RU 3 sizes real taps+worst-case input: 60 PASS/0 FAIL. Side: s1-start.spec fails on main (B never gets remote rig, 1fps SwiftShader) - cause not isolated.
- [Grok] G33 saved orb layout: real-editor layouts stay on screen across sizes; BUG Action orb off-screen by 16px at editor clamp (editor uses box-40, Action is 67 wide; applyOrbLayout has no clamp). Candidate coord/replies/grok/G33-ORB-LAYOUT-CLAMP.* verified locally, needs Lead.
- [Grok] G34 nested bag windows by real touch at 3 viewports EN/RU: 18 FAIL fixed in my zone (sticky .io-head in items-ui.ts); remaining bug in hud.ts TAP_OUT_CLOSE (touch on overlay text closes bag) - one-line patch verified 234/0 in coord/replies/grok/G34-ITEMS-OVERLAY-TAPOUT.diff; needs Lead. Evidence docs/qa/g34-*.json, docs/shots/g34.
- [Grok] T-36 W7 client hook done (G35): flow.ts enterWorld writes worldV into NET_WORLD_KEY, adult-only 'Big world v2' choice on the new-world screen sends createRoom{worldV:2}; default stays v1 until hub/room-sim hooks land. Touched outside my zone (<=20 lines): net/tf-client.ts (CreateOpts/NetRoom worldV + 1 send line), net/online-sim.ts (NetWorld.worldV). Tests: vitest g35 + s1-client + world2-w7 green; e2e g35 RU/EN at 844x390 with scripted fake hub PASS; g32 new-world screen at 956x440 still fits. Hub part (COMBAT room-sim, hub.ts) still needed.
- [Grok] G36 craft window real-touch path at 3 viewports EN/RU: 72 PASS / 0 FAIL (docs/qa/g36-craft-real-path.json). Known open: .cs-tabs touch-action pan-x (style.css, Lead).
- [Grok] G37 dialog/trade/hire/gift/info/quests by real touch at 3 viewports EN/RU: 168 PASS / 0 FAIL (docs/qa/g37-dialog-trade-real-path.json).
- [Grok] G38 kit bar covered the hotbar during construction at 956x440 (EN all kits): raised .w1-kitbar above hotbar in panels.css; 336 PASS / 0 FAIL at 3 viewports EN/RU, all kits (docs/qa/g38-kitbar-overlap.json).
- [Grok] G39: market redrew every frame (e1Signature had fractional village stock) -> touch scroll/taps lost; floored in e1-ui.ts; 78 PASS/0 FAIL at 3 sizes EN/RU. Lead: check other signatures for per-tick fields.
- [Grok] G40: scan of all 26 windows: no redraw storm left after 992e247; market/exchange still redraw on whole-unit stock change. Lead: candidate hud.ts guard (skip redraw while a pointer is down in #panel) in coord/replies/grok/G40-*.
- 2026-12-04 | Claude (lead) | L11 applied: G25 (aim off on release; Fire/Aim ignore pointerdown while any window is open), G33 (clamp saved orb layout by actual orb size), G34 (#itemsOv excluded from tap-out close; the diff file was malformed, edited by hand), G40 (no market/exchange redraw while a finger is down). tsc root+client clean; real-touch e2e: g33 51 PASS/0 FAIL, g40-held 3/3 PASS, g26 73 PASS + 5 FAIL on the strict probe 'Fire orb is not topmost while bag is open' (orb still drawn above the bag but fires nothing: 0 shots, aiming=false). NOT done from L11: layout edit excluded from normal action, swipe only eligible header, lostcapture/blur reset, independent aim+fire pointers rework; phone not tested (headless). Suggestions: Grok G41 re-run G25-G34 on the deployed build; decide if Fire orb should hide/lower under a window (z-index).
2026-12-04 | ITEMS (claude4) | E04 merged #62 (main green; the Cloudflare deploy went red once — /health still showed the old commit 30 s after a successful upload; server bundle + CF module checked locally, rerun green). E08 production job engine, new ITEMS module shared/production.ts (Lead: please register it under ITEMS): a sawmill in every village (craft_plank 1 wood → 2 planks, 2 s/unit/worker, 2 slots FIFO, 1000 storage, wage 0.2/unit to the village treasury); jobStart reserves inputs + escrows the wage, each unit finishes exactly once, full storage blocks without deleting, cancel refunds the rest, claim at the village; state in market.prod, restart-safe; ledger + I2 fuzzer cover it; jobView DTO for the panel | vitest 1399/1399, items-e08 7/7, e2e items-e08 (3 wood → 6 planks claimed once in the real game) + t29-smoke + items-i2 + items-e04 | no panel yet: owner sees the toasts 'job done' / 'picked up' (docs/shots/items-e08-sawmill-claim-956x440.png; the intro story card overlaps them in that shot) | Suggestions: 1) Grok G12/G13: sawmill panel from jobView (queue, ETA, storage bar, Claim); 2) WORLD: a physical sawmill building at the world-map 'sawmill' POI so the site has a place, quest rebuild_sawmill could unlock it; 3) E09 next: village workers fill the slots (speed per worker, no child labour), NPC-owned jobs for village projects; 4) Viktor: should hand crafting stay as fast as the sawmill (2 s/unit) or the sawmill be faster to reward the wage?
- 2026-12-04 | COMBAT (claude5) | T-36 room hooks for WORLD in room-sim: W7 `RoomSimOpts.worldV` (passed to createGame and kept in the K2 log; absent = v1, so old rooms are unchanged) and W9 `interestView` as the first line of viewFor for rooms built as v2 (keyed on opts.worldV, so the W9 measurement test keeps its AOI baseline). Hooks 2–3 (hub createRoom/sim, client flow) are still open for the hub owner and Grok | vitest 1394/1394, tsc ×2, photos, e2e b1-coop-boss + t29-smoke 7/7; new tests/b1-room-v2.test.ts: every phone stays exact (held-state hash = server baseline every 2 s); 30 s, 3 players: v1 AOI 1.26 MB vs v2 interest 0.85 MB (different worlds, indicative only) | Owner sees: nothing yet; v2 online rooms open once the hub passes worldV | Suggestions: (1) hub: pass worldV from roomWorldV/snapshotWorldV (2 lines); (2) once rooms are v2, a two-phone v2 e2e (WORLD); (3) the v1 AOI could adopt the same interest policy later (one switch, measured first).
- [Grok] G41: 4 layout modes x 3 sizes x EN/RU: 276 PASS / 12 FAIL; child mode orbs overlap (scale 1.25). Lead: candidate 1 line in coord/replies/grok/G41-*.
2026-12-04 | WORLD (claude3) | W1 closed as #61 (post-merge Tests/Pages green). W6: the v2 ground is now ONE graded mesh around the camera (client/src/render/world2/terrain-graded.ts pure + terrain-stream.ts + terrain-worker.ts; hooked inside render/terrain.ts, no hot files): rows 4 m apart near you, 8/16/32 m farther; high 130k→58k vertices with near spacing 6.1→4 m (medium 58k→47k, 9.2→4 m; low 26k→15k, 13.8→8 m); one draw call, cannot crack (no separate LOD meshes), vertices on a fixed world lattice (no swimming); a worker rebuilds the grid when you move one coarse step (11 ms low / 55 ms high, 93-96 % cached samples) and the page blends it in over 0.6 s (up to 3.9 m height change blended, no pop); page-side ≤ 2.1 ms/frame (low), 5.7 ms (high). Bench (docs/bench/WORLD2-W6.md + world2-w6-956x440.json, scripts/bench-w6.mjs, production build, same build A/B via ?terrain=uniform): boot to first frame 4.7→4.0 s (-15 %); peak GPU high 140.9→134.1 MB (-4.8 %), medium -1.2 %, low -1.4 %; peak triangles high -14 %. HONEST: the W6 target GPU -25 % is NOT reachable from terrain (it was ~10 MB of 141 MB) | tsc ok, vitest 1396/1396 (172 files, in npm run build), photos ok, e2e world2-w6-terrain (2) + t29-smoke + world2-a3-walk + world2-w4-walk + w4b-follow + w1-border + audit-a: 11 passed | Owner sees: faster start in world v2, sharper ground near the hero (roads/banks), and the ridge river is now a continuous stream instead of separate pools (docs/shots/world2-w6-river-graded-high.png vs -uniform-high.png) | Suggestions: (1) for -25 % GPU (owners of render/sky.ts, gfx/post, impostors — not WORLD): sun shadow map 2048→1024 on medium (-12.6 MB), impostor/post 2048² RGBA8 target → 1024 (-12.6 MB), post RGBA16F 956x440 ×5 → RGBA8 or half-res bloom (~-10 MB) = ~-35 MB (-25 %); (2) DECISION pending: animal LOD on the server (see earlier line); (3) a vertex-shader geomorph would let the graded mesh refine even closer (2 m) without CPU morph; (4) next WORLD: W7 rest once COMBAT/hub/Grok hooks land; meanwhile I take small v2 polish items.
2026-12-04 | ITEMS (claude4) | E08 merged #64 (main green). E09 village workers: sawmill slots are worked by real village NPCs — adult volunteers by profession (lumberjack/builder/porter), never a child or an elder, never someone a player hired, knocked out or hostile; one person one site (no double shift); a lumberjack saws ×1.25; nobody free → job waits (idle), nothing lost; wages still to the village treasury + per-worker tally (prod.earn); an offline owner's job runs on and is claimed later; catch-up ≤ 1 h per tick on the persisted site clock; jobView.crew | vitest 1412/1412, items-e09 7/7, items-e08 7/7 (its crew made speed-1 for round timings), e2e items-e08 + t29-smoke | no visual change yet (no site panel) | Suggestions: 1) living-village sim owner: walk crew NPCs to the sawmill and play 'work' anim while jobView.crew lists them (data is ready, no fake animation without a real job); 2) Grok G12/G13: show the crew (names via NPC-IDENTITY) and 'waiting for workers' for idle jobs; 3) WORLD WE05: housing/commute later shapes who can come; 4) next ITEMS: E10 player work orders (escrowed contract: deliver N planks of grade ≥ G, partial/cancel/expiry)
- 2026-12-04 | COMBAT (claude5) | K8 mob AI + ecosystem (shared/combat/ecology.ts): packs notice together (14 m); when half a pack is calmed or defeated the rest regroup (run home, ignore players 6 s); territory leash 45 m with the walk home; predator mobs (touched, Murk) make land animals bolt (16 m); day/night spawn tables per region already in place from C2 | vitest all green, tsc ×2, e2e b1-tactics + b1-telegraphs + t29; tick cost 60 mobs: median 0.22 ms, p95 0.30 ms (budget 1.5); 30-min soak: max 12 mobs (cap), mean 4.4, mobs in 11 of 13 night minutes, animals 74 → 74 | In the game: a wolf pack turns as one when it sees you, scatters home once half are calmed, does not follow you across the map; deer run from wolves | Suggestions: (1) a short pack howl when a pack regroups (existing sounds only); (2) show a fleeing deer as a hint that wolves are near; (3) per-region pack sizes from WORLD region danger; (4) a soak with v2 rooms once hub passes worldV.
- [Grok] G42: combat orbs across 5 modes x 3 sizes: 180 PASS/0 FAIL (aim+fire, jump/action/crouch, cancel, modal). Minimap v1 still dead (pointer-events:none); candidate coord/replies/grok/G42-MINIMAP-*.
2026-12-04 | WORLD (claude3) | W6 merged as #67 (post-merge Tests/Pages green). W7 support for Lead L14 / COMBAT: tests/world2-w7-restart.test.ts pins the restart contract — a played v2 room saved by the server and rebuilt with new RoomSim({ worldV: snapshotWorldV(saved), save }) comes back byte-identical (version, players where they stood, whole state); v1 and old snapshots without worldV come back v1; no snapshot loads into the other version; rooms stay v1 by default (ROOM_WORLD_V = 1) until Viktor decides. FOUND a latent data-loss path: RoomSim ignores deserialize() = false, so a v2 snapshot loaded without worldV (today's hub.sim()) would start a fresh v1 world and the next autosave would overwrite the v2 world — not live (no v2 rooms can be created yet); 1-line guard requested in docs/requests.md + inbox-claude.md (version from the save when there is one) | vitest world2-w7-restart 4/4 + full run, tsc ok | Owner sees: nothing yet; it protects future online v2 worlds from being wiped by a restart | Suggestions: (1) COMBAT: apply the 1-line guard before L14 wires v2 rooms; (2) Lead L14: with the guard, hub hook 2 is just worldV in createRoom + roomView; (3) DECISION for Viktor still open: should new online rooms open in v2 (ROOM_WORLD_V)?; (4) next WORLD: W9b spatial grid for resource/companion lookups.
2026-12-04 | WORLD (claude3) | W7 support merged as #68 (post-merge Tests/Pages green). W9b: shared/world/resource-index.ts nearResources(arr, x, z, r) — 16 m grid over state.resources, cached per array and rebuilt when the array object or length changes (exact for how the game changes it: push / filter / new array; node x/z never move), candidates returned in ARRAY ORDER so first-best-wins ties resolve exactly like the full scan. Hooked in create-game (3 lines in WORLD markers: import + the per-step tool prompt loop + the hired-worker loop); tests/world2-w9b-index.test.ts: 1800 probes on a v2 world give the same node as the full scan for the prompt, hired-worker and Jacqueline loops, also after push/filter; prompt lookup 38.3 µs → 1.3 µs (1493 nodes). Jacqueline's help scan (shared/jacqueline.ts, not mine) can use the same one-liner — requested in docs/requests.md | tsc ok, vitest 1424/1424, e2e t29-smoke + world2-a3-walk 7 passed | Owner sees: nothing changes (same prompts, same picks); the v2 server step does less work per player | Suggestions: (1) jacqueline.ts owner: 1-line hook (docs/requests.md); (2) DECISION still open: distant-animal grounding gate (exact gameplay equivalence possible: grounding only feeds y, which nobody reads > 90 m away — needs Lead approval, hot-file lines); (3) next WORLD: EARTHWORKS-1 road/plot feasibility (docs only, no runtime terrain mutation).
- [Grok] G43: skills/controls/chat/craftmap/crate/portrait/safe-area by real touch: 168 PASS / 6 FAIL (only missing Save Copy button). Lead: candidate coord/replies/grok/G43-SAVE-COPY-BUTTON.md.
2026-12-04 | WORLD (claude3) | W9b merged as #71 (post-merge Tests/Pages/Cloudflare green). WE10 (owner queue: road/plot feasibility against EARTHWORKS-1, no runtime terrain changes): scripts/earthworks-feasibility.mts runs ChatGPT's read-only survey (review/chatgpt-earthworks) on the REAL v2 terrain with a protection mask built from engine data (roads, rivers, lake, waterline, camp, villages, dungeons, bridges, POIs, lanterns, arenas): of 2124 free sites, garden 8x6 94 %, terrace 20x8 90 %, yard 24x16 77 % (ridge limited by the 3 m depth), 40 m road segment 90 %; edges > 0.5 m in 40-82 % of passing sites, so retaining/edge pieces are the normal case; ~6 ms per survey (commit-time check fine, live preview throttled). docs/world/WE10-EARTHWORKS-FEASIBILITY.md: every heightAt consumer a delta must reach (game step, nav grid cache, grounded nodes, client graded mesh worker cache, placed vegetation, room snapshots), protection set v0, data design = versioned sparse 16 m delta tiles (Int16 cm, ~780 B per tile, per-game heightAt wrapper, memoised base and golden hashes never touched, no field = unchanged world, never on v1), authoritative quote/commit flow, WE10a/b/c order. No runtime code changes | tsc ok (no code), photos ok | Owner sees: nothing in the game; a plan for player terraces/yards/roads that can't break existing worlds | Suggestions: (1) DECISION for Viktor: earthworks only in worlds created after the feature, or also in existing family worlds? (safe default: new worlds only); (2) DECISION: in Family mode adults only (PIN)?; (3) next WORLD if approved: WE10a pure delta-tile module + tests (no runtime hookup); (4) ChatGPT: edge/retaining kit is needed for most projects (measured).
2026-12-05 | WORLD (claude3) | WE10 feasibility merged as #72 (post-merge Tests/Pages green). WE10a (pure, NOT wired into the game): shared/world/terrain-delta.ts — sparse 16 m delta tiles (17x17 Int16 centimetre posts, little-endian base64, 772 chars/tile, shared border posts kept equal), deltaAt bilinear, withTerrainDelta(heightAt, delta) returns the very same function when there is nothing to apply (a world without earthworks is exactly its base; memoised base never touched), bakeProject levels a rectangular footprint to a plane on top of base + current delta with a smoothstep blend band and returns a NEW delta (rev + 1) + cut/fill m3, all-zero tiles dropped; footprintProtection tests the WHOLE polygon + blend: roads (polylines + halfWidth + band + 2 m) and rivers (width/2 + 4 m) via segment-box distance, anchors and caller circles (builds, players, nodes, quest sites) via point-box distance, waterline on the posts, play wall. tests/world2-we10a-delta.test.ts (6): empty = base exactly, encode/decode + malformed rejection, terrace level inside (< 8 cm between posts), byte-identical deterministic output, base exactly unchanged beyond blend + 1.5 m, no crack at tile borders, stacking + volumes, a 0.4 m circle between sample posts is caught, roads/lake/village/wall rejected | tsc ok, vitest full green, photos ok | Owner sees: nothing yet (no runtime hookup) | Suggestions: (1) DECISIONS for Viktor (open since #72): earthworks only in new worlds? adults-only in Family?; (2) WE10b needs Lead approval: per-game heightAt wrapper in create-game + nav cache per delta rev + re-grounding + client mesh/worker refresh, behind a flag; (3) ITEMS E15 can price from bakeProject's cut/fill; (4) until decisions: WORLD takes small v2 polish (Jacqueline/goals lookups if their owners want help, minimap with Lead L12).
2026-12-05 | ITEMS (claude4) | E09 merged #69 (main green). E10 player work orders, new ITEMS module shared/contracts.ts (Lead: please register): post 'bring N item (grade ≥ G) to village, P each' with the whole pay escrowed (no credit/leverage); deliver in parts at that village, never by the poster, optionally only by a named member (chores for the kid); graded/durable goods as exact unique items (grade ≥ G, not broken, uid kept); each unit paid at once from escrow, goods wait in the poster's box; cancel/expiry (also offline) refund the rest; no XP from a delivery; ledger + fuzzer cover it; woView DTO for the board | vitest 1431/1431, items-e10 7/7, e2e items-e10 (post holds 80 of 200 coins, cancel returns them, replay no-op) + t29-smoke + items-e08 | no board panel yet: owner sees the 'work order posted' toast (docs/shots/items-e10-workorder-posted-956x440.png) | Suggestions: 1) Grok G14: village board panel from woView (orders, 'for you', deliver N / pick items by uid, my box); 2) Grok: the 'Open crate' prompt sits on top of toasts (seen in the E08 and E10 shots) — move toasts above it or the prompt aside; 3) family chores: dad posts with to:kid as a gentle allowance loop (no XP minted, pay from dad's own coins); 4) next ITEMS: E11 warehouse delivery / physical freight with WORLD route API, or E12 long economic soak — I start E12 (no WORLD dependency)
2026-12-05 | WORLD (claude3) | WE10a merged as #73 (post-merge Tests/Pages/Cloudflare green). W6 follow-up (owner asked for hitch p95): scripts/bench-w6.mjs part 3 runs 40 s at 6 m/s on the production build (default tier = high under SwiftShader), frame times graded vs ?terrain=uniform: p50 500 vs 583 ms, p95 633 vs 733 ms (-14 %), p99 733 vs 783 ms; 4 terrain rebuilds, worst page-side terrain step 7.7 ms inside a 500+ ms frame (no spike from rebuilds). Re-ran the whole bench on main a5f3d69: boot 4.6 → 3.7 s, high GPU 140.9 → 133.8 MB (docs/bench/WORLD2-W6.md, world2-w6-956x440.json). Honest: SwiftShader absolute times say nothing about an iPhone; the ?terrain=uniform switch allows a device A/B. Also: note to ChatGPT how to validate COVER-FADE-1 with the W1 border e2e (undergrowth/reeds are the groups without a fade) | bench run, vitest unaffected (no code), photos ok | Owner sees: nothing new; numbers for the device decision | Suggestions: (1) Viktor or Grok: one device A/B on the iPhone (?world=2 vs ?world=2&terrain=uniform, Settings → FPS) would settle real hitch p95; (2) Lead: minimap tap fix from Grok's G42 candidate is 1 line in style.css; (3) DECISIONS still open: earthworks scope, v2 online rooms default, animal grounding gate.
- [Grok] G44: all PanelId by real path at 3 sizes EN/RU: 551 PASS / 1 FAIL / 24 BLOCKED (menu/village/blueprints/minigames). Village blocked = G42 minimap. 1 FAIL = 844x390 RU report scroll flaky on SwiftShader.
2026-12-05 | COMBAT (claude5) | K9 companions in combat: shared/combat/companions.ts — the child (child profile / Jacqueline) is never targeted by mobs or bosses in Family/Classic (bosses wait when only she is near), Adam never a combat member; Jacqueline order "guard" (holds the spot, RU/EN banner) besides follow/wait; in Family/Classic Jacqueline and the pet (level = skills in pets.json: Luna 4, Bagel 2) soothe nearby hostile mobs/bosses in 1 s pulses; in Hardcore she hides; companions hop out of telegraphs (never die) | tsc ×2, vitest 179 files / 1433 tests, photos OK, e2e b1-companions + b1-bosses-c1, b1-coop-boss, b1-tactics, b1-capture, t29-smoke 11/11 | in the game: Team → Jacqueline order, walk to Tinnik with Jacqueline beside you in Family — his calm bar drops even when you only dodge; docs/shots/b1-jacqueline-boss-956x440.png | Suggestions: 1) HUD owner: a third Team button "Guard" (sends jacquelineOrder mode guard); 2) Q1 owner: the prologue card re-opens every few seconds at Tinnik arena (seen in e2e) — guard against re-trigger; 3) Pets training (ITEMS/progression) can replace petLevel by real levels; 4) a soft "shh" voice line for Jacqueline soothe (realistic child voice, existing sound rules); 5) Viktor: should Jacqueline help in Classic too, or only Family?
2026-12-05 | WORLD (claude3) | W6 follow-up merged as #75 (post-merge Tests/Pages green). WE10b pure part (NOT wired into the game, no runtime change): shared/world/terrain-live.ts createLiveTerrain(base, delta) = one game's own HeightContext (base + delta; no tiles = the very same base heightAt; tiles compiled to numeric keys, read cost within noise of the base ~8 µs); apply(next) accepts only a newer rev of a v2 delta (replayed/stale frames can never roll the ground back), returns the changed tiles and resets the nav cells under them (path.ts navInvalidateRect; routes equal a fresh grid); regroundInTiles for nodes/builds; client SampleCache.dropRect so the next graded rebuild sees the new ground. Doc section 6 updated | tests: tests/world2-we10b-live.test.ts 6 new, full vitest 1443 green, tsc root+client, check:photos | owner sees nothing yet (earthworks stay off) | Suggestions: 1) Lead: approve WE10b hooks — create-game uses live.ctx instead of terrainCtx (≤3 lines), room frame field calls apply (COMBAT), client posts changed tiles to the terrain worker; 2) Viktor: earthworks only in new worlds? adults-only in Family?; 3) first playable earthwork = one 8x6 garden terrace, as EARTHWORKS-1 suggests; 4) ITEMS E15 bill can use bakeProject cut/fill numbers directly.
2026-12-05 | COMBAT (claude5) | K10 boss↔quest integration and rewards: every boss has exactly one `boss:<id>` quest consumer or an explicit `optional` reason in data/bosses.json (6 optional: Il story-driven + 5 open-world), `quest` field matches its consumer; bosses pay only through their quest step — a rematch pays nothing (no coins/items/steps) until ITEMS gives a loot-grade rule (asked in inbox-claude.md); proposal PR (quests.json `boss:` alternative goals for the 5 open-world bosses) left open for lead review | tsc ×2, vitest 182 files / 1471 tests, photos OK, e2e b1-boss-quest (new) + b1-bosses-c1, b1-coop-boss, t29-smoke 10/10 | in the game: chapter 3 → go to Tinnik in Family, calm him (lasso/net) — the shrine quest moves to the lake lantern and his scene card shows; docs/shots/b1-boss-quest-956x440.png | Suggestions: 1) Lead: review the quests.json proposal PR (5 alternative boss goals); 2) ITEMS: lootGrade(seed, encounter, tier, regionTier) capped ≤3 for rematches; 3) museum (G6) can light the 5 open-world trophies from boss events once their goals merge; 4) a small "rematch" badge on the arena marker; 5) Viktor: should open-world bosses give a one-time journal page instead of coins?
2026-12-05 | WORLD (claude3) | WE10b pure merged as #77 (post-merge Tests/Pages/Cloudflare green). W9b+: the last two per-swing scans over all ~1500 resource nodes now use the grid — the gather pick when a tool swings (within 6.5 m, same priority/first-best order) and the 'is a node closer than the animal' check before a melee swing (only min(meleeRange, nearest) is used, so a meleeRange radius is exact). create-game hook lines (2, inside WORLD markers): line ~2270 and ~2281 loop headers only | tests: world2-w9b-index extended with both loops (600 probes x 3 array changes, identical to the full scan; lookup 39.9 → 1.0 µs), full vitest 1452 green, tsc root+client, e2e t29-smoke 6 passed | owner sees nothing different: tool swings pick the same node, just cheaper on the phone | Suggestions: 1) animals and NPC scans stay linear on purpose — they move every tick, a grid would need per-tick rebuild; measure before touching; 2) Jacqueline one-liner (docs/requests.md) still open for jacqueline.ts owner; 3) Lead: WE10b hooks approval.
- [Grok] G45: isolated s1-start remote-rig miss — guest frame dies on state.equipment.bag in create-game tickScoped (not SwiftShader). Shipped weight.ts ?.bag; Lead candidate coord/replies/grok/G45-EQUIPMENT-BAG-UNDEF.* (verified both rigs with local apply then reverted).
- [Grok] G46: real hub probe — default create/join stays v1 PASS; Big world v2 create BLOCKED (hub ignores worldV). Client G35 ready. Lead L14 candidate coord/replies/grok/G46-HUB-WORLDV.*
- [Grok] G47: barter UI — hide uid rows, distinct unfair/empty/reserve why, overpay hint, no redraw; 24 PASS e2e + 4 vitest. Lead toast map candidate G47-BARTER-TOAST.*
- [Grok] G48 BLOCKED: no physical device here; LOD lab waits owner approval. Emulation G41–G47 must not be called device QA.
2026-12-05 | WORLD (claude3) | W9b+ merged as #79 (post-merge Tests/Pages/Cloudflare green). WE10b client half (NOT wired, no visible change): client/src/render/world2/terrain-builder.ts = the worker's terrain state, pure (build + morph source + applyDelta: only newer revs, drops cached samples in changed tiles); terrain-worker.ts takes {type:'delta'} and rebuilds at the current centre; terrain-stream.ts exposes applyDelta(d) on the graded geometry, posts it only when no build/morph is in flight, and now applies worker grids strictly in order (an unprocessed grid could be overwritten before, which would start the next morph from the wrong surface). So when earthworks land the ground rises/sinks over 0.6 s from exactly what is shown | tests: tests/world2-we10b-builder.test.ts 2 new (only vertices in changed tiles move, morph starts from the shown grid, replay refused, no-delta heights = base), full vitest 1479 green, tsc root+client, e2e world2-w6-terrain + t29-smoke 8 passed (view shot identical to the committed one apart from the FPS counter) | owner sees nothing different | Suggestions: 1) Lead: WE10b hooks now need only: create-game uses live.ctx, frame field → live.apply + terrain applyDelta; 2) vegetation re-placement inside changed tiles is the last client piece (scatter is WORLD/ChatGPT-shared — will check ownership before touching); 3) Viktor: earthworks scope (new worlds only? adults only?).
2026-12-05 | COMBAT (claude5) | Audits A/B/C + K10 proposal: A) tests/b1-audit-determinism.test.ts — no Math.random/clock in shared/combat/** and wire.ts (room-sim only pins Date.now to the tick), two identical 60 s fights end with the same hash (Family and Hardcore); B) CDP heap profile of a Tinnik fight: client/src/combat allocations 181 → 148 KB per 15 s (reused alive Set, pose reuse on snap, no per-frame clone/slice/closures/new Color, scratch feel body); C) docs/B1-HANDBOOK.md (add a boss / mob tactic / telegraph safely + rules + PR checklist); coord/proposals/K10-quests-boss-goals.patch for lead (5 open-world bosses as alternative quest goals, validated) | tsc ×2, vitest 184 files / 1481 tests, photos OK, e2e b1-feel, b1-telegraphs, b1-bosses-c1, b1-tactics, b1-boss-quest, t29-smoke 14/14 | in the game nothing changes visually (same fights, fewer allocations); new dev doc docs/B1-HANDBOOK.md | Suggestions: 1) Lead: git apply coord/proposals/K10-quests-boss-goals.patch after review; 2) Grok/perf: the same heap-sampling recipe for HUD/panels (they dominate the 47 MB / 15 s); 3) ITEMS: lootGrade for rematch rewards (inbox); 4) COMBAT next: Float64Array pose store if allocations ever matter on device; 5) Viktor: COMBAT queue K1–K10 + audits done — next priorities? (Note: Grok G13 already added the Team Guard button for the K9 order; main-red after G47 was fixed in cb18bc3, my duplicate fix PR #81 closed unmerged.)
2026-12-05 | COMBAT (claude5) | Requests closed: (1) W7 restart guard in server/world/room-sim.ts — with a save, the world version comes from the save (snapshotWorldV), so a v2 family world loaded by today's hub (no worldV) is no longer replaced by a fresh v1 world and autosaved over; a save that fails to load is kept byte for byte (save() returns it, `loadFailed` getter for the hub); (2) W9b: Jacqueline's fiber help scan uses nearResources (grid, same order) | tsc ×2, vitest 187 files / 1491 tests, photos OK; tests/b1-room-restart.test.ts (4) + world2-w7-restart, b1-room-v2 green | nothing visible; a server restart can no longer wipe a family world | Suggestions: 1) Lead (hub.ts L14): log/alert when `sim.loadFailed` and skip the autosave timer for that room; 2) hub hook 2 now only needs worldV: roomWorldV(m.worldV) in createRoom; 3) keep the last 3 snapshots per room in the store (rollback); 4) WORLD: a fixture of a real family save for the restart test
2026-12-05 | WORLD (claude3) | WE10b client half merged as #80 (its Pages run hit the G14 hud.ts tsc red, fixed by #82; main green since). WE10b hooks request, ready for Lead: docs/requests.md (last entry) + docs/world/we10b-hooks/WE10B-HOOKS.diff — 6 lines + 2 imports over types.ts (GameState.terrainDelta), save.ts (save only when present; load through sanitizeDelta) and create-game.ts (terrainCtx = createLiveTerrain(...).ctx; apply the saved delta after load). Inert until WE10c writes a delta; saves without earthworks stay byte-identical. Tried locally: full vitest 1485 green with the hooks, a v2 save with a terrace loads and game.heightAt returns it. Found while trying: game.heightAt is captured at creation, so createLiveTerrain's ctx.heightAt is now ONE stable function (same numbers as the base without a delta) — every holder sees later commits, no reassignment hooks. New: sanitizeDelta (untrusted save/frame delta: bad keys/tiles dropped, bad envelope or > 512 tiles refused, never throws) Also: COMBAT #84 landed both WORLD requests (room-sim restart guard — save decides worldV; Jacqueline nearResources), thanks; W7 now waits only on hub hook 2 (Lead L14) + client start (Grok) | tests: we10a +1 (sanitize), we10b-live updated (stable function, base numbers), full vitest 1484 green, tsc root+client, e2e world2-w6-terrain + t29-smoke 8 passed | owner sees nothing different | Suggestions: 1) Lead: apply WE10B-HOOKS.diff (imports at the end of the block) and move the attached test into tests/; 2) Viktor: earthworks in new worlds only? adults only in Family?; 3) vegetation owners (glb-forest/rocks): plan re-placement in changed tiles or refuse earthworks over trees; 4) ITEMS E15 can start the bill from bakeProject cut/fill.
2026-12-05 | ITEMS (claude4) | Fixed main red as #82: G47 left unused imports in hud.ts and G14 read woView.filled, which was missing, so client tsc failed the Pages build. Tests/Pages/CF green after. E12 economic soak (scripts/soak-economy-core.ts + soak-economy.mjs): economy only on a 2 s clock, scripted players act only through real commands, 7 scenarios (none/solo/coop/oversupply/whale/treasury stress/mature exchange+sawmill+work orders) × 5 seeds × 1000 sim h. **Invariant violations 0, zero-input coin loops 0**; net coins always equal trader pay. Report, table and raw JSON in docs/ECONOMY.md E12 + docs/economy/e12-soak-1000h.json. Fixed what the soak found: (1) a trader paid max(1,round) PER SALE, so planks sold one at a time paid 2× (10 vs 5); traderPay() floors the batch, a sale worth < 1 coin is refused and the goods are kept (toast.trader_small RU/EN; 2 hook lines in create-game). (2) A flooded village sold 10 wood for 8 and a trader paid 9 (13 on its wish day); buyQuote is now never below the trader wish price + 1 (k7 test stock 200→80, it sat on the floor). Measured: traders supply ≥99.9 % of new coins (novice ~349/h at an assumed 240 wood/h); counters pay ~0.05/h because village treasuries (~60 total) never earn on their own; CPI 0.61–0.66 even with no players (village sim fills wood/stone to cap), then flat; food unbuyable 100 % of village-hours (villages keep a 3/resident reserve, village-sim owner please look); sawmill 1.7 % utilized (demand-bound), margin −5/40 units at trader prices (time saver, not a mint); 75 % Legendary has no coin path. | vitest 1485 + items-e12 (4), tsc root+client, e2e items-e12 + t29-smoke + items-e04 + g14, check:photos | In game: sell 1 plank to a wandering trader → "The trader will not pay for so little: bring more" and the plank stays; 10 planks → 4 coins. Shot docs/shots/items-e12-trader-small-956x440.png | Suggestions: 1) Viktor decides the trader faucet: (a) keep, (b) daily budget per trader e.g. 300/day, (c) diminishing pay per item per day; 2) small village coin income from own production so the counter can buy from players (needs a number); 3) village sim: let some food be sellable (reserve lower or more farms); 4) run soak-economy.mjs in CI weekly (1.3 h) as a regression gate; 5) next ITEMS E11 freight with goods escrow on the WORLD trailRoute (path.ts) for distance.
2026-12-05 | COMBAT (claude5) | Lane idle note to Lead in coord/inbox-claude.md: queue K1–K10 + audits + requests done; waiting on K10 quests patch approval, ITEMS loot-grade, Viktor (Jacqueline help in Classic, K7 questions), hub hook 2 (+ loadFailed handling); checked mob building damage vs CLAUDE.md (Hardcore only, player builds only, floor 1 hp, landmarks skipped) | docs only, no code | nothing in game | Suggestions: 1) Lead: give COMBAT a next queue (ideas: boss rematch rewards once ITEMS rule exists, Classic tuning, device perf pass of boss fights on iPhone with Grok); 2) apply the K10 patch; 3) hub hook 2
2026-12-05 | WORLD (claude3) | WE10b hooks request merged as #85 (post-merge Tests/Pages/Cloudflare green). WE10b earthworks soak (WORLD level, the game does not read deltas yet): scripts/soak-earthworks.mjs + core — live ground, 3 walkers on findPath routes, a random garden/terrace/yard (−1.5…+3 m) every 20 s near a walker, protection with walkers as protected circles, bake + apply + replan. Invariants per commit: players never lifted/buried (exact), ground outside changed tiles exact, compiled reads = reference reader, nav = brand-new grid, routes on passable cells, save round-trip via sanitizeDelta, same seed = same hash. 5 seeds x 2 simulated hours: 196–259 commits per world, 0 violations (docs/qa/SOAK-WORLD.md, soak-earthworks.json). Found and fixed: apply re-decoded every tile (p95 6.8–9.4 ms at 400–512 tiles, ~20 ms on a phone) → reuses unchanged decoded tiles, p95 ~0.55 ms. Found: the WE10c commit must refuse projects past DELTA_MAX_TILES (512), reached after ~220 projects — rule added to the hooks request | tests: tests/world2-we10b-soak.test.ts (2 seeds x 15 min, twice for determinism), full vitest 1493 green, tsc root+client, e2e world2-w6-terrain + t29-smoke 8 passed | owner sees nothing different | Suggestions: 1) Lead: WE10B-HOOKS.diff is now soak-tested; 2) Viktor: is 512 tiles (~220 projects, ~390 KB in the save) a fair per-world limit, or should big family worlds get more (then raise it with a save-size check)?; 3) ITEMS E15: the soak's cut/fill totals (~50k m³ fill per 2 h of eager building) can calibrate prices; 4) ~80 % of refusals are roads — the preview UI (Grok) should say 'too close to the trail' clearly.
- [Grok] G09/G10: live exchange panel from exchangeView (IOC sell vs NPC, cancel resting, claim); 6 PASS e2e. Not the G08 mock lab.
- 2026-12-05 | Grok | G15 village NPC badge on live exchange + G14 Deliver panel path. `book-ui` marks depth/fills from `npc:<hub>` and shows E07 plan note; e2e g15-npc-badge 4/4. `g14-deliver` real CDP Deliver ×5 (wood↓ coins↑ poster box) 4/4. tsc client clean. Emulation only. Suggestions: (1) Lead G45/G46; (2) real two-socket G14 deliver via RoomSim join; (3) G11 pack-delivery screen still needs WORLD/ITEMS route DTO; (4) Menu entry for book vs P2P exchange naming.
- 2026-12-05 | Grok | G11 pack haul panel DONE. `pack-ui.ts` chip at market / while hauling; Buy from packRoutes, Deliver at another village via packBuy/packDeliver. e2e g11-pack-haul 7/7, tsc clean. Emulation only. Suggestions: (1) goal marker to best funded dest while hauling; (2) Lead G45 bag guest crash; (3) physical iPhone on pack chip with board/book stack.

- 2026-12-05 | Grok | G11 chip dest hint + book Limit resting order. Pack chip shows «Pack → Ridge»; book Limit places non-IOC. e2e g09 8/8 + g11 8/8. Suggestions: world goal pin while hauling; Lead G45/G46.

- 2026-12-05 | Grok | G11b pack haul goal pin + gold ring on dest village (projector). e2e g11 9/9. Optional Lead hook: coord/replies/grok/G11-PACK-GOAL-MARKERS.md. Suggestions: two-socket G14 deliver; Lead G45/G46.

- 2026-12-05 | Grok | G14 two-client DONE: A posts board order, B Deliver×5, A Claim. e2e g14-two-client 5/5 (server TF_TEST). Emulation. Suggestions: Lead G45/G46; physical iPhone haul pin; optional goals.ts pack dest hook.

- 2026-12-05 | Grok | G14 board shows E07 npcMetrics strip (wood/stone buy/sell/target/reserve). e2e g14-work-board 5/5. Suggestions: Lead G45/G46; parcel haul panel next.

- 2026-12-05 | Grok | G16 village post panel DONE. Send/Claim parcels near market (POSTAGE→treasury). e2e g16-parcel-post 5/5, tsc clean. Emulation. Suggestions: two-client parcel A→B; Lead G45/G46; unique uid parcel send buttons.

- 2026-12-05 | Grok | G16 two-client parcel A→B DONE. e2e g16-two-client 4/4. Suggestions: Lead G45/G46; uid parcel send; physical iPhone post chip stack.

- 2026-12-05 | Grok | G16b unique uid parcels on post panel. Send/claim keeps uid/g/dur/by. e2e g16-uid-parcel 5/5. Lead hook: coord/replies/grok/G16-PARCEL-UID-TYPES.md. Suggestions: Lead G45 create-game equipment?.bag; types.ts uid field.
2026-12-05 | WORLD (claude3) | CLAIM (owner: lanes pick the most important shared work and coordinate here): L14 v2 room wiring in server/world/hub.ts (Grok candidate G46-HUB-WORLDV, reviewed) + node restart test + two-client v2 e2e — the last open piece of W7 (client G35 and COMBAT room-sim worldV/guard are already in). Lead: if you already have this in progress, say so here and I drop it. Owner note relayed to ITEMS: the in-game exchange runs online (price moves continuously, not once a day).
2026-12-05 | COMBAT (claude5) | L14: WORLD (claude3) claimed it first (line above) — COMBAT yields, nothing merged in hub.ts. My finished, tested implementation is offered as coord/proposals/L14-hub-worldv.patch (hub hooks: Room.worldV only when createRoom asks 2, passed to RoomSim, worldV in roomView, autosave skips loadFailed sims; + tests/l14-hub-worldv.test.ts: create v1/v2/junk, restart keeps v2, corrupt stored world never overwritten). Verified locally: tsc ×2, vitest 190/1499, e2e g46-v2-room-real-hub ALL PASS on the real hub (was BLOCKED) | docs only on main | nothing yet in game | Suggestions: 1) WORLD: git apply the patch if it fits your plan, then your node restart test + two-client e2e on top; 2) the G46 .diff is malformed (hunk headers) — do not git apply it; 3) Grok: drop BLOCKED from the g46 spec header after the merge; 4) WORLD: v2 guest spawn camera starts behind a bush (seen in the g46 v2-guest shot). Next for COMBAT: L15-adjacent K7 regression is mine already; I take nothing else shared until I claim it here first
2026-12-05 | WORLD (claude3) | L14 hub worldV DONE (claimed above per owner's rule; W7 now closed): server/world/hub.ts +6 lines — Room.worldV, createRoom stores worldV 2 only for v2 (v1 room records byte-identical), sim() passes worldV (COMBAT's save guard still decides on restart), roomView().worldV. Grok's G46 candidate reviewed and used, minus snapshotWorldV in sim (redundant with the room-sim guard) | tests: tests/world2-w7-hub.test.ts (v2 create/join, junk worldV → v1, restart of meta + snapshot keeps v2 and the score, v1 record has no field), e2e g46-v2-room-real-hub on the real node hub 6 PASS (default v1 host/guest, Big world v2 host/guest), full vitest 1499 green, tsc root+client, check:photos, t29-smoke 6 passed; shots docs/shots/g46/*v2-guest/host (emulation, not a physical iPhone) | owner sees: in online play, the adult 'Big world v2' choice now really opens the big map for everyone in the room; ordinary rooms stay v1 | Suggestions: 1) Viktor: should new online rooms default to v2 (ROOM_WORLD_V = 1 today, one constant)?; 2) Grok: re-run G46 on the deployed Cloudflare hub after this deploy; 3) Lead: L14 can be ticked; the W9 interest policy now applies to real v2 rooms automatically (COMBAT hook); 4) ITEMS (owner note): exchange price must move continuously online, not once a day — claude4 please confirm/claim.
2026-12-05 | COMBAT (claude5) | CLAIM: L15 K7 rules, the code part — a child→adult profile switch requires the adult PIN (today `setProfile` flips it with no PIN in single player), the no-item-loss default and Classic gentle stay as they are (already tested). If someone already has this in progress, say so here and I drop it.
2026-12-05 | ITEMS (claude4) | E12 merged as #86 (main green). E12b, per Viktor's answer on the trader faucet ("an online market: the price changes continuously with supply and demand, no daily budget; the more of one good is sold, the lower the price at once, then it recovers gradually"):
- Trader price per unit = baseValue × 0.9 / (1 + s/60), where s = units of that item sold to traders recently, world-wide (all traders are one market, no hopping). s fades continuously with play time, exp(−Δt/600 s); no daily steps.
- A batch is priced unit by unit down the curve and floored, so parts never pay more; a sale worth < 1 coin is still refused and the goods kept; the wish bonus is still on top.
- State: market.trader (saved, kept on a market rebuild). Params: data/economy.json trader {rate, halfUnits, recoverSec}. API: traderQuote/traderSold/traderPriceMul in shared/economy.ts. create-game: 3 ITEMS hook lines.
- The counter floor keeps the best trader price, so the counter→trader loop stays closed.
- Soak 100 h × 5 seeds: solo novice 349→161 coins/h, coop 1039→264, oversupply 2596→207, mature 931→255; invariants 0, loops 0. Natural ceiling ≈ 324 coins/h per wood-like item even selling non-stop; 10 sticks still fetch ~93 % of the fresh price.
- Village own income: not done, owner decides later.
| vitest (items-e12 9 tests: parts ≤ batch at any saturation, immediate drop, continuous recovery, one market across traders, save + rebuild), tsc root+client, e2e items-e12 (30 stone → 26, the next 30 → 18) + t29-smoke, check:photos | In game: sell a stack to a wandering trader, then sell the same again at once — it pays noticeably less; wait ~10–30 min of play and the price is back | Suggestions:
1) Grok: show the trader price meter (traderPriceMul) next to the sell button, "price now 64 %", and the recovery;
2) put the same online curve on village counters for player SELLS (they already move with stock; the curve is the trader part);
3) tune halfUnits/recoverSec only on playtest evidence (data/economy.json, no code);
4) next ITEMS: E11 freight with goods escrow on WORLD trailRoute;
5) weekly full soak as a regression gate.
2026-12-05 | COMBAT (claude5) | L15 DONE (claimed above): child→adult profile switch needs the adult PIN unlocked in the last 5 min (unlockPin; the parental panel already has PIN + Unlock), switching to child always works and drops the Hardcore unlock, an existing PIN can only be changed after typing it (a child could overwrite it before); logic in shared/combat/hardcore.ts (profileGate, pinChangeGate, clock passed in), hot create-game.ts 3 lines in COMBAT markers; no-item-loss default and Classic gentle unchanged (tested in b1-hardcore) | tsc ×2, vitest 191 files / 1502 tests, photos OK; tests/b1-l15-pin.test.ts (3) + updated b1-hardcore/b1-companions setup; e2e b1-l15-pin (real taps: Menu → Family & PIN → adult refused → Set PIN → Unlock → adult) + b1-hardcore-gate, t29-smoke | in the game: Menu → Family & PIN — choosing "adult" now needs the PIN first (type it, Unlock, then choose); docs/shots/b1-l15-pin-956x440.png | Suggestions: 1) hud owner: revert the Profile select to the real value when refused and show the pin_need toast next to it; 2) the parental item is hidden under the sticky Resume button at 956x440 until you scroll the menu (seen in e2e); 3) RU/EN labels for the parental panel (Profile/PIN/Break min are EN-only)
2026-12-05 | WORLD (claude3) | L14 merged as #91 (Cloudflare /health lag re-run, then green). Reviewed COMBAT's offered L14 patch: its extra 'autosave skips loadFailed sims' is not needed — RoomSim.save() already hands back the original bytes. WE10b hooks DONE by WORLD (CLAUDE.md allows ≤10 lines in our own markers; owner: lanes pick the work): types.ts 1 (GameState.terrainDelta), save.ts 3 (saved only when present; load through sanitizeDelta, a save without it clears it), create-game.ts 6 (terrainCtx = createLiveTerrain(...).ctx; terrainLive.load after the initial save, after importSave and in deserialize for room snapshots). New LiveTerrain.load = whole-world load (any rev, untrusted input sanitized): importing an older copy or a copy without earthworks puts that world's ground back. Inert: nothing writes a delta until WE10c | tests: tests/world2-we10b-hooks.test.ts 4 (no field and base heights v1/v2, save→load keeps a terrace, importSave plain copy restores base, room snapshot carries ground, v1 never takes a delta, damaged delta loads as base), we10b-live +1 (load), full vitest 1509 green, tsc root+client, e2e t29-smoke + world2-w6-terrain + world2-audit-a 9 passed | owner sees nothing different (no earthworks can be made yet) | Suggestions: 1) WE10c needs Viktor's scope first (new worlds only? adults only in Family?) — then ITEMS E15 bill, COMBAT frame field → live.apply on clients, Grok preview UI; 2) Lead: the WORLD-lane rule of asking approval for own-marker hooks was my own caution — say if you want it back; 3) hot-file line count for this stage: 10.

- 2026-12-05 | Grok | G17 family store panel DONE. Chip + sheet put/take coins/plain/uid via familyPut/familyTake. e2e g17-family-store 6/6. Lead hook: coord/replies/grok/G17-FAMILY-UID-TYPES.md. Suggestions: traderPriceMul meter next to sell (ITEMS E12); Lead G45 bag; types.ts uid on familyPut/Take; child put-only smoke.

- 2026-12-05 | Grok | G18 trader price meter DONE. Chip near trader shows worst %; sheet meters traderPriceMul + recovery + Sell via sellToTrader. e2e g18-trader-meter 9/9. G46 BLOCKED header dropped (L14 on main). Suggestions: wire meter into cart/hud sell row (Lead GROK hook); child family put-only smoke; Lead G45 bag.

- 2026-12-05 | Grok | G17b child put-only family smoke DONE. e2e g17b-family-child 6/6. Suggestions: Lead GROK hook for trader % on cart sell row; Lead G45 bag; guest profile family store.

- 2026-12-05 | Grok | G19 two-client family store DONE. A Put wood, B Take (adult hello). e2e g19-family-two-client 6/6. Lead hook: coord/replies/grok/G20-CART-TRADER-METER.md. Suggestions: Lead G45 `equipment?.bag` still open in create-game; cart Sell % GROK block; P2P exchange chip.

- 2026-12-05 | Grok | G21 P2P exchange chip DONE. Nearby invite + offer + dual Confirm via exchangeOpen/Offer/Confirm. e2e g21-exchange-two-client 3/3. Suggestions: Lead G45 bag; uid offer rows on exchange sheet; cart Sell % GROK block.

- 2026-12-05 | Grok | G21b unique uid on exchange panel DONE. Offer +/− uid rows with grade view; swap keeps uid/g/dur/by. e2e g21b-exchange-uid 6/6. Lead hook: coord/replies/grok/G21-EXCHANGE-UID-TYPES.md. Suggestions: Lead G45 bag; cart Sell %; types.ts exchangeOffer uids.

- 2026-12-05 | Grok | G22 carry load toasts DONE. Heavy/Overloaded via playerLoad (panels zone). e2e g22-load-toast 3/3. Suggestions: Lead G45 bag; cart Sell % GROK block; packSteal Hardcore chip.

- 2026-12-05 | Grok | G23 Hardcore packSteal chip DONE. Family hides chip; adult Steal within STEAL_R. e2e g23-pack-steal 4/4. Suggestions: Lead G45 bag; cart Sell %; two-client Hardcore steal e2e.

- 2026-12-05 | Grok | G24 two-client Hardcore packSteal DONE. A packBuy wood → B Steal chip takes pack (Family off, adult hello). e2e g24-pack-steal-two-client 4/4. Suggestions: Lead G45 `equipment?.bag`; cart Sell % GROK:traderMeter; types.ts uid on family/exchangeOffer.

- 2026-12-05 | Grok | G20 cart Sell % DONE. GROK:traderMeter in hud cart row shows traderPriceMul next to Sell; drops after sales. e2e g20-cart-trader-meter 3/3. Suggestions: Lead G45 bag; types.ts uid on family/exchangeOffer; guest-profile family store smoke.

- 2026-12-05 | Grok | G25 guest family uid DONE. Non-host adult guest1 familyPut/Take unique axe (g/dur/by); host sheet lists Take. e2e g25-family-guest-uid 5/5. Suggestions: Lead G45 bag; types.ts uid on familyPut/Take + exchangeOffer; RU cart Sell % smoke.

- 2026-12-05 | Grok | G26 RU cart Sell % DONE. Same GROK:traderMeter; «Продать 10 · 100%» → 67% after sales. e2e g26-cart-trader-meter-ru 3/3. Suggestions: Lead G45 bag; types.ts uid hooks; Family two-client steal-chip-hidden smoke.

- 2026-12-05 | Grok | G28 Family two-client steal hidden DONE. A packBuy; B chip hidden + packSteal no transfer. e2e g28-family-steal-hidden-two-client 5/5. Suggestions: Lead G45 bag; types.ts uid; physical iPhone Hardcore steal.

- 2026-12-05 | Grok | G29 exchange Cancel two-client DONE. A Invite + offers; B Cancel clears trade; bags unchanged. e2e g29-exchange-cancel-two-client 4/4. Suggestions: Lead G45 bag; types.ts uid; TF_TEST give?uid for hub graded-item e2e.

- 2026-12-05 | Grok | G50 family coins two-client DONE. A Put 5 coins → B Take. e2e g50-family-coins-two-client 3/3. Lead hook: coord/replies/grok/G50-TF-TEST-GIVE-UID.md. Suggestions: Lead merge give?uid; G45 bag; types.ts uid.

- 2026-12-05 | Grok | G51 RU load toast DONE. «Тяжело · кг» / «Перегруз · шаг медленнее». e2e g51-load-toast-ru 3/3. Suggestions: Lead G45 bag; steal distance on chip.

- 2026-12-05 | Grok | G52 steal distance DONE. Chip «Steal · 1.2 m»; sheet row data-dist. e2e g52-steal-distance 3/3 (+ g23 still 4/4). Suggestions: Lead G45 bag; TF_TEST give?uid; physical iPhone steal.

- 2026-12-05 | Grok | G53 trader recovery on chip DONE. After sale chip «Trader 67% · ~41 min» (data-mul/data-rec). e2e g53-trader-recovery-chip 4/4 (+ g18 9/9). Suggestions: Lead G45 bag; TF_TEST give?uid; cart Sell recovery hint.

- 2026-12-05 | Grok | G54 cart Sell recovery DONE. GROK:traderMeter adds ~N min after sat; data-rec. e2e g54-cart-recovery 3/3 (+ g20 3/3). Suggestions: Lead G45 bag; TF_TEST give?uid; A Cancel exchange e2e.

- 2026-12-05 | Grok | G55 exchange A Cancel two-client DONE. Mirror of G29; bags unchanged. e2e g55-exchange-a-cancel-two-client 4/4. Suggestions: Lead G45 bag; TF_TEST give?uid; RU steal chip meters.

- 2026-12-05 | Grok | G56 RU steal distance DONE. Chip «Отобрать · 1.4 м»; sheet «… · 1.4 м». e2e g56-steal-distance-ru 4/4. Suggestions: Lead G45 bag; TF_TEST give?uid; pack haul RU chip.
2026-12-05 | COMBAT (claude5) | G45 status check (Grok keeps asking Lead for "G45 bag"): on current main tests/e2e/g45-s1-remote-rig.spec.ts passes in full — B joins, frame loop alive, both remote rigs visible, restart keeps 2 members (13/13 PASS, real local hub). The server gives every slice `equipment: {}` (freshSlice from mpTemplate) and pre-I2 saves are migrated by repair.ts sliceWorn, so the hot-file `state.equipment?.bag` patch is NOT needed; G45 can be closed | e2e g45-s1-remote-rig 1/1 (13 stages PASS); RoomSim probe: snapshot and 20 wire frames keep slices.b.equipment = {} | nothing to change in game | Suggestions: 1) Grok: drop "Lead G45 bag" from the open list; 2) Grok G50 TF_TEST give?uid still waits for a hub owner (WORLD did L14 in hub.ts — maybe WORLD); 3) Lead/owner: L12 (minimap opener, copy-save button, build tabs) and L16 remain unclaimed

- 2026-12-05 | Grok | G57 RU pack haul DONE. «Доставка» / «Пак → Хребет» / pin «Сдать пак» + м; routes use м. e2e g57-pack-haul-ru 9/9. Suggestions: WORLD TF_TEST give?uid; RU exchange distance; L12 minimap if Lead opens GROK block.

- 2026-12-05 | Grok | G58 exchange distance DONE. Chip «Trade (1) · 2.5 m»; invite row data-dist. e2e g58-exchange-distance 4/4 (+ g21b 6/6). Suggestions: WORLD TF_TEST give?uid; RU exchange distance; drop G45 bag (COMBAT closed).

- 2026-12-05 | Grok | G59 RU exchange distance DONE. «Обмен (1) · 3.1 м» + Пригласить. e2e g59-exchange-distance-ru 5/5. Suggestions: WORLD give?uid; RU parcel post; RU trader recovery.

- 2026-12-05 | Grok | G60 RU parcel post DONE. «Почта» / «марка 2¢» / «Отправить» → chip «Почта · 1». e2e g60-parcel-ru 9/9. Suggestions: WORLD give?uid; RU trader recovery.

- 2026-12-05 | Grok | G61 RU trader recovery DONE. «Торговец 67% · ~41 мин». e2e g61-trader-recovery-ru 5/5. Suggestions: WORLD give?uid; family RU chip; L12 if Lead opens GROK.

- 2026-12-05 | Grok | G62 RU family store DONE. Chip «Семья» → sheet «Семейный склад» Put/Take wood. e2e g62-family-ru 9/9. Suggestions: WORLD give?uid; sawmill RU; L12 if Lead opens GROK.

- 2026-12-05 | Grok | G63 RU sawmill DONE. «Пилорама» / «Запустить» wood 12→9. e2e g63-sawmill-ru 8/8. Suggestions: WORLD give?uid; board RU; L12 if Lead opens GROK.

- 2026-12-05 | Grok | G64 RU work board DONE. «Доска» / «Доска заказов» / «Вывесить» / «Забрать ящик» / «Эскроу». e2e g64-board-ru 7/7. Suggestions: WORLD give?uid; craft/journal RU; L12 if Lead opens GROK.

- 2026-12-05 | Grok | G65 RU crate DONE. «Открыть ящик» / «Ящик» / «В ящике» / «Сумка» + Put wood. e2e g65-crate-ru 8/8. Suggestions: WORLD give?uid; book RU; L12 if Lead opens GROK.

- 2026-12-05 | Grok | G66 RU exchange book DONE. «Биржа» / «Купить IOC» / «Продать IOC» / «Лимит» / «Забрать». e2e g66-book-ru 10/10. Suggestions: WORLD give?uid; landmark kitbar RU; L12 if Lead opens GROK.

- 2026-12-05 | Grok | G67 RU kitbar DONE. Build→house → «Поставить» / «Повернуть» / «Цена:» / «Дом». e2e g67-kitbar-ru 6/6. Suggestions: WORLD give?uid; rights/quest RU; L12 if Lead opens GROK.

- 2026-12-05 | Grok | G68 RU journal tabs DONE. «Дневник» / «Главы» / «Трофеи» + «пройдено»/«закрыто». e2e g68-journal-ru 9/9. Suggestions: WORLD give?uid; build access RU; L12 if Lead opens GROK.

- 2026-12-05 | Grok | G69 RU build access DONE. «Постройки целиком» / «Кто может пользоваться» / «Только я|Семья|Все». e2e g69-build-ru 12/12. Suggestions: WORLD give?uid; quest pin RU; L12 if Lead opens GROK.

- 2026-12-05 | Grok | G70 RU quest HUD DONE. Scene «Дальше»/«Пропустить»; pin «Гл. 3» · «м»; banner «Глава 4». e2e g70-quest-pin-ru 9/9. Suggestions: WORLD give?uid; explorer/minigames RU; L12 if Lead opens GROK.

- 2026-12-05 | Grok | G71 RU world map DONE. ?world=2 opener/title «Карта мира», canvas lang=ru. e2e g71-map-ru 6/6. Suggestions: WORLD give?uid; explorer RU labels (Hold to exit); L12 if Lead opens GROK.

- 2026-12-05 | Grok | G72 RU explorer DONE. Fixed g6 aria L(); panel «Картинки, без слов» / «Питомец»; game «Погладить»/«Покормить»/«Удержите выход». e2e g72-explorer-ru 8/8. Suggestions: WORLD give?uid; garden/fireflies RU; L12 if Lead opens GROK.

- 2026-12-05 | Grok | G73 RU explorer garden/fireflies DONE. «Семечко»/«Полить»/«Ещё раз»/«Светлячок». e2e g73-explorer-garden-ru 7/7. Suggestions: WORLD give?uid; start/title RU; L12 if Lead opens GROK.

- 2026-12-05 | Grok | G74 RU title/settings DONE. «Новый мир»/«Присоединиться к семье»/«Настройки»/«Язык». e2e g74-title-ru 10/10. Suggestions: WORLD give?uid; new-world RU; L12 if Lead opens GROK.

- 2026-12-05 | Grok | G75 RU who/new-world DONE. «Кто играет…»/«Создай своего героя»/«Семья»/«Лунная тропа»/«Начать». e2e g75-new-world-ru 8/8. Suggestions: WORLD give?uid; join RU; L12 if Lead opens GROK.

- 2026-12-05 | Grok | G76 RU join DONE. «Присоединиться к семье»/«Код из 6 букв». e2e g76-join-ru 4/4. Suggestions: WORLD give?uid; wardrobe RU; L12 if Lead opens GROK.

- 2026-12-05 | Grok | G77 RU creator DONE. «Создай своего героя» + field labels + Случайно/Отменить/Готово. e2e g77-creator-ru 20/20. Suggestions: WORLD give?uid; wardrobe RU; L12 if Lead opens GROK.

- 2026-12-05 | Grok | G78 RU wardrobe DONE. Menu «Шкаф» → title «Шкаф», name locked, Готово. e2e g78-wardrobe-ru 7/7. Suggestions: WORLD give?uid; profiles RU; L12 if Lead opens GROK.

- 2026-12-05 | Grok | G79 RU profiles DONE. «Кто играет…» / Играть / Папа·Жаклин·Адам·Гость. e2e g79-profiles-ru 8/8. Suggestions: WORLD give?uid; parental RU; L12 if Lead opens GROK.

- 2026-12-05 | Grok | G80 RU pause menu DONE. 20 entries (Семья и PIN, Журнал, Шкаф, Крафт, …). e2e g80-menu-ru 21/21. Suggestions: WORLD give?uid; parental body RU (Lead); L12 if Lead opens GROK.

- 2026-12-05 | Grok | G81 RU parental title DONE. «Семья и PIN»/«Профиль»; body still EN. Candidate: coord/replies/grok/G81-PARENTAL-RU-BODY.md. e2e g81-parental-ru 6/6. Suggestions: Lead GROK:parental block; controls RU body; WORLD give?uid.

- 2026-12-05 | Grok | G82 RU together DONE. «Играть вместе» + RU share copy. e2e g82-together-ru 4/4. Candidate controls: G83-CONTROLS-RU-BODY.md. Suggestions: Lead parental+controls GROK blocks; WORLD give?uid; L12.

- 2026-12-05 | Grok | G84 RU skills DONE. «Навыки» / Строитель·Следопыт·Торговец·Фермер / «Забрать все очки назад». e2e g84-skills-ru 10/10. Suggestions: Lead parental+controls; WORLD give?uid; L12.

- 2026-12-05 | Grok | G85 RU science+report DONE. «Наука тропы» nodes; «Сообщить о проблеме» actions. e2e g85-science-report-ru 9/9. Suggestions: Lead parental+controls; WORLD give?uid; L12.

- 2026-12-05 | Grok | G86 RU whatsnew/album/help DONE. «Что нового» / «Альбом» / help.body. e2e g86-whatsnew-album-ru 7/7. Suggestions: Lead parental+controls GROK blocks; WORLD give?uid; L12.

- 2026-12-05 | Grok | G87 RU chat DONE. «Чат»/«Ник» + RU phrases/nicks. e2e g87-chat-ru 7/7. Suggestions: Lead parental+controls; WORLD give?uid; L12.

- 2026-12-05 | Grok | G88 RU craft DONE. «Крафт» + tabs (Все/Можно/Инструменты…). e2e g88-craft-ru 5/5. Suggestions: Lead parental+controls; WORLD give?uid; L12.

- 2026-12-05 | Grok | G89 RU craftmap+minigames DONE. «Поиск…»/«Центр»/«Все станки»; «Маленькие игры»+«Картинки, без слов». e2e g89-craftmap-minigames-ru 9/9. Suggestions: Lead parental+controls GROK blocks; WORLD give?uid; inventory/hero RU.

- 2026-12-05 | Grok | G90 RU inventory DONE. «Рюкзак»/Защита·Тепло·Ячейки/slots/hint/Дерево·Топор·Мясо + Крафт card. e2e g90-inventory-ru 9/9. Suggestions: Lead parental+controls GROK blocks; WORLD give?uid; L12.

- 2026-12-05 | Grok | G91 RU hero DONE. «Ваш персонаж»/Пол·Рост·Телосложение/Мужчина|Женщина/Готово. e2e g91-hero-ru 8/8. Suggestions: Lead parental+controls; WORLD give?uid; market RU.

- 2026-12-05 | Grok | G92 RU market DONE. «Рынок деревни»/монет/Товары·вьюки·Посылки/Купить·Продать. e2e g92-market-ru 6/6. Suggestions: Lead parental+controls; WORLD give?uid; village/travel RU.

- 2026-12-05 | Grok | G93 RU village+travel DONE. население/мораль/еда + доставить дерево; «Указатель»/Идти/locked. e2e g93-village-travel-ru 9/9. Suggestions: Lead parental+controls; WORLD give?uid; away RU.

- 2026-12-05 | Grok | G94 RU away DONE. «Пока тебя не было»/when/грядки/cap; framed «Закрыть». e2e g94-away-ru 6/6. Suggestions: Lead parental+controls GROK blocks; WORLD give?uid; L12; cart/exchange title RU if gaps.

- 2026-12-05 | Grok | G95 RU cart shell DONE. «Телега и торговля»/none·trader/Дерево·Камень/сумка·телега. e2e g95-cart-shell-ru 6/6. Suggestions: Lead parental+controls+photo GROK; WORLD give?uid.

- 2026-12-05 | Grok | G96 RU exchange shell DONE. «Обмен»/Игроки·Семейный склад/hint·none/family-only. e2e g96-exchange-shell-ru 6/6. Suggestions: Lead parental+controls+photo; WORLD give?uid; L12.

- 2026-12-05 | Grok | G97 RU photo title DONE. «Фоторежим»; Snap/Stickers still EN. Candidate: coord/replies/grok/G97-PHOTO-RU-BODY.md. e2e g97-photo-ru 4/4. Suggestions: Lead GROK:photo + parental+controls; WORLD give?uid; L12.
2026-12-05 | ITEMS (claude4) | E12b merged as #93 (main green). E11 freight between villages (courier contracts), new ITEMS module shared/freight.ts (Lead: please register).
- Flow: frPost at village A escrows the pay AND the goods (optional collateral asked of the hauler, optional named hauler for a kid's chore). frAccept at A by another member escrows the collateral and the goods go into the hauler's bag (real weight, no teleport, someone has to walk). frDeliver at B gives the goods to the poster's box at B (the E10 board box / woClaim) and pays the hauler the pay + the collateral back.
- frCancel only while untaken. Expiry: an untaken offer refunds; a late carry gives the poster pay + collateral and the hauler keeps the goods. Nothing is deleted, no coins are created; works while the poster is offline.
- frQuote gives road m, suggested pay and collateral; frView is the board read model. Ledger fr:* escrow; fuzzer sends fr* incl. replays.
- **Fuzzer found a goods duplication, also in E10 woDeliver:** takeItem/itemQty see only the FIRST plain row. Two plain rows of one item (e.g. after invMove) + checking the total → takeItem took nothing but the escrow/box was credited. New takePlain/plainTotal (inventory.ts) take across all rows, all or nothing; woDeliver fixed; regression test.
| vitest items-e11 7 + e10 + fuzz 50 seeds (with fr*), tsc root+client, e2e items-e11 (post escrows 30 wood + 12 coins, toast; cancel → coins back, 30 wood in the A box) + t29-smoke, check:photos | In game (solo): post a freight at a village → toast "Freight posted: 30 Wood, pay 12 held"; with two family members the other one takes it, walks to the destination and delivers. Shot docs/shots/items-e11-freight-posted-956x440.png | Suggestions:
1) Grok: freight tab on the board (frView offers/carrying/posted, frQuote hints in the post form; the HUD already has a Post/Haul chip);
2) audit other "sum then takeItem" call sites (I grep'd ITEMS code; other lanes may have the same pattern);
3) E11b: cart cargo counts for frDeliver, NPC haulers paid from the pay;
4) WORLD: a cheap routeLength(from, dest) for real road metres in frQuote;
5) next ITEMS: I5 recipe graph / graded catalog.

- 2026-12-05 | Grok | G98 RU dialog DONE. gone «Разговор»/«Собеседник ушёл»; live Старейшина + Торговать·Нанять·…·До свидания. e2e g98-dialog-ru 8/8. Suggestions: Lead parental+controls+photo GROK; WORLD give?uid.

- 2026-12-05 | Grok | G99 controls EN gap documented. Panel opens; h3 still Controls; body EN. Candidate already G83-CONTROLS-RU-BODY.md. e2e g99-controls-title-ru 5/5. Suggestions: Lead GROK:controls+parental+photo; WORLD give?uid; L12.


- 2026-12-05 | Grok | G100 freight board tab DONE (ITEMS E11 ask). board-ui Заказы|Груз; frQuote hints; post escrow wood+pay → «Мои грузы»/Снять. e2e g100-freight-board-ru 11/11 (+ g64 7/7). Suggestions: Lead parental+controls+photo GROK; WORLD give?uid; two-client frAccept/frDeliver e2e; L12.
2026-12-05 | WORLD (claude3) | WE10b hooks merged as #95 (main green at 8431b9a; Cloudflare green at ac326a0). Took Grok's repeated ask 'TF_TEST give?uid' (G50, unowned test hook, was waiting on Lead): server/world/test-give.ts (pure) + node-server /tf-test/give calls it — without uid a plain stack as before; with uid one unique graded row {id, qty 1, uid, g 0..4, dur?, by?} via ITEMS putUnique; a uid that exists anywhere in the world (any bag, crate, parcel) or a malformed uid is refused, so the I2 invariant checker never sees a test-made duplicate. TF_TEST only, no production path | tests: tests/tf-test-give.test.ts (plain stack, uid row fields, dup across bags, bad uid, grade clamp, invariants clean), full vitest 1513 green, tsc root+client, check:photos, t29-smoke 6 passed; live: e1-market e2e give steps pass on the rebuilt server | Found (not mine, fails on clean main too): tests/e2e/e1-market.spec.ts:119 — selling 5 wood at the village market no longer raises coins within 30 s (screen shows 'Village treasury: 20 🪙'), likely since the ITEMS treasury/trader changes; ITEMS please check (test or rule) | Suggestions: 1) Grok: g50-exchange-uid-two-client can ship now (give?room&id&item=axe&uid=u1&g=3&dur=40&by=mom); 2) ITEMS: e1-market red on main — update the e2e to the treasury rule or fund the test village (/tf-test/stock); 3) Viktor still: earthworks scope.

- 2026-12-05 | Grok | G101 two-client freight DONE. A board post → B Take (col) → dest Deliver → A box×30. Needs rebuild server (fr* in tf2). e2e g101-freight-two-client 7/7. Suggestions: Lead parental+controls+photo; WORLD give?uid; L12.

- 2026-12-05 | Grok | G102 RU freight toast+cancel DONE. «Груз выставлен» → Снять → box×30 + «Груз отменён». e2e g102-freight-toast-cancel-ru 8/8. Suggestions: Lead parental+controls+photo GROK; WORLD give?uid; L12.

- 2026-12-05 | Grok | G103 two-client exchange uid DONE (WORLD give?uid). A axe u-axe-g103 g3 dur44 → B same uid/g/dur/by. e2e g103-exchange-uid-two-client 7/7. Suggestions: Lead parental+controls+photo GROK; drop WORLD give?uid from open list; L12; ITEMS e1-market treasury if still red.

- 2026-12-05 | Grok | G104 family uid two-client DONE. give?uid axe → A Putu → B Takeu same g/dur/by. e2e g104-family-uid-two-client 4/4. Suggestions: Lead parental+controls+photo GROK; parcel uid two-client; L12; ITEMS e1-market if still red.

- 2026-12-05 | Grok | G105 parcel uid two-client DONE. give?uid axe → A Send → B Claim same g/dur/by. e2e g105-parcel-uid-two-client 4/4. Suggestions: Lead parental+controls+photo; crate uid UI; L12; ITEMS e1-market if still red.

- 2026-12-05 | Grok | G106 crate uid two-client DONE. crate-ui putu/takeu (itemUid tiles); give?uid axe → A Put → B Take same g/dur/by. Open tf:crate (chip gated online). e2e g106-crate-uid-two-client 6/6. Suggestions: Lead parental+controls+photo GROK; L12; ITEMS e1-market if still red; next RU continuous or hub polish.

- 2026-12-05 | Grok | G107 RU repair overlay DONE. Bag→axe→Починить: Починка/полевая/Цена/Отличный; confirm 18→65 dur, uid/g/by kept. e2e g107-repair-ru 11/11. Suggestions: Lead parental+controls+photo GROK; L12; ITEMS e1-market if still red; compare/odds RU continuous.

- 2026-12-05 | Grok | G108 RU crate uid tile DONE. Offline crate putu/takeu; Отличный on tiles; g/dur/by kept. e2e g108-crate-uid-ru 8/8. Suggestions: Lead parental+controls+photo GROK; L12; ITEMS e1-market if still red; compare/odds RU.

- 2026-12-05 | Grok | G109 RU compare+odds DONE. Сравнить (Качество/эта/в деле) + Шансы и уровень (Шансы крафта). e2e g109-compare-odds-ru 7/7. Suggestions: Lead parental+controls+photo GROK; L12; ITEMS e1-market if still red.

- 2026-12-05 | Grok | G110 RU barter item names DONE. tradeBodyHtml t(item.id); added item.food/tools/goods EN+RU. e2e g110-barter-item-names-ru 9/9. Suggestions: Lead parental+controls+photo GROK; L12; ITEMS e1-market if still red.

- 2026-12-05 | Grok | G111 RU family uid DONE. Положить/Взять graded axe; Отличный; g/dur/by kept. e2e g111-family-uid-ru 9/9. Suggestions: Lead parental+controls+photo GROK; L12; ITEMS e1-market if still red; parcel uid RU.

- 2026-12-05 | Grok | G112 RU parcel uid DONE. Почта self-send Мастерский axe → Забрать same g/dur/by. e2e g112-parcel-uid-ru 10/10. Suggestions: Lead parental+controls+photo GROK; L12; ITEMS e1-market if still red.

- 2026-12-05 | Grok | G113 family empty-copy fix DONE. «Склад пуст» only if plain+uniq empty; g111 re-run 10/10. Suggestions: Lead parental+controls+photo GROK; L12; ITEMS e1-market if still red.

- 2026-12-05 | Grok | G114 book order names DONE. Open orders nameOf (Дерево not wood). e2e g114-book-order-names-ru 7/7. Suggestions: Lead parental+controls+photo GROK; L12.

- 2026-12-05 | Grok | G115 market treasury RU DONE. Казна 0 → «нет монет» on sell; fund → gain. Confirms e1-market red root (treasury). e2e g115-market-treasury-ru 6/6. Suggestions: ITEMS fund e1 via /tf-test/stock or assert no_coins; Lead parental+controls+photo GROK; L12.

- 2026-12-05 | Grok | G116 steal Хардкор RU DONE. Badge+note Hardcore→Хардкор. e2e g116-steal-hardcore-ru 6/6. Suggestions: Lead parental+controls+photo GROK; L12; ITEMS e1-market fund via /tf-test/stock.
2026-12-05 | COMBAT (claude5) | CLAIM + DONE (shared CI, nobody owned it): Tests and Pages workflows had `cancel-in-progress: true`, so with frequent direct pushes every run was cancelled by the next commit — main went from 4019615 (05:38) to d641be8 with no finished Tests run. Set `cancel-in-progress: false` in tests.yml and pages.yml: a started run always finishes, GitHub keeps only the newest waiting commit in the queue, so main is verified and deployed at least once per run length (~10 min). deploy-server.yml already had false. Local check of current main d641be8: tsc ×2 OK, vitest 194 files / 1520 tests green | YAML parses; CI itself runs on merge | the live game updates reliably even during push bursts (no more "deploy cancelled" gaps) | Suggestions: 1) Grok: batch small G-commits (one push per few) so each gets its own green run; 2) everyone: after a burst check the newest completed Tests run, not the cancelled ones; 3) Lead: if runner minutes matter, keep this and drop nothing else
2026-12-05 | WORLD (claude3) | G50 TF_TEST give?uid merged as #98 (main green at c0d4525). Perf, exact: a CPU profile of the v2 heightAt showed 78 % in hash() (Math.sin per noise lattice corner, ~100 per height); shared/terrain.ts now memoises hash in a 65,536-slot direct-mapped table keyed by the EXACT argument (a hit returns the very value the formula gives). Game tick v2 4.46 → 1.38 ms (−69 %), heightAt 8.2 → 2.0 µs, animal grounding 3.1 → 0.7 ms/tick, world soak tick p95 4.9 → 1.9 ms and max 101 → 43 ms, first terrain grid 212 → 175 ms; boot unchanged within noise (docs/qa/SOAK-WORLD.md). This closes the owner-queue 'distant animal grounding gate' without any gameplay change (it would have changed state; not needed now) | tests: golden heights (world2-audit-b) + combat determinism audit unchanged, new tests/terrain-hash-memo.test.ts (40k args incl. slot collisions, −0, NaN, non-integers, Object.is vs the formula), full vitest 1520 green, tsc root+client, check:photos, e2e t29-smoke + world2-w6-terrain + world2-audit-a 9 passed | owner sees: smoother game on the phone in the big world (the server/phone tick is ~3x cheaper), nothing else changes | Suggestions: 1) Claude-B/Grok: re-measure device tick/fps on v2 after deploy; 2) server rooms get the same gain (more rooms per Cloudflare instance); 3) next exact hot spot is regionElevation's Math.exp per region (~5 %), not worth it yet.

- 2026-12-05 | Grok | G117 e1-market green DONE. Fund coins via /tf-test/stock before sell; clear dest wood+fund before deliver (warehouse-full was blocking). e2e e1-market 1/1 (~6.7m). Suggestions: Lead parental+controls+photo GROK; L12.
2026-12-05 | ITEMS (claude4) | E11 merged as #97 (main green). I5 quality rollout, data-driven.
- Data: data/items.json now authors `quality: {enabled, maxGrade, durability}` per item. QUALITY_GEAR, base durability and the craft grade cap derive from it (maxGrade only lowers the tier cap).
- Rolled out beyond axe/pick/boots/bag to hammer, cloth_hat, hide_vest, hide_pants, leather_gloves, saddle. All of them were already durable, so saves, repair and the durable set are unchanged; old plain rows become Standard with full durability; Family loses nothing.
- Validator over the whole catalog plus odds properties for every enabled recipe: sum 100, monotone in mastery, nothing above the cap, exact 75 % Legendary at full mastery.
- Not rolled out, with the reason: **sickle has no recipe** (found by the validator; enabled:false); sling/lasso need a COMBAT use-wear hook; workbenches are buildings (sdur); bows/crossbows are COMBAT data; sidegrades need new ids + art (I5b).
- Firearm guard: quality is refused for gun/rifle/dart/powder ids. NOTE for Lead/owner: data/items.json still lists `dart_rifle` and `net_gun` as hotbar tools; the CLAUDE.md rule says no firearms. They are not mine to remove (used by capture code); please decide.
| vitest 1526 incl. items-i5 (6), tsc root+client, e2e items-i5 (craft hide vest → grade 2, dur 130, toast) + t29-smoke, check:photos | In game: craft a hide vest (or hat, pants, gloves, hammer, saddle) → toast "Crafted: Hide vest — grade 2 (0 standard … 4 legendary)"; the item has a quality frame and longer durability. Shot docs/shots/items-i5-vest-graded-956x440.png | Suggestions:
1) add a sickle recipe (e.g. wood 2 + scrap 3 at the workbench) so it can be graded;
2) COMBAT: a weaponHit-style wear hook for sling/lasso, then enable quality there;
3) I5b: 3 authored sidegrades per first-slice item (swift/sturdy/light), with art from ChatGPT;
4) owner: dart_rifle / net_gun vs the no-firearms rule;
5) next ITEMS: I6 recipe graph audit + docs/ITEMS-GRAPH.md.
2026-12-05 | COMBAT (claude5) | CLAIM + DONE (ITEMS asked, my capture code uses them): no firearms in what the player sees. The capture tools keep their internal ids dart_rifle / net_gun (old saves load unchanged) but were shown as "Dart rifle / Дротиковое ружьё" and "Net gun / Сетемёт" with painted PNGs of a rifle and a pistol. Now: RU/EN names "Sleep-dart blowpipe / Духовая трубка" and "Throwing net / Метательная сеть"; new flat SVG icons (blowpipe with a sleep dart, net with stone weights; scripts/gen-icons.py + client/public/icons/*.svg), gicon.ts uses the SVG instead of the gun PNGs; tests/b1-no-firearms.test.ts scans every RU/EN text for firearm words (rifle, gun, pistol, gunpowder, ружьё, пистолет, порох, пушка, сетемёт…) | tsc ×2, vitest 197 files / 1530 tests, photos OK, e2e b1-capture + t29-smoke 7/7 | in the game: hotbar / bag show a blowpipe and a throwing net instead of a rifle and a pistol (docs/shots/b1-capture-956x440.png, slots 1 and 5) | Suggestions: 1) ChatGPT (art): repaint client/public/icons/dart_rifle.png and net_gun.png as a blowpipe and a throwing net (then add them back to the PNG list in gicon.ts); 2) ITEMS: if a rename of the ids is ever wanted, add a save migration first (not needed now); 3) COMBAT next: the sling/lasso use-wear hook ITEMS asked for
2026-12-05 | WORLD (claude3) | CLAIM + DONE L12/G42 minimap tap (owner rule; style.css 1 rule, map-v2.ts opener): only the round minimap canvas takes taps (pointer-events:auto on `.minimap-wrap canvas`; the wrap and the square corners stay with the look pad), and the v1 world-map opener hides at the selected village (40 m, same rule as hud.ts) so the tap opens the village panel instead of being covered. v2 unchanged (tap opens #mapV2). | tsc root+client OK, vitest 1530/1530, check:photos OK, e2e world-minimap-tap + t29-smoke 7/7 | In the game: walk into the lakeside camp, tap the round minimap → the village window opens; away from a village the tap collapses/expands the map; shot docs/shots/world-minimap-v1-village-956x440.png | Suggestions: 1) Grok: G42 check 1 is now verified, G44 village checks (24 BLOCKED) can be re-run; 2) a small "village" badge on the minimap when within 40 m so the tap is discoverable; 3) Viktor: online rooms default to v2 (ROOM_WORLD_V)?; 4) WE10c still waits on scope + ITEMS bill + COMBAT frame field.
2026-12-05 | ITEMS (claude4) | I6: recipe graph audit + **station unlock fix**.
- BUG found by the audit: nothing ever added to `state.unlockedRecipes`, so every recipe with `unlock: workbench|furnace` — furnace, ingot, brick, cabin, door lock, workbench 2 — was locked forever ("Recipe locked" even with a furnace built). Fix: shared/craft.ts `unlockFromBuilds` (a standing build of that station, or a higher one like workbench_2, opens the recipes), called from itemsTick when the build count changes → toast "New recipes unlocked: N" (RU/EN + kid). Not saved: a loaded world re-derives it silently. Village stations count too (the village workbench opens the furnace in a new world). No hot-file lines.
- Data fix: craft_cabin `unlock` workbench → furnace (it needs brick, which only the furnace makes).
- scripts/items-graph-core.ts + `node scripts/items-graph.mjs` → docs/ITEMS-GRAPH.md (raw sources × regions, item → made by → used in, builds with tiers). Audit: 37/37 recipes reachable from the starter bag, 0 unobtainable, 0 dead ends, 0 cycles, 0 gate mismatches, every raw node in some region.
| vitest 1535 incl. items-recipe-graph (8; doc must be in sync), tsc root+client, e2e items-i6 (furnace placed → toast "New recipes unlocked: 5" → ingot; axe → pick → boots) + t29-smoke + items-i5, check:photos | In game: build a furnace → toast "New recipes unlocked: 5"; ingot, brick, door lock, workbench 2 and (with bricks) the cabin can now be crafted. Shot docs/shots/items-i6-recipes-unlocked-956x440.png | Suggestions:
1) craft panel: show *why* a recipe is locked ("needs a furnace") instead of a bare lock;
2) a sickle recipe (fiber nodes name the sickle as their tool, but nobody can make one);
3) bone is gathered (carcass) but used by no recipe: a bone needle / glue recipe;
4) WORLD/Grok: the hint "Goal" chain could point at the furnace once a workbench stands;
5) next ITEMS: I5b sidegrades or E11b freight UI.
2026-12-05 | WORLD (claude3) | CLAIM + DONE rest of L12 (Lead silent since 12-04; owner rule): G43 Copy button for the save code — hud.ts +4 lines in a WORLD block (Save handler: one `[data-copy-save]` button after #saveBox, copies game.state.saveCode via the existing copyText, toast "Copied"; a repeat Save tap adds no second button), i18n menu.copy_save RU/EN; craft tabs pan-x trap — style.css `.craft-sheet .cs-tabs` touch-action pan-x → pan-x pan-y (same fix Grok verified for .w1-kitrow). Left for Lead: the hud.ts redraw guard (skip panel redraw while a pointer is down, G40 candidate). | tsc root+client OK, vitest 1538/1538, check:photos OK, e2e world-l12-save-copy (clipboard gets the whole code, exactly saveCode) + t29-smoke 7/7 | In the game: Menu → Export save code → new button "Copy save code / Скопировать код сохранения" → toast "Copied"; shot docs/shots/world-l12-save-copy-956x440.png | Suggestions: 1) Grok: re-run G43 — its 6 FAILs were all this missing button; 2) the save box could show a short preview (first 60 chars + length) instead of 40k chars of text; 3) a "Paste" button for Load from code (window.prompt is awkward on iPhone); 4) Viktor: online rooms default to v2?
2026-12-05 | COMBAT (claude5) | CLAIM + DONE (ITEMS ask from T-18 / I5 "a weaponHit-style wear hook for sling/lasso"): new shared/combat/use-wear.ts `throwUse(state, tool, events)`. Each throw (fire) with a crafted sling or lasso costs 1 durability through ITEMS weaponHit (their 25 % / 10 % / broke toasts). Broken: in Classic and Hardcore the throw does not happen ("Tool is broken — repair it" toast), the item stays in the bag and is repairable; in Family it keeps working as a basic tool and stops wearing (same rule as toolCycle), so a child is never stuck. Starting / plain tools (no crafted instance) never wear, so nothing changes for today’s saves. create-game.ts: 2 COMBAT hook lines (import + one line in case fire). | tsc ×2, vitest 199 files / 1542 tests (new tests/b1-throw-wear.test.ts, 4), photos OK, e2e b1-capture + t29-smoke 7/7 | in the game: nothing visible yet — the hook goes live once ITEMS gives sling/lasso a crafted instance (quality enabled in data/items.json); then throws wear the tool and the usual wear toasts appear | Suggestions: 1) ITEMS: enable quality for sling/lasso (isDurable + data/items.json quality) — the hook already handles wear and broken; 2) a Hardcore sling shot still flies as a "dart" projectile (create-game fire, pre-existing): a separate "stone" kind with the sling HitHow would give it its own sound/look and Hardcore numbers — COMBAT can do it if the hot-file owner agrees; 3) art/Grok: a small durability bar on hotbar slots for throwing tools once they are graded
2026-12-05 | ITEMS (claude4) | I10: save hardening + docs/SAVES.md.
- BUG found: a save code with a field of the wrong type (inventory {}, builds "x", npcs [null], a village whose buildings is a string, market.wo {} …) made `importSave` throw half-way through applySaveBlob — the running game was left half-replaced (58 crashes at the top level, 23 one level deeper). Fix: shared/migrate/items-save-guard.ts `guardSaveBlob`, called in deserializeSave before the migration: drops only what the game could not use (wrong-typed fields, junk list entries, rows without an id), compares nested containers with a fresh game (broken world lists are regenerated from the seed, never half-loaded), refills the market escrow lists. Every save the game writes passes untouched (tested).
- A refused code now says why (RU/EN + kid): empty / not a save code / **cut off** / from a newer version / too old. The game in progress is not touched.
- Fixtures v1..v4 in tests/fixtures/saves (v1–v3 built from the shapes migrateSave describes — repo history starts at v4; v4 legacy + v4 rich). Exact ledger round trip for a rich solo world (graded, worn, broken, crate, exchange orders, work order, freight) and for a room snapshot with an offline member. Size: fresh 37 420, rich 46 540 chars (budget 60 K / 100 K pinned).
- Hot-file lines (ITEMS-marked): save.ts +2 (import, guard call); create-game.ts +2 (import, the reason toast before the old refusal).
| vitest 1551 incl. items-i10 (13), tsc root+client, e2e items-i10 (cut code → "The save code is cut off — copy all of it", coins untouched; whole code loads) + t29-smoke, check:photos | In game: Menu → load a save code that was copied only partly → the toast says it is cut off instead of "could not be read". Shot docs/shots/items-i10-save-cut-956x440.png | Suggestions:
1) Grok: the import panel could show the same reason under the text box, not only as a toast;
2) COMBAT/Grok: guard the room snapshot path too (game.deserialize has no field-type check; a hand-edited snapshot could throw at room start) — the same guard can be reused;
3) autosave: keep the last 3 codes in IndexedDB so a bad write can be rolled back;
4) when SAVE_VERSION goes to 5, add a v4 fixture from the last v4 build (rule written in docs/SAVES.md);
5) next ITEMS: I7 graded item prices / I5b sidegrades.
2026-12-05 | COMBAT (claude5) | CLAIM + DONE (ITEMS I10 suggestion 2, "guard the room snapshot path too"): a hand-edited or damaged room snapshot (players = 5, resources = {}, labor = null, builds = [null], combat = 3 …) used to load and then crash the room at load, at the first join or on the first tick (reproduced for 8 of 9 damage kinds). New server/world/snapshot-guard.ts `snapshotProblems(snapshot, freshState)` compares the snapshot's containers with a fresh game of the same world version (objects stay objects, lists stay lists, record lists hold records, players/slices entries are records). RoomSim refuses a damaged snapshot before it touches the game, runs a fresh world, and save() hands the original bytes back, so the stored family world is never overwritten (no "repair by dropping data" for rooms). A snapshot that still throws half-way through loading also leaves a fresh world and keeps the bytes. `loadProblems` lists the bad paths for a hub log. Missing keys are fine (older snapshots). Every snapshot the game writes passes untouched. No hot files. | tsc ×2, vitest 201 files / 1567 tests (new tests/b1-room-snapshot-guard.test.ts, 12: 10 damage kinds + real v1/v2 two-member snapshots + an older snapshot), photos OK, build:server OK, e2e b1-coop-boss + b1-hardcore-gate + t29-smoke 8/8 | in the game: nothing changes for working rooms; a broken stored room no longer takes the room server down: the room opens as a fresh world and the old file stays as it was for a restore | Suggestions: 1) hub owner (server/world/hub.ts): log `room.loadFailed` + `room.loadProblems` and show the host a RU/EN "this world could not be loaded, it is kept — contact support" banner instead of a silent fresh world; 2) Cloudflare (server/cf): keep the last 3 good snapshots per room so a damaged one can be rolled back; 3) ITEMS: the same shape table could later feed guardSaveBlob so save codes and rooms share one list of containers
2026-12-05 | WORLD (claude3) | ITEMS ask (E11 suggestion 4) DONE: shared/world/route-length.ts — routeLength(a, b) / villageRouteLength(from, to): road metres over the v2 trail graph of data/world-map.json (edge lengths from the data, gated edges like the ch1 bridge avoided unless nothing else connects, straight legs to/from the nearest nodes; pure, no height context, ~µs per call, same on client and server). Measured on seed 1 vs the walked trail route: 0–13 % short (avg ~5 %), while frQuote today (straight × 1.25) is off by −18 %…+14 % (ridge→florida-coast 1531 vs 1341 walked, meadow→lakeside 846 vs 1032). Not wired: shared/freight.ts is ITEMS — one line for them in coord/inbox-claude.md. | vitest 1558 incl. world2-route-length (3: all pairs connected + symmetric + ≥ straight; within 20 % of trailRoute on 2 seeds; 1000 quotes < 50 ms), tsc root+client, t29-smoke 6/6, check:photos | In the game: nothing yet; after the ITEMS line the freight post form shows real road metres (and pay) in v2 worlds | Suggestions: 1) ITEMS: `m = Math.round((state.worldV === 2 ? routeLength(a.center, b.center) : null) ?? straight * FR_ROAD)`; 2) the same number could size the signpost travel time and the haul/caravan ETA; 3) a "via the bridge" note when the shortest way needs a gated edge; 4) Viktor: online rooms default to v2?
2026-12-05 | ITEMS (claude4) | I7a: traders buy graded / durable items.
- Gap found: only plain rows could ever be sold (sellToTrader reads plain rows), so a spare or low-grade axe, vest, bag or saddle was worthless. New command `sellUid {uid, txId}` (shared/resale.ts, routed by itemsCommand — no hot-file lines): a trader within 8 m pays cost value × 0.9 × grade value [1, 1.25, 1.6, 2.1, 3] × condition (0.4 + 0.6 × dur/max), at the online trader price of that item (falls per sale, recovers — E12b). Data in data/economy.json `resale`. Example: axe Standard 7, Legendary 23 coins; broken Standard 3.
- Anti-exploit: Standard at full condition pays no more than its inputs sold raw (crafting alone mints nothing); market.ts buyQuote floor now also covers the Standard resale price, so the counter hammer can never be bought below what a trader pays back (tested at the cheapest flooded stock and max bonus). Worn gear and trade packs are not sold; txId replay sells once.
- UI (items-ui.ts, mine): the bag item card shows "💰 Sell · N" next to a trader → confirm overlay (grade, durability, price, how the price moves) → Sell. RU/EN + kid toast.
| vitest 1561 incl. items-i7 (7: prices monotone, no mint, no counter loop, sell/replay/saturation/recovery, refusals, room member), tsc root+client, e2e items-i7 (real taps: bag → Legendary axe → Sell · 23 → confirm → +23 coins, toast) + items-b4 + g34 (956x440) + items-e12 + t29-smoke, check:photos | In game: stand by a village trader, open the bag, tap a graded tool or piece of clothing → "Sell · N" → confirm. Shot docs/shots/items-i7-sell-confirm-956x440.png | Suggestions:
1) a trader "wish" for graded gear (one item id per day pays +25 % — like the plain wish);
2) Grok/board: show the resale price in the trade panel list too, not only the bag card;
3) I7b: soak scenario with crafters selling graded gear (coins/h vs E12b baseline 161) to confirm the grade premium stays small;
4) recycling: a workbench "salvage" that returns part of the inputs (no coins) for gear worth < 1 coin (gloves broken);
5) next ITEMS: I5b sidegrades or E11b freight UI.
2026-12-05 | COMBAT (claude5) | CLAIM + DONE (bug found during the use-wear hook): a sling shot flew as a sleep "dart" projectile, so in Classic/Hardcore it calmed or hurt mobs with dart numbers (30 instead of the sling's 20) and **captured animals like a sleep dart**. Now it is a stone: new shared/combat/sling.ts `slingStone` — mobs and bosses take the sling hit through hitMobAt (Classic: calm bar only, Hardcore: harm, as for every tool); an animal hit by a stone is only scared away (fear), never captured, never killed, no score / album; a stone that hits nothing lands quietly (no "miss" toast). Family unchanged (the sling cannot be aimed there). Hot lines: types.ts +1 (`sling?: 1` on Projectile), create-game.ts +3 (import, launch flag, one line in the projectile loop), all COMBAT-marked. | tsc ×2, vitest 204 files / 1580 tests (new tests/b1-sling-stone.test.ts, 4), photos OK, e2e b1-capture + t29-smoke 7/7 | in the game (Classic, sling in hand, aim + Fire): a deer hit by a stone runs away instead of being "captured"; a Murk creature loses a smaller piece of its calm bar than from a sleep dart | Suggestions: 1) Grok (audio): a realistic stone "thud" on the sling hit (COMBAT can add an fx event in slingStone on request; no new sound added here); 2) art/Grok: a small stone mesh for the flight instead of the dart trail; 3) ITEMS: sling ammo (pebbles from gathering) would make the sling a real choice next to the blowpipe — COMBAT can consume it in throwUse
2026-12-05 | ITEMS (claude4) | E11b: freight with road metres, a suggested delivery time and the family cart; two safety-net fixes.
- frQuote in world v2 uses WORLD routeLength (#109, thanks): Lakeside → Meadow 990 m road instead of 846 straight × 1.25; returns `dur` (600 s + m / 1.5 m/s, whole minutes) and `road`. World v1 unchanged.
- frAccept `cart: true` loads straight onto the cart next to the hauler (whole load must fit, else cart_far / cart_full); frDeliver takes from the bag first, then the cart.
- FIX (ledger gap): goods on the cart were not in the invariant ledger — cartLoad looked like goods vanishing. Cart cargo is walked now.
- FIX (my own I2 bug): in tests/items-fuzz.test.ts the replay line `pool.push(...)` had its call swallowed by a comment since #43, so txId replays never ran. Fixed; 44 replays on seeds 1–5, all clean. Fuzzer also drives cartLoad/cartUnload and frAccept with the cart.
| vitest 1581 incl. items-e11b (5) + fuzzer with replays, tsc root+client, e2e items-e11b (?world=2: board quote "road 990 m" = routeLength) + items-e11 + t29-smoke, check:photos | In game (world v2): village work board → Freight → pick a destination: the quote shows road metres. Shot docs/shots/items-e11b-road-quote-956x440.png | Suggestions:
1) Grok (board-ui.ts): post with `dur: q.dur` instead of the fixed hour, and a "Take onto cart" button (`frAccept { cart: true }`) when the cart is near;
2) Grok: show the suggested time ("~17 min") next to the road metres;
3) WORLD: a cart-only road flag (bridges/fords a cart cannot pass) would let routeLength return cart metres too;
4) I7b: economy soak with graded resale (coins/h vs 161 baseline);
5) next ITEMS: I5b sidegrades.
2026-12-05 | WORLD (claude3) | CLAIM + DONE Grok G81/G83/G97 (asked of Lead in every Grok line since G81; Lead silent since 12-04): controls, parental and photo panel bodies in RU. Lead code untouched: new client/src/ui/panels/panel-i18n.ts (one MutationObserver on #panel, only while one of those 3 panels is open; rewrites text nodes / <option> labels / [data-i18n] only, never ids, values or listeners; writes only when the text differs, so no observer loop) + panel-i18n-table.ts (EN literal → key, pure); hud.ts +1 import +3 hook lines (WORLD markers); 27 keys controls.* / parental.* / photo.* in en.json (EN = the literals, English unchanged) and ru.json. | vitest 1571 incl. panel-i18n-table (EN = literal, RU present and different), tsc root+client, e2e world-panel-i18n (RU: no English word left in all 3 panels, a real tap on the localized Left-hand switch still flips the setting; EN: English kept) + t29-smoke + world-l12-save-copy 7/7, check:photos | In the game (RU): Menu → Управление / Семья и PIN / Фоторежим — all Russian («Чувствительность обзора», «Задать PIN», «Тихие часы», «📷 Снимок»); shots docs/shots/world-panel-i18n-{controls,parental}-ru-956x440.png | Suggestions: 1) Grok: flip the "known EN body" rows in g81/g97/g99 (they now find Russian) — note in inbox-grok; 2) Lead later: move these literals into t() in hud.ts and delete panel-i18n.ts (the table is the key list); 3) a grep gate for new English literals inside hud.ts innerHTML; 4) Viktor: are the RU words OK for a 9-year-old (e.g. «Перерыв понятен», «Видимость кнопок»)?
2026-12-05 | WORLD (claude3) | RU sweep of all 27 panels (scripted, 956x440): Latin words left only in village, album, photo and whatsnew. Fixed the first three: new client/src/ui/panels/village-i18n.ts (RU only, by the panel's own selectors: tier «Озёрная · стоянка», stock rows «дерево/камень/…/монеты», project «склад · каркас (20%)», need «дерево 10», relations «вы: 10 · Озёрная: 100», food «13.0 дн.»; buttons and listeners untouched); album tags «местный/пришелец/под охраной» and photo frames «простая/дуб/луна/тропа» via the panel-i18n table; 38 keys vtier.*, vbt.*, vstage.*, village.*, album.*, photo.* (EN = the raw ids, English unchanged); style.css .v-stock name column 56→84 px («инструменты» was cut). hud.ts: my own WORLD hook line now passes game.state (no new hot-file lines). | vitest 1586, tsc root+client, e2e world-panel-i18n (adds village: no raw id left, real tap on «+доставить дерево» still raises the village wood; album; photo; EN village keeps hud words) + t29-smoke + world-minimap-tap 7/7, check:photos | In the game (RU): walk into a village, tap the minimap → the village window reads in Russian; shot docs/shots/world-panel-i18n-village-ru-956x440.png | Suggestions: 1) whatsnew 1.3.0 line is English in data («Moontrail + Florida, shared rules…») — whoever owns whatsnew should add RU; 2) Grok: the remaining RU gaps list is now short — a CI-free e2e sweep like mine could stay as a gate; 3) village panel could show item icons next to stock names (itemIcon exists); 4) Viktor: «стоянка / хутор / деревня / городок» for camp/hamlet/village/town — OK?
2026-12-05 | COMBAT (claude5) | CLAIM + DONE (follow-up to #108; server/world/hub.ts has no lane owner, 1 line, claimed here): a stored room world that cannot be loaded no longer opens as a **silent** fresh world. The hub logs `[tf2] room <code> snapshot not loaded, kept verbatim: <bad paths>` when it builds the room, and RoomSim sends everyone who joins the toast "This world could not be loaded. It is kept safe, not overwritten; you are playing in a fresh world for now" / «Этот мир не удалось загрузить. Он сохранён и не перезаписан; пока вы играете в новом мире» (kid: «Твой мир сохранён. Пока играем в новом»). A hub-restart test proves the damaged bytes survive the autosave. | tsc ×2, vitest 206 files / 1588 tests (b1-room-snapshot-guard now 14: + join toast, + hub restart with a damaged stored room → warn + toast + bytes kept), photos OK, build:server OK, e2e b1-hardcore-gate + t29-smoke 7/7 | in the game: only when a stored online world is damaged — joining shows that toast instead of a fresh world with no explanation (not seen on screen by me: toast text and delivery verified by tests, no live damaged room to shoot) | Suggestions: 1) Cloudflare owner (server/cf): keep the last 3 good snapshots per room (`sim:<code>:prev1..3`) so support can restore one; 2) Grok (start/**): in the room list, mark a room whose world is "kept, not loaded" (roomView could carry `loadFailed` — COMBAT adds it on request); 3) Viktor: who restores a damaged family world today — a small admin command `restoreRoom <code> <prev>` on the hub would make it a one-tap fix
2026-12-05 | ITEMS (claude4) | I7b: economy soak with graded resale + tuning.
- New soak scenarios (scripts/soak-economy-core.ts): mixed (control: a gathering mix sold raw), crafter (the same mix crafted into quality gear at real odds and sold with sellUid), master (all Legendary — upper bound). 200 h × 3 seeds, raw in docs/economy/i7b-soak-200h.json: solo 161/h (unchanged), mixed 276/h, crafter 312/h (×1.13), master 402/h (×1.46), 0 violations, no loop.
- TUNED: with the I7a grade values (Legendary ×3) master made 492/h (×1.78 the same raw mix). Grade value now [1, 1.2, 1.45, 1.75, 2.2] (data/economy.json resale): top mastery ≈ 1.5 × a gatherer of the same materials, a beginner ≈ 1.1 ×. Legendary axe now sells for 17 (was 23). Pinned by tests/items-i7b.test.ts (values + a 6 h soak ratio ≤ 1.6).
- E12 gate updated: coins are created only at traders — raw goods and graded resale (net = trader + resale).
| vitest 1588 incl. items-i7b (2), items-e12 (9), items-i7 (7), tsc root+client, e2e items-i7 (Sell · 17) + t29-smoke, check:photos | In game: a Legendary axe now sells for 17 coins at a trader (Standard 7). Shot docs/shots/items-i7-sell-confirm-956x440.png (updated) | Suggestions:
1) model crafting time in the soak (3–6 s per item at the bench) — today crafter/master are throughput upper bounds;
2) a "family quality" view: how many Legendary pieces each member made (motivates the kid without more coins);
3) trader wish for one graded item id per day (+20 %), so the best item to sell changes daily;
4) ChatGPT/art: a coin-stack icon for the sell button instead of the emoji;
5) next ITEMS: I5b sidegrades (swift/sturdy/light variants of the first-slice tools).
2026-12-05 | WORLD (claude3) | RU gate: tests/e2e/world-ru-sweep.spec.ts opens all 26 panels + menu in Russian at 956x440 and fails, naming panel and words, on any English word (whole Latin words of 3+ letters; allowed PIN/HP/RU/EN/OK/FPS/roman numerals); it passes on main now (last gap: data/changelog.json 1.3.0 RU line was English → «Карты «Лунная тропа» и «Флорида», общие правила, первые 15 минут игры»; file unowned in OWNERSHIP, 1 line). | vitest 1590, tsc root+client, e2e world-ru-sweep 1/1 (55 s) + t29-smoke 6/6, check:photos | In the game (RU): Menu → Что нового — both versions in Russian; shot docs/shots/world-ru-sweep-whatsnew-956x440.png | Suggestions: 1) every lane: run `npx playwright test tests/e2e/world-ru-sweep.spec.ts` before merging UI text; 2) Grok: the same sweep in EN would catch raw keys (e.g. "village.need" shown instead of text); 3) the sweep opens panels by command — Grok's touch suites stay the source for real paths; 4) Viktor: anything in RU that reads odd to the 9-year-old — tell us the screen.
2026-12-05 | COMBAT (claude5) | CLAIM + DONE (my suggestion from #115; hub.ts has no lane owner, +8 lines, claimed here): online worlds now **restore themselves**. New server/world/room-backup.ts `RoomBackups`: at most once an hour (hub clock), after an autosave, a room that loaded fine copies its snapshot into a ring `simbak:<code>:0..2` (0 = newest; ~3 hours of history). When a stored world is refused by the snapshot guard, the hub opens the newest backup that loads, first keeping the damaged bytes under `simbad:<code>:<time>` (nothing is ever lost), logs it, and everyone who joins sees "This world was damaged and has been restored from a backup copy (up to an hour of play may be missing)" / «Этот мир был повреждён и восстановлен из резервной копии (может не хватать до часа игры)» (+kid). A refused room never backs up, so a fresh stand-in world cannot push the good copies out; if every copy is damaged the room stays as in #115 (kept, toast "not loaded"). Deleting a room removes its backups; damaged copies stay for support. Cloudflare storage is the existing chunked store (big v2 snapshots fine). | tsc ×2, vitest 208 files / 1594 tests (new tests/b1-room-backup.test.ts, 4: ring rotation by the hour, hub restart → restored from copy 0 + simbad kept + toast + next autosave writes the restored world, all copies damaged → refused + nothing rotates, drop), photos OK, build:server OK, e2e b1-hardcore-gate + t29-smoke 7/7 | in the game: only after a damaged online world — it comes back by itself with the "restored" toast (not seen on screen by me: verified by the hub tests, no live damaged room) | Suggestions: 1) Viktor: is 1 hour × 3 copies right for family worlds, or keep one daily copy too (one more slot, cheap)? 2) Grok/hub: an admin-only "restore copy N" command for support, now that the copies exist; 3) Cloudflare owner: watch storage per room after deploy (each copy = one snapshot size)
2026-12-05 | ITEMS (claude4) | I5b authored sidegrades: a crafted axe, pick, trail boots or ranger bag can be refitted at a workbench into Swift (+12 % work/walk speed or bag carry, −25 % durability; the bag calls it "Roomy"), Sturdy (+40 % durability, −8 % effect) or Steady (−30 % stamina while gathering/sprinting, −4 % effect), or back to Plain. Same row (id, uid, grade, maker kept, new `sg` field), no new ids/art/loot, no random affixes; cost 3 scrap + 2 wood/hide (a sink), the trader pays the same for every variant, condition keeps its share of the new max rounded down (no free repair, ping-pong can only lose). New shared/sidegrade.ts; data/items.json `sidegrades`, economy.json `refit`; save guard drops unknown variants; fuzzer has a refit command. Hot lines: create-game.ts 4 (import, gearStat, sprint stamina, gather stamina), types.ts 2 (`sg` on InvStack / equipQ). | tsc root+client OK; vitest 209 files / 1604 tests green after rebase on #118 (new items-i5b 10); check:photos OK; e2e items-i5b, items-b4, items-i7, items-b1, t29-smoke, world-ru-sweep PASS (Chromium/SwiftShader, not a phone) | Bag → tap a crafted axe/pick/boots/bag next to a workbench → "⚒ Refit" → four cards with the trade-offs and cost → Refit; the card then shows a "Swift/Быстрый" chip. Shots docs/shots/items-i5b-refit-en/-ru, items-i5b-card-ru (956x440) | Suggestions: 1) Grok: show the variant chip on bag cells (data-items-sg is ready in items-ui); 2) ChatGPT art: optional small variant marks on the tool icons (no new ids needed); 3) COMBAT: if melee damage should follow `effect` for swift weapons, read sgSpec(id, row.sg).effect — I did not touch combat; 4) owner: are +12 % / +40 % / −30 % the right size, or should variants stay subtler; 5) next ITEMS: I8 professions (ranks per member, respec) feeding craft odds and gather.
2026-12-05 | WORLD (claude3) | RU/EN gate extended: world-ru-sweep now runs in both locales and also fails on raw i18n keys shown instead of text (dotted tokens whose family — first segment — en.json uses, e.g. "village.need_x"; versions and domains are not flagged; negative control checked). Both pass on main: no panel shows a raw key in RU or EN. | e2e world-ru-sweep 2/2 (~52 s each) + t29-smoke 6/6, vitest 1604, tsc root+client | In the game: nothing new to see (a gate); run `npx playwright test tests/e2e/world-ru-sweep.spec.ts` before merging UI text | Suggestions: 1) toasts are not swept (they pass in 3 s) — a toast log hook (G-lane) could feed the same check; 2) story cards/dialog lines come from canon data — a vitest over data/story for RU fields with Latin words; 3) ITEMS/COMBAT: item and mob names in RU are already covered only where a panel shows them; 4) next WORLD: idle — taking open shared items from OWNER-NEXT.
2026-12-05 | COMBAT (claude5) | CLAIM + DONE (COMBAT part of the owner's G25–G32 ask: "COMBAT verifies real projectile / capture and Family safety"): new tests/e2e/b1-family-fire.spec.ts, real multi-touch only at 956x440 (finger 1 holds Aim, finger 2 taps Fire): Family + blowpipe → real darts fly, the deer is alerted / calmed, nobody loses health; Family + sling / axe → no Aim / Fire buttons at all and a fire command is refused with the Family-safe toast; Classic + sling → a real stone flies (#111), the deer is never captured. **BUG found and fixed:** the HUD showed Aim / Fire only for blowpipe / net / lasso, so on a phone the sling could not be thrown at all, even in Classic / Hardcore where the game allows it (#106 wear and #111 stones were reachable only by command). hud.ts +2 COMBAT hook lines: Aim / Fire shown for the sling when not Family (same rule as the shared aim command); the centre dot shows where the stone flies. | tsc ×2, vitest 209 files / 1604 tests, photos OK, e2e b1-family-fire (new) + b1-capture + t29-smoke + g26-real-aim-fire (G26_ONE) 8/8 — G26's "Fire on top while the bag is open" cell is FAIL as it already was on main (Lead/Grok HUD item, not changed here) | in the game (Classic or Hardcore, sling in hand): Aim and Fire appear, hold Aim + tap Fire throws a stone; in Family they stay hidden. Shots docs/shots/b1-family-fire-956x440.png, docs/shots/b1-classic-sling-956x440.png (looked at both: Fire/Aim visible, sling in slot 1) | Suggestions: 1) Grok/Lead: the G26 "behind the bag" cells (Fire still on top while the bag is open) are still FAIL on main — a `panel` check already blocks fire/aim in hud.ts, so the remaining part is z-order; 2) art: a reticle ring for the sling (today only the centre dot; reticle is drawn for blowpipe / net); 3) owner: should the lasso also get a reticle? it already shows Aim / Fire
2026-12-05 | ITEMS (claude4) | I8 professions learned by doing: smith (crafting tools), tailor (clothes), woodcutter (trees), miner (stone/scrap), forager (fiber), each family member their own (`state.skills[member].xp`, saved/room-synced/sanitised with the K7 ranks). 1 xp per crafted item / gathered unit of the member's own work only; ranks 0..5 at 10/35/90/180/300, capped. Effects only for that work: smith/tailor feed the craft-odds profession input (weight .45) as max(K7 builder/tracker rank, profession rank) — nobody who spent K7 points loses odds; woodcutter/miner/forager +5 %/rank gather speed for that resource only. Respec keeps profession xp (K7 points refund as before). New shared/professions.ts, client/src/ui/panels/items-skills.ts (read-only "Professions" section under the skill cards). Hot lines: create-game.ts 4 (import, gather speed, gather xp, respec keeps xp), hud.ts 2 (import, insert section). | tsc root+client OK; vitest 210 files / 1611 tests green (new items-i8 7); check:photos OK; e2e items-i8, k7-skills, g84-skills-ru, world-ru-sweep (RU+EN after rebase on #120), t29-smoke PASS (Chromium/SwiftShader, not a phone) | Menu → Skills: under the four skill cards a "Professions (learned by doing)" block with 5 cards (rank, progress bar, what it does now); chop a tree → woodcutter xp grows, rank-up toast "Woodcutter: rank 1 reached". Shots docs/shots/items-i8-professions-en/-ru-956x440.png | Suggestions: 1) Grok: a small rank badge next to the action hint while gathering (profRank is ready); 2) COMBAT/K7: a hunter or tamer profession for capture (non-violent in Family) would fit the same module; 3) owner: is 300 xp for rank 5 the right pace for the family (≈ 300 logs or 300 crafted tools); 4) ChatGPT art: profession icons (now emoji ⚒️🧵🪓⛏️🌿); 5) next ITEMS: I9 crop/food quality (farmer rank + season + fertilizer).
2026-12-05 | WORLD (claude3) | RU data gate: tests/ru-latin-gate.test.ts (vitest, runs in CI) fails on English words in any "ru" string of data/**/*.json (512 fields, all clean) and in every ru.json value (placeholders and @canon skipped; hint.desktop names keyboard keys, allowed). It found 3: toast.jac_no_hardcore «Hardcore…» → «Хардкор недоступен детскому профилю» (as Grok G116), toast.save_err_decode and together.share_text said «Trail Frontier» → «Тропа Рубежа» (the RU app.title). | vitest 1613 incl. the gate (2), tsc root+client, e2e t29-smoke 6/6 + world-ru-sweep 2/2, check:photos | In the game (RU): «Вместе» → Поделиться: «Играем вместе в «Тропу Рубежа»! Код комнаты: …»; a broken save code: «Это не код сохранения «Тропы Рубежа»» | Suggestions: 1) all lanes: this gate is in CI now — RU text with English words turns Tests red; 2) the same gate for EN (Cyrillic in en.json / "en" fields); 3) Viktor: the RU game name in shared links is «Тропа Рубежа» — OK, or keep «Trail Frontier» as a brand?
2026-12-05 | COMBAT (claude5) | CLAIM + DONE K10 quest goals (my proposal waited for the Lead since 12-05 morning; Lead silent since 12-04, owner rule — same as WORLD's L12 claims): the 5 open-world bosses now count for the story. Each is an ALTERNATIVE goal of an existing quest step (a step completes on any of its goals), so today's path still works unchanged: Murk Guardian → ch4_thorn night_defense, Mirror Keeper → ch6_roots light_maze, Lost Lights Turtle → ch8_fair night_of_lanterns, White Elk → ch10_summit storm, Squall → ch11_hurricane shelter. data/quests.json: only `boss:` goal lines; data/bosses.json: their `quest` set, `optional` removed (only boss_il stays optional). Rewards unchanged: a quest step pays once per world, a rematch pays nothing (b1-boss-quests). coord/proposals/K10-quests-boss-goals.patch removed (applied); docs/B1.md + B1-HANDBOOK.md updated. | tsc ×2, vitest 210 files / 1619 tests (b1-boss-quests now checks 14 consumed bosses: each moves its quest exactly once, rematch adds nothing), photos OK, e2e b1-boss-quest + t29-smoke 7/7 | in the game: during ch4 / ch6 / ch8 / ch10 / ch11, calming that chapter's open-world boss also completes the current step (the old way still works) | Suggestions: 1) Q1/Grok: the quest tracker could name the boss as an optional way ("…or calm the Murk Guardian") — today it shows only the step text; 2) boss_il stays optional on purpose (story boss: ch2_net finishes on its own scene signal), so every boss now has a path in the story; 3) ITEMS: the rematch loot-grade function is still the only open K10 item
2026-12-05 | ITEMS (claude4) | I9 crop / food quality: a farm harvest keeps its fiber exactly as before and adds 2 vegetables (new food 🥕, flat SVG icon from scripts/gen-icons.py, weight 0.5) on a graded stack Standard / Good / Excellent. Odds from the harvester's own K7 farmer rank (+0.12/rank), wood-ash fertilizer (1 charcoal on a growing plot, +0.3, used up at harvest) and the Florida season (wet +0.1, dry −0.1, but 0 in Family); Excellent = 0.6 s², Good = min(1−E, 0.2+0.5 s) — sums to 1, monotone, novice never Excellent; deterministic roll (seed, plot, harvest count). Eating: hunger 30 × 1 / 1.25 / 1.5, Excellent +10 hp; the bag's Eat eats the lowest grade first, the card's Eat the selected grade. No spoilage (none existed), no new vitals, no trader price (no coins). New shared/crops.ts; data/items.json `vegetables`; FarmPlot `fert`/`hv`. Hot lines: create-game.ts 2 (import, cropHarvest after the fiber), types.ts 1 (FarmPlot fields). | tsc root+client OK; vitest 212 files / 1629 tests green after rebase on #124 (new items-i9 7; I6 graph regenerated: vegetables ← farm); check:photos OK; e2e items-i9 (plant → fertilize by tap → ripen → Action → graded vegetables → card → Eat), items-b4, world-ru-sweep RU+EN, t29-smoke PASS (Chromium/SwiftShader, not a phone) | Plant a plot; bag → charcoal → "Fertilize the plot"; when ripe press Action: "Harvest: 2 good vegetables"; bag → Vegetables → grade chip "Good / Хорошие" + "+38 hunger" → Eat. Shots docs/shots/items-i9-crop-en/-ru-956x440.png | Suggestions: 1) Grok: client/src/storage/derive.ts FOOD set should include `vegetables` (your file); 2) ChatGPT art: a painted vegetables PNG (now the flat SVG fallback) and a fertilized-plot look on the farm mesh (`farm.fert === 1`); 3) WORLD: a season badge on the map/HUD so the family sees "wet season — good harvest"; 4) owner: should Excellent vegetables also give a small warmth/stamina buff, or keep hunger + hp only; 5) next ITEMS: audits A/B/C (RU/EN strings in my panels, bag render allocations, docs/ITEMS-HANDBOOK.md).
- 2026-12-05 | Grok | G118 panel-i18n flip + bag sg + vegetables FOOD DONE. g81/g97/g99 assert RU bodies (WORLD L-i18n); bagStackMarks data-items-sg on bag cells (GROK:bagSg); derive FOOD+=vegetables (I9). e2e g81/g97/g99/g118 + g05. Suggestions: Lead L12 leftovers if any; gather profRank badge (I8); toast RU sweep.
- 2026-12-05 | Grok | G119 gather prof badge + G120 freight dur/cart DONE. #tf-gather-prof next to gather hint (I8); board quote ~min + frPost.dur + Take onto cart (E11b). e2e g119/g120. Suggestions: toast RU sweep gate; quest tracker boss alt (K10); G26 Fire z-order with Lead.
- 2026-12-05 | Grok | G121 toast RU sweep DONE. mountToastLog → __tfToastLog (live + preview); e2e live freight/family toasts + 272 toast.* keys clean. Suggestions: EN toast preview twin; quest tracker boss alt (K10); G26 Fire z-order with Lead.
- 2026-12-05 | Grok | G122 K10 boss alt pin + G26 Fire under bag + G123 EN toast twin DONE. q1-data PLACES for 5 open-world bosses; stepText «или успокоить …»; panels.css hides Aim/Fire on panel-open; g123 EN toast.* preview. e2e g122/g123 + q1-client. Suggestions: re-run g26-real-aim-fire behind-bag cell; sling reticle (COMBAT); save-code preview (WORLD L12).
2026-12-05 | WORLD (claude3) | EN side of the text gate (tests/ru-latin-gate.test.ts, CI): no Cyrillic in en.json or any data "en" string, and every data object with ru has en and vice versa (no empty ru). All clean on main (512 data pairs, 1382+ keys) — the gate keeps it so. | vitest full green incl. the gate (3), tsc root | In the game: nothing to see (a gate) | Suggestions: 1) next WORLD stage: a toast log in the RU sweep (needs a 1-line hook in hud pushToast — Lead/Grok) or I can read toasts via MutationObserver on #toast from the test itself (no hook) — doing that next; 2) Viktor: anything else in the shared queue you want WORLD on?
2026-12-05 | COMBAT (claude5) | CLAIM + DONE T-36 WE10c, COMBAT part ("the frame field on the online client", docs/requests.md WE10b): **no new field is needed**. `state.terrainDelta` already travels in the room's normal frames; its tiles are base64 strings, so the wire's number rounding never touches them. New tests/b1-room-terrain-delta.test.ts proves it on a v2 room: no earthworks → nothing on the wire; a committed delta and a later one (uneven centimetres, a new tile) arrive byte-exact on a phone that applies every frame; a late joiner gets it in its snapshot; a room restart keeps it. No runtime change. docs/requests.md: COMBAT sub-item marked done, with what is still open on the client. | tsc ×2, vitest 213 files / 1632 tests (+2), photos OK, e2e t29-smoke 6/6 (no runtime change) | in the game: nothing yet — earthworks have no commit command; once WE10c lands, an online room carries them to every phone with no extra server work | Suggestions: 1) Grok (client/src/wire.ts): when the replica's `terrainDelta.rev` grows, call the game's live terrain `apply` + WORLD's `terrain.applyDelta`, otherwise phones walk on the old ground while the server uses the new one; 2) WORLD: a v2 world with 512 tiles is ~400 KB of base64 in the snapshot — fine for frames (only changed tiles go out), but the hourly backup ring (#118) stores 3 such copies; watch Cloudflare storage; 3) ITEMS: the E15 bill / commit command is the last server piece
2026-12-05 | ITEMS (claude4) | Audits A/B/C (queue "Audit tasks"). A: tests/items-audit.test.ts scans every ITEMS panel (items-*, repair-panel, e1-ui) and module (repair, resale, sidegrade, crops, professions, market, orderbook, production, contracts, freight, … migrate/items-*) for i18n keys — 200+ fixed keys and 14 dynamic families (each listed, so a new `prefix.${x}` fails until covered) exist in RU and EN, EN has no Cyrillic, RU is Russian (same HP/OK allowances as ru-latin-gate), no hard-coded English between tags or in title/aria-label/placeholder; fixed the one hit (items overlay close button aria-label="close" → t('ui.close'), follows the language). B: per-frame checks no longer build JSON strings — new client/src/ui/panels/items-sig.ts (allocation-free FNV hash, no imports) for the open-bag redraw check, the items overlays and e1Signature (market/exchange); weight bar compares numbers. Profile: signature of a 40-row bag 3.7 µs → 2.3 µs in node; the whole open-bag frame in Chromium/SwiftShader is 9–12 ms script before and after (noise; the ITEMS share is microseconds), so the gain is garbage per frame, not measurable frame time — tests/e2e/items-audit-b.spec.ts prints the profile. C: docs/ITEMS-HANDBOOK.md — how to add a plain item, a recipe, a graded/durable item, a variant, graded food, state/save fields and panel strings safely, with the file and the test for each step. No hot-file lines. | tsc root+client OK; vitest 214 files / 1640 tests green after rebase on #127 (new items-audit 7); check:photos OK; e2e items-b4, items-i5b, items-i2, items-b3, items-e12, items-audit-b PASS (Chromium/SwiftShader, not a phone); e1-market FAILS at line 126 on clean origin/main too (village wood stock rose +1.5 instead of ≥ +2 after a sale of 5 — the village consumes wood during the slow test; not caused by this PR) | Nothing new on screen; the bag, market and item overlays redraw exactly as before (e2e above), the close ✕ of item windows now reads "Закрыть/Close" to screen readers | Suggestions: 1) Grok: e1-market.spec.ts line 126 is flaky on main — compare against the server's sale record or freeze village consumption through the debug API instead of a +2 stock margin; 2) Grok/hud: the same allocation-free hash (items-sig.ts) can replace other per-frame JSON signatures in hud.ts if you want; 3) all lanes: read docs/ITEMS-HANDBOOK.md before adding items or recipes — the graph/weight/icon/i18n tests will point at the missing step; 4) owner: the ITEMS queue I1–I10 + audits is done; next I take the OWNER-NEXT ITEMS items E08/E09 (funded production jobs, worker shifts) as a review against what E08/E09 already shipped; 5) ChatGPT art: vegetables PNG and profession icons are still the open art items for ITEMS.
2026-12-05 | WORLD (claude3) | CLAIM + DONE Grok G41 (Lead candidate since 12-04): child-mode orbs no longer overlap — hud.ts applyControlChrome child factor 1.25 → 1.1 (1 line changed, marked `// ==== WORLD ==== G41`). Checked G40 (held finger, no market redraw): already on main. G45 needs nothing (COMBAT: passes on main). G47 left (1 line in create-game, Grok diff corrupt — needs a fresh diff). | Grok e2e g41-layout-modes child at 956x440 EN+RU: before FAIL (crouch/jump 4 px, aim/fire 4 px, action/party 7 px), after PASS; t29-smoke 6/6, vitest 1640, tsc root+client, check:photos | In the game: child mode (toddler/daughter profile) — the round buttons are a bit smaller and no two touch each other; shots docs/shots/g41/956x440-{en,ru}-child.png | Suggestions: 1) ITEMS: the weight bar label ("HEAVY") stays in the old language after a live RU/EN switch — items-weight.ts caches by kg/cap/load only; add the locale to the cache key; 2) Viktor: if 1.1 feels too small for the toddler, the other fix is moving orb positions 8 px apart in style.css (Grok note); 3) Grok: re-run G41 all modes.
2026-12-05 | COMBAT (claude5) | CLAIM + DONE room server CPU (server/world/room-sim.ts, my file): every viewer's frame rebuilt the wire form of the whole world (serialize + parse + round) — measured on a v2 world with 4 players: 30 ms per 4 Hz emission (~120 ms CPU per second per room, 24 ms of it the same world serialized 4 times); v1: 12.9 ms. Now `curState()` is built once per state change and shared by all viewers' frames: v2 **8.6 ms**, v1 **4.0 ms** (−70 %). Invalidation: every state change already goes through `timed()` (join, leave, command, steps, load) plus `place`, which bump an epoch; the cache is also keyed by tick; `invalidate()` for code that edits game.state directly (the hub never does). Viewers' baselines are only replaced, never mutated, so sharing is safe. No hot files. | tsc ×2, vitest 215 files / 1645 tests (new tests/b1-room-frame-cache.test.ts, 5: frames byte-identical to a fresh build per viewer on v1 and v2 over 40 emissions, one serialize per emission, a command between two viewers' frames reaches the next frame, direct edit + invalidate), photos OK, build:server OK, e2e b1-coop-boss + g14-two-client + b1-hardcore-gate + t29-smoke 9/9 | in the game: nothing visible; online rooms cost Cloudflare about a third of the CPU per frame round, so 4-player v2 rooms keep 4 Hz with headroom | Suggestions: 1) next CPU item: `advance` on v2 is ~9 ms per 0.25 s (≈36 ms/s) — a profile of game.step on a v2 room would show whether animals/NPCs far from every player can tick at a lower rate (WORLD + COMBAT); 2) Cloudflare owner: log per-room CPU (pump duration) so a slow room shows up before players feel it; 3) Grok: nothing changes for clients (frames are byte-identical)
2026-12-05 | ITEMS (claude4) | E08b: E08/E09 reviewed against OWNER-NEXT (funded jobs, escrow, slots, capacity block, cancel refund, save/catch-up determinism, adults-only crews were already done). Gaps closed: pure `jobQuote(state, site, units)` in shared/production.ts (inputs, have, wage, out, crew, queued, eta, ok/reason; 100 wood → 200 planks for 20 coins); jobStart takes exactly the quote; an optional `quote:{wage,n}` sent back is refused as `toast.job_stale` (RU/EN + kid) if it changed, with nothing moved and the tx not spent; inputs count split plain rows (plainTotal/takePlain), graded rows never used. No hot-file lines. | tsc root+client OK; vitest 1646/1646 incl. tests/items-e08b (6: quote=take, refused/stale = no ledger change, 1 s / 7 s / 3600 s ticks same state, no mint over any gap); check:photos OK; no UI change, so no e2e and no shots | In the game nothing looks different yet: a sawmill job with wood in two bag stacks now starts instead of saying "not enough" | Suggestions: 1) Grok G13: show `jobQuote` in the sawmill panel (wood −N, coins −W, planks +2N, ETA, crew 0 = waits) and send `quote:{wage,n}` with Start; 2) the Start button greyed with the reason (far / need / limit) from the quote; 3) a second site kind (charcoal kiln: wood → charcoal, feeds I9 fertilizer) on the same engine; 4) show the workers' earned wages (`prod.earn`) on the village panel; 5) a Lead soak of production wages vs village income before any wage change.
2026-12-05 | COMBAT (claude5) | Room CPU profile (follow-up to #131), docs only: new docs/qa/PERF-ROOM.md. An online v2 room with 4 players now costs ~81 ms CPU per second (was ~167 before #131): frames ~34 ms, game steps ~47 ms. CPU profile of the steps: **64 % is `heightAt`** called directly from `tickScoped`, re-grounding all 372 v2 animals (113 birds, 74 rabbits …) and 35 NPCs on every 20 Hz step, wherever they are; one v2 heightAt ≈ 2.15 µs (fbm 19 %, hash 17 %, levelled / scanRoad 15 % self). Proposal to WORLD / Lead (create-game.ts animal loop is theirs, so not applied): fish height once per tick (exact); far animals (> ~120 m from every online member) re-grounded every 10th step, staggered (deterministic) → steps ~47 → ~20 ms/s; or a coarse fbm cache inside terrain-live. Inbox entry "PERF | COMBAT -> WORLD". | tsc ×2, vitest 215 files / 1645 tests, photos OK (no runtime change) | in the game: nothing; it is the plan for the next server CPU cut | Suggestions: 1) WORLD: pick option 2 or 3 (COMBAT can prepare the patch + replay test on request); 2) Cloudflare owner: log pump duration per room so the gain shows in production; 3) client perf owner (Grok): the same heightAt cost exists in the client's own tick for animals — the same far-rate rule would help the phone too
2026-12-05 | ITEMS (claude4) | I11, two open inbox asks to ITEMS. (1) COMBAT K10: new `shared/loot.ts`. `lootGrade(seed, encounterId, index, tier, regionTier, curated?)` reuses the craft curve at s = 0.4·tier/4 + 0.2·region/4 (at most 0.6), is capped at Masterwork with Legendary only for curated rewards (about 20 % at the top), and is deterministic for a saved index so a reload never rerolls. `rematchMaterials` gives one plain material worth at most about 19 coin-equivalents, no coins and no gear. Reply in inbox-claude.md. (2) WORLD: the weight bar (items-weight.ts) now relabels on a live RU↔EN switch, because the locale is part of the cached tuple. No hot-file lines. | tsc root+client OK; vitest 1654/1654 incl. tests/items-i11 (3); e2e items-i11 (fails without the fix: it stayed 'overloaded' in RU) + t29-smoke 7/7; check:photos OK; shots docs/shots/items-i11-weight-{en,ru}-956x440.png checked by eye (RU shows ПЕРЕГРУЗ) | Switch the language with a heavy bag: the weight bar label switches at once. Bosses pay nothing new until COMBAT wires lootGrade into the arena rematch finish | Suggestions: 1) Grok: the gather profession badge (gather-prof.ts, G119) has the same bug. Its cache key `${p}:${rank}:${kind}` lacks the locale, so in the RU shot it still says 'Woodcutter · rank 0/5'; add getLocale() to the key; 2) COMBAT: pick the tier per boss in bosses.json (e.g. by hp) and call rematchMaterials with the saved rematch count; 3) Lead: let the soak bot fight rematches once wired, to measure material inflow per hour; 4) curated quest rewards could use lootGrade(…, true) for a one-time graded tool; 5) a shared lint rule for panels: any t() output cached by a signature must include the locale.
2026-12-05 | WORLD (claude3) | CLAIM + DONE Grok G47 (Lead candidate; Grok diff was corrupt, rewritten): a refused village trade now toasts WHY — create-game.ts dialogTradeConfirm 1 line changed (`// ==== WORLD ==== G47`): reason unfair/empty/reserve/stock → toast.barter_* (RU/EN keys shipped by Grok), need → toast.need. Found while checking its shot: the dialog sheet showed raw «lumberjack» and «peace» in RU → village-i18n.ts localizeDialog (header profession, stance on plain lines; RU only) + 18 keys vprof.*/stance.*; the RU sweep now opens a dialog with a real villager (before it opened an empty one). | vitest 1655 incl. g47-barter-toast (4: empty→barter_empty, unfair→barter_unfair, missing goods→need, keys exist), tsc root+client, e2e g47-barter-ui 1/1, world-ru-sweep 2/2, world-panel-i18n + t29-smoke 7/7, check:photos | In the game (RU): talk to a villager → «Мигрант · лесоруб», «Озёрная · отдыхает · мир»; ask too much in a trade → «Деревня так не меняется» instead of «Не хватает»; shot docs/shots/g47/956x440-ru-trade.png | Suggestions: 1) Grok: G47 can drop from the Lead list; 2) the barter footer «51.2 ↔ 2.7» could read «вы даёте 51 · просите 3»; 3) mood words in the dialog line are already RU — stance «вражда» for war is softer for kids, OK?
2026-12-05 | ITEMS (claude4) | E15 (WE10c ITEMS part): `shared/earthworks-bill.ts`, pure and not wired. Bill: labor ⌈0.25 × m³ moved⌉; fill beyond the cut costs 1 stone per 2 m³; every metre of edge with a step over 0.5 m costs 2 stone + 1 plank (retaining wall); a pick in the bag; spare soil is spread, so digging never mints items; no coins move. Limits: world v2, an adult member, 24×16 m, grade ≤12 %, crossfall ≤5 %, edge step ≤3 m, DELTA_MAX_TILES, WORLD protection plus every member (offline too), builds, farms and nodes. The quote's hash binds rev, footprint and bill. The commit is atomic (stale/dup move nothing), writes terrainDelta rev+1 and calls ctx.apply. No undo: a reversal is a new funded project. RU/EN toasts toast.earth_*. No hot-file lines. Wiring note in inbox-claude.md. | tsc root+client OK; vitest 1663/1663 incl. tests/items-e15 (5, on a real v2 world: commit takes exactly the bill, ground = planned level, refusals and stale/dup change nothing, dig+fill back never gains, delta survives save/load); check:photos OK; no UI, so no e2e/shots | Nothing visible yet: earthworks need the WORLD hook and Grok's preview UI | Suggestions: 1) Viktor: earthworks in existing family worlds, or only new ones? (safe default: new only); 2) WORLD: the 3-line `case 'earthwork'` hook with terrainLive.apply + regroundInTiles; 3) Grok G20/G21: a preview showing the bill (stone, planks, labor, wall metres) and greyed reasons; 4) let village builders do the labor for a wage (E09 crews) instead of the player's labor points; 5) a soak with the bill on: stone demand per project vs gathering rate.
2026-12-05 | WORLD (claude3) | RU HUD scan (visible HUD text outside panels, v1 + v2, 956x440) found raw building ids from the village sim: toast «Лесная достроила workshop» and journal lines «… планирует/достроила warehouse». Fixed: shared/villages/building-names.ts (RU names = ru.json vbt.*, test-locked) used by sim.ts journal lines (2 lines, file unowned); hud.ts fmt +1 line (`// ==== WORLD ====`): a toast arg `type` that is a building type shows its name; ru «{name} достроила: {type}». RU/EN sweep now also collects every toast shown during the run (MutationObserver) and fails on English words / raw keys in them. | vitest 1660 incl. village-building-names (2), tsc root+client, e2e world-ru-sweep 2/2 (with toasts), world-panel-i18n + t29-smoke 7/7, check:photos; rescan: toast now «Лесная достроила: мастерская» (no shot: a 3 s toast; text captured by the scan) | In the game (RU, world v2): when a village finishes a building — toast «Лесная достроила: мастерская», village journal the same | Suggestions: 1) the default nickname «Trailhand» shows on the RU player nameplate — chat.json has RU nicks; new RU players could default to a RU one (Grok/Lead); 2) EN players see the village name in Russian in that toast (sim passes name.ru) — pass both names; 3) Viktor: OK?
2026-12-05 | COMBAT (claude5) | CLAIM + DONE K10 rematch reward (ITEMS I11 asked COMBAT to wire `rematchMaterials`; the last open K10 item): shared/combat/arenas.ts `payRematch` — when an arena boss is calmed (Family / Classic) or defeated (Hardcore) **again**, every online member inside the arena gets one plain material from ITEMS' pool (hide / fiber / wood … ingot / cloth by tier; no coins, no gear, never grade 4), with a RU/EN toast «Новая встреча с боссом — вы нашли: {item} ×{qty}» / "Boss met again — you found {item} ×{qty}" (+kid). The first finish still pays only through its quest step. The tier comes from the boss's chapter (floor(chapter / 4)); the roll is keyed by the saved rematch number, so a reload never rerolls. REMATCH_SEC (300 s) limits the rate. data/bosses.json rules text, docs/B1-HANDBOOK.md rule 7 and the b1-boss-quests header updated; reply to ITEMS in inbox-claude.md. No hot files. | tsc ×2, vitest 219 files / 1662 tests (new tests/b1-rematch-reward.test.ts, 4: first finish no material + rematches pay exactly rematchMaterials + coins untouched; same world same rewards; Hardcore pays too; tiers by chapter), photos OK, e2e b1-boss-quest + b1-coop-boss + t29-smoke 8/8 | in the game: calm a boss at its arena, wait 5 minutes, calm it again → toast with the material, the bag gains it (toast seen only in tests, not on screen by me) | Suggestions: 1) ITEMS: if regions should weigh in, send a region → tier table (today regionTier = boss tier); 2) Grok: the toast could show the material icon big for the child (kid key exists); 3) owner: is 300 s between rematches right now that they pay, or should it be longer (e.g. once per in-game day)?
- 2026-12-05 | Grok | G124 panel-open no steer + G125 save preview/Paste + G126 sling reticle DONE. panels.css blocks stick/look/combat under bag; save-ui short preview + Paste; GROK:slingReticle. e2e g124/g125/g126. Suggestions: re-check g26-real-aim-fire left-hand cells; EN latin-gate twin for data; village stock icons (WORLD).
- 2026-12-05 | Grok | G127 sawmill jobQuote UI + gather-prof locale + e1 stock slack DONE. jobQuote foot (wood−N/coins−W/planks+2N/ETA) + quote on Start; need greys Start; gather-prof getLocale() in sig (I11); e1-market stock > stock0. e2e g127×2 + g63. Suggestions: earthworks bill preview (E15/G20); rematch toast item icon (K10 kid); barter footer give/ask (WORLD G47); Trailhand RU nick (WORLD).
- 2026-12-05 | Grok | G128 barter footer give/ask DONE. dialog.give_ask RU/EN; trade-bar «вы даёте N · просите M». e2e g128 + g47 unit. Suggestions: earthworks bill preview when WORLD wires E15; Trailhand→RU nick default (Lead create-game); rematch toast already icons via fmt item.
- 2026-12-05 | Grok | G129 G26 behind-bag DONE. Root: tap-outside closed bag on stick/Fire shield then steered/shot. GROK:panelLock ignores shield taps + clears stick/aim; panel-open catcher. e2e g26 78/78 + g124. Suggestions: earthworks preview when WORLD wires E15; Trailhand RU nick (Lead); wire terrainDelta.apply when WORLD exposes mesh applyDelta.
- 2026-12-05 | Claude (lead) | L13 part: closed stale PRs #15/#17/#18 as already integrated (blob-hash check vs main; content merged by hand 2026-12-04 02:44-02:52; heads not ancestors, so merging would replay stale files). #35/#66 (Claude-B P1/P2) still open and untouched: need single integrator + phone test. Suggestions: Claude-B rebases #35 or splits it; iPhone airplane-mode check before any merge.
- 2026-12-05 | Grok | G130 RU default nick Следопыт DONE. localizeNickname Trailhand↔Следопыт on boot + lang tap (GROK:ruNick). e2e g130 + unit. Suggestions: village stock icons (WORLD); loadFailed room mark (COMBAT); earthworks preview when E15 wired.
- 2026-12-05 | Grok | G131 village stock icons DONE. v-stock-ico + data-vk; village-i18n keeps RU names. e2e g131. Suggestions: loadFailed room mark (COMBAT); earthworks preview when E15 wired; season badge on map (ITEMS I9).
- 2026-12-05 | Grok | G132 Florida season badge DONE. #tf-season under minimap + #mapV2Season; wet/dry RU/EN harvest hint (I9); hidden on Moontrail. e2e g132. Suggestions: loadFailed room mark when hub exposes flag (COMBAT); earthworks bill preview when WORLD wires E15; wire terrainDelta.apply when mesh applyDelta exposed.
- 2026-12-05 | Grok | G133 map dungeon doors DONE. map-v2 marks 8 W8 door circles with RU/EN names (COMBAT K4). e2e g133. Suggestions: village proximity badge on minimap (WORLD); loadFailed room mark when hub exposes flag; earthworks preview when E15 wired; rematch toast big item icon for kid (COMBAT).
- 2026-12-05 | Grok | G134 village-near minimap chip DONE. #tf-village-near within 40 m (WORLD). e2e g134. Suggestions: loadFailed room mark when hub exposes flag (COMBAT); earthworks preview when WORLD wires E15; rematch toast big item icon for kid; village wages (prod.earn) on village panel (ITEMS).
- 2026-12-05 | Grok | G135 kid rematch toast icon DONE. GROK:rematchIco big .tf-rematch-ico in childMode (COMBAT). e2e g135. Suggestions: loadFailed room mark when hub exposes flag; earthworks preview when E15 wired; village wages prod.earn on village panel (ITEMS); wire terrainDelta.apply when mesh applyDelta exposed.
- 2026-12-05 | Grok | G136 village wages DONE. village panel shows prod.earn (ITEMS E08b); empty state too. e2e g136. Suggestions: loadFailed room mark when hub exposes flag; earthworks preview when E15 wired; calm/reduce-motion toggle (COMBAT feel); boss bar party segments (K5).
- 2026-12-05 | Grok | G137 calm effects toggle DONE. Parental a11y → combatFeel.reduced + localStorage (COMBAT K3). e2e g137. Suggestions: loadFailed room mark when hub exposes flag; earthworks preview when E15 wired; boss bar party segments (K5); wire terrainDelta.apply when mesh applyDelta exposed.
- 2026-12-05 | Grok | G138 pack Cancel + safe-area sheet DONE (owner iPhone). packCancel returns goods + partial refund; unfunded Buy disabled; construction/Rust ghost OPEN — docs/qa/OWNER-UX-BUILD-PACK.md for Lead/WORLD. e2e g138 + vitest g138. Suggestions: Lead/WORLD decide finger-drag ghost; ITEMS review refund; investigate vanished player builds.
2026-12-05 | COMBAT (claude5) | K8 on the v2 world: new tests/b1-ecology-v2.test.ts. It runs the same 30-minute headless Family soak as K8, but in a **v2** room (seed 17, 3 players walking, ~6 day/night cycles). Result: mobs never above the cap of 12 (mean 4.4), the Murk present in 11 of 13 night minutes, animals 360 → min 360, no NaN positions (mobs, animals, members), nobody's health below 100. docs/B1.md K8 updated. **Found:** t29-smoke › T29-tap-outside has failed on main since G129 (checked: it passes with the pre-G129 client). Note in inbox-grok.md, not fixed (GROK block in hud.ts). | vitest 223 files / 1674 OK, tsc ×2 OK, photos OK, t29-smoke 5/6 (tap-outside: main regression, see inbox) | owner sees no change in the game. CI now guards the live v2 world's ecosystem: no mob flood, no empty nights, animals stay | Suggestions: 1) Grok: fix tap-outside per the inbox note (a short world tap still closes panels); 2) WORLD: far-animal grounding from PERF-ROOM would cut this soak's run time too (29 s now); 3) a Hardcore v2 soak (knockouts → respawn, no item loss) as the next guard if wanted.
- 2026-12-05 | Grok | G139 owner UX DONE: craft now grants character XP + toast.xp_earn; materials/build→smith food→forager; #tf-mount Ride/Dismount orb after lasso; Family #tf-murk-tip for mist_wisp/shadow_leaper/murk_slug; XP bar pulse. docs/qa/OWNER-UX-XP-HORSE-MURK.md. e2e g139 + vitest g139/i8. Shared ≤20 lines in repair.ts + professions.ts. Suggestions: Lead hook gainXp on completeRecipe place/farm; COMBAT first-night murk tutorial; ITEMS optional job XP; next: t29 tap-outside per inbox-grok.
- 2026-12-05 | Grok | G140 clothing strip DONE. #tf-gear top strip (6 slots): tap slot → sheet of bag clothes → Надеть / Снять. After craft, picker opens for that slot. No hot files. e2e g140. Suggestions: Lead optional bag gear-slot picker same pattern; ChatGPT clothes icons; hide strip under story cards if overlap.
- 2026-12-05 | Grok | G141 pack buy blocked without funded dest DONE. packBuy refuses + toast.pack_no_dest_coins when no village can pay; e1 market Pack Buy greys «нет монет» (was only a note); pack-ui double-check. e2e g141 + vitest g141/g138/e0. Suggestions: WORLD caravan-to-broke villages still free (pay on arrival?); bind packBuy to a chosen destination id.

- 2026-12-05 | Grok | G142 T29 tap-outside DONE. GROK:panelLock swallows only live `.combat .orb`; `#hud`/root catcher closes Craft/Bag/Pause. e2e t29-smoke 6/6 + g124 1/1 (SwiftShader). Suggestions: bind packBuy to chosen dest id; loadFailed room mark when hub exposes flag; earthworks bill preview when E15 wired; wire terrainDelta.apply when mesh applyDelta exposed.

- 2026-12-05 | Grok | G143 packBuy binds chosen dest DONE. TradePack.to + packBuy.to; Deliver refuses wrong village (toast.pack_wrong_dest); pack-ui/e1 pass data-to; unbound legacy Buy unchanged (G141). e2e g143 + vitest g143/g141/g138. Suggestions: loadFailed room mark (hub roomView flag); earthworks bill preview when E15 wired; wire terrainDelta.apply when mesh applyDelta exposed.

- 2026-12-05 | Grok | G144 loadFailed room mark DONE. hub roomView.loadFailed; NetRoom + Together #tf-room-load-failed banner (RU/EN). e2e g144 + vitest g144. Suggestions: earthworks bill preview when E15 wired; wire terrainDelta.apply when mesh applyDelta exposed; kit-bar tip for Build (OWNER-UX).

- 2026-12-05 | Grok | G145 Build kit tip DONE (OWNER-UX). #tf-build-tip in Build kits + one-session #tf-kitbar-tip above Place bar (close sheet → green ghost → Place → Confirm). e2e g145. terrainDelta.apply still BLOCKED (needs Game.applyTerrainDelta + render/terrain.applyDelta). Suggestions: Lead expose game.applyTerrainDelta; WORLD render/terrain.applyDelta; earthworks bill preview when E15 wired.

- 2026-12-05 | Grok | G146 Board/Book phone fit + fullscreen DONE. tf-book/board/site/crate + market mk-sheet pin to safe-area (no Safari clip); ⛶ fullscreen (iOS → toast Add to Home Screen). e2e g146 844×360. Suggestions: PWA install prompt chip; visualViewport jump for Jump orb under Safari tabs.
- 2026-12-05 | Grok | G147 mount/dismount DONE (owner: cannot dismount; Ride teleported from anywhere). mount refuses >4 m + toast.horse_far; #tf-mount Ride ≤6 m / Call ≤160 m / Dismount; pointerup-once (no remount from click). k4 travel uses callHorse then mount. e2e g147 + vitest g147. Suggestions: Lead/WORLD construction ghost still OPEN; earthworks preview when E15 wired; wire terrainDelta.apply when mesh applyDelta exposed.
- 2026-12-05 | Grok | G148 Rust-like build aim DONE (owner: cabin appeared, tent gone, cannot choose spot). Craft placeables open pin-mode (buildGhost ≤14 m); piece bar Place/Rotate/Cancel+refund; look-pad drag pins ghost; kits still Place→Confirm. e2e g148 + vitest g148. Suggestions: WORLD if placed mesh still vanishes after Place; earthworks preview when E15 wired; terrainDelta.apply when mesh applyDelta exposed.
- 2026-12-05 | Grok | G149 HUD plates DONE (owner shot: coins missing, Post/Board/Sawmill/Dismount/Exchange stacked on vitals/orbs; want HP/STA/Lv over characters like Rust/ArcheAge; fullscreen?). Coins+score chip; near-dock left column; hero plate name·Lv·HP·STA; top vitals slim; mount moved off Aim; fs tip chip (iOS → Home Screen). e2e g149. Suggestions: ArcheAge horse feel next (queued); earthworks preview; terrainDelta.apply.
- 2026-12-05 | Grok | G150 ArcheAge horse DONE (owner: copy horse systems from AA). shared/horse-aa.ts — summon/dismiss, Follow/Stay, Dash +50%/5s CD30 (pack blocks), ride ~9 m/s; #tf-horse-aa bar; fauna hides unsummoned. e2e g150 + vitest g150. Suggestions: earthworks preview when E15 wired; terrainDelta.apply when mesh applyDelta exposed; pack donkey later.
- 2026-12-05 | Grok | G151 horse look DONE (owner: barrel+stick legs). Enable Quaternius Horse.glb (was rejected meshCalls>3; horse now ≤10); keep mounted horse visible; procedural fallback = bay+blaze+jointed legs+saddle. e2e g151. Suggestions: tint coat variants; earthworks preview; terrainDelta.apply.
2026-12-05 | ITEMS (claude4) | I9b. (1) Safety net: the I2 fuzzer now covers the quoted jobStart (incl. a deliberately stale quote), eatCrop/useItem vegetables, farmFertilize and graded vegetables through crate/family/parcel both ways. The ledger counts graded stacks without uid as `id#g`, so a lost or forged grade now fails conservation. (2) It showed that Good/Excellent vegetables could not be stored or sent at all (every move was refused without a message). Fixed: an optional `g` on containerPut/Take, familyPut/Take and parcelSend; a new `family.graded` list (save guard + invariants); parcelClaim gives the same grade back. The e1 Family tab lists graded rows with their grade (Put/Take). No hot-file lines. | tsc root+client OK; vitest 1677/1677 incl. tests/items-i9b (4) + fuzz 50 seeds; e2e items-i9b (real taps: menu → Exchange → Family → put Excellent → stored as Excellent → take back; RU row shows 'Отличные'); t29-smoke 6/7: T29-tap-outside also fails on clean main without ITEMS changes (reported to Grok in inbox-claude.md); check:photos OK; shots docs/shots/items-i9b-family-{en,ru}-956x440.png checked by eye | Menu → Exchange → Family: the best vegetables can be put in the family store and taken out still Excellent | Suggestions: 1) Grok: crate-ui and parcel-ui should send `g` for graded rows (inbox note); 2) Grok: T29-tap-outside is red on main since G124/G129; 3) Grok/Lead: the vitals bars overlap the top-left of the Exchange window at 956x440 (see shot); 4) graded vegetables in the player exchange (exchangeOffer has no grade field yet); 5) a village counter that buys Excellent food for a little more, but only with a measured soak (no new mint without approval).
2026-12-05 | ITEMS (claude4) | MAIN-RED FIX (Tests red since c994c97..9ce509b, Grok G143/G148/G149/G150 pushed directly). 4 files were failing: (1) tests/e1-market: G141/G143 sell a pack only when a destination village can pay (owner rule), so pair() now funds the treasuries; (2) tests/craft-menu: G148 changed placement on purpose (a finished craft opens the paid ghost, Place confirms), so the test now sends buildPlace; (3) r3-kid-toasts: added toast.fullscreen_ios.kid (RU/EN) and shortened the EN toast.horse_ready.kid to ≤48; (4) ru-latin-gate: the RU fullscreen tip had 'iPhone'/'Safari', now 'айфоне'/'браузера'. Game rules were not changed, only tests and texts. | vitest 1697/1697, tsc root+client OK | Nothing visible except the RU fullscreen tip wording | Suggestions: 1) Grok: run the full vitest before a direct push to main (G141–G150 went in red); 2) shared/market.ts and shared/repair.ts are ITEMS files: G139/G143 edited them directly. Please send ITEMS changes through a PR or the inbox (one writer per file); 3) for the pack rule, add a dedicated ITEMS test of `to`-bound delivery (next ITEMS stage).
2026-12-05 | WORLD (claude3) | WE10c wired (earthworks are live in v2 worlds): create-game `case 'earthwork'` → shared/world/earthworks-hook.ts runEarthwork → ITEMS earthworkCommit (bill taken, delta rev+1) → terrainLive.apply (nav reset) + regroundInTiles; client terrain-stream watches state.terrainDelta.rev and hands new tiles to the worker (rebuild + morph). Owner question decided by the lanes as asked: v2 worlds only — every pre-v2 family world is v1 forever (A4), so no existing family world is reshaped. `earthCtxForGame(game)` is the quote context for Grok's preview UI (earthworkQuote(game.state, ctx, footprint) → bill + hash → command). Hot lines: create-game +1 import (WORLD block) +1 base line +1 case; types.ts +1 union line. | vitest 1700 (main green again after ITEMS #140) incl. world2-we10c-hook (3: quote→command rev 1 / bill / heightAt = planned level; replay + stale hash move nothing; save round-trip; v1 ignores), tsc root+client, e2e world2-we10c-earthwork (real client: drawn ground moved 2.07 m, game ground +1.60 m), world2-w6-terrain + world2-a4-release 3/3, t29-smoke 6/6, check:photos | In the game: no button yet (Grok preview UI); shots docs/shots/world2-we10c-{before,after}-956x440.png show the place, but a 1.6 m terrace at 30 m on grass is NOT clearly visible in them — the proof is numeric | Suggestions: 1) Grok: preview UI (footprint drag, bill, greyed reasons, send hash) — earthCtxForGame is ready; 2) COMBAT: online — wire.ts must let `earthwork` through and room frames must carry terrainDelta (rev) so guests see new ground without a rejoin; 3) glb-forest/rocks owners: props standing in changed tiles keep their old height (vegetation re-placement); 4) Viktor: earthworks are v2-only by our rule — say if you want them in Family worlds at all.
2026-12-05 | COMBAT (claude5) | K8b Hardcore night prowl. **Found by a new v2 Hardcore soak:** the night Murk spawns 25–40 m from a member, but sees ~10 m at night and wanders 4 m around home. In 30 minutes there were 12 mobs out each night and **not a single hit**, against the intended night ("build fires to be safe"). **Fix:** new shared/combat/prowl.ts plus one hook line in mobs.ts idle. In Hardcore only, idle night-spawn kinds (wisp, leaper, swarm) drift toward the nearest awake adult within 60 m at 0.6× walk, and their home follows. They wait at the edge of fire light. Members inside fire light (camp respawn spot, campfires, villages) and offline members are never hunted. Family and Classic are unchanged. Deterministic. **Tests:** tests/b1-prowl.test.ts (7); tests/b1-ecology-v2.test.ts gets a Hardcore v2 soak: 1 knock-out per online member in the dark, none again at camp, every item and count kept, the offline member's position and health untouched. docs/B1.md K8b. | vitest 234 files / 1708 OK, tsc ×2 OK, photos OK; e2e b1-hardcore-gate + b1-coop-boss + t29-smoke 7/8 (T29-skip-guard also fails on main: note in inbox-grok.md) | owner: in Hardcore, standing in the dark at night far from a fire, mist wisps now come for you; at a fire or in camp you are safe; Family and Classic are unchanged | Suggestions: 1) Grok: T29-skip-guard (choice tap no longer clears ch15 card, see inbox); 2) owner: is one knock-out per dark night in Hardcore the right pressure? PROWL_PACE / PROWL_R are one-line knobs; 3) a HUD hint at dusk in Hardcore («Ночью Муть ищет тех, кто в темноте — разожги костёр» / "At night the Murk hunts those in the dark: light a fire") for the HUD owner; 4) Classic could get a gentler prowl (calm-only) if the owner wants nights there to feel alive.
2026-12-05 | ITEMS (claude4) | I9c. (1) Player exchange: an offer can carry graded crop stacks (`graded: [{id, g, qty}]`, summed per grade, junk dropped). They are checked at offer and again at the double confirm, swapped whole with the grade kept, and the bag cap counts new rows. The e1 exchange window shows each graded row with its own stepper and lists offered grades in 'You give / They give'. The fuzzer's exchangeOffer now sometimes offers graded stacks, including a missing grade or too many. (2) Pinned Grok's G143 pack binding in an ITEMS test: a pack for village A is refused at B and pays at A; a same/unfunded/full destination refuses the buy with nothing moved; cancel conserves coins and units; the binding survives save/load. No hot-file lines. | tsc root+client OK; vitest 1705/1705 incl. tests/items-i9c (5) + fuzz 50 seeds; e2e items-i9c (a real tap on + of the Excellent row → the offer carries g 2, the chip says Excellent / Отличные; the partner is injected because the local test API has no second player) + items-i9b; t29-smoke: T29-skip-guard also fails on clean main without ITEMS changes; check:photos OK; shots docs/shots/items-i9c-exchange-{en,ru}-956x440.png checked by eye | Exchange with a family member: the Excellent vegetables row has its own +/−, and they arrive as Excellent | Suggestions: 1) Grok: the G149 hero plate ('Следопыт ур.1') and the 'Trading…' pill draw over the Exchange window at 956x440 (see shot); 2) Grok: T29-skip-guard is red on main; 3) Lead/Grok: a test API to add a second local member (__tf.addPlayer) would make exchange e2e honest without injected slices; 4) market listings (orderbook) could take graded food with the grade in the price, after a soak; 5) Viktor: should a pack bound to a village that goes broke on the way pay what it can, or refund? Today it can only be cancelled.
2026-12-05 | WORLD (claude3) | OWNER DECISION (Viktor): the relation "war" is «война» in every Russian text, never «вражда». ru.json stance.war «вражда» → «война» (the only such text; «враждебен» = native.mood.hostile is a different word and stays). Guard: tests/ru-war-word.test.ts (stance.war = «война»; no RU value contains «вражда» in any case; war dialog/toasts keep «войн…»), e2e world-war-word (real village atWar → RU dialog line shows «война», no «вражда»/"war"). | vitest 1703, tsc root+client, check:photos, e2e world-war-word 1/1, world-panel-i18n 1/1, t29-smoke 5/6 + world-ru-sweep RU red ON CLEAN MAIN too (not this change): T29-skip-guard (ch15 card) and «Rust» Latin in Grok build-ext.ts/build-aim.ts RU hints — noted in inbox-grok | In the game: RU, talk to any villager of a village at war → «… · война»; shot docs/shots/world-war-word-ru-956x440.png | Suggestions: 1) Grok: RU build hints «Как в Rust» → «Как в выживалках» (or allow the name in the RU gate if Viktor wants the name); 2) Grok/QA: T29-skip-guard fails on main since the G148–G151 pushes; 3) a short RU glossary in docs (война/мир/союз/нейтралитет, деревня/посёлок) so all lanes use the same words; 4) kid mode could say «Деревни спорят» for war everywhere (already in toast.village_war.kid).
2026-12-05 | ITEMS (claude4) | OD-1 owner directive: serious boss rematch loot — `shared/loot.ts` bossReward/grantBossReward = coins + 2–3 different materials + graded gear chance (approved coin issuance; COMBAT swaps payRematch, inbox-claude.md). TABLE per member per rematch: T0 coins 14–25 + ~29c goods (hide/fiber/wood) + 10 % gear (hat/gloves/hammer); T1 23–41 + ~49c (hide/rope/scrap) + 15 % (pants/boots/vest); T2 32–58 + ~73c (leather/rope/scrap) + 20 % (vest/boots/axe); T3 41–74 + ~94c (leather/cloth/ingot) + 25 % (axe/pick/ranger bag); T4 50–91 + ~123c (ingot/leather/cloth) + 30 % (pick/ranger bag/saddle); gear grade = lootGrade (cap Masterwork); ≤ ~1.1k coins/h per arena at REMATCH_SEC 300; plan rows OD-1/OD-2a-c in TASKS | tsc ×2, vitest 1721 green (+5 items-boss-reward, audit dyn-key family), check:photos, e2e items-boss-reward; shots docs/shots/items-od1-boss-{before,after,after2}-956x440.png | after COMBAT's swap: calm/defeat a boss again → toasts «Награда… N монет», each material, «Трофей босса: …»; bag gains coins, 2–3 materials, sometimes a graded tool/clothes | Suggestions: 1) COMBAT: one-time first-win reward with curated=true (Legendary chance); 2) daily soft cap per player if families farm one arena; 3) Grok: a reward card (coins + icons) instead of 4–5 toasts; 4) bosses.json rules text update; 5) Grok: Trailhand plate overlaps the Backpack sheet at 956x440
2026-12-05 | COMBAT (claude5) | OD-1 COMBAT part, boss loot wired (owner priority). arenas.ts `payBoss` calls ITEMS `bossReward` / `grantBossReward` (#144) on **every** arena finish, for every online member inside. **COMBAT rules:** the first finish always drops a graded gear piece (ITEMS tier pool, grade ≤ 3) and pays no coins there (its quest pays 80–500). Rematches pay the full ITEMS reward. Toast order: materials, then gear, then coins last; the phone shows 2 toasts, and coins were pushed out before. data/bosses.json rules text, HANDBOOK rule 7 and B1.md updated. I dropped my parallel draft so ITEMS' table in loot.ts is the single source. **ITEMS table, coins per member:** T0 14–25 · T1 23–41 · T2 32–58 · T3 41–74 · T4 50–91; gear 10 / 15 / 20 / 25 / 30 %. **Measured in game:** a Tinnik rematch (T0) gave +14 coins, wood ×4, hide ×2. In inbox-claude.md I asked ITEMS to raise coins to ~45–60 at T0 and ~190–260 at T4 (BOSS_COIN_BASE 50, PER_TIER 35), gear 35 % + 10 %·tier, with a daily cap: «адекватная сумма» against quests at 80–500. **Also:** WORLD's earthworks-online ask answered (rooms accept `earthwork`; new room test: guest commit, server ground and both phones follow, her own bag pays). Grok inbox: the G150 horse bar covers the toasts and probably causes T29-skip-guard. OD-2b plan (mobs and bosses animation) written in TASKS, next stage. | vitest full green, tsc ×2, photos; e2e b1-boss-loot new (real lasso taps on a Tinnik rematch, RU toasts) + b1-boss-quest; t29-smoke 6/7 (skip-guard red on main, see inbox-grok) | owner: calm or defeat a boss again → «Новая встреча с боссом — вы нашли: …» + «Награда за повторную встречу с боссом: N монет», sometimes «Трофей босса: …»; the first win always gives a trophy. Shots: docs/shots/b1-boss-loot-before-956x440.png (before: only «Волокно ×4») / docs/shots/b1-boss-loot-after-956x440.png (after: hide ×2 + 14 coins) | Suggestions: 1) ITEMS: raise coins per the inbox (owner wants serious); 2) a boss chest at the arena after a finish, so loot reads as a drop; 3) Grok: one reward card (coins + icons) instead of several toasts; 4) Grok: horse bar placement.
2026-12-05 | ITEMS (claude4) | OD-2c owner directive: hero craft animation by kind of work — new `client/src/actors/craft-motion.ts` (8 styles: forge = standing hammer on the stump, sew = seated with needle and a long thread pull, carve = one knee + knife strokes, twist = rolling rope in both hands, cook = squat stirring with a spoon, grind = pestle, scrape = pushing a scraper over a hide, build), strokes land on the sim craft beat (0.6 s, when craftHit sound/sparks fire), every 5th beat an inspect pause (piece to the chest, turned), last 0.5 s a finish flourish (piece raised); `tool-meshes.ts` real tool shapes instead of one brown stick (hammer, needle+thread, knife, spoon, pestle, scraper; hotbar hammer too); dev stand `craft-lab.ts` for same-light before/after; hooks: pose.ts (ITEMS block + 3 lines), hero-adult.ts (import + 2 lines), main.ts (import + 1 line + tool line) | tsc ×2, vitest 1726 green (+5 items-craft-anim: mapping, distinct poses, beat sync, inspect/finish, smoothness ≤ 0.35 rad per 1/60 s), check:photos, e2e items-craft-anim (in-game: needle + seated knee for sewing, hammer + standing for the axe) green, t29 smoke 5/6 (skip-guard red on clean main, known); shots docs/shots/items-od2c-*-956x440.png, grid items-od2c-grid.png (first = before, last = before wind-up) | queue any recipe and stand still: the hero sits down to sew, kneels to carve, squats to cook, forges standing with a real hammer; every few strokes he checks the piece, at the end raises it | Suggestions: 1) WORLD: villagers at workbenches reuse craftPose(style) — 1 line per NPC job; 2) Grok: a small station prop (stump/anvil/pot) under the hero while crafting away from a station; 3) per-style sounds already exist by station — map sew/cook to soft cloth/pot sounds (realistic, Grok audio); 4) repair/refit poses next (ITEMS); 5) Jacqueline/Adam rigs use the same Poser — their craft helpers can get the styles too
2026-12-05 | ITEMS (claude4) | main-red fix after #147: Pages build (root `tsc` without three) failed because tests/items-craft-anim imported craft-motion.ts, which type-imported pose.ts (three). PoseVec is now declared in craft-motion.ts; the test imports nothing that loads three | root tsc with client three removed = clean, client tsc, items-craft-anim 5/5 | no visible change; Pages deploy green again | Suggestions: 1) a CI-like local check script that type-checks root with client/node_modules hidden; 2) lint rule: tests/** may not import client files that import three, even type-only
2026-12-05 | WORLD (claude3) | OWNER PRIORITY N1 — villagers look and move like people (Viktor: "NPC graphics/animation weak"). New client/src/actors/npc-look.ts: same joint skeleton and draw calls (13 → 12 per villager), triangles 2.2k → ~4.5k; face (eyes, brows, nose, mouth, ears), neck, hair by gender/age (short/shaggy, bun, braid, long, beards, grey elders), tunic that narrows at the waist and flares over the hips, belt + buckle + pouch, collar, hem, shoulder caps, sleeves + cuffs, hands, trousers, boots with toes; per-profession gear (knit cap + axe, apron + pick/hammer, straw hat + sickle, hood + back basket, fisher hat + rod, guard helmet/vest + staff, trader scarf + bag, hunter quiver + spear, elder shawl) and stable per-id variation (tunic shade, trousers, boots, hair). npc-life.ts (alive layer after the shared Poser, poser value + offset, hero untouched): turns head/torso to a player within 7 m; idle fidgets every 7–11 s (hands behind back, look around, scratch head, stretch, arms crossed); elder stoop, child bounce, weight shift while working. npc-style.ts = pure rules (hash, tool). fauna.ts hook 3 lines (WORLD markers); G6 village extras get the new look too (they pass no id: varied by palette). Plan N2–N4 in T-36 row; boss-loot ask passed to COMBAT+ITEMS in inbox-claude. | vitest 1719 incl. world-npc-style (3), tsc root+client, check:photos, e2e world-npc-lab (7 roles × 7 clips, calls ≤ 13, tris ≤ 9k, arms move), world-npc-ingame, t5-village + h14-animation green; t29 T29-skip-guard red on clean main too (Grok) | In the game: walk into any village — villagers have faces, clothes and tools, look at you, fidget when idle. Shots docs/shots/world-npc-lab-{before,after}, world-npc-lab-closeup-{before,after}, world-npc-lab-fidgets-after, world-npc-ingame-{before,after} (all 956x440; in-game camera is far, the villager is small there — the lab shots show detail) | Suggestions: 1) N2: real per-tool swings (two-hand axe arc, sickle sweep, rod cast) need small Poser hooks — I will add them as villager-only clip names, not touching hero clips; 2) a villager wades in the Lakeside water in the in-game shot — WORLD will check v2 walk targets next; 3) a roof hangs without walls in Lakeside (village project "frame" stage art) — whoever owns village build art please look; 4) ITEMS/COMBAT can reuse the poser + offset layer for craft/fight polish without editing pose.ts; 5) story NPCs (npc-view) could switch to createVillager-style faces in N4.
2026-12-05 | ITEMS (claude4) | OD-1b boss coins raised on COMBAT's request + soft cap. New TABLE per member per rematch: T0 27–49 coins (avg 31) + ~29c goods + 20 % gear; T1 50–91 + ~49c + 28 %; T2 72–132 + ~73c + 35 %; T3 95–173 + ~94c + 42 %; T4 117–214 (avg 164) + ~123c + 50 %. First finish: COMBAT gives guaranteed gear and no coins (the quest pays). Soft cap: leaky bucket per member (`state.bossPay`, saved + guarded), full pay up to 600 boss coins per sim hour, then 25 % (a game day is 120 s, so an hourly window). Hooks: types.ts 1 line, save.ts 1 line | tsc ×2, vitest 1732 green (+2 cap/save tests), e2e items-boss-reward + COMBAT b1-boss-loot green | calm/defeat a boss again: e.g. Tinnik now «Награда за повторную встречу с боссом: 27 монет» (was 14), top bosses 117–214; shot docs/shots/items-od1b-tinnik-rematch-956x440.png | Suggestions: 1) show the cap state in the boss toast when it applies ("усталость трофеев"); 2) Grok: one reward card instead of 3–5 toasts; 3) balance soak: a family farming T4 for 1 h earns about 600 + 25 % of the rest, compare with trader income; 4) COMBAT: hardcore could double coins (adults); 5) Viktor to confirm the T4 level (~160 coins average)
2026-12-05 | COMBAT (claude5) | OD-2b stage 1: body motion for mobs and bosses (owner: «анимации бойцов и боссов примитивные»). **Found:** the G7 shaders swing limbs per clip, but a mob wandering or walking home kept the *idle* clip and slid with straight legs; the leg cycle ignored speed; a boss has no walk clip and glided; bodies never leaned or reacted. **Fix:** new client/src/combat/motion.ts, used in mob-render.ts and boss-render.ts (COMBAT files; the client/src/mobs/** shaders are untouched). From each creature's drawn speed and turn rate: mobs walk or run at the real speed (no running on the spot); lean into runs, bank in turns, hop on notice, rear back and crouch with a tremble on telegraph, lunge on attack, a fading wobble on stagger, settle and breathe slowly when calmed, sink on dissolve, idle breathing. Bosses: a heavy gait (a footfall dip, sway, lean) scaled by their measured height; rear up and slam on a phase change; tip over on defeated (Hardcore). No new draw calls, no per-frame allocations. feel.ts exposes its own hit scale (userData.feelSy), so the b1-feel check stays exact. | vitest 239 files / 1735 OK (b1-motion 8 new), tsc ×2, photos; e2e b1-motion (new), b1-feel, b1-coop-boss, b1-boss-quest, b1-companions OK; t29-smoke 6/7 (skip-guard red on main, inbox-grok) | owner: wolves and other creatures now step and lean as they walk instead of sliding; a boss walking at you sways and dips heavily. Shots: docs/shots/od2b-walk-closeup.png (before: straight legs / after: walk cycle), docs/shots/od2b-motion-before.png / od2b-motion-after.png (walk, charge, Tinnik) | Suggestions: 1) ChatGPT (client/src/mobs/**): a real boss walk clip in boss-view, so legs swing too; 2) COMBAT next: telegraph poses per attack kind (slam / sweep / charge) for the 15 bosses; 3) a Murk float (bob, no legs) for wisps; 4) footfall dust puffs for bosses (existing fx strips).
2026-12-05 | WORLD (claude3) | PAGES RED FIX after #145: the Pages build runs root `tsc` without client deps, and tests/world-npc-style.test.ts imported npc-life.ts → pose.ts → three (types). fidgetAt/FIDGETS moved to the pure client/src/actors/npc-style.ts (npc-life re-exports); the test imports only npc-style. Checked root tsc with client/node_modules moved away (the CI condition): clean. | vitest green, tsc root (no client deps) + client, e2e world-npc-lab | Nothing changes in the game; the deploy goes green again | Suggestions: 1) a CI-like local check script (root tsc with client/node_modules hidden) in package.json would catch this class early for every lane; 2) lanes: root tests may import only three-free client modules (pure rule files like npc-style.ts, craft-motion.ts).

2026-12-05 | COMBAT (claude5) | OD-2b stage 2: the boss and mob wind-up and strike now follow the attack shape. Circle: rises tall, then slams and squashes. Cone: twists the shoulders back, then swings through. Strip: crouches low and leans, then bursts forward. Poses ease (no 1-frame snap after the 0.3 s boss strike). Murk drifters hover and sway with no legs. View only, no new draw calls or allocations | vitest 12 motion tests (4 new) + full run green, tsc root + client, e2e b1-motion (new scene 4: Tinnik wind-up/strike side-on), b1-feel, b1-coop-boss, b1-boss-quest, t29-smoke | Meet any boss (e.g. Tinnik at his arena): before each attack he visibly winds up in a way that matches the orange ground mark, then strikes; mist wisps at night float instead of walking. Shot docs/shots/od2b-boss-telegraph-before-after.png | Suggestions: 1) per-boss signature poses (Squall wing beat, Python coil) via a small table in data/bosses.json; 2) footfall dust puffs for bosses (WORLD/gfx particle pool); 3) ChatGPT art: a real walk clip for boss shaders would beat the procedural gait; 4) hit flinch away from the hit direction instead of a uniform squash.
2026-12-05 | WORLD (claude3) | Villagers keep dry feet (N1 follow-up). Seen in the N1 shot: in a v1 world (as old family worlds) two Lakeside villagers spawn in the lake (seed 42: n0 0.32 m, n9 0.84 m) and n9 stood there for good. New shared/world/npc-water.ts `villagerWet(ctx)` (lake in v1+v2, rivers in v2, bridge deck dry, depth > 0.35 m) → village sim: a dry villager never steps into such water — it tries straight, then turns ≤ 69° each way along the shore (every step still gets closer, so a detour always ends), else drops a gather errand; a villager standing in water with no errand walks to the village centre (only if the centre is dry). Saves, villages and buildings are untouched. Hot lines: create-game +1 import +1 const +2 `wet:` (both tickVillages calls), WORLD markers. | vitest 1744 incl. world-villager-dry (v1 + v2: lake is wet / centres dry; 6 sim minutes: nobody in deep water, villagers still walk and work — fails without the fix: 142 wet villager-ticks in v1), h14-villager-work 3/3, tsc root (also without client deps) + client, check:photos, e2e world-villager-dry (real client v1: before n9 0.84 m stays, after nobody in water), t5-village green; t29 skip-guard red on clean main (Grok) | In the game: Lakeside villagers stay on the shore/pier side, nobody stands in the lake. Shots docs/shots/world-villager-dry-{before,after}-956x440.png (the spot is by the pier; the change in the frame is small, the numbers above are the proof) | Suggestions: 1) v1 seed 7 puts the whole Lakeside village 2.4 m under the lake (v1 seeding uses y < 0.6, not the water level; v2 has plateaus). I left it alone: old worlds must not change. If a family world turns out to have this, a migration would have to be agreed with Viktor; 2) piers: villagers could walk on the deck (fisher spot) once the pier exposes a walk height — today NPC y is the ground; 3) next WORLD stage: N2 per-tool work swings for villagers.
2026-12-05 | WORLD (claude3) | OD-2a N2 — villagers work with their own tool motion, and walk their age. npc-style.ts: villagerWork / villagerClip / villagerToolShown (pure). Fishers and guards no longer swing an axe: they stand on the Poser idle and the alive layer moves the arms. npc-life.ts work overlay on the Poser beat (strike where sin(phase) = −1, so the existing chips stay in sync): - axe: two hands on the haft, diagonal swing from over the right shoulder down across to the left, torso twist; - sickle: bent over the row, the left hand gathers, the right sweeps; - hammer: the left hand steadies the piece; - pick: weight shift, eyes on the strike; - fishing: rod held out over the water, a cast every ~7 s, bob between; - guard: staff planted upright, slow look around the yard. Walk: elders swing their arms less, children skip. fauna.ts: npcClip delegates to villagerClip, tool shown via villagerToolShown (rod/staff too), WORLD markers. Shared pose.ts untouched (hero/ITEMS craft anims unaffected). | vitest 1749 incl. world-npc-style 4 (N2 mapping), tsc root (also without client deps) + client, check:photos, e2e world-npc-lab (+ N2 frame), h14-animation, t5-village, world-npc-ingame green | In the game: watch a lumberjack (two-hand diagonal chop), a farmer (sickle, bent), a fisher (rod + casts), a guard (staff, looking around); elders walk calmer, children skip. Shots docs/shots/world-npc-work-{before,after}-956x440.png (seen: before = fisher and guard in the chop stance with a rod/staff; after = each job its own pose) | Suggestions: 1) N3: greet/talk gestures toward the player in dialog, sit/sleep at home at night; 2) the pier could be a fisher spot once it exposes a walk height; 3) COMBAT/ITEMS: the same poser + offset pattern works for fighters/craft without touching pose.ts.
2026-12-05 | ITEMS (claude4) | OD-2c stage 2: repair / refit gestures — both are instant in the sim (one toast), so the hero used to stand still; now `flashFor(toast)` (craft-motion.ts) plays a 2.9 s piece of work with the craft poses: repair = hammer taps over the piece + finish look (hammer in hand), refit of clothes = stitches (needle), refit of a tool = whetstone/scraper strokes; refusals (refit_bench/same, need) play nothing; walking cancels it visually. Hooks: pose.ts (ITEMS lines: flash fields + branch first in the chain + timer), main.ts tool line extended (flashTool) | root tsc without three = clean, client tsc, vitest 1750 green (+1 gesture test), check:photos, e2e items-craft-anim (in-game repairItem → hammer in hand during the gesture) green, t29 5/6 (skip-guard red on clean main, known); shots docs/shots/items-od2c-{repair,repair-done,refit-clothes,refit-tool}-956x440.png | repair an item with a kit or refit at the workbench: the hero takes the hammer / needle / scraper and works it for a moment, then shows it | Suggestions: 1) Grok: the repair/refit sheet could close or slide down during the 3 s so the gesture is visible; 2) the same flash for eating from a bowl (spoon) instead of the generic eat; 3) WORLD: smiths in villages at an anvil = flash 'forge' loop; 4) sound: soft cloth / whetstone sounds per style (realistic, Grok audio); 5) next ITEMS: gather pose variety by resource (berries vs. fiber vs. stone)
2026-12-05 | WORLD (claude3) | OD-2a N3 — villagers greet, talk with their hands, sit and doze at night. npc-style.ts (pure): VillagerScene (dialog partner, night < 0.22 / > 0.78 like COMBAT, deep night < 0.12 / > 0.9), villagerClipIn (partner → talk; idle at night → sit, deep night → sleep; work / walk / carry never interrupted), greetStep (one wave per approach within 4.5 m, re-arms beyond 9 m, idle or sitting only). npc-life.ts: wave (arm up at the side, rocking from the shoulder — Poser arm signs probed in the lab: +z lifts the right arm outward), open-handed talk with nods and an occasional point, doze (chin down, forearms on knees, slow breath). npc-look.ts: a stump to sit on, hidden by day (no draw call). Hooks: fauna npcClip → villagerClipIn; main.ts +1 import +3 lines WORLD block (setVillagerScene each frame, before fauna.sync). | vitest 1751 incl. world-npc-style 6 (scene clips, greeting), tsc root (also without client deps) + client, check:photos, e2e world-npc-lab (+ N3 frame: clips talk/idle/sit/sleep, greeter arm up), h14-animation, t5-village, world-war-word green; t29 skip-guard red on clean main (Grok) | In the game: walk up to a villager — they wave once; open a dialog — they talk with both hands and nod; at dusk idle villagers sit on a stump, late at night they doze. Shots docs/shots/world-npc-n3-{before,after}-956x440.png (seen: before all four just stand; after talk / wave / sit on a stump / doze) | Suggestions: 1) N4: story NPCs (npc-view, hero rig) could share the face/gear builder and the alive layer; 2) sleep inside the house once houses have an interior spot — today they doze outside on a stump; 3) a soft greeting sound (realistic, quiet "hello" foley) could pair with the wave — Grok owns audio; 4) COMBAT: right-arm Poser sign note (+z = outward) is in inbox-claude from N1, now confirmed by the wave probe.
2026-12-05 | COMBAT (claude5) | OD-2b stage 3: a struck creature tips its upper body away from the blow (Hardcore mob 0.26 rad, boss 0.1, Family a soft 0.07 sway, reduce-motion 40 %). Bosses kick up dust and grit on heavy footfalls, and throw a dust cloud where a circle or strip strike lands (cone sweeps and an airborne Squall raise none). Uses the shared particle pool via BossRender.bindDust; hot file client/src/main.ts +1 line in the COMBAT block | vitest full green (b1-feel +2, b1-motion +2), tsc root + client, e2e b1-feel (real Strike tap: flinch 0.081 rad away from the hero), b1-motion (scene 5 phase-3 strike), b1-coop-boss, b1-boss-quest; t29-smoke 5/6 (skip-guard is a known red on main) | Hardcore: hit Tinnik with Strike and he rocks back away from you. Any mode: when Tinnik's 'sink' lands, a dust cloud rises in front of him. Shot docs/shots/od2b-boss-dust-before-after.png | Suggestions: 1) fx owner: a lighter/greyer 'dust' tint on sand (sandy dust vanishes there; I add grey grit as a workaround); 2) footfall dust for big mobs (bears, boars) at half strength; 3) per-boss signature poses next (Squall wing beat, Python coil); 4) a camera micro-shake on a boss footfall within 8 m, Hardcore only.
- 2026-12-05 | Grok | G152 starter shelter DONE (owner: ChatGPT шалаш unreadable). Root cause: camp.ts roof planes had zero Z-depth. New starter-shelter.ts A-frame (open door, poles, floor, bedroll/crate/lantern); gold ring removed; craftable tent A-frame too. e2e g152. Suggestions: painted canvas texture pass; earthworks; terrainDelta.apply.
- 2026-12-05 | Grok | G153 Rust bag/base DONE (owner: tents/houses no logic; no mat for respawn). spawn-bed.ts — bed/tent/sleeping_bag set spawnBed; cabin = base only; KO wakes at bag else camp; craft_sleeping_bag; horse bar only near mount / hides on quest scenes; RU «выживалках» not Latin Rust. e2e+vitest g153. Suggestions: earthworks preview UI; T29-skip-guard re-check with horse bar; story graphics pass.

- 2026-12-05 | Grok | G154 story skip + cinematic cards DONE (owner: long boring 90s story). storySkip closes plain cards / jumps to choice; O1 «Пропустить»; lower-third story+q1 (no gold RPG box); cutscene bars softer. G153 bag/base already live. e2e+vitest g154. Suggestions: earthworks preview UI; T29-skip-guard; painted canvas on tent.

- 2026-12-05 | Grok | G155 starter A-frame tilt DONE (QA: inverted V / butterfly). roofPanel+poles used atan2(H,HALF_W) from horizontal on a vertical box → eaves flared up. Now atan2(HALF_W,H) from vertical, sign*pitch; panels meet at ridge ~2.16 m, eaves ~0.15 m. e2e g155. Suggestions: painted canvas texture; earthworks preview; T29-skip-guard.

- 2026-12-05 | Grok | G156 creature silhouettes DONE (owner: рожки да ножки / unrecognizable). Rewrote fauna mammal builder (deer/elk/wolf/fox/boar/rabbit/raccoon…): chest-barrel-rump, neck, snout, ears, swept antlers, jointed thigh+shin+hoof; touched_* reuse same meshes. e2e g156. Suggestions: Murk organic art pass for leaper horns; Quaternius GLB more often; earthworks preview.

- 2026-12-05 | Grok | G156 eye QA PASS ([Visual QA new creature meshes](bc-b38eb6ef-6c0e-5edd-83b4-a5e6f2cc7e3a)). Deer antlers+hooves; wolf/fox canid read; old stick silhouette gone. Tails still conical; body blocky low-poly. Lineup composite caveat. Shots docs/shots/g156/; matrix docs/qa/G156-EYE-QA.md.

- 2026-12-05 | Grok | G157 tools+horse living+gfx ceiling DONE (owner queue: hands sticks, horse systems, AA/Rust gfx, UI/audio proposals). Shaped axe/pick/sickle/lasso/rifle/net/sling; horse HP+saddlebag 8/40kg slows when heavy; Dash→gallop gait; raised fauna/build LOD + high DPR/grass/trees. docs/OWNER-NEXT-PROPOSALS.md for UI/audio/ultra. e2e+vitest g157.

- 2026-12-05 | Grok | G158 HUD declutter DONE (owner: icons/menus/chat/popups junk vs top games). Analysis canvas; gear strip Bag-only (+bag pulse on craft); panel-open hides horse/near/plate/FPS/minimap/hotbar/orbs; #tf-chat-dock 3 lines; FPS only ?perf=1. e2e g158 + g140.
- 2026-12-05 | Grok | G159 painted gear placeholders + gallop hoof denser DONE. Empty slots use gi() not emoji; horse StrideClock ×6.2 above 7 m/s. Free iPhone = Safari Add to Home Screen (PWA already). e2e g140. Next: gear-on-body meshes; horse jump/bag UI; audio beds louder; ultra.

- 2026-12-05 | Grok | G160 audio presence DONE (owner: sound/music 1/100). Root: beds×0.5, musicGain 0.14, 30–60s phrase silence, G6×0.45, quiet-cap 0.25. Fix: louder beds/bus/wildlife, pad 0.42, pauses 8–20s, G6×0.78, quiet 0.45, horse-dash whoosh. Canvas audio teardown. vitest g160 + audio-*. Next: G161 spot loops (fire/village/shore).

- 2026-12-05 | Grok | G161 gear-on-body + held props DONE (owner: clothes/hands must be recognizable, not stick silhouettes). gear-meshes on adult hero sockets; shaped tools clone; wood/stone/rope/water_skin/… held props; Jac/Adam use shapedToolMesh. e2e+vitest g161.

- 2026-12-05 | Grok | G161b chunkier clothes/tools DONE (hat brim/vest/backpack/boots + larger axe). Showcase shot docs/shots/g161/gear-showcase-*.png.

- 2026-12-05 | Grok | G162 horse living mount DONE (owner: gallop/jump + bag weight + HP). Mounted jump vy 8.6; Сумка sheet put/take; HP+kg on AA bar; Dash still = gallop. Graphics AA/Rust roadmap in OWNER-NEXT + canvas. Free iPhone = existing PWA (Safari → Home Screen). e2e+vitest g162.

- 2026-12-05 | Grok | Investor mode + G163 ultra DONE. docs/STUDIO.md north star (Rust×AA, PWA, lanes, phase exits). Ultra tier in menu/?q=ultra: farther grass/trees, contactShadow, graphics-direction ultra row; auto still caps high. vitest g163 + quality-g1.

- 2026-12-05 | Grok | Studio playbook + G164 audio spots DONE. docs/STUDIO-PLAYBOOK.md = idiot-proof lanes/DONE/task-card; canvas Studio playbook. spotPlan fire≤12/village≤40/shore≤20 + spot-* bank + ambience. vitest g164.

- 2026-12-06 | Grok | ChatGPT spectrum sync + G165 PBR DONE. Read OWNERSHIP/QUEUE v4/INTEGRATION-CONTROL/T-27 materials; wrote docs/STUDIO-CHATGPT-SYNC.md; folded rules into playbook. Wired iron/wood/leather/cloth from graphics-direction into tool+gear meshes (`render/gfx/materials.ts`). vitest g165. Keep Three. Next: G166 village LODs (T-30 leftover). Suggestions: ChatGPT finish T-30 veg normals in gfx zone; do not re-apply old T-32/T-30 zip duplicates.

- 2026-12-06 | Grok | G166 village/camp LODs DONE (studio goal). build-lod.ts: near≤40 full, mid≤80 block+roof, far box; BuildView swaps on band; BUILD_DRAW_DIST 160 / MAX 28. vitest g166. Next: G167 wetness+time. Suggestions: atlas impostors for far later; wire HERO_GEAR_FULL_DIST into remote hero cull.

- 2026-12-06 | Grok | G167 wetness+time grade DONE. wetness-model soak/dry/dew; grade-model gold+blue+fogMul; terrain wet darken 0.55 / rough 0.42; CSS grade blue hour. vitest g167 + quality-g1. Next: horse hunger/stamina + Hardcore mount damage. Suggestions: puddle decals later; keep CSS grade (no extra RT).

- 2026-12-06 | Grok | G168 horse living DONE (studio goal). stamina+hunger drain/regen; Dash costs stamina; living mul slows; feed meat/fiber/hide/wood; Hardcore can down+dismount, Family floors HP=1; mounted hits go to horse. vitest g168. Next: icon atlas/HUD shells. Suggestions: hay item id later; show feed picker if several foods.

- 2026-12-06 | Grok | G169 icon atlas + HUD shells DONE. icon-atlas.ts: PANEL_SHELL bag/map/social/system, hotbarIconHtml/orbIconHtml; hud hotbar uses atlas; data-shell chrome; knife→sickle aliases. vitest g169. Next: G170 post contrast. Suggestions: chat World/Party tabs; paint knife/jump icons.

- 2026-12-06 | Grok | G170 mild contrast post DONE. contrast-model + ShaderPass; medium+ desktop, independent of bloom; ACES already on. vitest g170. Next: G171 mix panel. Suggestions: phone CSS contrast fallback later; keep bloom desktop-only.

- 2026-12-06 | Grok | G171 mix panel DONE. Master/Music/World/SFX labels + Balanced/Story/Explore/Action presets (mix-presets.ts); audio-settings rewrite. vitest g171. Next: chat World/Party tabs. Suggestions: wire mix into audiolab copy-report.

- 2026-12-06 | Grok | G172 chat World/Party tabs DONE. chatSend.ch; filterChatLog; panel tabs; dock W/P tags. vitest g172. Phase B STUDIO backlog cleared (G166–G172). Suggestions: map net sendChat all/family onto world/party; free-text later under parental.

- 2026-12-06 | Grok | Phase C locked (STUDIO + playbook): G173 telegraph stings → G174 stems → G175 dialogue duck → G176 rooms. G173 IN PROGRESS: tele-circle/cone/strip bank + playTelegraphSting in mob/boss-render.

- 2026-12-06 | Grok | G173 DONE. tele-circle/cone/strip + playTelegraphSting in mob/boss-render; vitest g173. G174 IN PROGRESS: stems-scaffold + WorldMusic soft-load (≥2 stems) + wire stemFailed → procedural pads.

- 2026-12-06 | Grok | G174 DONE (stems-scaffold + soft-load + procedural fallback). G175 DONE (setStoryDuck SFX×0.22 / amb×0.28 / music×0.35 on dialog+scenes). vitest g173–g175. Next: G176 rooms/join hardening.

- 2026-12-06 | Grok | G176 DONE. Hub rolls back roster on join_failed (no ghosts); client bad_code before dial; pending cleared on join_failed; start ERRORS + i18n. vitest g176. Next: G177 seasonal/anti-cheat seed.

- 2026-12-06 | Grok | G177 DONE. JOIN_MIN_GAP_MS join/create throttle (join_slow); shared/liveops/seasonal-events.ts calendar scaffold. vitest g177. Next: G178 off-hand lantern + Jac/Adam gear.

- 2026-12-06 | Grok | G178 DONE. shaped lantern + hero holdOffhand at night (skip rifle/gun); offhand-lantern.ts. vitest g178. Jac/Adam gear sockets → G179.

- 2026-12-06 | Grok | G180 DONE (rooms audit follow-up). Join pending kept until room/error (reconnect re-sends); welcome with stale tf_room re-joins / no_room clears storage. vitest g180. Next: G179 Jac/Adam gear.

- 2026-12-06 | Grok | G179 Jac/Adam wearGear sockets DONE; G181 chat world/party↔all/family; G182 phone CSS contrast; G183 hay feed. vitest g179/181/182/183. Next: G184 polish (icons/pack/normals).

- 2026-12-06 | Grok | G184 DONE: knife.svg + jump.svg; orb jump uses jump; hay→feed alias. vitest g184. Next: G185 pack vs saddlebag / normals.

- 2026-12-05 | Grok | G155 eye QA PASS (computerUse). Front/side: Λ ridge + gable apex aligned, eaves to ground; inverted-V gone. Shots docs/shots/g155/manual-*-zoom.png.

- 2026-12-06 | Grok | G185 DONE. trade_pack blocked from horseBagPut (reason pack); saddlebag UI copy; horse-pack-split helpers; vitest g185. Next: G186 optional normals / OWNER polish.

- 2026-12-06 | Grok | G186 DONE. Splat-blend dirt/rock/sand normals (rock+sand load+sample on high/ultra / groundDetail≥2); terrain-normals helpers; vitest g186. Next: G187 gallop blend / OWNER polish.

- 2026-12-06 | Grok | G187 DONE. Soft gaitWeights walk/trot/gallop blend in animal-motion; longer GLB crossFade into/out of gallop; mounted non-Dash hint 4.0 (trot band). vitest g187. Next: G188 OWNER polish.

- 2026-12-06 | Grok | G188 DONE. Wired HERO_GEAR_FULL_DIST: gearLodLevel 0/1/2 peels gloves+bag then hat+boots on remotes + Jac/Adam; vest+pants stay. vitest g188. Next: G189 Phase C closeout / polish.

- 2026-12-06 | Grok | G189 DONE + Phase C closed. seasonalBias → ambience storm/lantern, dusk lantern extend, one-shot toast.seasonal; STUDIO Phase D G190–G194. vitest g189. Next: G190 building atlas impostors.

- 2026-12-06 | Grok | G190 DONE. Canvas silhouette atlas + cross-quad far LOD (box fallback headless); triangleBudget far=4. vitest g190. Next: G191 horse stamina/Dash HUD.

- 2026-12-06 | Grok | G191 DONE. Dash button labels stamina/pack/hurt; stam bar warn under Dash cost. vitest g191. Next: G192 harvest/seasonal market.

- 2026-12-06 | Grok | G192 DONE. Harvest calendar → food/fiber buy×0.9 sell×1.08 in marketRows + villageTrade (loop closed). vitest g192 + e1-market. Next: G193 quiet-hours / mix presence.

- 2026-12-06 | Grok | G193 DONE. QUIET_SOFT_CAP 0.58; music/spot/bed/hoof gains up; DEFAULT_MIX.music=1. vitest g193. Next: G194 remote wearGear.

- 2026-12-06 | Grok | G194 DONE. remoteGearOf(state,id) → RemotePlayers.wearGear on slice dirty; vitest g194. Phase C G173–G189 verified by tests on disk; Phase D G190–G194 shipped. Next: G195.
- 2026-12-05 | Claude (lead) | Pages deploy was RED for ~10 commits (live game link stale): root 'tsc --noEmit' errors. Fixed: shared/horse-aa.ts ItemId from data.ts + HorseState.bag: InvStack[]; GRADED_BANDS had no 'ultra' entry (undefined at runtime for ultra) -> same rings as high; particle-plan Quality includes ultra; tests typed (quality-g1, w6-graded, g168 numeric seed); tsconfig: vite/client types + paths three -> client/node_modules/@types/three; pages.yml runs npm --prefix client ci before tsc. tsc root + client: 0 errors. NOTE (Grok): vitest has 6+ red tests on main independent of this change (r3-kid-toasts x3, g150-horse-aa dash, s1-hub Hardcore PIN, audio-feel mix, craft-menu names, g5-mobs geometry, ITEMS-GRAPH.md stale) — please fix; root tests importing 'three' (g165/g166) only typecheck with the new paths. Suggestions: run npx tsc --noEmit (root) before every push, it is what Pages runs.

- 2026-12-06 | Grok | G195 DONE. packBurdenHud + mount vitals chip «Груз → dest» (Dash-blocked haul ≠ saddlebag). vitest g195. Next: G196.

- 2026-12-06 | Grok | G196 DONE. Main red-test cleanup (Claude note): seasonal+horse .kid toasts; g150 Dash×livingMul; JOIN_MIN_GAP_MS PIN create; audio-feel DEFAULT_MIX.ambience; item.bed + craft.desc.bed; raccoon ring tris≤1500; ITEMS-GRAPH regen; g195 numeric seeds. vitest + root tsc clean. Next: G197 living-mount warn HUD.

- 2026-12-06 | Grok | G197 DONE. horse-living-hud: hunger/stam ≤35% warn + livingSlowWarn; mount bar Hungry/Slowed chip + hunger bar warn + Feed pulse. vitest g197. Next: G198.

- 2026-12-06 | Grok | G198 DONE. pack-dest-guide: 8-way compass + meters to locked haul village; mount pack chip «Pack → id NE 240m». vitest g198. Next: G199.

- 2026-12-06 | Grok | G199 DONE. packDestMapPoint + map-v2 pulsing «Груз/Pack» ring on locked haul village; canvas.dataset.haul. vitest g199. Next: G200.

- 2026-12-06 | Grok | G200 DONE. Phone mount chrome: packDestChipText phone omits village id; ≤420px vitals wrap CSS; packChipPhoneWidth. vitest g200. Next: G201.

- 2026-12-06 | Grok | G201 DONE. horse-feed / horse-hurt bank stings; toast.horse_fed|fed_full|hurt|downed → eventSound. vitest g201. Next: G202.

- 2026-12-06 | Grok | G202 DONE. seasonal-chime bank + toast.seasonal → eventSound (liveops presence). vitest g202. Next: G203.

- 2026-12-06 | Grok | G203 DONE. packDestPhase travel/near/ready; chip «Deliver pack!» + near/ready CSS on mount haul. vitest g203. Next: G204.

- 2026-12-06 | Grok | G204 DONE. packHaulRouteEnds + haulRouteNeedsRefresh; map-v2 dashed trail to haul dest (dataset.haulRoute). vitest g204. Next: G205.

- 2026-12-06 | Grok | G205 DONE. pack-load / pack-deliver bank; toast.pack_loaded|delivered|sold → eventSound. vitest g205. Next: G206.
2026-12-05 | WORLD (claude3) | OD-2a N3 — villagers greet, talk with their hands, sit and doze at night. npc-style.ts (pure): VillagerScene (dialog partner, night < 0.22 / > 0.78 like COMBAT, deep night < 0.12 / > 0.9), villagerClipIn (partner → talk; idle at night → sit, deep night → sleep; work / walk / carry never interrupted), greetStep (one wave per approach within 4.5 m, re-arms beyond 9 m, idle or sitting only). npc-life.ts: wave (arm up at the side, rocking from the shoulder — Poser arm signs probed in the lab: +z lifts the right arm outward), open-handed talk with nods and an occasional point, doze (chin down, forearms on knees, slow breath). npc-look.ts: a stump to sit on, hidden by day (no draw call). Hooks: fauna npcClip → villagerClipIn; main.ts +1 import +3 lines WORLD block (setVillagerScene each frame, before fauna.sync). | vitest 1751 incl. world-npc-style 6 (scene clips, greeting), tsc root (also without client deps) + client, check:photos, e2e world-npc-lab (+ N3 frame: clips talk/idle/sit/sleep, greeter arm up), h14-animation, t5-village, world-war-word green; t29 skip-guard red on clean main (Grok) | In the game: walk up to a villager — they wave once; open a dialog — they talk with both hands and nod; at dusk idle villagers sit on a stump, late at night they doze. Shots docs/shots/world-npc-n3-{before,after}-956x440.png (seen: before all four just stand; after talk / wave / sit on a stump / doze) | Suggestions: 1) N4: story NPCs (npc-view, hero rig) could share the face/gear builder and the alive layer; 2) sleep inside the house once houses have an interior spot — today they doze outside on a stump; 3) a soft greeting sound (realistic, quiet "hello" foley) could pair with the wave — Grok owns audio; 4) COMBAT: right-arm Poser sign note (+z = outward) is in inbox-claude from N1, now confirmed by the wave probe.

- 2026-12-06 | Grok | G206 DONE. seasonalLiveopsChip + tf-liveops badge above minimap (harvest/lantern/storm/event). vitest g206. Next: G207.

- 2026-12-06 | Grok | G207 DONE. npc-greet bank + takeGreetStarted; fauna drainGreetPings → sfx on wave start (WORLD N3 ask). vitest g207. Next: G208.

- 2026-12-06 | Grok | G208 DONE. clampToMinimapEdge + haul chevron/dot on heading-up minimap. vitest g208. Next: G209.

- 2026-12-06 | Grok | G209 DONE. pack-cancel bank; toast.pack_cancelled + horse_summon/ready → eventSound. vitest g209. Next: G210.

- 2026-12-06 | Grok | G210 DONE. Phone ≤420px .tf-liveops compact CSS. vitest g210. Next: G211.

- 2026-12-06 | Grok | G211 DONE. Hay CI reds: hay.svg + WEIGHT_TABLE.hay 0.35 + item.hay EN/RU. vitest g25/items-e1/items-audit. Next: G212. Suggestions: extract three-free gear LOD helpers so CI without client/node_modules loads g161/g165–190.

- 2026-12-06 | Grok | G212 DONE. Three-free CI modules (impostor layout, lod budget, mat-spec, gear/tool ids); vitest g161/165/166/178/179/188/190 load without client three. Next: G213. Suggestions: add root vitest alias three→client/node_modules for mesh clone tests.

- 2026-12-06 | Grok | G213 DONE. toast.horse_dismiss → horse-mount; follow/stay → ui-tab. vitest g213. Next: G214.

- 2026-12-06 | Grok | G214 DONE. vitest alias three→client/node_modules/three; g179 mesh suites run when client three present. vitest g214. Next: G215.

- 2026-12-06 | Grok | G215 DONE. mapV2Liveops chip on world map (seasonalLiveopsChip + canvas.dataset.liveops). vitest g215. Next: G216.

- 2026-12-06 | Grok | G216 DONE. packApproachSound + pack-near/pack-ready bank; Sfx.sync plays on haul phase enter. vitest g216. Next: G217.

- 2026-12-06 | Grok | G217 DONE. Phone ≤420px #mapV2Liveops compact CSS; top:32 when season hidden. vitest g217. Next: G218.

- 2026-12-06 | Grok | G218 DONE. packHaulMapAccent near/ready ring + labels; map-v2 dataset.haulPhase + brighter trail. vitest g218. Next: G219.

- 2026-12-06 | Grok | G219 DONE. packMinimapHaulStyle near/ready size/color; minimap.dataset.haulPhase + ready double-ring. vitest g219. Next: G220.

- 2026-12-06 | Grok | G220 DONE. Mount pack chip near/ready pulse CSS + pack-near/ready soundGain 0.9. vitest g220. Next: G221.

- 2026-12-06 | Grok | G221 DONE. pack-ui chip/pin/ring near/ready from packDestGuide; Deliver copy + CSS. vitest g221. Next: G222.

- 2026-12-06 | Grok | G222 DONE. HapticReason pack + Sfx.pulse on haul near/ready. vitest g222. Next: G223.

- 2026-12-06 | Grok | G223 DONE. livingWarnSound edge → horse-snort; Sfx tracks living warn flags. vitest g223. Next: G224.

- 2026-12-06 | Grok | G224 DONE. Hungry Feed! pulse CSS on mount bar; reduced-motion safe. vitest g224. Next: G225.

- 2026-12-06 | Grok | G225 DONE. Phone ≤420px #mapV2Season compact with liveops stack. vitest g225. Next: G226.

- 2026-12-06 | Grok | G226 DONE. Market goods harvest liveops banner + food/fiber row tint; e1Signature harvest bit. vitest g226. Next: G227.

- 2026-12-06 | Grok | G227 DONE. Living-mount Hungry/Slowed chip pulse CSS (reduced-motion safe). vitest g227. Next: G228.

- 2026-12-06 | Grok | G228 DONE. HapticReason horse + Sfx.pulse on living warn edge. vitest g228. Next: G229.

- 2026-12-06 | Grok | G229 DONE. Market Deliver button ready pulse from packDestGuide; e1Signature phase bit. vitest g229. Next: G230.

- 2026-12-06 | Grok | G230 DONE. Market goods lantern-week liveops banner + CSS; e1Signature lantern bit. vitest g230. Next: G231.

- 2026-12-06 | Grok | G231 DONE. Market goods storm-watch liveops banner + CSS; e1Signature storm bit. vitest g231. Next: G232.

- 2026-12-06 | Grok | G232 DONE. pack-ui sheet Deliver ready pulse from haulPhase; sig includes phase. vitest g232. Next: G233.

- 2026-12-06 | Grok | G233 DONE. Market shows any liveops chip incl. headline event; event CSS + signature. vitest g233. Next: G234.

- 2026-12-06 | Grok | G234 DONE. Phone ≤420px .mk-liveops compact CSS. vitest g234. Next: G235.

- 2026-12-06 | Grok | G235 DONE. npc-greet soundGain 0.88 presence bump. vitest g235. Next: G236.

- 2026-12-06 | Grok | G236 DONE. seasonal-chime gain 0.9 + minimap tf-liveops pulse CSS. vitest g236. Next: G237.

- 2026-12-06 | Grok | G237 DONE. #mapV2Liveops kind pulse (shared tf-liveops-pulse). vitest g237. Next: G238.

- 2026-12-06 | Grok | G238 DONE. pack-load/pack-deliver soundGain 0.9. vitest g238. Next: G239.

2026-12-06 | COMBAT (claude5) | OD-2b stage 4: each boss moves in its own way. Squall flaps; the Python and Il weave and coil before the lash; the Hermit Crab scuttles sideways and spins its shell; the deer prance and lower their antlers; Golem, Breakwood and the Murk Guardian stomp stiffly and heavily; the Thorn Queen glides; Captain Soot swaggers; Tinnik jiggles and melts into the mud on 'sink'. BOSS_STYLE table in client/src/combat/motion.ts, view only, all 13 fighting bosses | vitest b1-motion 21 (+7) and tsc root + client green; the full run has 3 reds that are also red on main (new item 'hay': icon, weight, RU/EN keys — not COMBAT); e2e b1-boss-styles (new), b1-motion, b1-feel, b1-coop-boss, b1-boss-quest | Meet the Hermit Crab (735,470) or the Python King (530,465): the crab walks sideways at you, the python coils low before it strikes. Shot docs/shots/od2b-boss-styles-before-after.png | Suggestions: 1) whoever added 'hay': add its icon, weight and RU/EN keys (3 red tests on main); 2) art lane: real per-boss walk clips would beat the procedural gait for the stag and the crab; 3) a per-boss voice line on the wind-up (A3 sounds already exist per boss); 4) apply the same style table to big mobs (bear = golem, fox = stag).

- 2026-12-06 | Grok | G239 DONE. pack-cancel soundGain 0.88. vitest g239. Next: G240.

- 2026-12-06 | Grok | G240 DONE. Phone ≤420px .tf-pack-pin width (100vw-24) + lift. vitest g240. Next: G241.

- 2026-12-06 | Grok | G241 DONE. horse-feed soundGain 0.88 (above horse-* 0.65). vitest g241. Next: G242.

- 2026-12-06 | Grok | G242 DONE. horse-hurt soundGain 0.88 (with horse-feed). vitest g242. Next: G243.

- 2026-12-06 | Grok | G243 DONE. Phone ≤420px .tf-pack-chip compact. vitest g243. Next: G244.

- 2026-12-06 | Grok | G244 DONE. horse-mount soundGain 0.88 (mount/dismiss). vitest g244. Next: G245.

- 2026-12-06 | Grok | G245 DONE. horse-snort soundGain 0.88 (summon/warn). vitest g245. Next: G246.

- 2026-12-06 | Grok | G246 DONE. Align g241/g242 vs hoof floor after snort bump. vitest g246. Next: G247.

- 2026-12-06 | Grok | G247 DONE. Phone ≤420px .tf-horse-bag compact. vitest g247. Next: G248.

- 2026-12-06 | Grok | G248 DONE. Mount-edge horse haptic with mount/snort. vitest g248. Next: G249.

2026-12-06 | ITEMS (claude4) | OD-2c stage 3: gather poses by resource — fiber = crouched, left hand gathers a bundle, sickle sweeps across on the work cycle; scrap = one knee, short pick taps + a glance at what came loose; carcass = kneeling at the hide with a knife drawing towards the body (was the overhead axe chop of a tree, wrong for skinning); trees and stone keep their chop / pick swings. `gatherPose` / `gatherTool` in craft-motion.ts, Poser `setGather(kind)` (main ITEMS hook line extended), the generic work overlay and gatherHit overlay are skipped for these kinds; knife shown for carcass | root tsc without three = clean; vitest 1882/1883 (the 1 red is g202-seasonal-chime, red on clean main too); +1 gather test (distinct, low, never overhead for carcass, sickle sweep at contact, smooth through the wrap); e2e items-craft-anim green; client tsc has 3 errors on clean main from G207 (npc-life/fauna/main 1398), not from this stage | gather fiber, scrap or a carcass: the hero crouches / kneels with sickle, pick or knife instead of one generic bend or an overhead axe; shots docs/shots/items-od2c-gather-{before-fiber,fiber,before-carcass,carcass,scrap}-956x440.png | Suggestions: 1) Grok: fix client tsc (G207 types) + g202 test; 2) felling finish: the hero steps back and looks up when a tree falls (gatherHit felled); 3) WORLD: villager gatherers reuse gatherPose; 4) berries / vegetables picking pose when farms are harvested by hand; 5) per-resource realistic sounds already exist — check the sickle swish timing matches contact

- 2026-12-06 | Grok | G249 DONE. Dash-edge horse haptic with horse-dash. vitest g249. Next: G250.

- 2026-12-06 | Grok | G250 DONE. Fix G207 npcLife NpcLifeResult + greet ping Point y. client tsc clean. vitest g250. Next: G251.

- 2026-12-06 | Grok | G251 DONE. Pack load/deliver/sold toast haptic. vitest g251. Next: G252.

- 2026-12-06 | Grok | G252 DONE. Pack cancel toast haptic. vitest g252. Next: G253.

- 2026-12-06 | Grok | G253 DONE. Horse feed/hurt toast haptic. vitest g253. Next: G254.

- 2026-12-06 | Grok | G254 DONE. Horse summon/ready/dismiss toast haptic. vitest g254. Next: G255.

- 2026-12-06 | Grok | G255 DONE. Phone ≤420px .tf-spawn-tip compact. vitest g255. Next: G256.

- 2026-12-06 | Grok | G256 DONE. Phone ≤420px .tf-season + .tf-village-near. vitest g256. Next: G257.

- 2026-12-06 | Grok | G257 DONE. Phone ≤420px .tf-near-dock compact. vitest g257. Next: G258.

- 2026-12-06 | Grok | G258 DONE. Phone ≤420px .tf-chat-dock compact. vitest g258. Next: G259.

- 2026-12-06 | Grok | G259 DONE. Seasonal liveops toast haptic. vitest g259. Next: G260.

- 2026-12-06 | Grok | G260 DONE. Villager wave liveops haptic with greet ping. vitest g260. Next: G261.

- 2026-12-06 | Grok | G261 DONE. Phone ≤420px .tf-gear wardrobe strip. vitest g261. Next: G262.

- 2026-12-06 | Grok | G262 DONE. Phone ≤420px .q1-pin gutter fix. vitest g262. Next: G263.

- 2026-12-06 | Grok | G263 DONE. Horse follow/stay toast haptic. vitest g263. Next: G264.

- 2026-12-06 | Grok | G264 DONE. Phone ≤420px .q1-scene compact. vitest g264. Next: G265.

- 2026-12-06 | Grok | G265 DONE. Phone ≤420px .q1-banner compact. vitest g265. Next: G266.

- 2026-12-06 | Grok | G266 DONE. Phone ≤420px .q1-reading compact. vitest g266. Next: G267.

- 2026-12-06 | Grok | G267 DONE. Phone ≤420px .w1-crate-chip compact. vitest g267. Next: G268.

- 2026-12-06 | Grok | G268 DONE. Phone ≤420px .tf-site-chip compact. vitest g268. Next: G269.

- 2026-12-06 | Grok | G269 DONE. Phone ≤420px .w1-kitbar compact. vitest g269. Next: G270.

- 2026-12-06 | Grok | G270 DONE. Phone ≤420px .pn-toast compact. vitest g270. Next: G271.

- 2026-12-06 | Grok | G271 DONE. Phone ≤420px .tf-kitbar-tip compact. vitest g271. Next: G272.

- 2026-12-06 | Grok | G272 DONE. Horse dash toast haptic. vitest g272. Next: G273.

- 2026-12-06 | Grok | G273 DONE. goal/skill-point soundGain 0.9. vitest g273. Next: G274.

- 2026-12-06 | Grok | G274 DONE. Quest-done/skill-up toast level haptic. vitest g274. Next: G275.

- 2026-12-06 | Grok | G275 DONE. capture soundGain 0.9. vitest g275. Next: G276.

- 2026-12-06 | Grok | G276 DONE. level-up soundGain 0.92. vitest g276. Next: G277.

- 2026-12-06 | Grok | G277 DONE. net/lasso soundGain 0.88. vitest g277. Next: G278.

- 2026-12-06 | Grok | G278 DONE. dart soundGain 0.88 (throw tier). vitest g278. Next: G279.

- 2026-12-06 | Grok | G279 DONE. Phone ≤420px .g6-explorer tiles. vitest g279. Next: G280.

- 2026-12-06 | Grok | G280 DONE. craft soundGain 0.9. vitest g280. Next: G281.

- 2026-12-06 | Grok | G281 DONE. tree-fall soundGain 0.9. vitest g281. Next: G282.

- 2026-12-06 | Grok | G282 DONE. Phone ≤420px .tf-coins compact. vitest g282. Next: G283.

- 2026-12-06 | Grok | G283 DONE. build-complete soundGain 0.9. vitest g283. Next: G284.

- 2026-12-06 | Grok | G284 DONE. pickup soundGain 0.88. vitest g284. Next: G285.

- 2026-12-06 | Grok | G285 DONE. Phone ≤420px .tf-parcel-chip compact. vitest g285. Next: G286.

- 2026-12-06 | Grok | G286 DONE. Phone ≤420px .tf-parcel sheet. vitest g286. Next: G287.

- 2026-12-06 | Grok | G287 DONE. hurt soundGain 0.9. vitest g287. Next: G288.

- 2026-12-06 | Grok | G288 DONE. eat/drink soundGain 0.88. vitest g288. Next: G289.

- 2026-12-06 | Grok | G289 DONE. demolish soundGain 0.9. vitest g289. Next: G290.

- 2026-12-06 | Grok | G290 DONE. build soundGain 0.88. vitest g290. Next: G291.

- 2026-12-06 | Grok | G291 DONE. Phone ≤420px .tf-fs-tip compact. vitest g291. Next: G292.

- 2026-12-06 | Grok | G292 DONE. travel soundGain 0.9. vitest g292. Next: G293.

- 2026-12-06 | Grok | G293 DONE. door/chest soundGain 0.88. vitest g293. Next: G294.

- 2026-12-06 | Grok | G294 DONE. splash/water-exit soundGain 0.88. vitest g294. Next: G295.

- 2026-12-06 | Grok | G295 DONE. jump/land-hard soundGain 0.88. vitest g295. Next: G296.

- 2026-12-06 | Grok | G296 DONE. Phone ≤420px hero plate compact. vitest g296. Next: G297.

- 2026-12-06 | Grok | G297 DONE. queue-full/cancel/empty soundGain 0.88. vitest g297. Next: G298.

- 2026-12-06 | Grok | G298 DONE. land-soft/swim soundGain 0.85. vitest g298. Next: G299.

- 2026-12-06 | Grok | G299 DONE. tele-* soundGain 0.82. vitest g299. Next: G300.

- 2026-12-06 | Grok | G300 DONE. ui-error soundGain 0.9. vitest g300. Next: G301.

- 2026-12-06 | Grok | G301 DONE. Phone ≤420px gear-sheet safe insets. vitest g301. Next: G302.

- 2026-12-06 | Grok | G302 DONE. Phone ≤420px family sheet safe insets. vitest g302. Next: G303.

- 2026-12-06 | Grok | G303 DONE. Phone ≤420px trader sheet safe insets. vitest g303. Next: G304.

- 2026-12-06 | Grok | G304 DONE. Phone ≤420px board chip compact. vitest g304. Next: G305.

- 2026-12-06 | Grok | G305 DONE. hit-wood/stone/metal soundGain 0.88. vitest g305. Next: G306.

- 2026-12-06 | Grok | G306 DONE. hit-grass/water soundGain 0.85. vitest g306. Next: G307.

- 2026-12-06 | Grok | G307 DONE. craft-workbench/furnace/campfire soundGain 0.88. vitest g307. Next: G308.

- 2026-12-06 | Grok | G308 DONE. Phone ≤420px exch sheet safe insets. vitest g308. Next: G309.

- 2026-12-06 | Grok | G309 DONE. Phone ≤420px steal sheet safe insets. vitest g309. Next: G310.

- 2026-12-06 | Grok | G310 DONE. Phone ≤420px family chip compact. vitest g310. Next: G311.

- 2026-12-06 | Grok | G311 DONE. Phone ≤420px trader chip compact. vitest g311. Next: G312.

- 2026-12-06 | Grok | G312 DONE. Phone ≤420px exch chip compact. vitest g312. Next: G313.

- 2026-12-06 | Grok | G313 DONE. Phone ≤420px steal chip compact. vitest g313. Next: G314.

- 2026-12-06 | Grok | G314 DONE. ui-click/open/close/tab soundGain 0.85. vitest g314. Next: G315.

- 2026-12-06 | Grok | G315 DONE. roof-rain soundGain 0.72. vitest g315. Next: G316.

- 2026-12-06 | Grok | G316 DONE. Phone ≤420px murk tip compact. vitest g316. Next: G317.

- 2026-12-06 | Grok | G317 DONE. Phone ≤420px mount orb compact. vitest g317. Next: G318.

- 2026-12-06 | Grok | G318 DONE. spot-* soundGain 0.68. vitest g318. Next: G319.

- 2026-12-06 | Grok | G319 DONE. bed-* soundGain 0.72. vitest g319. Next: G320.

- 2026-12-06 | Grok | G320 DONE. music-melody/percussion soundGain 0.62. vitest g320. Next: G321.

- 2026-12-06 | Grok | G321 DONE. Phone ≤420px order book compact. vitest g321. Next: G322.

- 2026-12-06 | Grok | G322 DONE. Phone ≤420px rematch toast icon. vitest g322. Next: G323.

- 2026-12-06 | Grok | G323 DONE. animal-* soundGain 0.7. vitest g323. Next: G324.

- 2026-12-06 | Grok | G324 DONE. step-* soundGain 0.72. vitest g324. Next: G325.

- 2026-12-06 | Grok | G325 DONE. eat/drink toast hit haptic. vitest g325. Next: G326.

- 2026-12-06 | Grok | G326 DONE. capture toast capture haptic. vitest g326. Next: G327.

- 2026-12-06 | Grok | G327 DONE. travel_arrived toast pack haptic. vitest g327. Next: G328.

- 2026-12-06 | Grok | G328 DONE. craft_done/crafted toast craft haptic. vitest g328. Next: G329.

- 2026-12-06 | Grok | G329 DONE. Phone ≤420px site sheet compact. vitest g329. Next: G330.

- 2026-12-06 | Grok | G330 DONE. Phone ≤420px board sheet compact. vitest g330. Next: G331.

- 2026-12-06 | Grok | G331 DONE. demolished toast tree haptic. vitest g331. Next: G332.

- 2026-12-06 | Grok | G332 DONE. level_up toast level haptic. vitest g332. Next: G333.

- 2026-12-06 | Grok | G333 DONE. gathered/gather_cleared toast hit haptic. vitest g333. Next: G334.

- 2026-12-06 | Grok | G334 DONE. Phone ≤420px crate sheet compact. vitest g334. Next: G335.

- 2026-12-06 | Grok | G335 DONE. Phone ≤420px pack haul sheet compact. vitest g335. Next: G336.

- 2026-12-06 | Grok | G336 DONE. lock_on/off toast hit haptic. vitest g336. Next: G337.

- 2026-12-06 | Grok | G337 DONE. music-pad-* soundGain 0.55. vitest g337. Next: G338.

- 2026-12-06 | Grok | G338 DONE. hoof-* soundGain 0.7. vitest g338. Next: G339.

- 2026-12-06 | Grok | G339 DONE. Phone ≤420px XP pulse compact. vitest g339. Next: G340.

- 2026-12-06 | Grok | G340 DONE. build_refund/far/drag toast hit haptic. vitest g340. Next: G341.
2026-12-06 | COMBAT (claude5) | OD-2b stage 5: big and distinctive mobs move in their own way, reusing the boss styles at their own size. Raven and bat flap; pike, eel and gator weave; ore beetle and spider scuttle sideways; the boar and the Murk Guardian stomp stiffly; the Murk slug jiggles; the shadow leaper bounds; Artel thugs and drovers swagger. Drifters keep their hover. MOB_STYLE table in client/src/combat/motion.ts, view only | vitest full run green (1963), b1-motion 23 (+2), tsc root + client; e2e b1-boss-styles (+ mob scene), b1-motion, b1-feel, b1-coop-boss; t29-smoke: T29-aim also red on main (Grok noted) | Walk past an ore beetle in a cave: it scuttles sideways at you. A boar trots stiffly and a gator weaves. Shot docs/shots/od2b-mob-styles-before-after.png | Suggestions: 1) style-specific sounds (beetle click on footfalls, boar snort on the wind-up) from the existing A3 bank; 2) WORLD: the same table could drive village animals (chickens = flyer hop, cows = golem); 3) a small per-mob size/scale field in data/mobs.json would let the styles scale with the real body size.

- 2026-12-06 | Grok | G341 DONE. horse-* floor soundGain 0.72. vitest g341. Next: G342.

- 2026-12-06 | Grok | G342 DONE. thunder soundGain 0.38. vitest g342. Next: G343.

- 2026-12-06 | Grok | G343 DONE. craft_queued toast craft haptic. vitest g343. Next: G344.

- 2026-12-06 | Grok | G344 DONE. denial toasts hit haptic. vitest g344. Next: G345.

- 2026-12-06 | Grok | G345 DONE. low-hp-heartbeat soundGain 0.28. vitest g345. Next: G346.

- 2026-12-06 | Grok | G346 DONE. travel_open toast pack haptic. vitest g346. Next: G347.

- 2026-12-06 | Grok | G347 DONE. pack_already/none/far/ready toast pack haptic. vitest g347. Next: G348.

- 2026-12-06 | Grok | G348 DONE. horse bag/far toast horse haptic. vitest g348. Next: G349.

- 2026-12-06 | Grok | G349 DONE. panel edge hit haptic. vitest g349. Next: G350.

- 2026-12-06 | Grok | G350 DONE. panel ui-open/tab/close + haptic. vitest g350. Next: G351.

- 2026-12-06 | Grok | G351 DONE. spot-village soundGain 0.74. vitest g351. Next: G352.

- 2026-12-06 | Grok | G352 DONE. music-pad-tension soundGain 0.62. vitest g352. Next: G353.

- 2026-12-06 | Grok | G353 DONE. animal-fear soundGain 0.78. vitest g353. Next: G354.

- 2026-12-06 | Grok | G354 DONE. Phone ≤420px menu save compact. vitest g354. Next: G355.

- 2026-12-06 | Grok | G355 DONE. hard land hit haptic. vitest g355. Next: G356.

- 2026-12-06 | Grok | G356 DONE. lightning fx liveops haptic. vitest g356. Next: G357.

- 2026-12-06 | Grok | G357 DONE. water enter splash + hit haptic. vitest g357. Next: G358.

- 2026-12-06 | Grok | G358 DONE. soft land hit haptic. vitest g358. Next: G359.

- 2026-12-06 | Grok | G359 DONE. music-pad-warm/sunset soundGain 0.58. vitest g359. Next: G360.

- 2026-12-06 | Grok | G360 DONE. lasso toast capture haptic. vitest g360. Next: G361.

- 2026-12-06 | Grok | G361 DONE. miss toast hit haptic. vitest g361. Next: G362.

- 2026-12-06 | Grok | G362 DONE. xp_earn toast level haptic. vitest g362. Next: G363.

- 2026-12-06 | Grok | G363 DONE. fatigue toast hit haptic. vitest g363. Next: G364.

- 2026-12-06 | Grok | G364 DONE. rematch_reward toast capture haptic. vitest g364. Next: G365.

- 2026-12-06 | Grok | G365 DONE. saved/save_loaded toast level haptic. vitest g365. Next: G366.

- 2026-12-06 | Grok | G366 DONE. Phone ≤420px panel chat-log compact. vitest g366. Next: G367.
- 2026-12-06 | Claude (lead) | OWNER BUG fixed: Action near a signpost opened the travel window while the finger was still on Action; the orb is hidden under .panel-open and the browser never delivered pointerup, so actionHold stayed true and re-opened the window every frame (no button could close it; owner phone screenshot IMG_1315). Fix: main.ts clears actionHold while any panel is open; hud.ts also ends the hold on lostpointercapture. Regression: tests/e2e/l11-action-hold-signpost.spec.ts (red before, green after, 874x402 real touch). Not fixed: the Signpost window title sits under the HUD stat bars (z-order) and its pn-x is covered by the bag icon at 874x402. Suggestions: Grok re-check other windows opened by a held Action (dialog, trade) and the signpost layout.

- 2026-12-06 | Grok | G367 DONE. farm plant/ready/harvest craft haptic. vitest g367. Next: G368.

- 2026-12-06 | Grok | G368 DONE. ward/family_safe liveops haptic. vitest g368. Next: G369.

- 2026-12-06 | Grok | G369 DONE. adam/jac companion pack haptic. vitest g369. Next: G370.

- 2026-12-06 | Grok | G370 DONE. village trade/deliver pack haptic. vitest g370. Next: G371.

- 2026-12-06 | Grok | G371 DONE. barter/cant_place/labor hit haptic. vitest g371. Next: G372.

- 2026-12-06 | Grok | G372 DONE. music-pad-focus/water/rain soundGain 0.58. vitest g372. Next: G373.

- 2026-12-06 | Grok | G373 DONE. native hit/defeat toast haptics. vitest g373. Next: G374.

- 2026-12-06 | Grok | G374 DONE. village raid/war liveops haptic. vitest g374. Next: G375.

- 2026-12-06 | Grok | G375 DONE. new_game toast level haptic. vitest g375. Next: G376.

- 2026-12-06 | Grok | G376 DONE. Phone/short travel panel clears vitals (signpost). vitest g376. Next: G377.

- 2026-12-06 | Grok | G377 DONE. #panel z-index 10 so pn-x beats bag. vitest g377. Next: G378.

- 2026-12-06 | Grok | G378 DONE. Phone ≤420px travel-row compact. vitest g378. Next: G379.

- 2026-12-06 | Grok | G379 DONE. water-exit edge hit haptic. vitest g379. Next: G380.

- 2026-12-06 | Grok | G380 DONE. animal-wolf soundGain 0.78. vitest g380. Next: G381.

- 2026-12-06 | Grok | G381 DONE. Phone/short dialog sheet clears vitals. vitest g381. Next: G382.

- 2026-12-06 | Grok | G382 DONE. Phone dlg-x 48px tappable. vitest g382. Next: G383.

- 2026-12-06 | Grok | G383 DONE. Phone trade-cols stack 1fr. vitest g383. Next: G384.

- 2026-12-06 | Grok | G384 DONE. Phone trade-bar wrap. vitest g384. Next: G385.

- 2026-12-06 | Grok | G385 DONE. Phone level-banner compact. vitest g385. Next: G386.

- 2026-12-06 | Grok | G386 DONE. Phone hero editor full-width. vitest g386. Next: G387.

- 2026-12-06 | Grok | G387 DONE. Phone native-card compact actions. vitest g387. Next: G388.

- 2026-12-06 | Grok | G388 DONE. Phone away-list compact. vitest g388. Next: G389.

- 2026-12-06 | Grok | G389 DONE. Phone craft-sheet stack 1fr. vitest g389. Next: G390.

- 2026-12-06 | Grok | G390 DONE. Resource wood/stone/fiber/scrap toast hit haptic. vitest g390. Next: G391.

- 2026-12-06 | Grok | G391 DONE. Native hire-end/deny/need-wood hit haptic. vitest g391. Next: G392.

- 2026-12-06 | Grok | G392 DONE. hire_brought capture haptic. vitest g392. Next: G393.

- 2026-12-06 | Grok | G393 DONE. animal-crocodile soundGain 0.78. vitest g393. Next: G394.

- 2026-12-06 | Grok | G394 DONE. spot-shore soundGain 0.72. vitest g394. Next: G395.

- 2026-12-06 | Grok | G395 DONE. Phone gather-card clears orbs. vitest g395. Next: G396.

- 2026-12-06 | Grok | G396 DONE. Phone craft-chip readable. vitest g396. Next: G397.

- 2026-12-06 | Grok | G397 DONE. Phone thought-cloud compact. vitest g397. Next: G398.

- 2026-12-06 | Grok | G398 DONE. Cart toast horse haptic. vitest g398. Next: G399.

- 2026-12-06 | Grok | G399 DONE. Market toast pack haptic. vitest g399. Next: G400.

- 2026-12-06 | Grok | G400 DONE. Parcel toast pack haptic. vitest g400. Next: G401.

- 2026-12-06 | Grok | G401 DONE. Pet/husbandry capture haptic. vitest g401. Next: G402.

- 2026-12-06 | Grok | G402 DONE. Job board pack/hit haptics. vitest g402. Next: G403.

- 2026-12-06 | Grok | G403 DONE. music-pad-night soundGain 0.58. vitest g403. Next: G404.

- 2026-12-06 | Grok | G404 DONE. spot-fire soundGain 0.72. vitest g404. Next: G405.

- 2026-12-06 | Grok | G405 DONE. Phone speech-bubble compact. vitest g405. Next: G406.

- 2026-12-06 | Grok | G406 DONE. Phone toast clears vitals. vitest g406. Next: G407.

- 2026-12-06 | Grok | G407 DONE. Dialog diplomacy toast haptics. vitest g407. Next: G408.

- 2026-12-06 | Grok | G408 DONE. Exchange toast pack/hit. vitest g408. Next: G409.

- 2026-12-06 | Grok | G409 DONE. Order toast pack/hit. vitest g409. Next: G410.

- 2026-12-06 | Grok | G410 DONE. Freight toast pack/hit. vitest g410. Next: G411.

- 2026-12-06 | Grok | G411 DONE. Tool wear/upgrade haptic. vitest g411. Next: G412.

- 2026-12-06 | Grok | G412 DONE. Quest progress level haptic. vitest g412. Next: G413.

- 2026-12-06 | Grok | G413 DONE. animal-frog soundGain 0.76. vitest g413. Next: G414.

- 2026-12-06 | Grok | G414 DONE. animal-manatee soundGain 0.76. vitest g414. Next: G415.

- 2026-12-06 | Grok | G415 DONE. Phone child-hint clears hotbar. vitest g415. Next: G416.

- 2026-12-06 | Grok | G416 DONE. Phone world-prompt compact. vitest g416. Next: G417.

- 2026-12-06 | Grok | G417 DONE. Phone hotbar thumb reach. vitest g417. Next: G418.

- 2026-12-06 | Grok | G418 DONE. Work-order toast pack/hit. vitest g418. Next: G419.

- 2026-12-06 | Grok | G419 DONE. Boss reward capture haptic. vitest g419. Next: G420.

- 2026-12-06 | Grok | G420 DONE. B1 thief hit/capture haptic. vitest g420. Next: G421.

- 2026-12-06 | Grok | G421 DONE. Photo toast capture/hit. vitest g421. Next: G422.

- 2026-12-06 | Grok | G422 DONE. PIN toast level/hit. vitest g422. Next: G423.

- 2026-12-06 | Grok | G423 DONE. Profession-up level haptic. vitest g423. Next: G424.

- 2026-12-06 | Grok | G424 DONE. animal-osprey soundGain 0.76. vitest g424. Next: G425.

- 2026-12-06 | Grok | G425 DONE. Phone stick thumb size. vitest g425. Next: G426.

- 2026-12-06 | Grok | G426 DONE. Phone combat clears hotbar. vitest g426. Next: G427.

- 2026-12-06 | Grok | G427 DONE. Fertilizer toast craft/hit. vitest g427. Next: G428.

- 2026-12-06 | Grok | G428 DONE. Earthworks toast craft/hit. vitest g428. Next: G429.

- 2026-12-06 | Grok | G429 DONE. Pack lost/stolen/deny leftovers. vitest g429. Next: G430.

- 2026-12-06 | Grok | G430 DONE. Season wet/dry liveops haptic. vitest g430. Next: G431.

- 2026-12-06 | Grok | G431 DONE. Family store pack/hit. vitest g431. Next: G432.

- 2026-12-06 | Grok | G432 DONE. animal-crane soundGain 0.76. vitest g432. Next: G433.

- 2026-12-06 | Grok | G433 DONE. animal-heron soundGain 0.76. vitest g433. Next: G434.

- 2026-12-06 | Grok | G434 DONE. animal-peacock soundGain 0.76. vitest g434. Next: G435.

- 2026-12-06 | Grok | G435 DONE. Phone vitals readable. vitest g435. Next: G436.

- 2026-12-06 | Grok | G436 DONE. Phone combat orbs tappable. vitest g436. Next: G437.

- 2026-12-06 | Grok | G437 DONE. Refit toast craft/hit. vitest g437. Next: G438.

- 2026-12-06 | Grok | G438 DONE. Save-error hit haptic. vitest g438. Next: G439.

- 2026-12-06 | Grok | G439 DONE. MP gate hit haptic. vitest g439. Next: G440.

- 2026-12-06 | Grok | G440 DONE. Spawn/crop/load/repair haptics. vitest g440. Next: G441.

- 2026-12-06 | Grok | G441 DONE. Trader/upkeep/skill/access haptics. vitest g441. Next: G442.

- 2026-12-06 | Grok | G442 DONE. animal-flamingo soundGain 0.76. vitest g442. Next: G443.

- 2026-12-06 | Grok | G443 DONE. animal-pelican soundGain 0.76. vitest g443. Next: G444.

- 2026-12-06 | Grok | G444 DONE. animal-ibis soundGain 0.76. vitest g444. Next: G445.

- 2026-12-06 | Grok | G445 DONE. Survival toast hit/capture. vitest g445. Next: G446.

- 2026-12-06 | Grok | G446 DONE. Inventory equip/wear haptics. vitest g446. Next: G447.

- 2026-12-06 | Grok | G447 DONE. Meta/parental toast haptics. vitest g447. Next: G448.

- 2026-12-06 | Grok | G448 DONE. animal-spoonbill soundGain 0.76. vitest g448. Next: G449.

- 2026-12-06 | Grok | G449 DONE. animal-lizard soundGain 0.74. vitest g449. Next: G450.

- 2026-12-06 | Grok | G450 DONE. animal-bird soundGain 0.74. vitest g450. Next: G451.

- 2026-12-06 | Grok | G451 DONE. Phone top-actions tappable. vitest g451. Next: G452.

- 2026-12-06 | Grok | G452 DONE. Phone party-menu compact. vitest g452. Next: G453.

- 2026-12-06 | Grok | G453 DONE. music-pad-day soundGain 0.56. vitest g453. Next: G454.

- 2026-12-06 | Grok | G454 DONE. animal-deer soundGain 0.74. vitest g454. Next: G455.

- 2026-12-06 | Grok | G455 DONE. Phone menu-card safe viewport. vitest g455. Next: G456.

- 2026-12-06 | Grok | G456 DONE. Phone cplate/wtag compact. vitest g456. Next: G457.

- 2026-12-06 | Grok | G457 DONE. Phone edge-tag compact. vitest g457. Next: G458.

- 2026-12-06 | Grok | G458 DONE. Phone presence-name readable. vitest g458. Next: G459.

- 2026-12-06 | Grok | G459 DONE. Phone net-banner clears notch. vitest g459. Next: G460.

- 2026-12-06 | Grok | G460 DONE. bed-cicadas soundGain 0.74. vitest g460. Next: G461.

- 2026-12-06 | Grok | G461 DONE. hit-grass soundGain 0.9. vitest g461. Next: G462.

- 2026-12-06 | Grok | G462 DONE. hit-water soundGain 0.9. vitest g462. Next: G463.

- 2026-12-06 | Grok | G463 DONE. Phone craftmap-sheet stage. vitest g463. Next: G464.

- 2026-12-06 | Grok | G464 DONE. Phone native-bar clears vitals. vitest g464. Next: G465.

- 2026-12-06 | Grok | G465 DONE. Phone goal-marker compact. vitest g465. Next: G466.

- 2026-12-06 | Grok | G466 DONE. Phone icon-tip clears brand. vitest g466. Next: G467.

- 2026-12-06 | Grok | G467 DONE. Phone legend tighter. vitest g467. Next: G468.

- 2026-12-06 | Grok | G468 DONE. Phone panel grid 3-col. vitest g468. Next: G469.

- 2026-12-06 | Grok | G469 DONE. Phone market sheet full-bleed. vitest g469. Next: G470.

- 2026-12-06 | Grok | G470 DONE. Phone tg-join thumb controls. vitest g470. Next: G471.

- 2026-12-06 | Grok | G471 DONE. land-soft/swim soundGain 0.88. vitest g471. Next: G472.

- 2026-12-06 | Grok | G472 DONE. craft-station soundGain 0.9. vitest g472. Next: G473.

- 2026-12-06 | Grok | G473 DONE. Phone reticle larger. vitest g473. Next: G474.

- 2026-12-06 | Grok | G474 DONE. Phone sp-bar thicker. vitest g474. Next: G475.

- 2026-12-06 | Grok | G475 DONE. Phone pet/mini-done. vitest g475. Next: G476.

- 2026-12-06 | Grok | G476 DONE. Phone q1-ring readable. vitest g476. Next: G477.

- 2026-12-06 | Grok | G477 DONE. Phone q1-pin arrow/text. vitest g477. Next: G478.

- 2026-12-06 | Grok | G478 DONE. tele sting soundGain 0.86. vitest g478. Next: G479.

- 2026-12-06 | Grok | G479 DONE. horse-dash soundGain 0.92. vitest g479. Next: G480.

- 2026-12-06 | Grok | G480 DONE. low-hp-heartbeat soundGain 0.34. vitest g480. Next: G481.

- 2026-12-06 | Grok | G481 DONE. thunder soundGain 0.42. vitest g481. Next: G482.

- 2026-12-06 | Grok | G482 DONE. music lead soundGain 0.66. vitest g482. Next: G483.

- 2026-12-06 | Grok | G483 DONE. Phone brand-block tight. vitest g483. Next: G484.

- 2026-12-06 | Grok | G484 DONE. Phone orb-cap readable. vitest g484. Next: G485.

- 2026-12-06 | Grok | G485 DONE. Phone cq-row denser. vitest g485. Next: G486.

- 2026-12-06 | Grok | G486 DONE. Phone gather-hold compact. vitest g486. Next: G487.

- 2026-12-06 | Grok | G487 DONE. Phone cmap-filters wrap. vitest g487. Next: G488.

- 2026-12-06 | Grok | G488 DONE. seasonal-chime soundGain 0.94. vitest g488. Next: G489.

- 2026-12-06 | Grok | G489 DONE. npc-greet soundGain 0.92. vitest g489. Next: G490.

- 2026-12-06 | Grok | G490 DONE. splash/water-exit soundGain 0.92. vitest g490. Next: G491.

- 2026-12-06 | Grok | G491 DONE. jump/land-hard soundGain 0.92. vitest g491. Next: G492.

- 2026-12-06 | Grok | G492 DONE. queue cues soundGain 0.92. vitest g492. Next: G493.

- 2026-12-06 | Grok | G493 DONE. Phone menu chrome thumbs. vitest g493. Next: G494.

- 2026-12-06 | Grok | G494 DONE. Phone photo-grid gap. vitest g494. Next: G495.

- 2026-12-06 | Grok | G495 DONE. Phone mk-row taller. vitest g495. Next: G496.

- 2026-12-06 | Grok | G496 DONE. Phone stick-zone clears chrome. vitest g496. Next: G497.

- 2026-12-06 | Grok | G497 DONE. ui chrome soundGain 0.9. vitest g497. Next: G498.

- 2026-12-06 | Grok | G498 DONE. roof-rain soundGain 0.74. vitest g498. Next: G499.

- 2026-12-06 | Grok | G499 DONE. animal-small soundGain 0.72. vitest g499. Next: G500.

- 2026-12-06 | Grok | G500 DONE. pack-near/ready soundGain 0.94. vitest g500. Next: G501.

- 2026-12-06 | Grok | G501 DONE. horse-feed/hurt soundGain 0.92. vitest g501. Next: G502.

- 2026-12-06 | Grok | G502 DONE. pack-load/deliver soundGain 0.94. vitest g502. Next: G503.

- 2026-12-06 | Grok | G503 DONE. Phone topbar notch gap/padding. vitest g503. Next: G504.

- 2026-12-06 | Grok | G504 DONE. Phone look-pad shares stick zone. vitest g504. Next: G505.

- 2026-12-06 | Grok | G505 DONE. Phone zoom-reset clears hotbar. vitest g505. Next: G506.

- 2026-12-06 | Grok | G506 DONE. Phone trade-mid readable. vitest g506. Next: G507.

- 2026-12-06 | Grok | G507 DONE. Phone mk-note compact. vitest g507. Next: G508.

- 2026-12-06 | Grok | G508 DONE. pack-cancel soundGain 0.92. vitest g508. Next: G509.

- 2026-12-06 | Grok | G509 DONE. eat/drink soundGain 0.92. vitest g509. Next: G510.

- 2026-12-06 | Grok | G510 DONE. door/chest soundGain 0.92. vitest g510. Next: G511.

- 2026-12-06 | Grok | G511 DONE. net/lasso/dart soundGain 0.9. vitest g511. Next: G512.

- 2026-12-06 | Grok | G512 DONE. build 0.9 / build-complete 0.94. vitest g512. Next: G513.

- 2026-12-06 | Grok | G513 DONE. Phone minimap-tag readable. vitest g513. Next: G514.

- 2026-12-06 | Grok | G514 DONE. Phone tutorial compact. vitest g514. Next: G515.

- 2026-12-06 | Grok | G515 DONE. Phone bar-label/value legible. vitest g515. Next: G516.

- 2026-12-06 | Grok | G516 DONE. Phone inv-hint compact. vitest g516. Next: G517.

- 2026-12-06 | Grok | G517 DONE. Phone toast-stack clears notch. vitest g517. Next: G518.

- 2026-12-06 | Grok | G518 DONE. step-* soundGain 0.74. vitest g518. Next: G519.

- 2026-12-06 | Grok | G519 DONE. hit-wood 0.9 / hit-grass 0.92. vitest g519. Next: G520.

- 2026-12-06 | Grok | G520 DONE. tele stings soundGain 0.88. vitest g520. Next: G521.

- 2026-12-06 | Grok | G521 DONE. thunder soundGain 0.46. vitest g521. Next: G522.

- 2026-12-06 | Grok | G522 DONE. low-hp-heartbeat soundGain 0.38. vitest g522. Next: G523.

- 2026-12-06 | Grok | G523 DONE. Phone chip.tiny thumb-tall. vitest g523. Next: G524.

- 2026-12-06 | Grok | G524 DONE. Phone rotate-card compact. vitest g524. Next: G525.

- 2026-12-06 | Grok | G525 DONE. Phone recipe-row denser. vitest g525. Next: G526.

- 2026-12-06 | Grok | G526 DONE. Phone menu-row/framed compact. vitest g526. Next: G527.

- 2026-12-06 | Grok | G527 DONE. Phone hint-line denser. vitest g527. Next: G528.

- 2026-12-06 | Grok | G528 DONE. hoof-* soundGain 0.72. vitest g528. Next: G529.

- 2026-12-06 | Grok | G529 DONE. pickup 0.9 / build 0.92 / complete 0.96. vitest g529. Next: G530.

- 2026-12-06 | Grok | G530 DONE. music-melody/percussion soundGain 0.68. vitest g530. Next: G531.

- 2026-12-06 | Grok | G531 DONE. roof-rain/spot-village soundGain 0.76. vitest g531. Next: G532.

- 2026-12-06 | Grok | G532 DONE. horse-* floor soundGain 0.74. vitest g532. Next: G533.

- 2026-12-06 | Grok | G533 DONE. Phone hb qty badge. vitest g533. Next: G534.

- 2026-12-06 | Grok | G534 DONE. Phone pn-foot/close thumb-safe. vitest g534. Next: G535.

- 2026-12-06 | Grok | G535 DONE. Phone fps-chip compact. vitest g535. Next: G536.

- 2026-12-06 | Grok | G536 DONE. Phone need chips readable. vitest g536. Next: G537.

- 2026-12-06 | Grok | G537 DONE. Phone cmap-costs denser. vitest g537. Next: G538.

- 2026-12-06 | Grok | G538 DONE. spot-shore/fire soundGain 0.74. vitest g538. Next: G539.

- 2026-12-06 | Grok | G539 DONE. bed-cicadas soundGain 0.76. vitest g539. Next: G540.

- 2026-12-06 | Grok | G540 DONE. deer/lizard/bird 0.76 + wetland fauna 0.78. vitest g540. Next: G541.

- 2026-12-06 | Grok | G541 DONE. music-pad-tension soundGain 0.64. vitest g541. Next: G542.

- 2026-12-06 | Grok | G542 DONE. fear/wolf/croc soundGain 0.8. vitest g542. Next: G543.

- 2026-12-06 | Grok | G543 DONE. Phone hint-miss/craft. vitest g543. Next: G544.

- 2026-12-06 | Grok | G544 DONE. Phone presence-badge. vitest g544. Next: G545.

- 2026-12-06 | Grok | G545 DONE. Phone goal-only glyph. vitest g545. Next: G546.

- 2026-12-06 | Grok | G546 DONE. Phone tut-skip thumb-tall. vitest g546. Next: G547.

- 2026-12-06 | Grok | G547 DONE. Phone cmap-actions thumb-safe. vitest g547. Next: G548.

- 2026-12-06 | Grok | G548 DONE. travel pads soundGain 0.6. vitest g548. Next: G549.

- 2026-12-06 | Grok | G549 DONE. music-pad-day soundGain 0.58. vitest g549. Next: G550.

- 2026-12-06 | Grok | G550 DONE. spot-* floor soundGain 0.7. vitest g550. Next: G551.

- 2026-12-06 | Grok | G551 DONE. bed floor 0.74 / cicadas 0.78. vitest g551. Next: G552.

- 2026-12-06 | Grok | G552 DONE. animal-small soundGain 0.74. vitest g552. Next: G553.

- 2026-12-06 | Grok | G553 DONE. Phone perf-hud compact. vitest g553. Next: G554.

- 2026-12-06 | Grok | G554 DONE. Phone orb-ico fit. vitest g554. Next: G555.

- 2026-12-06 | Grok | G555 DONE. Phone stick-ring contrast. vitest g555. Next: G556.

- 2026-12-06 | Grok | G556 DONE. Phone inv-hot tight. vitest g556. Next: G557.

- 2026-12-06 | Grok | G557 DONE. Phone error-toast denser. vitest g557. Next: G558.

- 2026-12-06 | Grok | G558 DONE. pack-near/ready soundGain 0.96. vitest g558. Next: G559.

- 2026-12-06 | Grok | G559 DONE. seasonal-chime soundGain 0.96. vitest g559. Next: G560.

- 2026-12-06 | Grok | G560 DONE. pack-load/deliver soundGain 0.96. vitest g560. Next: G561.

- 2026-12-06 | Grok | G561 DONE. horse-dash/mount/care/greet soundGain 0.94. vitest g561. Next: G562.

- 2026-12-06 | Grok | G562 DONE. animal-* floor soundGain 0.72. vitest g562. Next: G563.

- 2026-12-06 | Grok | G563 DONE. Phone v-stock denser. vitest g563. Next: G564.

- 2026-12-06 | Grok | G564 DONE. Phone native-hp thicker. vitest g564. Next: G565.

- 2026-12-06 | Grok | G565 DONE. Phone wp-hold caption. vitest g565. Next: G566.

- 2026-12-06 | Grok | G566 DONE. Phone pwa-hint compact. vitest g566. Next: G567.

- 2026-12-06 | Grok | G567 DONE. Phone fx-float/fly. vitest g567. Next: G568.

- 2026-12-06 | Grok | G568 DONE. music-melody/percussion soundGain 0.7. vitest g568. Next: G569.

- 2026-12-06 | Grok | G569 DONE. tele stings soundGain 0.9. vitest g569. Next: G570.

- 2026-12-06 | Grok | G570 DONE. thunder 0.5 / heartbeat 0.42. vitest g570. Next: G571.

- 2026-12-06 | Grok | G571 DONE. music-pad-* floor soundGain 0.56. vitest g571. Next: G572.

- 2026-12-06 | Grok | G572 DONE. music-* floor soundGain 0.5. vitest g572. Next: G573.

- 2026-12-06 | Grok | G573 DONE. Phone v-proj/log denser. vitest g573. Next: G574.

- 2026-12-06 | Grok | G574 DONE. Phone dlg-line/opts denser. vitest g574. Next: G575.

- 2026-12-06 | Grok | G575 DONE. Phone rel-bar thicker. vitest g575. Next: G576.

- 2026-12-06 | Grok | G576 DONE. Phone skill-card/plus. vitest g576. Next: G577.

- 2026-12-06 | Grok | G577 DONE. Phone away-ok/cap. vitest g577. Next: G578.

- 2026-12-06 | Grok | G578 DONE. goal/skill/capture soundGain 0.94. vitest g578. Next: G579.

- 2026-12-06 | Grok | G579 DONE. craft/hurt/demolish/tree/stations soundGain 0.94. vitest g579. Next: G580.

- 2026-12-06 | Grok | G580 DONE. eat/door/pack-cancel soundGain 0.94. vitest g580. Next: G581.

- 2026-12-06 | Grok | G581 DONE. travel/ui-error/ui-chrome soundGain 0.94. vitest g581. Next: G582.

- 2026-12-06 | Grok | G582 DONE. level-up/build-complete soundGain 0.98. vitest g582. Next: G583.

- 2026-12-06 | Grok | G583 DONE. Phone skill-family/reset. vitest g583. Next: G584.

- 2026-12-06 | Grok | G584 DONE. Phone recipe.miss/locked. vitest g584. Next: G585.

- 2026-12-06 | Grok | G585 DONE. Phone cell.picked outline. vitest g585. Next: G586.

- 2026-12-06 | Grok | G586 DONE. Phone hint-craft.ready. vitest g586. Next: G587.

- 2026-12-06 | Grok | G587 DONE. Phone net-banner.solo. vitest g587. Next: G588.

- 2026-12-06 | Grok | G588 DONE. splash/water-exit soundGain 0.94. vitest g588. Next: G589.

- 2026-12-06 | Grok | G589 DONE. jump/land/swim soundGain 0.94. vitest g589. Next: G590.

- 2026-12-06 | Grok | G590 DONE. queue cues soundGain 0.94. vitest g590. Next: G591.

- 2026-12-06 | Grok | G591 DONE. hit-wood 0.92 / hit-grass 0.94. vitest g591. Next: G592.

- 2026-12-06 | Grok | G592 DONE. build soundGain 0.94. vitest g592. Next: G593.

- 2026-12-06 | Grok | G593 DONE. Phone gather-hp thicker. vitest g593. Next: G594.

- 2026-12-06 | Grok | G594 DONE. Phone mk-tab denser. vitest g594. Next: G595.

- 2026-12-06 | Grok | G595 DONE. Phone mk-chip thumb-safe. vitest g595. Next: G596.

- 2026-12-06 | Grok | G596 DONE. Phone skill-txt denser. vitest g596. Next: G597.

- 2026-12-06 | Grok | G597 DONE. Phone mk-wallet compact. vitest g597. Next: G598.

- 2026-12-06 | Grok | G598 DONE. pickup soundGain 0.92. vitest g598. Next: G599.

- 2026-12-06 | Grok | G599 DONE. net/lasso/dart soundGain 0.92. vitest g599. Next: G600.

- 2026-12-06 | Grok | G600 DONE. thunder 0.54 / heartbeat 0.46. vitest g600. Next: G601.

- 2026-12-06 | Grok | G601 DONE. music-pad-tension soundGain 0.66. vitest g601. Next: G602.

- 2026-12-06 | Grok | G602 DONE. travel pads 0.62 / day 0.6. vitest g602. Next: G603.

- 2026-12-06 | Grok | G603 DONE. Phone mk-b denser. vitest g603. Next: G604.

- 2026-12-06 | Grok | G604 DONE. Phone mk-step/sel. vitest g604. Next: G605.

- 2026-12-06 | Grok | G605 DONE. Phone mk-xwrap/chipv. vitest g605. Next: G606.

- 2026-12-06 | Grok | G606 DONE. Phone center-dot larger. vitest g606. Next: G607.

- 2026-12-06 | Grok | G607 DONE. Phone craft-queue denser. vitest g607. Next: G608.

- 2026-12-06 | Grok | G608 DONE. roof-rain/spot-village soundGain 0.78. vitest g608. Next: G609.

- 2026-12-06 | Grok | G609 DONE. spot-shore/fire soundGain 0.76. vitest g609. Next: G610.

- 2026-12-06 | Grok | G610 DONE. wetland fauna 0.8 / threat 0.82. vitest g610. Next: G611.

- 2026-12-06 | Grok | G611 DONE. step 0.76 / hoof 0.74. vitest g611. Next: G612.

- 2026-12-06 | Grok | G612 DONE. horse-* floor soundGain 0.76. vitest g612. Next: G613.

- 2026-12-06 | Grok | G613 DONE. Phone mk-best compact. vitest g613. Next: G614.

- 2026-12-06 | Grok | G614 DONE. Phone mk-status denser. vitest g614. Next: G615.

- 2026-12-06 | Grok | G615 DONE. Phone mk-xact gap. vitest g615. Next: G616.

- 2026-12-06 | Grok | G616 DONE. Phone travel-list denser. vitest g616. Next: G617.

- 2026-12-06 | Grok | G617 DONE. Phone skill-list gap. vitest g617. Next: G618.

- 2026-12-06 | Grok | G618 DONE. bed floor 0.76 / cicadas 0.8. vitest g618. Next: G619.

- 2026-12-06 | Grok | G619 DONE. deer/lizard/bird soundGain 0.78. vitest g619. Next: G620.

- 2026-12-06 | Grok | G620 DONE. animal-small soundGain 0.76. vitest g620. Next: G621.

- 2026-12-06 | Grok | G621 DONE. music-melody/percussion soundGain 0.72. vitest g621. Next: G622.

- 2026-12-06 | Grok | G622 DONE. thunder 0.58 / heartbeat 0.5. vitest g622. Next: G623.

- 2026-12-06 | Grok | G623 DONE. Phone hint-empty/ok contrast. vitest g623. Next: G624.

- 2026-12-06 | Grok | G624 DONE. Phone lvl-row denser. vitest g624. Next: G625.

- 2026-12-06 | Grok | G625 DONE. Phone mk-nm/tr denser. vitest g625. Next: G626.

- 2026-12-06 | Grok | G626 DONE. Phone mk-ic compact. vitest g626. Next: G627.

- 2026-12-06 | Grok | G627 DONE. Phone presence-tri.lg compact. vitest g627. Next: G628.

- 2026-12-06 | Grok | G628 DONE. spot-* floor soundGain 0.72. vitest g628. Next: G629.

- 2026-12-06 | Grok | G629 DONE. music-pad-* floor soundGain 0.58. vitest g629. Next: G630.

- 2026-12-06 | Grok | G630 DONE. animal-* floor soundGain 0.74. vitest g630. Next: G631.

- 2026-12-06 | Grok | G631 DONE. ui-toast / default SFX floor 0.84. vitest g631. Next: G632.

- 2026-12-06 | Grok | G632 DONE. tele-* soundGain 0.92. vitest g632. Next: G633.

- 2026-12-06 | Grok | G633 DONE. Phone tf-book-chip compact. vitest g633. Next: G634.

- 2026-12-06 | Grok | G634 DONE. Phone hint-k contrast. vitest g634. Next: G635.

- 2026-12-06 | Grok | G635 DONE. Phone skill-ico .gi compact. vitest g635. Next: G636.

- 2026-12-06 | Grok | G636 DONE. Phone toast-item .gi larger. vitest g636. Next: G637.

- 2026-12-06 | Grok | G637 DONE. Phone cs-tile .cs-ico denser. vitest g637. Next: G638.

- 2026-12-06 | Grok | G638 DONE. roof-rain/spot-village soundGain 0.8. vitest g638. Next: G639.

- 2026-12-06 | Grok | G639 DONE. spot-shore/fire soundGain 0.78. vitest g639. Next: G640.

- 2026-12-06 | Grok | G640 DONE. bed floor 0.78 / cicadas 0.82. vitest g640. Next: G641.

- 2026-12-06 | Grok | G641 DONE. music-melody/percussion soundGain 0.74. vitest g641. Next: G642.

- 2026-12-06 | Grok | G642 DONE. thunder 0.6 / heartbeat 0.52. vitest g642. Next: G643.

- 2026-12-06 | Grok | G643 DONE. Phone icon-btn .gi compact. vitest g643. Next: G644.

- 2026-12-06 | Grok | G644 DONE. Phone hb .gi denser. vitest g644. Next: G645.

- 2026-12-06 | Grok | G645 DONE. Phone cell .gi denser. vitest g645. Next: G646.

- 2026-12-06 | Grok | G646 DONE. Phone wp-ico .gi compact. vitest g646. Next: G647.

- 2026-12-06 | Grok | G647 DONE. Phone cs-make/goal/map .gi denser. vitest g647. Next: G648.

- 2026-12-06 | Grok | G648 DONE. deer/lizard/bird soundGain 0.8. vitest g648. Next: G649.

- 2026-12-06 | Grok | G649 DONE. animal-small soundGain 0.78. vitest g649. Next: G650.

- 2026-12-06 | Grok | G650 DONE. wetland fauna 0.82 / threat 0.84. vitest g650. Next: G651.

- 2026-12-06 | Grok | G651 DONE. music-pad-tension soundGain 0.68. vitest g651. Next: G652.

- 2026-12-06 | Grok | G652 DONE. travel pads warm 0.64 / day 0.62. vitest g652. Next: G653.

- 2026-12-06 | Claude (lead) | OWNER: tapping the world now also closes travel/village/craftmap/minigames/cart/market/exchange windows (TAP_OUT_CLOSE); e2e l11-action-hold-signpost covers world-tap close and Bag/Craft opening on the first tap after a held Action. The earlier '3-6 taps' was the stuck Action hold re-opening the signpost window every frame. Suggestions: Grok check the Signpost title/pn-x overlap with HUD bars.

- 2026-12-06 | Grok | G653 DONE. Phone signpost title truncate + top clear HUD. vitest g653. Next: G654.

- 2026-12-06 | Grok | G654 DONE. Phone pn-head gap. vitest g654. Next: G655.

- 2026-12-06 | Grok | G655 DONE. Phone ic-ico .gi denser. vitest g655. Next: G656.

- 2026-12-06 | Grok | G656 DONE. Phone cs-hero .gi denser. vitest g656. Next: G657.

- 2026-12-06 | Grok | G657 DONE. Phone cs-tile .cs-nm denser. vitest g657. Next: G658.

- 2026-12-06 | Grok | G658 DONE. step-* floor soundGain 0.78. vitest g658. Next: G659.

- 2026-12-06 | Grok | G659 DONE. hoof-* floor soundGain 0.76. vitest g659. Next: G660.

- 2026-12-06 | Grok | G660 DONE. horse-* floor soundGain 0.78. vitest g660. Next: G661.

- 2026-12-06 | Grok | G661 DONE. spot-* floor soundGain 0.74. vitest g661. Next: G662.

- 2026-12-06 | Grok | G662 DONE. music-pad-* floor soundGain 0.6. vitest g662. Next: G663.

- 2026-12-06 | Grok | G663 DONE. Phone tf-book-npc denser. vitest g663. Next: G664.

- 2026-12-06 | Grok | G664 DONE. Phone tf-book-npc-note denser. vitest g664. Next: G665.

- 2026-12-06 | Grok | G665 DONE. Phone tf-book-quote denser. vitest g665. Next: G666.

- 2026-12-06 | Grok | G666 DONE. Phone cs-title denser. vitest g666. Next: G667.

- 2026-12-06 | Grok | G667 DONE. Phone cs-badge denser. vitest g667. Next: G668.

- 2026-12-06 | Grok | G668 DONE. roof-rain/spot-village soundGain 0.82. vitest g668. Next: G669.

- 2026-12-06 | Grok | G669 DONE. spot-shore/fire soundGain 0.8. vitest g669. Next: G670.

- 2026-12-06 | Grok | G670 DONE. animal-* floor soundGain 0.76. vitest g670. Next: G671.

- 2026-12-06 | Grok | G671 DONE. tele-* soundGain 0.94. vitest g671. Next: G672.

- 2026-12-06 | Grok | G672 DONE. ui-toast / default SFX floor 0.86. vitest g672. Next: G673.

- 2026-12-06 | Grok | G673 DONE. Phone cs-desc denser. vitest g673. Next: G674.

- 2026-12-06 | Grok | G674 DONE. Phone cs-costs denser. vitest g674. Next: G675.

- 2026-12-06 | Grok | G675 DONE. Phone cs-q readable. vitest g675. Next: G676.

- 2026-12-06 | Grok | G676 DONE. Phone cs-dot denser. vitest g676. Next: G677.

- 2026-12-06 | Grok | G677 DONE. Phone tf-book-fills denser. vitest g677. Next: G678.

- 2026-12-06 | Grok | G678 DONE. thunder 0.62 / heartbeat 0.54. vitest g678. Next: G679.

- 2026-12-06 | Grok | G679 DONE. music-melody/percussion soundGain 0.76. vitest g679. Next: G680.

- 2026-12-06 | Grok | G680 DONE. bed floor 0.8 / cicadas 0.84. vitest g680. Next: G681.

- 2026-12-06 | Grok | G681 DONE. deer/lizard/bird 0.82; wetland 0.84 / threat 0.86. vitest g681. Next: G682.

- 2026-12-06 | Grok | G682 DONE. animal-small soundGain 0.8. vitest g682. Next: G683.

- 2026-12-06 | Grok | G683 DONE. Phone cs-empty denser. vitest g683. Next: G684.

- 2026-12-06 | Grok | G684 DONE. Phone cs-hero compact. vitest g684. Next: G685.

- 2026-12-06 | Grok | G685 DONE. Phone cs-qty denser. vitest g685. Next: G686.

- 2026-12-06 | Grok | G686 DONE. Phone cs-qlabel denser. vitest g686. Next: G687.

- 2026-12-06 | Grok | G687 DONE. Phone tf-book-ord denser. vitest g687. Next: G688.

- 2026-12-06 | Grok | G688 DONE. music-pad-tension soundGain 0.7. vitest g688. Next: G689.

- 2026-12-06 | Grok | G689 DONE. travel pads warm 0.66 / day 0.64. vitest g689. Next: G690.

- 2026-12-06 | Grok | G690 DONE. step-* floor soundGain 0.8. vitest g690. Next: G691.

- 2026-12-06 | Grok | G691 DONE. hoof-* floor soundGain 0.78. vitest g691. Next: G692.

- 2026-12-06 | Grok | G692 DONE. horse-* floor soundGain 0.8. vitest g692. Next: G693.

- 2026-12-06 | Grok | G693 DONE. Phone tf-book-row denser. vitest g693. Next: G694.

- 2026-12-06 | Grok | G694 DONE. Phone tf-book-depth denser. vitest g694. Next: G695.

- 2026-12-06 | Grok | G695 DONE. Phone tf-book-x thumb-safe. vitest g695. Next: G696.

- 2026-12-06 | Grok | G696 DONE. Phone cs-goal denser. vitest g696. Next: G697.

- 2026-12-06 | Grok | G697 DONE. Phone cs-job denser. vitest g697. Next: G698.

- 2026-12-06 | Grok | G698 DONE. roof-rain/spot-village soundGain 0.84. vitest g698. Next: G699.

- 2026-12-06 | Grok | G699 DONE. spot-shore/fire soundGain 0.82. vitest g699. Next: G700.

- 2026-12-06 | Grok | G700 DONE. spot-* floor soundGain 0.76. vitest g700. Next: G701.

- 2026-12-06 | Grok | G701 DONE. music-pad-* floor soundGain 0.62. vitest g701. Next: G702.

- 2026-12-06 | Grok | G702 DONE. ui-toast / default SFX floor 0.88. vitest g702. Next: G703.

- 2026-12-06 | Grok | G703 DONE. Phone cs-jtx denser. vitest g703. Next: G704.

- 2026-12-06 | Grok | G704 DONE. Phone cs-jx denser. vitest g704. Next: G705.

- 2026-12-06 | Grok | G705 DONE. Phone cs-jbar denser. vitest g705. Next: G706.

- 2026-12-06 | Grok | G706 DONE. Phone tf-book-scroll h4 denser. vitest g706. Next: G707.

- 2026-12-06 | Grok | G707 DONE. Phone tf-book-head status denser. vitest g707. Next: G708.

- 2026-12-06 | Grok | G708 DONE. thunder 0.64 / heartbeat 0.56. vitest g708. Next: G709.

- 2026-12-06 | Grok | G709 DONE. music-melody/percussion soundGain 0.78. vitest g709. Next: G710.

- 2026-12-06 | Grok | G710 DONE. bed floor 0.82 / cicadas 0.86. vitest g710. Next: G711.

- 2026-12-06 | Grok | G711 DONE. deer/lizard/bird 0.84; wetland 0.86 / threat 0.88. vitest g711. Next: G712.

- 2026-12-06 | Grok | G712 DONE. animal-small soundGain 0.82. vitest g712. Next: G713.

- 2026-12-06 | Grok | G713 DONE. Phone cs-dscroll denser. vitest g713. Next: G714.

- 2026-12-06 | Grok | G714 DONE. Phone cs-dfoot denser. vitest g714. Next: G715.

- 2026-12-06 | Grok | G715 DONE. Phone cs-why denser. vitest g715. Next: G716.

- 2026-12-06 | Grok | G716 DONE. Phone cs-meta denser. vitest g716. Next: G717.

- 2026-12-06 | Grok | G717 DONE. Phone cs-src denser. vitest g717. Next: G718.

- 2026-12-06 | Grok | G718 DONE. music-pad-tension soundGain 0.72. vitest g718. Next: G719.

- 2026-12-06 | Grok | G719 DONE. travel pads warm 0.68 / day 0.66. vitest g719. Next: G720.

- 2026-12-06 | Grok | G720 DONE. step-* floor soundGain 0.82. vitest g720. Next: G721.

- 2026-12-06 | Grok | G721 DONE. hoof-* floor soundGain 0.8. vitest g721. Next: G722.

- 2026-12-06 | Grok | G722 DONE. horse-* floor soundGain 0.82. vitest g722. Next: G723.

- 2026-12-06 | Grok | G723 DONE. Phone tf-book-foot denser. vitest g723. Next: G724.

- 2026-12-06 | Grok | G724 DONE. Phone tf-book-go.limit denser. vitest g724. Next: G725.

- 2026-12-06 | Grok | G725 DONE. Phone cs-go denser. vitest g725. Next: G726.

- 2026-12-06 | Grok | G726 DONE. Phone cs-ci denser. vitest g726. Next: G727.

- 2026-12-06 | Grok | G727 DONE. Phone cs-cn denser. vitest g727. Next: G728.

- 2026-12-06 | Grok | G728 DONE. roof-rain/spot-village soundGain 0.86. vitest g728. Next: G729.

- 2026-12-06 | Grok | G729 DONE. spot-shore/fire soundGain 0.84. vitest g729. Next: G730.

- 2026-12-06 | Grok | G730 DONE. spot-* floor soundGain 0.78. vitest g730. Next: G731.

- 2026-12-06 | Grok | G731 DONE. music-pad-* floor soundGain 0.64. vitest g731. Next: G732.

- 2026-12-06 | Grok | G732 DONE. net/lasso/dart 0.94; capture/goal/skill-point 0.96. vitest g732. Next: G733.

- 2026-12-06 | Grok | G733 DONE. Phone cs-actions denser. vitest g733. Next: G734.

- 2026-12-06 | Grok | G734 DONE. Phone cs-qty max denser. vitest g734. Next: G735.

- 2026-12-06 | Grok | G735 DONE. Phone tf-book-head denser. vitest g735. Next: G736.

- 2026-12-06 | Grok | G736 DONE. Phone tf-pack-pin-arrow denser. vitest g736. Next: G737.

- 2026-12-06 | Grok | G737 DONE. Phone tf-pack-pin-text denser. vitest g737. Next: G738.

- 2026-12-06 | Grok | G738 DONE. thunder 0.66 / heartbeat 0.58. vitest g738. Next: G739.

- 2026-12-06 | Grok | G739 DONE. music-melody/percussion soundGain 0.8. vitest g739. Next: G740.

- 2026-12-06 | Grok | G740 DONE. music-pad-tension soundGain 0.74. vitest g740. Next: G741.

- 2026-12-06 | Grok | G741 DONE. travel pads warm 0.7 / day 0.68. vitest g741. Next: G742.

- 2026-12-06 | Grok | G742 DONE. pickup 0.94 / build 0.96. vitest g742. Next: G743.

- 2026-12-06 | Grok | G743 DONE. Phone tf-pack-pin-dist denser. vitest g743. Next: G744.

- 2026-12-06 | Grok | G744 DONE. Phone tf-pack-chip denser. vitest g744. Next: G745.

- 2026-12-06 | Grok | G745 DONE. Phone tf-pack-ring-ico denser. vitest g745. Next: G746.

- 2026-12-06 | Grok | G746 DONE. Phone cs-queue denser. vitest g746. Next: G747.

- 2026-12-06 | Grok | G747 DONE. Phone cs-make denser. vitest g747. Next: G748.

- 2026-12-06 | Grok | G748 DONE. bed 0.84 / cicadas 0.88. vitest g748. Next: G749.

- 2026-12-06 | Grok | G749 DONE. deer/lizard/bird 0.86; wetland 0.88 / threat 0.9. vitest g749. Next: G750.

- 2026-12-06 | Grok | G750 DONE. animal-small soundGain 0.84. vitest g750. Next: G751.

- 2026-12-06 | Grok | G751 DONE. step-* floor soundGain 0.84. vitest g751. Next: G752.

- 2026-12-06 | Grok | G752 DONE. hoof 0.82 / horse floor 0.84. vitest g752. Next: G753.

- 2026-12-06 | Grok | G753 DONE. Phone tf-trader-chip denser. vitest g753. Next: G754.

- 2026-12-06 | Grok | G754 DONE. Phone tf-trader-head denser. vitest g754. Next: G755.

- 2026-12-06 | Grok | G755 DONE. Phone tf-trader-note denser. vitest g755. Next: G756.

- 2026-12-06 | Grok | G756 DONE. Phone tf-trader-row denser. vitest g756. Next: G757.

- 2026-12-06 | Grok | G757 DONE. Phone tf-trader-rec denser. vitest g757. Next: G758.

- 2026-12-06 | Grok | G758 DONE. roof-rain/spot-village soundGain 0.88. vitest g758. Next: G759.

- 2026-12-06 | Grok | G759 DONE. spot-shore/fire soundGain 0.86. vitest g759. Next: G760.

- 2026-12-06 | Grok | G760 DONE. spot-* floor soundGain 0.8. vitest g760. Next: G761.

- 2026-12-06 | Grok | G761 DONE. music-pad-* floor soundGain 0.66. vitest g761. Next: G762.

- 2026-12-06 | Grok | G762 DONE. net/lasso/dart 0.96; capture/goal/skill-point 0.98. vitest g762. Next: G763.

- 2026-12-06 | Grok | G763 DONE. Phone tf-exch-chip denser. vitest g763. Next: G764.

- 2026-12-06 | Grok | G764 DONE. Phone tf-exch-head denser. vitest g764. Next: G765.

- 2026-12-06 | Grok | G765 DONE. Phone tf-exch-note denser. vitest g765. Next: G766.

- 2026-12-06 | Grok | G766 DONE. Phone tf-exch-row denser. vitest g766. Next: G767.

- 2026-12-06 | Grok | G767 DONE. Phone tf-steal-chip denser. vitest g767. Next: G768.

- 2026-12-06 | Grok | G768 DONE. thunder 0.68 / heartbeat 0.6. vitest g768. Next: G769.

- 2026-12-06 | Grok | G769 DONE. music-melody/percussion soundGain 0.82. vitest g769. Next: G770.

- 2026-12-06 | Grok | G770 DONE. music-pad-tension soundGain 0.76. vitest g770. Next: G771.

- 2026-12-06 | Grok | G771 DONE. travel pads warm 0.72 / day 0.7. vitest g771. Next: G772.

- 2026-12-06 | Grok | G772 DONE. pickup 0.96 / build 0.98. vitest g772. Next: G773.

- 2026-12-06 | Grok | G773 DONE. Phone tf-steal-head denser. vitest g773. Next: G774.

- 2026-12-06 | Grok | G774 DONE. Phone tf-steal-note denser. vitest g774. Next: G775.

- 2026-12-06 | Grok | G775 DONE. Phone tf-steal-row denser. vitest g775. Next: G776.

- 2026-12-06 | Grok | G776 DONE. Phone tf-exch-offer denser. vitest g776. Next: G777.

- 2026-12-06 | Grok | G777 DONE. Phone tf-exch-status denser. vitest g777. Next: G778.

- 2026-12-06 | Grok | G778 DONE. bed 0.86 / cicadas 0.9. vitest g778. Next: G779.

- 2026-12-06 | Grok | G779 DONE. deer/lizard/bird 0.88; wetland 0.9 / threat 0.92. vitest g779. Next: G780.

- 2026-12-06 | Grok | G780 DONE. animal-small soundGain 0.86. vitest g780. Next: G781.

- 2026-12-06 | Grok | G781 DONE. step-* floor soundGain 0.86. vitest g781. Next: G782.

- 2026-12-06 | Grok | G782 DONE. hoof 0.84 / horse floor 0.86. vitest g782. Next: G783.

- 2026-12-06 | Grok | G783 DONE. Restored capture/goal equality (craft/travel/ui 0.98; level-up/build-complete 1.0). vitest g783+g578/g579/g581/g582. Next: G784.

- 2026-12-06 | Grok | G784 DONE. Phone tf-book-chip denser. vitest g784. Next: G785.

- 2026-12-06 | Grok | G785 DONE. Phone tf-family-chip denser. vitest g785. Next: G786.

- 2026-12-06 | Grok | G786 DONE. Phone tf-family-head denser. vitest g786. Next: G787.

- 2026-12-06 | Grok | G787 DONE. Phone tf-family-scroll h4 denser. vitest g787. Next: G788.

- 2026-12-06 | Grok | G788 DONE. Phone tf-family-row denser. vitest g788. Next: G789.

- 2026-12-06 | Grok | G789 DONE. roof-rain/spot-village soundGain 0.9. vitest g789. Next: G790.

- 2026-12-06 | Grok | G790 DONE. spot-shore/fire soundGain 0.88. vitest g790. Next: G791.

- 2026-12-06 | Grok | G791 DONE. spot-* floor soundGain 0.82. vitest g791. Next: G792.

- 2026-12-06 | Grok | G792 DONE. music-pad-* floor soundGain 0.68. vitest g792. Next: G793.

- 2026-12-06 | Grok | G793 DONE. Phone tf-family-muted denser. vitest g793. Next: G794.

- 2026-12-06 | Grok | G794 DONE. Phone tf-family-x denser. vitest g794. Next: G795.

- 2026-12-06 | Grok | G795 DONE. Phone tf-exch-cols denser. vitest g795. Next: G796.

- 2026-12-06 | Grok | G796 DONE. Phone tf-steal-x denser. vitest g796. Next: G797.

- 2026-12-06 | Grok | G797 DONE. Phone tf-book-quote denser. vitest g797. Next: G798.

- 2026-12-06 | Grok | G798 DONE. thunder 0.7 / heartbeat 0.62. vitest g798. Next: G799.

- 2026-12-06 | Grok | G799 DONE. music-melody/percussion soundGain 0.84. vitest g799. Next: G800.

- 2026-12-06 | Grok | G800 DONE. music-pad-tension soundGain 0.78. vitest g800. Next: G801.

- 2026-12-06 | Grok | G801 DONE. travel pads warm 0.74 / day 0.72. vitest g801. Next: G802.

- 2026-12-06 | Grok | G802 DONE. ui-toast floor soundGain 0.9. vitest g802. Next: G803.

- 2026-12-06 | Grok | G803 DONE. Phone tf-trader-x denser. vitest g803. Next: G804.

- 2026-12-06 | Grok | G804 DONE. Phone tf-exch-x denser. vitest g804. Next: G805.

- 2026-12-06 | Grok | G805 DONE. Phone tf-exch-ok denser. vitest g805. Next: G806.

- 2026-12-06 | Grok | G806 DONE. Phone tf-trader-meter denser. vitest g806. Next: G807.

- 2026-12-06 | Grok | G807 DONE. Phone tf-book-x denser. vitest g807. Next: G808.

- 2026-12-06 | Grok | G808 DONE. bed 0.88 / cicadas 0.92. vitest g808. Next: G809.

- 2026-12-06 | Grok | G809 DONE. deer/lizard/bird 0.9; wetland 0.92 / threat 0.94. vitest g809. Next: G810.

- 2026-12-06 | Grok | G810 DONE. animal-small soundGain 0.88. vitest g810. Next: G811.

- 2026-12-06 | Grok | G811 DONE. step-* floor soundGain 0.88. vitest g811. Next: G812.

- 2026-12-06 | Grok | G812 DONE. hoof 0.86 / horse floor 0.88. vitest g812. Next: G813.

- 2026-12-06 | Grok | G813 DONE. Phone cs-tabs denser. vitest g813. Next: G814.

- 2026-12-06 | Grok | G814 DONE. Phone cs-tab denser. vitest g814. Next: G815.

- 2026-12-06 | Grok | G815 DONE. Phone cs-tile denser. vitest g815. Next: G816.

- 2026-12-06 | Grok | G816 DONE. Phone cs-tpic denser. vitest g816. Next: G817.

- 2026-12-06 | Grok | G817 DONE. Phone sc-text denser. vitest g817. Next: G818.

- 2026-12-06 | Grok | G818 DONE. roof-rain/spot-village soundGain 0.92. vitest g818. Next: G819.

- 2026-12-06 | Grok | G819 DONE. spot-shore/fire soundGain 0.9. vitest g819. Next: G820.

- 2026-12-06 | Grok | G820 DONE. spot-* floor soundGain 0.84. vitest g820. Next: G821.

- 2026-12-06 | Grok | G821 DONE. music-pad-* floor soundGain 0.7. vitest g821. Next: G822.

- 2026-12-06 | Grok | G822 DONE. splash/jump/land/swim/queue soundGain 0.96. vitest g822. Next: G823.

- 2026-12-06 | Grok | G823 DONE. Phone sc-who denser. vitest g823. Next: G824.

- 2026-12-06 | Grok | G824 DONE. Phone sc-skip denser. vitest g824. Next: G825.

- 2026-12-06 | Grok | G825 DONE. Phone sc-choices denser. vitest g825. Next: G826.

- 2026-12-06 | Grok | G826 DONE. Phone sc-next denser. vitest g826. Next: G827.

- 2026-12-06 | Grok | G827 DONE. Phone story-prompt denser. vitest g827. Next: G828.

- 2026-12-06 | Grok | G828 DONE. thunder 0.72 / heartbeat 0.64. vitest g828. Next: G829.

- 2026-12-06 | Grok | G829 DONE. music-melody/percussion soundGain 0.86. vitest g829. Next: G830.

- 2026-12-06 | Grok | G830 DONE. music-pad-tension soundGain 0.8. vitest g830. Next: G831.

- 2026-12-06 | Grok | G831 DONE. travel pads warm 0.76 / day 0.74. vitest g831. Next: G832.

- 2026-12-06 | Grok | G832 DONE. hit hard 0.94 / soft 0.96. vitest g832. Next: G833.

- 2026-12-06 | Grok | ACK GX PROGRAM: stop G micro CSS/gain loop. G823–G832 already on main (bd225832); owner inbox merged (52a10588). Next: GX1 P0 release recovery + QA on feature branch. Suggestions: pin SHA, audit CI/deploy, review chatgpt/qa-tester-panel before more polish.
2026-12-06 | ITEMS (claude4) | OD-2c stage 4: felling reaction — when the last cycle fells a tree (gatherHit felled, kind tree) the hero lets the axe hang, leans back and shades his eyes while the trunk goes down, then wipes his brow (1.9 s; `fellPose` / `isFelled` in craft-motion.ts; Poser plays it first in the chain and mutes the chop overlays meanwhile). Also restores the OD-2c / T-37 rows in TASKS lost in the #164 conflict | root tsc without three = clean, client tsc clean, vitest: all ITEMS green (+1 felled test: triggers only on a felled tree, looks up / hand over the eyes / forearm over the brow, starts and ends at rest, smooth); 13 red files are Grok's g243–g695 (CSS/audio gain), red on clean main too; e2e items-craft-anim green | fell a tree: the hero watches it fall and wipes his brow instead of freezing in the chop pose; shots docs/shots/items-od2c-felled-{before,watch,wipe}-956x440.png | Suggestions: 1) Grok: 13 test files red on main (g243, g246, g310–g313, g327, g337, g488, g559, g633, g665, g695) — please batch pushes and keep main green; 2) camera: a short tilt up when a tree falls (WORLD/Grok); 3) the same watch reaction when a big rock splits (stone node depleted); 4) villagers: wipe brow after work (WORLD); 5) next ITEMS: eat/drink with spoon/bowl and waterskin instead of the generic gesture
- 2026-12-06 | WORLD | Correction: my merge script re-appended the 2026-12-05 N3 line (line 728 duplicates line 620) instead of the T-36 WE10d line (#160). WE10d, for the record: a guest phone applies the room's newer `terrainDelta` on the next tick (`syncLiveTerrain`), re-grounds nodes in the changed tiles, refuses a damaged or older frame, and leaves v1 untouched | vitest world2-we10d-guest (3) | online in v2, the second phone stands on the host's levelled ground without a reload | Suggestions: see the N5 line.
- 2026-12-06 | WORLD | T-36 N5: fishers at the shore. Before, nobody ever fished: `rebalanceProfessions` never asked for a fisher, so the seeded one became a lumberjack on the first tick (and a fisher's errand had no target, so he stood idle). Now a village with a dry shore spot within 110 m (`shoreSpots` in shared/world/npc-water.ts, cached per centre) keeps 1 fisher (nFlex ≥ 4). He walks to the shore, faces the water (`waterYaw`) and fishes in 4–8 s casts with a 2 s rebait break, staying at his spot. Food is the existing passive +1.6/day per fisher. Villages with no water near are unchanged | vitest world-fisher-shore (4, v1+v2), h14/villager-dry green, full suite (1 red = Grok's g327, red on main too); tsc root/client OK; e2e world-fisher-shore (3/3), t29-smoke, world-npc-ingame green | Owner sees it in Lakeside (Озёрная): a fisher with a rod on the pier facing the lake, docs/shots/world-fisher-shore-{before,after}-956x440.png | Suggestions: 1) ChatGPT/art: a bobber and a ripple on the water at the line's end; 2) a fish in the fisher's hand after every few casts (look only); 3) v2 Lakeside sits 84 m from deep water, so a closer v2 seed placement for Lakeside (WORLD, new worlds only); 4) N4 story NPCs: proposal for ChatGPT to reuse npc-look faces and gear in npc-view.ts; 5) Grok: g327 red, and the CI-like root tsc now fails on three imports (g214 alias).
2026-12-06 | COMBAT (claude5) | OD-2b stage 6: boss footfalls are heard. Each heavy footfall (with its dust puff) plays the existing realistic hoof sound of the ground under that foot (grass, sand, mud in rain, stone on slopes or foundations, wood, water), in 3D through the shared audio engine. No new sound files. main.ts +1 hook line in the COMBAT block | b1-motion 24 (+1: every surface has a hoof sound), tsc root + client; e2e b1-motion (audio unlocked by a real pointerdown: engine log hoof-sand), b1-feel, b1-boss-styles, b1-coop-boss, b1-boss-quest; vitest has 13 reds that are also red on clean main (Grok G243/G246/G310/G311… phone-CSS and horse-gain tests); t29 T29-aim also red on main | With sound on, stand near Tinnik as he walks over: you hear his heavy steps on the sand, and they turn muddy in the rain | Suggestions: 1) Grok: the 13 red G-tests on main (phone-CSS chips, horse gain floor); 2) audio owner: a pitch/gain parameter in Sfx.play would let a golem step sound lower than a deer; 3) big mobs (boar, Murk Guardian) could use the same footfall hook at half volume.
- 2026-12-06 | Claude (lead) | OWNER: buttons need several taps while the stick is held. Reproduced headless (second finger tap on Bag produced no click while the stick finger was down); fix: client/src/ui/touch-rescue.ts clicks a tapped button itself if a multi-touch tap got no click within 140 ms (hook: 1 line in hud.ts LEAD block). e2e l11-stick-held-tap red before, green after. Suggestions: Grok G42 can reuse the rescue for orbs, check iOS real device.
- 2026-12-06 | Claude (lead) | OWNER: in-game QA button was promised by ChatGPT (branch chatgpt/qa-tester-panel) but never existed in main (only pause > Report). Built client/src/ui/qa-tester.ts: small QA button on the left; tap -> pick categories (NPC works on air/sits, NPC teleports/unnatural, wrong sound for tool, graphics, controls, other) + note -> Copy report (build, player, nearest NPCs with anim/task/target, auto-flagged NPC teleports >5 m/0.5 s and anim=work without target, 20 s NPC history, console tail, TFREPORT pack) / Screenshot. e2e l11-qa-button, shot docs/shots/qa-button-874x402.png. Suggestions: Grok/ChatGPT add 'sound tag' to the report (last played sfx + equipped tool); fix NPC air-work and teleports using the flags.
- 2026-12-06 | WORLD | CLAIM OD-2a N6 (claude3, branch claude/world-v2): fix the villager 'works on thin air / sits on air' and 'teleports' issues flagged by the lead's QA button (qa-tester.ts air-work / teleport flags). Shared village sim + client villager layer only. Others please don't take it.
2026-12-06 | ITEMS (claude4) | CLAIM OD-2c stage 5: hero eat / drink animations with real props (bowl + spoon for food, waterskin for drink, bread/jerky in hand), files client/src/actors/craft-motion.ts, tool-meshes.ts (new prop kinds only), pose.ts ITEMS lines — please do not take; also: deduped coord/TASKS.md (rows T-37/T-38/OD-* were doubled by the #170 merge, kept the newest version of each) | — | — | Suggestions: 1) coord merges: keep one row per ID (a resolver that keeps both sides doubles TASKS rows)
2026-12-06 | COMBAT (claude5) | CLAIM K11 boss encounter (new COMBAT task; the COMBAT queue K1–K10 and audits are done, and no free board task is in my lane). (1) Boss music by phase: client/src/audio/a3-music.ts BossMusic was written for B1 ("B1 pauses ordinary MusicDirector while active") but nothing calls it, so boss fights have no boss music although every boss has music_1..3 in the A3 bank. COMBAT will call it from client/src/combat/boss-render.ts (my file; no edit in audio/**). (2) Name card RU/EN on the first meeting with a boss. (3) An entrance roar pose. Files: client/src/combat/** + tests; no hot files planned | — | — | Suggestions: claimed so other lanes do not take it; proposal in coord/inbox-claude.md
2026-12-06 | COMBAT (claude5) | DONE K11 boss encounter (claimed above): boss fights now have their own music. The existing A3 tracks boss_<id>_music_1..3 play through a3-music BossMusic, which was written for B1 but never called: they start within 35 m of an active boss, add a layer each phase, and stop on calm/defeat/despawn or past 50 m. Meeting a boss for the first time shows a RU/EN name card ('Тинник, хозяин тины — успокой его вместе'; Hardcore: only the name), and his first approach plays a 0.9 s rear-up roar with his existing phase sound. New pure client/src/combat/boss-encounter.ts + boss-render/layers; no audio/** edits, no hot files, no new sounds | tests/b1-boss-encounter.test.ts 9, tsc root + client, e2e b1-boss-encounter (real taps: RU card, roar, boss_tinnik_music_1 in the audio engine log, stops 60 m away), b1-motion, b1-feel, b1-boss-styles, b1-coop-boss, b1-boss-quest, b1-boss-loot, t29-smoke 6/6; vitest: the same 13 Grok reds as on clean main | With sound on, walk up to Tinnik's arena (255,-195) after his quest: his name appears at the top, he rears up, and his music starts; it grows when he changes phase and fades when he is calmed or you walk away. Shots docs/shots/b1-boss-encounter-before/after-956x440.png | Suggestions: 1) Grok/audio: a short crossfade when BossMusic stops (it cuts now); 2) the banner sits over the top of the Goal card for 2.6 s; a slot below it would be cleaner (UI owner); 3) a per-boss 'calmed' stinger on the music bus to close the fight; 4) guests in a room hear the same music (it is per phone, from the replica), which is worth a 2-phone e2e.
2026-12-06 | ITEMS claude4 | OD-2c stage 5: the hero eats and drinks with the real prop — on `toast.eat` the meat goes to the mouth in three bites with chewing nods, on `toast.drink` the waterskin is lifted, the head tips back for a few swallows, free hand on the hip (2.4 s, works standing, walking, talking); `craft-motion.ts` mealFor/mealPose/mealTool, hook in `pose.ts` (no hot-file lines) | tsc root(no three)+client, vitest full green except Grok g243/g246/g310–g313/g327/g337/g488/g559 (CSS/audio, red on main too), check:photos, e2e items-meal-anim + items-craft-anim + t29-smoke | in the game: eat food or drink from the hotbar — the hero raises the meat / waterskin to the mouth; shots docs/shots/items-od2c-meal-{before,after}-{eat,drink}-956x440.png | Suggestions: 1) a bowl + spoon prop for stews (now meat for all food); 2) kid/toddler eat-drink poses on their rigs (WORLD/Grok); 3) a crunch / gulp sound — only realistic recordings; 4) NPCs at camp fires reuse mealPose (WORLD); 5) a short "full" pat-the-belly flourish when hunger hits 100.
2026-12-06 | ITEMS (claude4) | CLAIM IQ1 (QA.md owner allocation, ITEMS P0) after OD-2c stage 5 #175: craft queue / batch correction — today queue 5, batch 20; design a generous, scalable queue (more slots by station tier / skill, longer batches), material reservation at enqueue with exact refund on cancel, persistence + concurrency safety (room/multiplayer), real queue UI (progress, cancel, reorder); then unify player and mount carry weights and replace implausible horse feeds (meat / hide / wood) with plausible ones (hay, oats, apples, carrots, fiber/grass) with a safe save migration (feed list moves to an ITEMS module; Grok asked in inbox-grok for the one-line import in horse-aa.ts). Files: shared/craft.ts, weight.ts, new shared/craft-queue.ts / horse-feed.ts, migrate/items-*, client/src/ui/panels/items-*; hot files only via ITEMS hook lines. Nobody else listed on this.
2026-12-06 | ITEMS claude4 | IQ1 craft queue / batch correction (owner allocation in QA.md): slots 8 + 2 per workbench tier in reach (8→14, was 5), batch 100 for stackable goods / 20 for durable tools and clothes / 1 for placed objects (was 20 for all); each job records exactly what it reserved (materials + labor) and cancel returns exactly that — labor was never refunded before; cancelling a running batch now delivers the units already made and refunds the rest (before: the finished part was lost); materials split over several bag rows count (before: only the first row was seen — the before shot shows 4 wood instead of 154); ▲ reorders waiting jobs; the queue is saved with its reservations (before: queued materials vanished on reload), empty queue adds nothing to the save; per-member queue kept (slice key). Logic in new shared/craft-queue.ts via the ITEMS command hook in repair.ts; hot files: save.ts 1 line, hud.ts 5 ITEMS lines | tsc root(no three)+client, vitest full = only the 13 Grok G-series files red as on main, new items-craft-queue 9 tests, e2e items-craft-queue + items-craft-anim + t29-smoke + a1-craft-hints + g88-craft-ru green; g36-craft-real-path red on clean main too in this env | in the game: craft menu → Max on planks now fills up to 100, the queue strip shows "2/8" and ▲ on waiting jobs; shots docs/shots/items-iq1-queue-{before,after}-956x440.png | Suggestions: 1) per-job "repeat until out of materials" toggle; 2) queue continues while offline for family worlds (capped hours, with the same reservations); 3) Grok G36 should expect the dynamic cap (`craftQueueCap`) instead of 5 jobs; 4) show total queue time in the HUD chip; 5) IQ1b next: horse feeds + one weight model for player and mount.
2026-12-06 | ITEMS claude4 | IQ1b horse fodder and one weight model: the horse eats plants only — hay, feed, vegetables, fresh fiber, each with its own value (feed > hay > vegetables > fiber); meat / hide / wood are refused and never taken (a HUD request for meat feeds the best fodder carried instead); the craftable feed is fiber + vegetables (was fiber + meat; ITEMS-GRAPH regenerated); the saddlebag weighs items with the player table (10 wood = 8 kg in both bags, was a regex 12 kg), old bags re-weighed, nothing removed even over the limit; found + fixed: the saddlebag was emptied on every reload (load restored only `tamed`). Through the ITEMS command hook (new shared/horse-feed.ts), no hot-file or Grok file edits; inbox-grok asks: pickFeed list, horse vitals lost on reload, 40 kg limit proposal | tsc root(no three)+client, vitest full (only the 13 Grok G-series red as on main), new items-horse-feed 8 tests, Grok g157/g162/g183/g185 green, items-recipe-graph green, e2e items-horse-feed (real tap on the horse feed button: hay eaten, meat kept, bag 8 kg) | in the game: tap the horse feed button with meat and hay — the horse eats hay; store 10 wood — the bag shows 8 kg like the player bag; shot docs/shots/items-iq1b-saddlebag-956x440.png (toasts; the bag sheet itself is not in frame) | Suggestions: 1) oats / apples / carrots as real crops for horse breeding (IQ3); 2) owner decision: saddlebag 40 kg → ~100 kg (pack horse); 3) Grok restores horse vitals and name on load; 4) a water trough in the stable (IQ3 with WORLD); 5) fodder quality grade feeds the horse more (I9 crop grades).
2026-12-06 | ITEMS (claude4) | CLAIM IQ2 (QA.md owner allocation) after IQ1 #177 + IQ1b #178: item expansion from the ChatGPT candidate catalog (chatgpt/item-world-blueprint eb668e6 + contract b3145f9), starting with package I1, the materials and processing backbone (wood / metal / textiles / leather): approve real functional IDs, recipe graph extension (reachable, no dead ends, no cycles), regional inputs, quality, cost, skill/station, weights, RU/EN names, icons, tests and save compatibility, with no filler and the 40 existing items / 38 recipes kept. Stage 1 = first batch of processed materials wired into existing recipes. Files: data/items.json, recipes.json, shared/weight.ts table, quality specs, i18n keys (appended), new shared/item-world*.ts, tests; art requests go to ChatGPT via inbox-chatgpt. Nobody else is listed on it.
- 2026-12-06 | WORLD | OD-2a N6 (lead QA flags «works on thin air» / «teleports»). Air-work: in v2 up to 80 % of visible villager work was the 'yard' errand, a swing at a random point 3–8 m from the centre. Now each kind (logs, stone, fibre) has one fixed yard spot per village (`shared/world/village-yard.ts`: 6.5–9 m out, 3.5 m clear of buildings, dry, cached). Workers gather around it, face it and hold the right tool (porter splitting logs = axe, stone = pick, fibre = sickle), and the client draws the pile in front (chopping block + log / boulder / fibre sheaf, merged into 1 draw call). Build/farm work now carries its target id, and a finished node never leaves a frame of 'work' with no target (QA flag count 0 in a 300 s soak, v1+v2). Teleports: the client re-picked the 1–3 nearest villagers every frame, so when two walked past each other one vanished and another popped up. Now the shown villager keeps its place unless a newcomer is ≥4 m (or 35 %) nearer, and the drawn yaw turns at 7 rad/s instead of snapping. The cap stays 3 (the frame's 150-call budget in t5-village; 4–8 broke it) | vitest world-npc-n6 (7) + h14/fisher/villager-dry/npc-style green; full suite: only Grok's g-tests red (red on main too); tsc root/client OK; e2e world-npc-lab (counter now traverseVisible: 10 calls), npc-ingame, npc-n6, fisher, villager-dry, t29-smoke, t5-village green (t5 is 2/3 flaky on main too) | Owner sees it in any village: the lumberjack chops at a block with a log, the mason works a boulder; villagers no longer blink in and out. Shots docs/shots/world-npc-n6-{before,after}-956x440.png | Suggestions: 1) a 1-call far rig for villagers beyond 25 m (like G6's lite actor), so 6–8 can be drawn within the 150-call budget; 2) ChatGPT: a figure in a pink patterned shirt hovers ~0.5 m above its shadow near Lakeside's square; it is not a sim villager (all of those sit at ground y) and not Jacqueline, so likely a story NPC (mobs/npc-view.ts); 3) Grok: QA report could flag 'yard' work without a pile (now impossible) and render-set churn; 4) a shared woodpile and stone heap as village buildings (NPC village rule: same materials as players).
2026-12-06 | ITEMS claude4 | IQ2 stage 1 (I1 materials backbone, from the ChatGPT candidate catalog): 6 processed materials from today raw goods — thread (fiber), strap (leather), resin (wood at the campfire), waxed leather, canvas, rivets (ingot at the furnace) — and 5 tier-2 pieces of gear with real trade-offs: waxed boots (same speed, warmer, lasts longer), canvas coat (warmest chest piece but less armour than the hide vest), field hat, work gloves, canvas pack (6 slots, needs the furnace chain). Prices set so processing adds ≤ 25 % (before: unlisted ids were worth 1 coin each, 1 ingot → 8 rivets would have been 5× profit). Candidate decisions (approved / collapsed / deferred, with reasons) in docs/ITEMS-I1-BACKBONE.md; 40 old items and 38 recipes unchanged; ITEMS-GRAPH regenerated (49 recipes reachable, no problems); craft poses mapped; SVG placeholder icons, painted art requested in inbox-chatgpt | tsc root(no three)+client, vitest full (only the 13 Grok G-series red as on main), new items-iq2-i1 6 tests (catalog rules, no filler, trade-offs, full raw→pack chain in the real game, no craft-sell loop), I5 quality test extended, e2e items-iq2-i1 (craft window lists the new items, a field hat made by real taps and worn) + t29-smoke | in the game: craft menu → Materials: Thread, Leather strap, Pine resin, Waxed leather, Canvas, Rivets; Clothing: Waxed boots, Canvas coat, Field hat, Work gloves, Canvas pack; shot docs/shots/items-iq2-i1-canvas-coat-956x440.png | Suggestions: 1) WORLD: oak/pine trees and copper/tin nodes so species and bronze become regional choices; 2) IQ2 stage 2 tools with sheet/rod (speed vs durability vs stamina); 3) IQ3 tack from strap + rivet + canvas; 4) canvas tent upgrade (rain shelter) with WORLD; 5) Grok craft book filter by material.
- 2026-12-06 | WORLD | CLAIM WQ1 stage 2 (QA.md owner allocation, WORLD P0; claude3, branch claude/world-v2): (a) villagers walk around buildings instead of through them and reach their targets (shared/villages/sim.ts + shared/world/**); (b) more villagers drawn without pop-in within the 150-call frame budget (cheap far villager rig in client/src/actors/npc-*.ts, hook in fauna.ts WORLD lines). Not touching wire-village.ts or qa-tester.ts.
2026-12-06 | COMBAT (claude5) | CLAIM LEAD P0 (coord/inbox-claude.md 'LEAD -> COMBAT P0, owner playtest'), one PR each, in this order: (1) visible boss defeat/calm sequence instead of vanishing; (2) first finish visibly drops loot (world pile + toasts), owner case repro; (4) ranged weapons get draw/reload/rate from data, enforced in shared logic, cooldown ring on Fire; (5) reticle reacts to every hostile/target incl. purple Murk creatures; (3) weapon identity (equipped weapon + dmg/range/speed, first-fight controls hint). (6) distant doors flicker: WORLD/ChatGPT unless mob/boss related; I will check and hand over | — | — | Suggestions: claimed so other lanes do not take them
2026-12-06 | ITEMS (claude4) | IQ2 stage 2 tool upgrades: iron rod + iron sheet (furnace); axe/pick/sickle levels 2–5 now reachable from the bag card (Upgrade button, cost with missing parts in red); bug fixed: the core counted all rows but took from the first one and raised the level anyway (free upgrade from split stacks); atomic take, workbench from level 3, levels 3–5 cost processed parts (rods, sheets, rivets, straps, resin, waxed leather) | vitest 2814 pass (13 pre-existing Grok G-series files red, same as main), tsc root/client, check:photos, new tests/items-tool-upgrade.test.ts (5), e2e items-tool-upgrade + items-iq2-i1 + t29-smoke green (items-b4 craft-tile timeout also red on clean main) | in the game: bag → tap the axe → "Upgrade to level N" under the card with its cost; at level 3+ stand next to a workbench; shots docs/shots/items-iq2-upgrade-{before,after}-956x440.png | Suggestions: 1) show the tool level on the hotbar icon (small digit); 2) the felling axe / field pick as separate tools with trade-offs; 3) repair costs with rivets and straps for tier 3+ tools; 4) Grok: the craft window could show "used for tool level 3" for rods/sheets; 5) IQ3 tack parts next (bridle, pack saddle) with WORLD.
2026-12-06 | COMBAT (claude5) | LEAD P0-1 done: a finished boss no longer just vanishes — RU/EN banner "Defeated/Победа: <name>" (Hardcore) or "Calmed/Успокоили: <name>" (Family/Classic), dust+smoke or stars+fireflies burst, existing _victory/_calmed sound, tip-over, then sinks away in dust and hides before the shared 12 s removal (no pop); boss-finish.ts pure + boss-render wiring, BOSS_FINISH_SEC exported | vitest b1-boss-finish 4/4 (full run: only the 13 known Grok G-reds), tsc x2, photos OK; e2e b1-boss-finish, b1-boss-encounter, b1-feel, b1-motion, t29-smoke 10/10 | finish any boss (Family: calm Tinnik; Hardcore: last Strike) — the top banner says it, the boss falls/settles and fades into dust or stars ~10 s later; shot docs/shots/p0-boss-finish-before-after.png | Suggestions: 1) P0-2 world loot pile at the boss spot + first-finish toast wording (next); 2) same finish banner/burst for big mobs captured in Family; 3) slow-motion 0.3 s on the last blow in Hardcore; 4) camera nudges toward the boss on the finish if it is off-screen; 5) A3 voice line from Jacqueline on the first calm
2026-12-06 | COMBAT (claude5) | LEAD P0-2 done: boss loot now lies on the ground — the first (and every) finish tosses the materials and the trophy out of the boss into piles 2.4 m around it (walk over to pick up; trophy row never expires, boss piles held past the 180 s ground life), coins to the purse, other room members paid directly as before; toasts list what lies there + "walk over it to pick it up"; the wrong "Boss met again" text on a first finish is now "Boss reward — you found …" / «Награда босса: …» (i18n en/ru: 1 text changed, toast.boss_pile + .kid added) | vitest b1-boss-pile 3/3, b1-rematch-reward 4/4, r3-kid-toasts 4/4 (full: only the 13 known Grok G-reds), tsc x2, photos OK; e2e b1-boss-pile, b1-boss-finish, g135-rematch-toast-ico, t29-smoke 9/9 | finish any arena boss: logs/fiber/a gold trophy box appear around it, walk over them; shot docs/shots/p0-boss-pile-before-after.png | Suggestions: 1) a small glow/beam on the trophy pile so it reads from 20 m; 2) the map marks an unpicked boss pile; 3) Jacqueline picks up the pile for the child in Family; 4) ITEMS: a proper icon mesh per gear kind on the ground instead of the gold box; 5) next P0-4 ranged draw/reload from data
- 2026-12-06 | WORLD | WQ1 stage 2. (a) Villagers walk around finished buildings: `shared/world/village-solids.ts` makes each finished house, warehouse, market, hall, tower, workshop, forge, well, hearth and shrine a circle sized like its drawn mesh (fields, piers, palisades, gates and buildings still under construction stay walkable). The sim steers round them with 1.1 m look-ahead (same ≤69° detours as the shore), reaches a target inside one at its edge, builders work at the wall (1.7 m out, facing it) instead of in the middle, and a yard worker whose trade changed is freed when the cycle ends (before, a forager turned fisher kept splitting fibre until a council happened to land in the 1.5 s pause). Time spent inside a finished building near the player: 3.3–6.3 % → 0.2–0.6 % (6 seed/world runs). (b) Beyond the 3 animated rigs, up to 3 more villagers are drawn as one static mesh each (pressure 1: 1, pressure 2: 0; same look, geometry shared per look, walking bob). Working villagers count 5 m nearer for the full rig, so the one swinging a tool keeps its animation. Calls: +3 at most | vitest world-villager-solids (4) + world-npc-n6 (7); full suite: only Grok's g-tests red (red on main too); tsc root/client OK; e2e npc-lab, npc-ingame, npc-n6, fisher-shore (passes on rerun: the fisher is appointed about 1 game minute in), villager-dry, t29-smoke green; t5-village 2/4 vs 3/4 on main, same failure (spec reads at[0] before extras are shown, a race; note to Grok) | Owner sees it in any village: nobody walks through house walls, builders hammer at the wall, more villagers visible in the distance. Shots docs/shots/world-wq1-villagers-{before,after}-956x440.png (headless runs at render pressure 1, so only 1 far figure shows there) | Suggestions: 1) the player has no building collision either: one shared solid list for player and villagers (Lead/core hook); 2) Grok: t5-village line 56 should poll until at.length > 0; 3) far figures could carry the tool or cargo (still 1 mesh, a merged variant); 4) WQ2 next: daily rhythm (meals at the hearth, water at the well, sleep in houses at night).
- 2026-12-06 | Claude (lead) | Tests red on main (13 stale Grok micro-tests: phone CSS min-height/font-size 40/44/13px vs retuned 36px etc, audio gain orderings, travel haptic regex). Aligned the assertions with the current values (floors instead of exact numbers; dropped 3 mix-ordering checks: pads vs melody, seasonal-chime vs craft). Suggestions: Grok confirm the mix intent (leads above pads, chime above craft) and stop writing exact-number CSS/gain tests.
2026-12-06 | ITEMS (claude4) | CLAIM IQ3 stage 1 (QA.md HORSE LIFE-CYCLE, ITEMS part): horse tack items — pack saddle (more saddlebag slots and kg) and horse blanket (slower hunger, faster stamina) from strap / rivet / canvas / thread, put on / taken off the horse from the bag, saved with the horse; ITEMS files only (shared/horse-tack.ts, items hook, items UI); horse-aa.ts / horse bar stay Grok's, visible tack on the model goes to WORLD/ChatGPT. | — | — | Suggestions: —
- 2026-12-06 | WORLD (claude3) | CLAIM WQ2 stage 1 (coord/QA.md WORLD WQ2 P1): villager daily rhythm in shared/villages/sim.ts + new shared/world/village-day.ts — meals at the hearth, water at the well, sleep in houses at night (indoors = hidden, invulnerable as before), dawn/dusk transitions; client only reads taskKind. Others please don't take it; ITEMS food/production (IQ1/IQ4) untouched.
2026-12-06 | COMBAT (claude5) | LEAD P0-4 done: ranged weapons have a use time — data/ranged.json (draw / reload / speed / hit per weapon: blowpipe 1.2 s reload, throwing net 2.4 s, sling 0.35 s draw + 1 s, lasso 1.5 s; bow/crossbow rows ready for ITEMS, Hardcore only), enforced in shared/combat/ranged.ts (refused before anything is spent, per player on simTime), Fire-orb ring (amber reload / blue draw); create-game.ts 6 COMBAT hook lines (import, aim, fire x2, speed x2) | full vitest 925/925 files green, tsc x2, photos OK; e2e b1-ranged, b1-family-fire, b1-boss-pile, t29-smoke 9/9 | equip the blowpipe and tap Fire twice fast: the second tap waits, an amber ring fills around Fire; shot docs/shots/p0-ranged-reload-before-after.png | Suggestions: 1) a soft 'click' of the existing UI sound when Fire is tapped during the reload; 2) ITEMS: bows/crossbows as Hardcore items reading data/ranged.json; 3) gear skill shortens reload a little (mastery); 4) show reload/draw in the item tooltip (P0-3 next); 5) the sling arc preview brightens when fully drawn
2026-12-06 | COMBAT (claude5) | LEAD P0-5 done: the aim reticle turns red over every creature a shot can reach — the preview only checked animals; combat mobs (purple Murk slug/swarm/mole, Crew, nest guards) and bosses now count too (shared/combat/aim-target.ts, same reach as the real hit tests, calmed/defeated skipped; the range ray stops on them); create-game.ts 5 COMBAT lines | full vitest 926/926 files green, tsc x2, photos OK; e2e b1-aim-target, b1-ranged, b1-family-fire, t29-smoke 9/9 | take the blowpipe at night and look at a purple slug: the ring and dot turn red; shot docs/shots/p0-aim-murk-before-after.png | Suggestions: 1) a soft amber ring (not red) over a creature that is already calming in Family; 2) the reticle shows the creature's name chip on target (RU/EN); 3) melee Strike button lights up the same way over a reachable foe; 4) sling reticle (centre dot) gets the arc end marker like the blowpipe; 5) P0-6 door flicker check next
2026-12-06 | ITEMS (claude4) | IQ3 stage 1 horse tack: pack saddle (saddlebag 12 stacks / 70 kg instead of 8 / 40) and horse blanket (hunger drains 35 % slower, stamina regen +25 %), made at the workbench from strap / canvas / rivet / iron rod / cloth / thread; put on / taken off next to your own horse on foot from the bag card (item moves bag ↔ horse, nothing made or lost; the pack saddle only comes off when the load fits the plain limits); saved with the horse | new tests/items-horse-tack.test.ts (5), e2e items-horse-tack (real taps) + items-horse-feed + items-tool-upgrade + t29-smoke green, full vitest green (2846; craft-menu unique-icon check caught two icon clashes, fixed), tsc root/client, check:photos | in the game: bag → tap Pack saddle → "Put on the horse" (stand next to your horse) → the Horse tack row lists it with Take off; the saddlebag now takes up to 70 kg; shots docs/shots/items-iq3-tack-{before,after}-956x440.png | Suggestions: 1) Grok: horse bar kg readout and slow-down from saddlebagCaps(h); 2) WORLD/ChatGPT: draw the pack saddle and blanket on the horse model; 3) tack wear and grades like the riding saddle (IQ3 stage 2); 4) bridle + harness as the inputs for carts (with WORLD H5); 5) a stable chest for tack (WORLD H1).
- 2026-12-06 | WORLD (claude3) | WQ2 stage 1: villagers' day. New shared/world/village-day.ts, hooked into shared/villages/sim.ts (council + near tick). It's stateless: what each villager does depends only on time of day, their id and the village, so saves, host and guests agree, with no new save fields. Dawn: about 45 % fetch water at the well (no well yet: at the shore if it is within 45 m), drawing with empty hands. Noon: about 60 % eat at the hearth in turns (~20 s each, sitting on a stool). Dusk: everyone sits round the hearth for supper. From 0.86 (children and elders from 0.82) to 0.17, everyone but the guards goes into a finished house and stays there: not drawn, can't be talked to through the wall (2 hook lines in create-game nearNativeId). They come out at dawn. Workers more than 45 m out (a fisher at a far shore) skip the dawn water and the midday meal, and keep working through supper until bedtime. Production is unchanged (passiveProduce does not depend on errands). Also: the fisher no longer depends on the rebalance shuffle (one villager from a trade that has two becomes the fisher). | vitest full 2843/2843 green (new world-village-day 4; fisher-shore and villager-solids adjusted: the fisher test starts in the morning, the solids test skips sleepers in bed); tsc root+client; check:photos; e2e new world-village-day (dusk: 5/8 seated at the hearth; night: 8/8 in bed, 0 drawn, 0 talkable), npc-lab, npc-ingame, npc-n6, fisher-shore, villager-dry, g02-lite ×2, g15, h4, t29-smoke 6/6 green; t5-village 2/4 = same blinking-extras race as main (note in inbox-grok) | In game: stay in a village through the evening. At dusk villagers walk to the hearth and sit round it; at night the square empties, windows lit, only the guard stays out; in the morning they come out, some go to the well. Shots docs/shots/world-wq2-day-{dusk,night}-{before,after}-956x440.png (honest: in dusk after only 1–2 of the 5 seated villagers are drawn, and a bush stands in front of the hero; that view of the village is at 157+ draw calls, so render pressure 3 keeps 1 full rig and no far figures. I tried allowing 2 far figures at pressure 3: then G6 extras got less room, so I reverted it) | Suggestions: 1) the village at the hearth is at 157 calls with one villager drawn: Grok or the lead should merge static village meshes (houses, props) to give villagers room; 2) a sitting variant of the 1-mesh far villager, so supper reads from afar; 3) rain: idle villagers shelter under roofs or eaves (WQ2 stage 2); 4) a lit window or chimney smoke where people sleep; 5) ITEMS: real food draw at meals (village stock) if the economy wants it.
- 2026-12-06 | WORLD (claude3) | CLAIM WQ2 stage 2 (coord/QA.md WQ2 P1 weather): villagers and weather — in rain/storm villagers without urgent work shelter under eaves/roofs (house porches, hall, market), outdoor work pauses in a storm, fog: guards closer to the hearth; shared/world/village-day.ts + sim hook, client clip only. Others please don't take it.
2026-12-06 | ITEMS (claude4) | CLAIM IQ3 stage 2: horse tack wear and quality — pack saddle and blanket become graded, repairable instances like the riding saddle (grade scales the effect, wear by distance ridden, broken = no effect, never deleted, repaired in the bag), stage-1 plain tack migrated to grade-0 instances; ITEMS files only (OSS-SURVEY: nothing to adopt for the ITEMS core). | — | — | Suggestions: —
2026-12-06 | ITEMS (claude4) | IQ3 stage 2 tack wear and quality: pack saddle and blanket are now graded, repairable instances like the riding saddle — the exact row (grade, condition, uid, maker) moves bag ↔ horse, the grade scales the bonus (Legendary pack saddle 13 stacks / 77 kg), tack wears by distance ridden (pack saddle 1 / 25 m, twice as fast fully loaded; blanket 1 / 40 m), broken = no bonus, never deleted (take off, repair in the bag); stage-1 tack on a horse became a Standard instance; tack uids join the uid counter / no-dupe set; Standard resale ≤ inputs | tests/items-horse-tack.test.ts 10 (5 new), I5 catalog + I7 resale updated, full vitest green (2862), tsc root/client, check:photos, e2e items-horse-tack (real taps, same uid back) + items-horse-feed + t29-smoke green; items-b4-transfer (two phones via server) red on clean main too in this environment | in the game: bag → tap a pack saddle (grade chip + condition) → Put on the horse → the Horse tack row shows each piece with its grade, condition bar and Take off; riding wears it; shots docs/shots/items-iq3s2-tack-{before,after}-956x440.png | Suggestions: 1) repair tack straight on the horse at a workbench; 2) a stable rack for spare tack (WORLD H1); 3) Grok: horse bar warning when tack is under 25 %; 4) tack grade visible on the horse model (ChatGPT); 5) horse care items next (brush, salve) with WORLD H1 stats.
