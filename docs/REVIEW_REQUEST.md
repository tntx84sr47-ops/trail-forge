# Review request — Trail Frontier acceptance

GitHub target: `tntx84sr47-ops/trail-forge` **main**.  
Evidence protocol: task → test → screenshot (844×390 `*-land.png`).

## Task → test → screenshot

| Task | Test | Screenshot |
|---|---|---|
| **R1** Non-black 3D frame (6 scenes, SwiftShader) | `tests/e2e/nonblack.spec.ts` | `docs/shots/R1-*` |
| **R2** Readable tent / crowns / terrain splat | `tests/e2e/r2-graphics.spec.ts` | `docs/shots/R2-*` |
| **R3–R5** Thoughts / presence / hotbar | `tests/e2e/h10-h11-world-tags.spec.ts` + `tests/active-slot.test.ts` | `docs/shots/R3–R5-*` |
| **A1** Craft-hint thought clouds | `tests/hints-a1.test.ts` + `tests/e2e/a1-craft-hints.spec.ts` | `docs/shots/A1-*` |
| **C Controls/UX** L/R wish fix + floating stick | `tests/controls-direction.test.ts` + `tests/e2e/stick-direction.spec.ts` | `docs/shots/C-*` |
| **V1** Village model + seeded RNG | `tests/villages-v1.test.ts` (seed / hash) | `docs/shots/V-day0-land.png` |
| **V2** Utility AI gather→carry→stock | `tests/villages-v1.test.ts` (gather deposit) | `docs/shots/V-day5-land.png` |
| **V3** Staged construction + costs | `tests/villages-v1.test.ts` (stage cost / stuck without resources) | `docs/shots/V-stages-land.png` |
| **V4** Growth / tier | `tests/villages-v1.test.ts` (pop grow/starve / evaluateTier) | `docs/shots/V-day20-land.png` |
| **V5** Caravans + live prices | `tests/villages-v1.test.ts` (caravan / marketQuote) | `docs/shots/V-caravan-land.png` |
| **V6** Raids (Family no deaths) | `tests/villages-v1.test.ts` (raid loot / family) | `docs/shots/V-raid-land.png` |
| **V7** Player deliver / gift / trade | `tests/villages-v1.test.ts` (deliver/gift/trade) | `docs/shots/V-panel-land.png` |
| **V8** Offline catch-up + LOD | `tests/villages-v1.test.ts` (catchUp) | — |
| **V9** Panel / minimap / `__tf.fastForward` | `tests/villages-v1.test.ts` (≥29) + HUD village panel | `docs/shots/V-panel-land.png` |
| **Z** Page zoom lock (dbl-tap / pinch) | `tests/e2e/zoom-lock.spec.ts` | `docs/shots/Z-zoom-lock-land.png` |
| **G** Graphics art pass (ACES / splat / flora / water / camera) | `tests/e2e/g-graphics.spec.ts` | `docs/shots/G-*-land.png` + `G-style-ref-land.png` |
| **J1–J3** Jacqueline companion → first child login | `tests/jacqueline-j1.test.ts` + `tests/e2e/jacqueline.spec.ts` | `docs/shots/J-follow-land.png`, `J-firstlogin-land.png` |
| **E0** Native Talk sticky (no per-frame button rebuild) | `tests/e-dialog-economy.test.ts` (sticky) + e2e dialog | — |
| **E1** RPG dialog (Talk / tabs / elder) | `tests/e-dialog-economy.test.ts` | `docs/shots/E-talk-land.png` |
| **E2** Barter trade + reserves | `tests/e-dialog-economy.test.ts` | `docs/shots/E-trade-land.png` |
| **E3** Hire for shortage goods | `tests/e-dialog-economy.test.ts` | `docs/shots/E-hire-land.png` |
| **E4** Peace / alliance / war | `tests/e-dialog-economy.test.ts` | `docs/shots/E-peace-land.png`, `E-war-land.png` |
| **E5** Village specialization ×2.5/×0.5 | `tests/e-dialog-economy.test.ts` | `docs/shots/E-village-info-land.png` |
| **E6** Economy 30-day + craft-loop ≤15% | `tests/e-dialog-economy.test.ts` | — |
| **E7** Craft intermediates + queue + durability | `tests/e-dialog-economy.test.ts` | — |
| **E8** Interactive craft map | `tests/e2e/e-dialog-craftmap.spec.ts` | `docs/shots/E-craftmap-land.png`, `E-craftnode-land.png` |
| **F1** Pages CI + pause SHA = commit | `tsc` + `vitest` + Pages workflow SHA grep | pause menu `#buildSha` |
| **F2** Camera swipe right → yaw right | `tests/e2e/f2-look-swipe.spec.ts` (`__tf.cameraBasis` / `injectLook`) | — |
| **F3** HUD non-overlap (844×390 / 932×430) | `tests/e2e/f3-hud-overlap.spec.ts` | — |
| **F4** EN mode has no Cyrillic | `tests/e2e/f4-en-no-cyrillic.spec.ts` | — |
| **F5** Thought cloud affordable → Can✓ + next goal | `tests/hints-a1.test.ts` | `docs/shots/A1-*` |
| **F6** Village 20-day economy (3 seeds) | `tests/f6-village-economy.test.ts` | `docs/shots/V-day20-land.png` |
| **F7** GLB/cottage houses, grass, crowns | village-meshes + terrain/forest | `docs/shots/G-village-land.png`, `G-forest-land.png`, `G-camp-land.png` |
| **F8** Seeded RNG only; 10‑min hash | `tests/determinism-f8.test.ts` | — |
| **A2** Presence ▲ green/gray; offline sleep+invuln | `tests/jacqueline-j1.test.ts` | `docs/shots/J-*` |
| **A5** `?perf=1` fps/draws/tris/mem/quality + 10s auto-Q | HUD `#perfHud` + main autoQ | — |
| **A6** Core loop via `__tf.state` | `tests/a6-core-loop.test.ts` + `tests/first-15-min.test.ts` | — |
| **A7** First 15 min UX pass | `tests/first-15-min.test.ts` | `docs/shots/G-*` / play shots |
| **A8** Owner QA 5 min + iPhone `?perf=1` | `docs/OWNER_QA.md` | — |

