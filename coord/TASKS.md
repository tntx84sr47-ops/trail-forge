# TASKS

Lead: Claude. Story canon: Claude Doc «Trail Frontier — сюжет, квесты, данжи, боссы, мобы» + `data/story/*.json`.
Rules: patch files ≤4.2 MB; no edits in `.github/workflows/` (copy lives in `docs/workflows/`); every hand-off = tsc + vitest + e2e green.

| ID | Task | Owner | Status |
|----|------|-------|--------|
| T-1 | O1 by canon: Iva pages iva_01/iva_04, lines vs act1-dialog.json, optional quest cast_signatures | Grok/Cursor | done (b5deb9f): canon texts, cast_signatures quest + sun mini-game, loading tips; e2e o1-story + o1-coop green |
| T-2 | E1: server economy — live village prices, trade packs, player trade, no dupes | Grok/Cursor | done, reviewed by Claude (fix → T-17) |
| T-3 | G7 batches B–E: touched animals, Rust Crew + Soot, underground mobs + 9 bosses, 7 Lanterns + dungeon textures; fix ?moblab=1 grid overlap | ChatGPT | done, follow-up T-11 |
| T-4 | G7 stage 2: villages visible in ?villagelab=1, weather, real region shots, music 44.1 kHz ≥60–90 s | ChatGPT | queued |
| T-5 | G7 stage 3: wire G5/G6/U1 into the game (diff vs main, one line in main.ts, rest in wire.ts) | Grok/Cursor (moved from Claude by owner 2026-12-03 22:58) | done 2026-12-04: weather, music, cutscene, village life (visual extras), museum + explorer; see HANDOFF |
| T-6 | W1: unified building/storage, ownership rights, landmark flag | Claude (all parts) | done: rights, container, blueprints, migration, E1 hook; client UI = T-23 |
| T-7 | Q1: quest engine, reads data/story/*.json, reward policy | Claude | done stage 1 (shared/quests.ts, data/quests.json, docs/Q1.md); absorbing story.ts = optional stage 2 |
| T-8a | B1 stage 1 core: shared/combat (perception, FSM, light, calm/fatigue, telegraphs, night mistlings) + mob rendering | Claude | done (shared/combat/mobs.ts, data/mobs.json, mob-render, docs/B1.md) |
| T-8 | B1 stage 2+: all 22 mobs, bosses, network/spawn, rematches | Claude-B (silent) -> Claude takes stage 2b after T-5 | todo |
| T-9 | Story texts Acts II–IV (dialog + cutscene lines) | Claude | done (act1b/2/3/4-dialog.json) |
| T-11 | G7 follow-up: dungeon textures not visible in ?moblab=1&dungeons=1; touched wolf/raven/raccoon read weakly; GLSL: no reserved words (patch, sample, input, output, filter) | Claude (moved from ChatGPT: GLSL/texture bug) | textures fixed by Claude (see docs/shots/dungeon-textured.png); touched wolf/raven/raccoon art left to ChatGPT after T-27 |
| T-12 | (persistence part done by Claude) S1 start of game: title, profiles, character creator UI, world create/join/continue, family worlds never auto-deleted, PIN, appearance sync (coord/specs/S1-start.md) | Grok/Cursor | done 2026-12-03 (see HANDOFF; art/real appearance data = T-13) |
| T-13 | S1 character art: hair, faces, beards, outfits, backpacks, cast, palettes, title logo, wardrobe (spec §1.3) | ChatGPT | queued |
| T-14 | S1 texts ru/en + review | Claude | texts done (data/story/start.json), review pending |
| T-15 | UI art for new screens (title, profiles, creator, market/exchange, chat, Iva journal) | ChatGPT | queued |
| T-16 | Combat feel views + realistic sounds for B1 | ChatGPT | queued |
| T-17 | E1 fix: claimTx after validation (+test) | Claude | done |
| T-18 | Item quality grades (QUALITY-1 proposal): versioned item stack {id, q, dur}, migration, server roll, craft/loot chances, E1/W1 transfers keep grade; first slice axe/pick/trail_boots/ranger_bag | Claude (schema, after W1 lands) + ChatGPT (UI: frames, compare) | accepted, waits for W1 |
| T-19 | NPC art bible + 7 lead characters (Marta, Saveliy, Greta, Boris, Rosa, Iva, Soot): bible → portraits → rig/outfits | ChatGPT | queued (after T-5) |
| T-10 | Play together on two phones (real server), ?audiolab=1 Copy report, ?fps=1 | Viktor | todo |
| T-20 | Dramaturgy doc + RU/EN text revision + vignettes.json (comedy, characters) | ChatGPT | DONE, merged by Claude (main 18:20) |
| T-22 | Q1 client: scene card, main-quest pin, chapter banner, chapters tab, test hook | Grok | done (4204f56, d436d67, T-5 stage 5 adds Trophies tab) |
| T-23 | W1 client: crate panel, access toggle, change log, landmark plate, E1 delegates to can() | Grok | done (4204f56) |
| T-24 | Quest site/signal producers (poi/lantern/find/night) shared/quest-sites.ts | Claude (moved from Grok: shared logic) | stage 1 done (signals; gold ring marker client-side todo) |
| T-25 | World map design: scale, geography, regions, trail graph, POIs, data/world-map.json + SVG | ChatGPT | DONE, merged by Claude (main 18:20) |
| T-26 | Implement terrain/regions/roads from world-map.json (shared/terrain.ts + client) | Claude | after T-25 |
| T-27 | GRAPHICS-1: owner says graphics is "not even close". Visual target + pipeline: lighting/shadows/fog/post (bloom, SSAO, tone mapping), PBR-ish materials, vegetation density, terrain textures, water, character/creature models, 3 quality tiers for iPhone 17 Pro Max. ChatGPT: art direction + concrete params/shaders; Grok: implements in client | ChatGPT + Grok | queued (top priority with T-28) |
| T-28 | GATHER-1: resources are not auto-picked up. Hit node -> node loses hp, drops physical pickups (logs, stone chunks, fibre) with a short pop; player must walk/press Interact to collect; tool tier/node weak spots; carry weight; no instant bag fill | Claude | live (v1: ground drops); node weak spots, weight still todo |
| T-29 | QA: every feature report must carry a real-client screenshot (coord/QA.md); lead re-runs smoke list after each push | all (Claude owns the smoke run) | active |

| T-30 | GRAPHICS-1 vertical slice code (sky, shadows, terrain splat, vegetation x3, water, post) + ?gfxlab | ChatGPT | queued (QUEUE v4) |
| T-31 | Asset kit: bodies, 7 NPC faces, region buildings, arenas, dungeons, lanterns + ?kitlab | ChatGPT | queued |
| T-32 | Audio: realistic bank with numeric tests, boss/mob voices | ChatGPT | queued |
| T-33 | Region content packs from world-map.json | ChatGPT | queued |
| T-34 | QUALITY-1 UI + 40 item icons | ChatGPT | queued |
| T-35 | NPC bible/portraits + vignette resolver | ChatGPT | queued |
| T-36 | WORLD lane: world v2 from world-map.json (regions, rivers, roads, POIs, map screen, sector culling, v2 default for new worlds); absorbs T-26 | claude3 (branch claude/world-v2) | A1–A4 done (#23 model, #26 render+culling+bench, #29 gameplay+map screen, A4 release: new worlds v2, family v1 kept, host switch); W2/W3: quest sites, POI discovery, map fog/RU-EN/0.3 ms frame, region spawn quota; W7: v1 save fixture, snapshot version guard, room hooks requested; W8: dungeon/arena spaces (SPACES.md) + lantern:lake reachable (#46); W10: world soak 5 seeds x 2 h green + ci-like.sh, 3 soak bugs fixed (#49); W5: river/ford/deep water + Family bank rescue (#50); W4a: nav-grid A* paths + child tap-to-walk follows roads/bridges (#51); W4b: Jacqueline routes round rivers, called horse never in water (#53); W4c: map route line to the quest goal along trails (#54); W9a: spatial grid + interest policy (v2 room -38..44 % bytes, drawn entities exact; room-sim hook requested) (#59); audits A (no console errors in a v2 walk), B (terrain hot path allocation-free, golden heights), C (WORLD-V2-HANDBOOK) (#60); W1 closed: sector-border no-popping pair (culled frame = every-cell frame within wind noise) (#61); W6: graded single-mesh v2 terrain following the camera (worker rebuild + morph; boot -15 %, high GPU -4.8 %, -25 % needs shadow/post/atlas owners) (#67); W7 support: restart contract test + room-sim guard request (silent v1 fallback) (#68); W9b: resource grid for prompt + hired-worker lookups (exact, 38→1.3 µs), Jacqueline hook requested (#71); WE10 feasibility: EARTHWORKS-1 survey on real v2 terrain (terrace 90 %, yard 77 % of free sites) + sparse delta-tile design (docs only); open: hub hook 2 (Lead L14) + client start (Grok), animal LOD decision |
| T-37 | ITEMS lane: T-18 wear/repair + graded transfers, PROGRESSION-2, T-28 weak spots/weight UI, item UI; absorbs T-18 rest, T-28 rest | claude4 (branch claude/items-progression) | B1 #23, B2 #24, B3 #28, B4 #34, E0 #37, E1 #39, I2 #43/#44, E05 #45, E06 #48, E07 #56, I3 #57, E02 #58, E04 #62, E08 #64 merged; E09 village workers (PR #69); next E10 player work orders |
| T-38 | COMBAT lane: B1 stage 2b — 15 boss mechanics, mob tactics, Rust Crew, Hardcore melee, mob network/spawn, Thorn Queen candidate; absorbs T-8 (Claude-B queue closed) | claude5 (branch claude/combat-b1) | done: C0 Thorn Queen, C1 15 bosses + Hardcore melee + rematch, C2 tactics/Crew/zones/nests, C3 server-owned combat (−55 % wire, offline invulnerable, smoothing, 2-phone e2e), C4 feel (hit reaction, light shake, gentle Family); QUEUE-COMBAT K1 net budget, K2 replay, K3 telegraphs/dodge, K4 dungeon runs (8 dungeons, puzzle/rescue signals, checkpoints), K5 balance simulator (bosses ×2.5 calm / ×3 hp, party scaling, turtle soft-lock fix), K6 live capture (alert → calm → captured, soft failure, odds from size/gear/skill/Luna, RU/EN hints), K7 Hardcore rules + adult gate (Family rooms fixed to Family, Classic gentle, knock-out keeps all items, 5 s shield), W7/W9 room hooks, K8 mob ecology (packs alert + regroup, leash, predators scare prey; 60 mobs 0.22 ms; 30-min soak) |
