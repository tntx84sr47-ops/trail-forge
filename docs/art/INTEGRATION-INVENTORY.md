# ChatGPT art modules: what is in the live game (LEAD, 2026-12-10)

Owner decision 2026-12-10: "integrate everything ChatGPT already made". Rule used: every module gets a thin adapter at an
existing seat, a `?flag=0` off switch, an e2e/shot, and a HANDOFF line. Modules that only support another module are
listed under their parent. Source of truth for what is wired: `grep` of imports outside `client/src/labs`.

## WIRED (live in the game)
| Module | Seat | Off switch |
|---|---|---|
| npc-face-art / villager faces | actors/npc-face-live.ts, npc-look.ts | ?npcfaces=0 |
| workshop-art-layer (+ spec/activity/decor) | world/workshop-art-live.ts, builds.ts | ?workshopart=0 |
| craft-workpiece-visual | same (piece on the nearest workbench) | ?workshopart=0 |
| forge-station-art | same (bellows beside the furnace, coal bed at its mouth, glow while crafting at the furnace) | ?workshopart=0 |
| landmark-art, stone arch | render/world2/landmarks-live.ts | ?landmarks=0 |
| grass-blade / grass-shape | render/gfx-live.ts (applyGrassArt) | ?grassart=0 |
| forest-air (pollen, fireflies) | gfx-live.ts ForestAirLive | ?air=0 |
| habitat-plant-art (+view) | gfx-live.ts HabitatLive | ?habitat=0 |
| tree-art (pine, birch, oak, palm) | gfx-trees-live.ts, glb-forest.ts | ?trees=glb |
| horse-tack-art (+binding) | actors/horse-tack-live.ts (was ?gfx=1 only, default ON since 2026-12-10) | ?tack=0 |
| craft-progression-art (craftProgressView) | ui/hud.ts craft sheet: profession rank strip of the selected recipe (craftReceipt toast still unused) | none (read-only) |
| horse-anatomy-model + anatomy-binding (mountHorseAnatomy) | actors/horse-anatomy-live.ts; fauna.ts hooks; pack horses in travellers-mesh | ?horseart=0 |
| hero-fullbody-binding / -model / human-anatomy (mountHeroFullBody pilot) | actors/hero-art-live.ts + 3 hook lines in main.ts; body for EVERY look (tee = short sleeves, vest = bare arms, shorts: the sculpted limb is skin below a cut height; boots replaced only for the boots look); sculpted face + hair for EVERY look (follow hair style/colour, skin, gender, build; bun keeps the legacy hair, beard stays legacy); also in the start-screen preview | ?heroart=0 |
| npc-performance-visual (idle breath, lean, sway; talk nod when a speaker signal exists) | actors/pose.ts Poser option `persona` (3 marked lines) + hero-adult 'steady', Adam 'child', Jacqueline 'open'; villagers get the idle/lean layers from actors/npc-visual-live.ts (ART-INT-7a, ?npcvisual=0), NOT from the Poser persona (applying both doubled the effect; LEAD removed the persona line from npc-look.ts); the compact software-GL rigs of Adam/Jacqueline do not carry the Poser layer | ?perf=0 |
| human-gait-performance (trunk counter-rotation, head stabilisation, slope/accel lean while walking/running) | same Poser hook, after Grounding.targets (grade, turn rate and acceleration measured from the rig root) | ?perf=0 |
| secondary-motion (+data) | hero only (hero-art-live): the worn backpack socket lags behind on starts, stops and turns (spring, up to ~4 degrees); hair/cloth channels have no dedicated pivots, so not bound | ?heroart=0 |
| ui-art-icons (shield, take, freight, better, different, locked, broken, main, side, done, recap, hero) | loadout-ui.ts: paper-doll hero silhouette, lock, better/different/broken marks on the item card; chapters.ts: main/side/done and recap; adults-only shield via adults-only-art | none |
| regional-lantern-view (lake mooring-post lantern, forest hanging trunk lantern, meadow dry-stone lantern; ChatGPT W2-09) | render/world2/lantern-art-live.ts: 3-line factory dispatch (ridge and lighthouse unchanged, createLantern fallback) | none (art replaces the plain post) |
| marine16 rowboat + cargo ferry (hull, thwarts, oar pose; ChatGPT MARINE-16, from branch art/marine16-boat-ab-20261209) | render/world2/boats-art-live.ts wraps the WORLD BoatView with ChatGPT's own A/B wrapper; guarded mode (boats with a cart, animals, passengers or riders keep the legacy look until seat/cargo fit is verified); main.ts 2 marked lines | ?marine16=0 |
| companion-camera-fade (ChatGPT W2-01: one non-destructive fade per actor per frame on cloned materials; corridor fade of Adam/Jacqueline between camera and hero, shot-line fade while aiming) | main.ts: the two fadeIfOccluding calls, the old function and fadeOnRay replaced by one updateFamilyCameraFade call (marked LEAD block) | none |
| regional-crossings: bridgeArt | render/world2/bridge-mesh.ts | ?bridgeart=0 |
| regional-crossings: pastureArt, hitchingRailArt | world2/pasture-mesh.ts, stables-mesh.ts, crossings-live.ts | ?crossart=0 |
| plant-geometry (shrub 88 tris, fern 192 tris, High/Ultra only) + cover-fade (reeds, undergrowth) | render/terrain.ts 3 marked lines; default ON since 2026-12-10 (about +57k instanced triangles at High, +83k at Ultra over the old spheres/cones, 2 draw calls) | ?gfx=0 |