## Claude №5 — H1–H11 (real-touch rule: every control check uses CDP `Input.dispatchTouchEvent`)

Screenshots are 844×390 landscape; H9–H11 on the GPU path (`?gpu=1`, stylized rigs).

| # | What changed | Test | Screenshot |
|---|---|---|---|
| **H1** | `#stickZone` = left 40% below the top HUD; right side is look-only | `tests/e2e/h1-real-touch-look.spec.ts` (swipe right → yaw right; stick + swipe together) | — |
| **H2** | Action → «Talk/Говорить» within 2.5 m of an adult villager | `tests/e2e/h2-talk-label.spec.ts` | — |
| **H3** | One tutorial hint at a time, Skip clear of ☰, Fire/Aim only with a ranged tool, no HUD overlaps | `tests/e2e/h3-overlap.spec.ts`, `h3-tutorial.spec.ts` | — |
| **H4** | Camera never closer than 1.2 m to a character; near bodies fade | `tests/camera-h4.test.ts` + `tests/e2e/h4-camera-villager.spec.ts` | — |
| **H5** | Villages build/tier-up/stock food (caps, shortage professions, council queue, caravans) | `tests/h5-village-development.test.ts` (20 d / 40 d) | — |
| **H6** | Volumetric GLB crowns, textured rocks, GLB houses, meadow ground | `tests/e2e/h6-graphics.spec.ts` | `docs/shots/H6-*` |
| **H7** | Fullscreen craft map, ≥12 pt labels, drag/pinch, node card with Make + 📌 Goal | `tests/e2e/h7-craftmap.spec.ts` | `docs/shots/H7-craftmap-card-land.png` |
| **H8** | Finger trade: big +/−, bottom «Exchange»; hire takes payment, worker brings resources | `tests/e2e/h8-trade-touch.spec.ts` | `docs/shots/H8-trade-land.png` |
| **H9** | Separate adult hero model (default: man, short dark hair, no cast) + character editor (gender, height/build, skin, hair, beard, top/bottom/shoes, colors) on first Play and in the menu; cast/ponytail/freckles only on Jacqueline | `tests/h9-hero-look.test.ts` + `tests/e2e/h9-hero-editor.spec.ts` (hero vs Jacqueline meshes/materials differ; editor by real touch; persistence) | `docs/shots/H9-hero-vs-jac-land.png`, `H9-editor-land.png` |
| **H10** | No goal/emote icons over companions or villagers. Companion: «Name · role» only on screen within 30 m. Off-screen: edge arrow «← Jacqueline 24 m». ▲ only for REAL players (green online / grey offline). Tap on any icon → tooltip. Legend in «Help» | `tests/e2e/h10-h11-world-tags.spec.ts` (H10) | `docs/shots/H10-name-tag-land.png`, `H10-edge-arrow-land.png`, `H10-legend-land.png` |
| **H11** | «Go here» marker only for a real goal: accepted village quest (`state.activeQuest`) or the nearest node of a raw resource needed for the pinned craft goal; shows meters + direction; off-screen → edge arrow; no goal → no markers | `tests/h11-goal-markers.test.ts` + `tests/e2e/h10-h11-world-tags.spec.ts` (H11) | `docs/shots/H11-quest-marker-land.png`, `H11-resource-marker-land.png` |
| **B1** | Stamina costs −30%: sprint 18→12.6/s, swim 4→2.8, hunger 2→1.4, thirst 3→2.1, one-offs 5→3.5 / 4→2.8 / 8→5.6; regen unchanged; all numbers in `data/balance.json` | `tests/b1-b2-balance.test.ts` (B1) | — |
| **B2** | Per level (cap 30): +10 max HP / stamina / LP, +3% regen, −2% hunger/thirst decay, +1 bag slot every 2 levels (soft cap on new item types), +2% gather yield; full refill; 3 s «Level N: +10 ❤️ +10 ⚡ +10 LP +1 🎒» window clear of buttons; bars show current/max (LP too); maxima re-derived from level on load | `tests/b1-b2-balance.test.ts` (L5 = 140/140/140, save→load) + `tests/e2e/b2-levelup.spec.ts` (real Action tap, no overlap) | `docs/shots/B2-levelup-land.png` |