## NEEDS A SEAT (code exists, no live place to attach it yet)
| Module | Why |
|---|---|
| regional-crossings: ferryBellArt | no ferry landing building in the v2 world model |
| slope-gait-visual | its signal is replaced by the Poser's own grade measurement in the gait hook |
| interior-art-view / interior-prop-art | no interior scenes in the live game yet |
| dungeon-relief / dungeon-finish / ridge-shrine | no live dungeon/shrine seat (WORLD lane) |
| horse-finish (grooming/wet), horse-motion, horse-skinned-leg, equine-gait-blend | the live horse keeps its own motion + coat painter; socks painted and wet coat in rain by the adapter; grooming not wired |

## SKIPPED (reason)
| Module | Reason |
|---|---|
| regional-village-buildings, regional-architecture-art | NPC villages must follow the same building rules and materials as players (CLAUDE.md) |
| (authored head with fixed hair: replaced by the sculpted face above) hero-authored-head, hero-hair-groom, hero-connected-outfit, hero-cinematic-*, hero-age-art, secondary-motion, slope-gait, held-prop binding | the pilot's authored head has one fixed hair style and no beard, so it would override the creator's choices (daughter's looks); needs ART-11 to make it follow HeroLook first |
| workshop-installed-equipment | game already has vice/grindstone/tanning_rack as separate buildables |
| surface-moisture | game already has render/wetness-model.ts |

## Unmerged ChatGPT branches (checked 2026-12-10)
Newest `origin/art/*` and `origin/review/*` branches carry the hero lane (ART-11, ChatGPT's own) and native/Godot/lighting studies (m33–m38): no live seat in the web client, nothing integrable by LEAD without the owner of those lanes.

## W2-04 DEVICE-PERF (review/w2-04-device-perf-20261210) — LEAD pass 2026-12-11
| Item | Status | Note |
|---|---|---|
| water-lazy-height.patch (shared/world/water.ts) | WIRED | `waterAt` reads the ground only inside the lake radius; bit-identical results (ChatGPT: 133344/133344 queries; ours: conformance pack + 25 world/water/dungeon files green); v2 first sim tick 166→73 ms median in ChatGPT's Node run |
| corridor-height.patch (shared/world/spaces.ts) | WIRED | one centreline height reused for the dry check and the slope; dungeon/arena layout tests unchanged |
| terrain-stream-serialize.patch (terrain-stream.ts + worker) | WIRED | the worker acknowledges every delta (`unchanged`), one request in flight, next grid waits for the running morph; e2e world2-we10c-earthwork + world2-w6-terrain green |
| world-part-lifetime / forest-epoch-lifetime patches | NEEDS-SEAT | dispose on world rebuild (0.9–5.6 MiB per rebuild, ChatGPT estimate); risk of disposing a shared cache → wants a real renderer.info before/after on a phone first |
| cold-start prewarm experiment | SKIPPED | ChatGPT itself says "do not stack"; superseded by the work-removal patches above |

## Agent01 live hero combined (review/agent01-live-hero-combined-20261210) — LEAD pass 2026-12-11
| Item | Status | Note |
|---|---|---|
| authored head (`?herohead=authored`), tailored outfit (`?herooutfit=tailored`), action-aware face + finger curl (`?heromotion=1`), skin/linen split (`?herosurface=1`), regional hair (`?herohair=regional`), neck bridge (`?heroneck=bridge`) | WIRED, OPT-IN | merged clean onto main, default path unchanged (`__tfHeroArt.authoredHeads=0` without flags; lead-hero-art/-face/-head green); only for male short hair, no beard, NON-LITE (so never on the phone's LITE tier); review URL: `?gpu=1&herohead=authored&herooutfit=tailored&heromotion=1&herosurface=1&herohair=regional&heroneck=bridge`. Shots: docs/shots/lead-agent01-{baseline,combined}-full-front-956x440.png. The four `agent01-*` GitHub workflows were NOT taken (branch-only CI of ChatGPT's) |

## W2-06 cinematic (review/w2-06-cinematic-20261210) — LEAD pass 2026-12-11
| Item | Status | Note |
|---|---|---|
| 7 authored camera assets (`pro_arrive`, `pro_mist`, `lake_lantern_framed`, `crossroads_lantern_framed`, `ch1_marta_meet`, `ch1_night`, `ch2_lantern_bottom`) + `cutscene-anchor.ts` + preview hook (`CUTSCENE_IDS`, wire.ts) | WIRED, PREVIEW ONLY | `window.__tfWire.playCutscene(id)` / `?cutscene=id`; off-site previews do nothing; NOT mapped to quest scenes (story mapping unchanged — L2/owner decide) and not marked seen. Frames viewed: docs/shots/lead-cinematic-pro_{arrive,mist}-956x440.png (a tree stands in front of the camera at this seed — ChatGPT says vegetation clipping was not checked) |
| `cinematic-performance.ts` + Poser/cutscene/main hooks (speaker nod, listener nod, partner gaze, arm residue) | WIRED | active only while an authored preview plays (`?cinematicpose=0` off); the Poser early-outs otherwise; lead-persona/t5/lead-cutscene-scenes green |
| Agent01 skin atlas (`?heroskin=atlas`, needs `heroneck=bridge`, creator skin 1) | WIRED, OPT-IN | one more commit on top of the combined candidate (review/agent01-live-skin-atlas-20261210); ChatGPT's file had a TS2451 (`edge` declared twice in `hero-live-neck-bridge.ts`), LEAD renamed the new one `edgeRgb`; agent01-live-skin-atlas ×2 + combined ×3 + lead-hero-art ×2 green; `data/art-manifest/hero-authored-skin.json` + `hero-skin-atlas.ts` |

## Other ChatGPT review branches looked at 2026-12-11 (LEAD)
| Branch | Status | Why |
|---|---|---|
| review/w2-05-save-accept-20261210 (30 server patches: hub save queue, roster, transaction ack, backup/daily) | NEEDS-SEAT (FIN-4 owner) | stacked, order-dependent patches on `server/world/hub.ts` / `room-backup.ts`; 14 of 30 no longer apply on current main; only `W2-05-consolidated-server-review.patch` (4 files, applies) is a candidate and it changes how the server saves families' worlds: wants the server tests + a throwaway-room restore dry-run before anyone applies it |
| review/agent02-explicit-m5-seeds-20261210 (docs/ci economy A/B, release-gate patches) | PARK | economy review reports and CI scripts; ITEMS (W2-07) owns economy; `agent02-server-release-gate.patch` belongs to FIN-4 |
| review/agent03-perf-repro-20261209 (bench integrity, QA receipt reader) | PARK | benchmark tooling; the owner asked to stop benchmark work before the release |
| review/ng04-regional-lod-20261210 | SKIPPED | regional village buildings (owner rule: NPC villages follow player building rules and materials) |
| review/hist-discovery-continuity-20261210 (docs/story/hist-bael review scripts) | PARK | story review scripts for L2 (docs only) |
| review/next10-02-ik-lateral: slope-pitch, slope-normal, travel-lean opt-ins | SKIPPED | do not apply on the current `grounding.ts` (the combined patch was taken instead) |
| review/w2-04: world-part-lifetime, forest-epoch-lifetime, cold-start prewarm | see the W2-04 table above | |

## Agent01 main intake (review/agent01-main-intake-20261211) — LEAD pass 2026-12-11 evening
| Item | Status | Note |
|---|---|---|
| 65 exact blobs: upper garment (shirt with placket, cuffs, finish), lower garment (trousers, waist belt, boots with soles), neck root fit + taper, eye optics + lashes, hand response, motion continuity, footwear layer | WIRED, OPT-IN | taken as ChatGPT's single pinned intake (the `.github` workflow not taken). Default hero unchanged (`lead-hero-art/-head/-face`, `lead-g3-perf-budget`, `lead-ride-art`, `lead-acceptance` green). Review URL: `?jac=0&gpu=1&herohead=authored&herohair=regional&heroneck=bridge&heroneckroot=fit&heronecktaper=1&heroskin=atlas&heroeyes=optics&heromotion=1&herooutfit=upper&herouppermotion=1`. Frames: docs/shots/lead-agent01-intake-{front,whole}-956x440.png (blue shirt with placket, khaki trousers, boots, authored face). LEAD fix in ChatGPT's spec: `agent01-full-upper-motion` expected a LEFT grip that exists only while the off-hand lantern shows (date-dependent seasonal lantern week) → it checks the right grip only |
| review/agent07-npc-individuality-20261211 | WIRED (default on) | 34 commits, 16 files, merged clean on current main: individual body proportions for 19 villager identities, bounded cloth drape/wear, deterministic manner per resident (speech cadence, greeting, gesture range), distinct distant identities (LRU), domestic poses (clay bowl at the hearth, wooden pail and well draw, guard duty, rain shelter) tied to existing village errands. No kill switch. vitest 29 files / 105 (incl. 7 agent07 suites); e2e g15-npc-badge, lead-g3-perf-budget, lead-npc-costume/-faces, lead-persona, lead-village-needs, lead-speaker-*, lead-shop-keeper/-tiers, t29-smoke = 23 passed; village and face frames viewed |
| review/agent08-fish-yard-composition-20261211 | PARK | glTF review assets with embedded PBR textures (owner: no PBR for now) |
| review/agent07-npc-three-qa-20261211 @ c1b7645a (second Agent07 snapshot) | WIRED (default on, experiments opt-in) | on top of the first snapshot: craft-yard worksite props (wood / stone / fiber recipes shown only for arrived canonical yard jobs), compact trader sample trays, mutual attention between nearby residents (bounded nods), distant villagers built as rest silhouettes with a seed-stable eased walk cue (no transient full rig), experimental mid-rig (`?npcmid=1`) and one joint-animated far slot — both opt-in. NOT taken: the last 4 commits (live wardrobe radial fit: its own test `agent07-npc-costume-fit` fails on the branch tip, clearance -0.047 vs ≥ -0.003), the two `*-three` root tests (import `three`, root tsc needs it), the QA fixture page, the two branch workflows |