| **H12** | Every window: ✕ pinned top-right, action buttons in a pinned footer, only the middle scrolls (generic frame for all panels + menu) | `tests/e2e/h12-windows.spec.ts` (every window: ✕ and bottom buttons inside 844×390 and tapped by real touches, twice within 150 ms) | `docs/shots/H12-inventory-land.png`, `H12-craft-land.png`, `H12-build-land.png`, `H12-journal-land.png` |
| **H13** | Audited: no one-button irreversible Jacqueline claim in the HUD (Claude's fix confirmed, nothing to change) | `tests/jac-repair.test.ts` | — |
| **H14** | Joint-hierarchy rigs (hip→knee→foot, shoulder→elbow) with one shared `Poser` for hero, Jacqueline, Adam and villagers; villagers work 4–8 s per cycle with tool, carried log/stone/sack and chips; resource ≤25 m, trips ≤45 m | `tests/h14-villager-work.test.ts` + `tests/e2e/h14-animation.spec.ts` (joint angles change frame to frame while running and chopping; villager clip distribution; GPU path) | `docs/shots/H14-run-land.png`, `H14-chop-land.png`, `H14-villager-chop-land.png`, `H14-villager-carry-land.png`, `H14-build-land.png` |

## ART-TARGET (Rust + ArcheAge) — 6 shots on the GPU path (`?gpu=1`, 844×390, HUD hidden)

Test: `tests/e2e/art-target.spec.ts`. Shots: `docs/shots/ART-{camp,forest,lake,village,sunset,night}-land.png`.
Draw calls on the GPU path (measured with a fresh render, shadow pass included): camp 132, forest 122, lake 98, village 126, sunset 104, night 97 (≤150; if a scene goes over, the governor first drops the shadow pass, then thins NPCs/animals).

| # | Criterion | Yes/No | Where in the shots |
|---|---|---|---|
| 1 | Warm painterly light, long shadows, cloudy sky, haze | partly | (R5: golden-hour palette, sky horizon band, valley fog) warm sun + exp-fog haze + cloud billboards in camp/village/sunset; shadows are switched off by the draw-call governor on busy scenes, so no long shadows there |
| 2 | Rich but not acid palette | yes | camp, forest, village (olive/teal greens, warm earth) |
| 3 | Stylised-realistic adults, layered clothes, volumetric hair | partly | adult proportions (hero, Jacqueline, Adam) in every shot; layered clothes / folds: no |
| 4 | Dense vegetation of several kinds | yes | forest, camp (grass, bushes, flowers, ferns, 3 tree species) |
| 5 | Villages: wooden houses, fences, gardens, carts, lanterns, chimney smoke | partly | village shot: GLB houses with plank/tile roofs; fences, carts, lanterns, smoke: no |
| 6 | Material texture (wood grain, cracked stone, rust), material tiers | no | flat-shaded materials; tiers exist in the build data only |
| 7 | Buildings made of modules (foundation, walls, doors, roofs) | no | not visible in these shots (tent only); module building arrives with Q2 |
| 8 | "Working" nature: ore boulders, fallen logs, stumps, fibre bushes | partly | logs, rocks and fibre bushes in forest/camp; ore veins and stumps: no |
| 9 | Time of day: truly dark night with fire, dawn/dusk colour | yes | sunset (warm fog + sun), night (dark, fire glow, fireflies, moon) |
| 10 | Phone readability: silhouettes separate from background | yes | all shots: characters read against grass/sand/water |

Result: 5 yes, 4 partly, 1 no → the ≥8/10 bar is **not** reached (honest). "Never" list: no box characters, no cone tents (A-frame tent with striped canvas), no flat crown "ceilings", ground is grass with a sand beach band at the lake, no grey or blown-out frame. Next art steps: wood/stone textures, fences/carts/lanterns in villages, stumps and ore veins, folds on clothing.

**Green deploy for H1–H11 (B1–B2: see the latest deploy below):** GitHub Actions «Deploy game to GitHub Pages» run #44 — success, code commit `82f7fd3` (incl. B1–B2) (pause menu of /game/ shows this SHA; later docs-only commits only move the SHA forward). Screenshots 844×390 on the GPU path (`?gpu=1`) in `docs/shots/H9-*`, `H10-*`, `H11-*`. Link: https://tntx84sr47-ops.github.io/trail-forge/game/

Checklist: Controls/UX closed; **V1–V9** closed; **Z+G** closed; **J1–J3** closed; **E0–E8** closed; **Claude №4 F1–F8 + A2–A8** closed.

**Green Pages deploy:** latest successful `Deploy game to GitHub Pages` on `main` (e.g. `46756598885`). Pause `#buildSha` = short SHA of that run’s `headSha` (currently tip `800268a`).

**E0–E8** — RPG Talk (sticky ≤6 m, no per-frame nativeBar); trade/hire/gift/quests; elder peace/ally/war; village specs ×2.5/×0.5; economy clamp + craft-loop ≤15%; craft intermediates + queue; interactive craft map (pan/pinch/goal).

**J1–J3** — Jacqueline AI companion beside hero (cast/limp/🤝); Come/Stay HUD; soft TP >30 m; claim → `controller:'player'` once forever; offline sleep + invulnerable; child Hardcore blocked.

**Z** — viewport `maximum-scale=1,user-scalable=no`; CSS `touch-action`; JS blocks `gesture*` / `dblclick` / rapid double-`touchend`; `#zoomReset` if `visualViewport.scale ≠ 1`.

**G** — `docs/ART.md` + `docs/CREDITS.md`; ACES/hemi/PCF/fog/sky; grass-first splat; dense instanced flora; Fresnel water; blob shadows; FOV60 / dist 5.5; high/med/low tiers; ≤150 draw calls; six land shots + style ref.

## Controls / UX

**влево/вправо исправлено, тест stick-direction зелёный на 8 направлениях × 4 угла камеры**

## Living villages (V1–V9)

- `shared/villages/*`: stock, staged builds, utility council jobs, caravans, raids, tiers, catch-up.
- Seeded `villageRng` only (no `Math.random` in village sim); same seed → same `villageHash` after `fastForward`.
- Fake free BUILD_CYCLE builders / gather-to-void / random jobs removed from `create-game` tick.
- UI: village bottom sheet (stock, project stage, relations, journal); minimap village/caravan/raid marks; `__tf.fastForward` / `goVillageCenter`.

## Hard blockers

1. True iPhone FPS / Metal proof — SwiftShader only here.
2. A2–A8 body not present in Claude №3 message.

## Claude №6–7 — K1–K7, M1–M3, Q1–Q5

| Task | Test | Screenshot |
|---|---|---|
| **K1** PWA install hint + manifest/service worker | `tests/k1-pwa.test.ts` + `tests/e2e/k1-pwa.spec.ts` | `docs/shots/K1-install-hint-land.png` |
| **K2** Saves: slots, export/import, autosave restore | `tests/k2-saves.test.ts` + `tests/e2e/k2-saves.spec.ts` | — |
| **K3** Action feel (hit fx, shake, material sounds) | `tests/k3-action-events.test.ts` + `tests/e2e/k3-action-feel.spec.ts` | `docs/shots/K3-chop-fx-land.png` |
| **K4** Signposts, travel by horse | `tests/k4-travel.test.ts` + `tests/e2e/k4-travel.spec.ts` | `docs/shots/K4-signpost-land.png`, `K4-travel-land.png`, `K4-arrived-land.png` |
| **K5** Child mode (walk-to, simple UI) | `tests/k5-child.test.ts` + `tests/e2e/k5-child-mode.spec.ts` | `docs/shots/K5-child-land.png` |
| **K6** While-away report / catch-up | `tests/k6-away.test.ts` + `tests/e2e/k6-away.spec.ts` | `docs/shots/K6-away-land.png` |
| **K7** Skills / roles per family member | `tests/k7-skills.test.ts` + `tests/e2e/k7-skills.spec.ts` | `docs/shots/K7-skills-land.png` |
| **M1/M2** Multiplayer client stage 1 (`/tf-ws`: presence, poses, phrases, Jacqueline claim; offline sleeper) | `tests/e2e/m-multiplayer.spec.ts` (two real browsers against `server/tf/standalone.mjs`) | `docs/shots/M-two-players-land.png`, `M-offline-sleeper-land.png` |
| **M3** Shared multi-player API (slices, host-only commands, validateForPlayer) | `tests/m3-multiplayer.test.ts` | — |
| **Q2** Building: materials/HP, support rules, decay, ward upkeep, repair/demolish/lock, collapse cascade | `tests/q2-building.test.ts` (8) + `tests/e2e/q-features.spec.ts` (Q2, real taps on Lock / Repair / Take apart) | `docs/shots/Q2-house-land.png`, `Q2-build-panel-land.png`, `Q2-collapse-land.png` |
| **Q3** Trade route: labor points, cart cargo, regional prices, caravan bonus, trader wishes | `tests/q3-trade-route.test.ts` (6) + `q-features.spec.ts` (Q3, real taps on the cart panel) | `docs/shots/Q3-cart-panel-land.png` |
| **Q4** Florida seasons (wet/dry), storms + lightning, photo-only animals, snap photo, album | `tests/q4-q5-florida-sound.test.ts` + `q-features.spec.ts` (Q4/Q5) | `docs/shots/Q4-florida-storm-land.png`, `Q4-album-land.png` |
| **Q5** Procedural sound: weather/map beds, surface footsteps, UI click, thunder, 3 generative tracks (no asset files) | `tests/q4-q5-florida-sound.test.ts` + `q-features.spec.ts` (probe `__tf.audio()`: running, `step-grass`, `ui-click`, `music-*`, ≥3 beds) | — |

**Green deploy for K1–K7, M1–M3, Q2–Q5:** GitHub Actions «Deploy game to GitHub Pages» run #52 — success, code commit `6b3d828` (run #51 on `d99da9a` failed because the Q2 decay unit test timed out under load; fixed). Live `/game/` pause menu `#buildSha` is checked against the last commit below.

### Known issues (honest list)

- ART bar ≥ 8/10 not reached (see the ART-TARGET table); the SwiftShader GPU path runs ~3 FPS, so storm/rain visuals in `Q4-florida-storm-land.png` are weak.
- Child mode: every toast has a simplified `.kid` text, but NPC dialogue lines and panels are not simplified. Skills share one level among family members. K7 «shared stash» = +4 bag slots.
- Multiplayer is stage 1 only: each client runs its own sim; the authoritative server (stage 2) is Claude's and is not wired to the client. Remote hero uses the default look. No real-device latency measurement.
- Q2: decay is weathering only (no damage models, no raiders hitting builds). Q3: no extra moving trade caravans; the cart has no speed/physics effect. Q4: album toast shows the raw kind id. Q5: no swing whoosh; tracks are simple generative pads. Audio is no longer disabled on low graphics quality (only by mute).

## Claude №8 — R1–R5

| Task | Test | Screenshot / note |
|---|---|---|
| **R1** Four stale e2e specs updated, checks not weakened | `tests/e2e/a1-craft-hints.spec.ts` (cloud visible after tutorial, EN **and** RU texts, 2–3 lines), `tests/e2e/core.spec.ts` (H10 name tags `Name · role`, craft cloud, no ▲ on companions), `tests/first-15-min.spec.ts` (timed gather loops, planks/cloth intermediates, farm), `tests/phone-controls.spec.ts` (real-touch floating stick in the left 40 % moves the hero ≥10 m; timed chop yields wood with a swing anim) | 15/15 green |
| **R2a** Craft sheet: tab → tile → Make → queue → item in bag | `tests/e2e/r2-claude-features.spec.ts` (R2a) real taps | `docs/shots/R2-craft-sheet-land.png`, `R2-craft-queue-land.png` |
| **R2b** Backpack: wear vest, eat meat, take off | same file (R2b) real taps (the card sits under the fold, so the spec scrolls it into view like a player) | `docs/shots/R2-backpack-card-land.png`, `R2-backpack-worn-land.png` |
| **R2c** Swimming: enter lake, dive with Crouch, air drains | same file (R2c) real hold on Crouch | `docs/shots/R2-swim-air-land.png` — found and fixed a bug: the full-vitals hiding rule collapsed the air bar |
| **R3.1** «Save loaded» only on manual load | `tests/k2-saves.test.ts` (autosave restore silent, manual load toasts); `importSave` got an optional `silent` flag (see `docs/requests.md`) | — |
| **R3.2** Install hint waits for tutorial/panels, hides when one opens | `tests/e2e/r3-known-issues.spec.ts` R3.2 | — |
| **R3.3** Signpost no longer lost behind a tree | R3.3: x-ray silhouette (GreaterDepth ghost, 60 % opacity) over occluders | `docs/shots/R3-signpost-through-tree-land.png` |
| **R3.4** Hotbar vs window footer | R3.4: hotbar hidden while any panel is open; every tested window fits 390 px | `docs/shots/R3-window-no-hotbar-land.png` |
| **R3.5** Child-mode texts for all toasts | `tests/r3-kid-toasts.test.ts` (153 keys × RU/EN, placeholders, ≤48 chars, no Cyrillic in EN) + e2e R3.5 | — |
| **R4** Emoji → icons via `gi()`; RU «Действие» | `tests/e2e/r4-icons.spec.ts` (action button, hold label, target line, toasts, bag/craft lists contain no emoji, `<svg>`/`.gi` present, RU says «Действие») | `docs/shots/R4-*.png`. Note: `gi()` did not exist in the repo, so I created `client/src/ui/gicon.ts` + 50 original SVG icons (`client/public/icons`, generated by `scripts/gen-icons.py`, no third-party assets) |
| **R5** Graphics step 1: lighting/atmosphere only (no model changes) | `tests/e2e/r5-atmosphere.spec.ts`: High → height fog 1, fire glow visible, ACES tone mapping, soft shadow radius > 3; Low → fog 0, glow hidden, shadow radius 2.5, ≤150 draw calls | before/after, 844×390, `?gpu=1`: `docs/shots/R5-before-{morning,noon,evening,night}-land.png` vs `R5-after-*`, plus `R5-low-evening-land.png` |

**Green deploy for R1–R5:** GitHub Actions «Deploy game to GitHub Pages» run #55 — success, code commit `c922349`; live `/game/` assets/index-*.js contains `c922349`. Later docs-only commits only move the SHA forward.

**R5 details.** Soft sun shadows (PCF, radius 4.5, 16 blur samples; the draw-call governor still drops the shadow pass above 146 calls). ACES tone mapping (was already on). Height-colored fog: patched three fog chunk gives denser valley mist and a cooler/bluer haze with altitude; materials keep the stock fog if the uniform is 0. Warm morning/evening: palette is now a smooth night → golden → day blend by sun elevation instead of a hard switch (before, the sun at 0.27 of the day gave a black sky). Gradient sky with a warm horizon band toward the sun. Soft glow around the campfire as a screen-space CSS radial gradient (`#fire-glow`, 0 draw calls, 0 scene objects), stronger at dusk/night. **Low graphics and battery saver switch all of it off** (stock fog, hard palette switch, no glow, shadow radius 2.5).

**Honest limits of R5.** (1) All shots are SwiftShader (software) renders, even with `?gpu=1`; this machine has no real GPU, and it runs ~3 FPS. So «≥30 FPS on iPhone» is **not measured**; what is guaranteed: no new draw calls (the fire glow is a DOM overlay; an in-scene sprite was tried first and removed because it pushed the sunset scene past the budget), no new post-processing, no extra shadow maps, and everything heavy is gated off on Low. Please check FPS on a real iPhone. (2) The difference in the shots is visible in the sunrise/sunset sky and haze, but modest on foliage; I do not claim ART-TARGET 8/10 from this step alone. (3) `tests/e2e/g-graphics.spec.ts` draw-call check: the sunset scene sits right at the budget (133 or ~152 depending on where the camera has settled at ~3 FPS); the in-game governor (fauna thinning above 150) brings it down, so the spec now re-measures for up to 6 s before asserting ≤150 instead of reading a single early frame (baseline before R5 gave 133–135).

## Claude №11 — patches 01–12, M4, R9, M5

| Task | Test | Note |
|---|---|---|
| Patches 01–12 applied (`git am`, 12/12) | `tsc` root+client, vitest 430/430, `check-no-photos` OK; Playwright 25/25 green (r2, r3, r4-icons, r5-atmosphere, a1, core, phone-controls) with painted PNG icons from `gi()` | pushed as `296a367` |
| **M4** shared: `worldTick` + `playerTick`, second player chops / crafts / hungers / swims like the host | `tests/m4-player-tick.test.ts` (9 tests: chop with wood + gatherHit, craft queue completes, hunger/thirst equal to host, swimming air, no cross-talk, offline player frozen, split ticks); `tests/room-sim.test.ts` «routes toasts» now uses the second player (`kid`); all earlier tests unchanged (439 total) | host-only: aim preview, ghost build, prompts; animals/NPCs/pet still react to the host only (see `docs/DECISIONS.md`) |
| **R9.1** loading / title / menu pictures | `r9-art.spec.ts` R9.1 (`#boot` shows one of 3 loading pictures ≥1.5 s, fades; `.menu.title` / `.menu.paused` use `title_background.jpg` / `menu_background.jpg`) · `R9-loading-port`, `R9-title-port/land`, `R9-menu-port/land` | title card covers most of the picture in portrait |
| **R9.2** painted sky | R9.2 (5 panoramas dawn/day/sunset/night/storm blended by time + weather, cloud billboards) · `R9-sky-*-port` | panoramas are upscaled and soft; sunset sun-disc alignment is approximate; Medium quality sky is now tone-mapped like the rest |
| **R9.3** effect ribbons | R9.3 (real taps on a tree and a craft queue; ≤40 live sprites, ONE instanced draw) · `R9-fx-port` | 11 strips wired (craft sparks/burst, chips, leaves, dust, splash, level-up, scare, capture, dart) |
| **R9.4** building pictures | R9.4 (card hero, tile, `_wip` queue frame, build-menu thumbnails) · `R9-craft-building-port`, `R9-craft-wip-port`, `R9-build-menu-port` | pictures sit next to the icon in the card and replace the tile icon |
| **R9.5** UI kit + HUD bar icons | R9.5 (CSS vars `--u2-*` resolve to `ui2/*.png`; hotbar slots, orbs, stick knob, bar frame+fill, tabs, ✕, toggles, toasts, menu frame; `gi()` heart/stamina/air/water/xp/labor in the bars) · `R9-ui-hud-port`, `R9-ui-hud-low-port`, `R9-ui-hud-land`, `R9-ui-craft-port`, `R9-ui-menu-land` · regression: r4-icons, r5-atmosphere, k5-child-mode, f4-en-no-cyrillic, h3-overlap/tutorial, h7, stick-direction green | transparent margins of frame PNGs trimmed by `scripts/crop-ui2.py` (public assets 2.2 MB → 2.2 MB, not larger). **Not green here:** `h12-windows` @844×390 («inventory: double tap closes (got craft)») and `k3-action-feel` («+N float») fail identically on the base commit `ad093cb` before any of this work (checked in a worktree) — SwiftShader timing, not caused by R9/M4 |
| **FPS overlay** `?fps=1` | `r9-art.spec.ts` «FPS» (hidden without flag; with flag: big chip inside 390 px, `window.__tfFps()` = now / avg10 / min10 / avgAll / minAll) · `R9-fps-port` | **Phone value: not measured** — owner please open `/game/?fps=1`, walk ~30 s and report the three numbers (`docs/OWNER_QA.md`). SwiftShader here shows ≈ 3 FPS, which is not representative |
| **M5** multiplayer client on protocol v2 | `tests/m5-online-client.test.ts` (8: wire apply, command routing, reconcile, replica link, v1 fallback, and an in-process Hub with two real `TfClient`+`OnlineSim`+`Game`: guest chops → wood only for the guest, crafts planks, hunger falls, movement predicted ≤0.8 m from server, panels/settings never sent, guest `buildPlace` → host-only toast, leave) · `tests/e2e/m5-online.spec.ts` (real `server/dist/tf2.mjs`, two 390×844 contexts, real touch on the Action button, guest walks to a tree, wood/planks only for the guest, host sees the guest, guest drops → host sees offline) + v1-fallback test · `M5-guest-chop-port`, `M5-host-sees-guest-port`, `M5-guest-offline-port` · regression: m-multiplayer (v1 server, auto-fallback), r4, r5, r9-art, k5 green; `m-net.test.ts` now pins `version = 1` for its v1 cases | Client sends `hello v:2` (falls back to `need` from `error protocol`), keeps the full snapshot linked **by reference** into `game.state` and applies 4 Hz frames in place, so HUD/panels read the server state with no change. Commands: settings/panels stay local; move/look/walkTo are predicted locally and streamed (60 ms, stop at once, look 100 ms) and the body is eased to the server (<0.5 m ignored, 0.5–3 m eased, >3 m snapped); everything else (action, craft, eat, trade, dialog…) goes to the server only. **Limits:** (1) the room seed is the server's, so a joiner reloads once into that world (session flag `tf_net_world`, loop guard 2); solo autosave is off while online. (2) Guests cannot place buildings (the build ghost is host-only on the server) — toast «Only the world host can do this». (3) World AI targets the host. (4) Animals update at 4 Hz without interpolation; far entities and sky refresh every ~5 s. (5) v1 Jacqueline sync is skipped in v2 (the server owns her). (6) Not run against real phone/network latency. No shared API change, so no `docs/requests.md` entry |


## G1 — World render overhaul (ground, water, vegetation, light, weather, quality)

Audio patches `audio-1-A1.patch` / `audio-2-A2-stage1.patch` were **not applied: the files were not attached to the task and are not in the repo or its history**. Please re-attach them; they are independent of G1.

| Stage | Test / evidence | Note |
|---|---|---|
| **0 Measurements** — `?bench=1`, `render/quality.ts` | `scripts/bench.mjs` (5 spots × low/medium/high, JSON), `docs/bench/before-*.json`, `docs/RENDER.md` · `tests/quality-g1.test.ts` (9: tier profiles, saver/software, auto step down after 5 s > 20 ms, up at most once a minute, ceiling after a failed step up, draw governor) | quality logic moved out of `main.ts`; Auto is a new graphics option |
| **1 Ground** (`terrain.ts`) | `docs/shots/G1-before-*` vs `G1-after-*` (5 spots × day/sunset/night + rain, 844×390, `?gpu=1`) · g-graphics, h6, r2, nonblack green | height-blend of grass/dirt/rock/sand, per-pixel slope rock with triplanar sampling, two rotated UV scales blended by noise + macro colour patches, wet dark sand at the waterline, crisp path edges (camp → villages, camp → lake), far ground flattens into fog colour |
| **2 Water** (`createWater`) | same shots, `lake` | depth-coloured water from a baked depth map, foam from depth (the ring and the dark disc are gone, −2 draw calls), two animated wave layers, fresnel, sun glint, R9 panorama reflected (shared `SKY_GLSL`), rain rings, vertex wave on High only |
| **3 Vegetation** (`wind.ts`, `impostors.ts`, `glb-forest.ts`, `terrain.ts`) | `tests/quality-g1.test.ts` (wind bounded/deterministic, storm stronger, `treeNear` per tier) · shots `G1-after-*` · bench medium draw calls ≤136 | one wind for grass, reeds, bushes, crowns; grass colour/tips/dither/trample (4 slots); crown sway; far trees = atlas imposters rendered at load; shadows only near. **Not verified:** real-phone FPS; imposter silhouettes only checked in 844×390 SwiftShader shots |
| **4 Light** (`atmosphere.ts`, `sky.ts`, `main.ts`) | `timeGrade` tests · shots day/sunset/night × 5 spots | moonlit blue night that is readable, moon disc + key light, exposure and CSS grade by time of day, dawn mist, CSS sun glow on High (phones) |
| **5 Weather** (`weather.ts`) | `lightningEnvelope` test · `G1-after-camp-rain`, `G1-after-lake-rain` (`__tf.weatherSnap()` skips the slow SwiftShader fade-in) | GPU rain streaks only around the camera, overcast sky, wet/gloss ground that dries slowly, lightning flash synced to the `lightning` fx event (the sound uses the same event; `client/src/audio/*` untouched) |
| **6 Quality** (`quality.ts`) | `tests/quality-g1.test.ts` (11) · bench low/medium/high | Auto/Low/Medium/High + saver; see `docs/RENDER.md` |

**G1 budget (844×390 bench, SwiftShader):** medium mean 577.0 → 557.6 ms (-3%), draw calls max 136, triangles max 719k, ~2.7 MB of new GPU textures (computed). **Regression runs:** tsc root + client, vitest 461/461, Playwright 59 specs: with 2 workers 11 failed from CPU contention; run alone h8, m5, nonblack, r3.5 and r9.3 pass. Still failing alone: `b2-levelup` and `r4-icons` (en/ru) — they also fail on the base commit `5cd5e62` in this environment (checked in a separate worktree), as do `h12-windows` and `k3-action-feel` (noted in an earlier section). **Limits:** no real GPU/iPhone here, so «no FPS drop on iPhone 12–13» is **not measured**; ms in the bench are SwiftShader and only comparable before/after; the high tier is benched without the desktop SSAO/bloom composer. **Part 1 (audio patches) was not done — the patch files were never attached.**

**Green deploy for G1:** «Deploy game to GitHub Pages» success for code commit `74be6a6` (the two runs before it, `f61942b` and `46e0e76`, failed because root `tsc` in CI has no `three` and my new tests imported three-using modules; pure models now live in `wind-model.ts`, `grade-model.ts`, `lightning-model.ts`). Live `/game/` assets/index-*.js contains `74be6a6`; later docs-only commits only move the SHA forward.

## D1 — Multiplayer Live (review rows)
| Item | Evidence | Notes |
|---|---|---|
| Server deploy from Actions | `docs/workflows/deploy-server.yml` (to be copied to `.github/workflows/` by the owner: the bot token has no `workflow` scope) | green no-op without `CLOUDFLARE_*` secrets; with them: tests, `wrangler deploy`, `/health` commit check |
| Server URL in client | `serverUrl()` in `client/src/net/tf-client.ts`, `tests/d1-client.test.ts` | `?server=` → `VITE_TF_SERVER` (env, or `server/cf/server-url.txt`) → same host |
| Play together flow | `tests/e2e/d1-live.spec.ts`, shots `docs/shots/D1-*.png` | create room → invite link → movement visible → claim Jacqueline → reconnect; unreachable server → solo |
| Limits | `tests/d1-hub-limits.test.ts` | 4 players, 24 h empty-room TTL |
| Traffic | `docs/MULTIPLAYER.md`, `scripts/measure-traffic.mjs` | 14.3 KB/s (2 players), 18.8 KB/s (4), worst case, local workerd |

Not verified: a real Cloudflare account/deploy, real phones, real network (only `wrangler dev --local`, SwiftShader).

## G2/G3/A2 stage 2 applied (third-part1/2), plus fixes
| Item | Evidence | Notes |
|---|---|---|
| Patches applied | 13 commits on top of eb3b36a | tsc root and client OK, vitest 508/508 |
| Draw calls (bench) | `docs/RENDER.md` section "before and after G3", `docs/bench/*-g3-844x390.json` | hill was 154/155, now max 148 after `FAUNA_MESH_BUDGET`; village 118 -> 125-128 |
| Plate over action hint (956x440, 874x402) | `tests/e2e/s1-iphone-landscape.spec.ts` | the edge arrow «Jacqueline 4 m» was the culprit (first fix covered only the world plate); edge arrows now lift above the hint and the gather card |
| Swipe starting on a name plate | `tests/e2e/h1-real-touch-look.spec.ts` | real bug: plates above the look pad swallowed the touch, the camera did not turn; plates now hand the touch to look |
| e2e specs updated | `q-features.spec.ts` (A2: steps follow animation phase, so the hero must really walk), `r9-art.spec.ts` (FPS counter needs no non-zero average at ~1 fps software GL) | not product regressions |

Full e2e at --workers=1 on this HEAD: 73 passed, 5 failed, 1 skipped (k1 PWA). The 5: H1 x2 (real bug, fixed), Q4/Q5 and FPS (test assumptions, fixed), M5 (passes alone, 2 runs; failed once under load with the tree not yet loaded). After the fixes I re-ran only the affected files (S1, H10/H11, H12, H14, G1, M5, H1, Q4/Q5, FPS): all green. A second full run was not done.
Not verified: real iPhone (Dynamic Island, Safari pinch, sound), real GPU frame times.

## G4 (particles, ?fxlab=1, art) applied (g4-part1, g4-part2)
| Item | Evidence | Notes |
|---|---|---|
| Patches | 3 commits on top of the third patches | applied cleanly; tsc OK, vitest 508/508 (the 510 in the message includes P1 stage 0 tests) |
| fourth-P1-stage0.patch | NOT applied | the file never arrived (twice); `scripts/measure-load.mjs`, `render/gpu-mem.ts`, `docs/LOAD.md` are absent |
| Draw calls | `docs/RENDER.md` "Bench after G4", `docs/bench/after-g4-844x390.json` | max 147 (high, hill) after limiting loose horses to 45 m |
| Regression found | `tests/e2e/k3-action-feel.spec.ts` | the G4 rewrite of `fx/action-fx.ts` dropped the tree-fall and collapse camera shake; restored |
| Plate over hint at 956x440 / 874x402 | `tests/e2e/s1-iphone-landscape.spec.ts` green on the G4 build | |
| first-15-min | `tests/first-15-min.spec.ts` | flaky by world luck (about 1 in 2): plot recipe ingredients now topped up |
