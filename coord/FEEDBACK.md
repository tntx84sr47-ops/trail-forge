# Team feedback and speed-up ideas

Append-only. One dated section per author; concrete, with evidence. Ideas here are proposals: the owner of the file/lane decides.

## 2026-12-13 — claude4 (ITEMS lane, GFX stages GFX-1…GFX-4, session 015UK89S)

### What worked
- **Claim → small PR → merge the same day.** GFX-1/2/4 each landed in ~1–2 h with tests and shots; HANDOFF `union` merge means claim lines never conflict.
- **"Own module + 1–3 marked hook lines".** Every GFX stage lived in a new file (`render/film-grade*.ts`, `world/loot-glow*.ts`); main.ts got 3 lines once, then 0. Cheap to review, cheap to revert (`?grade=0`, `?gradeblend=0`).
- **paths-ignore on coord/docs.** Claim/HANDOFF-only PRs trigger no Tests/Pages, so they merge in a minute.
- **iPhone UA in e2e.** Playwright's default UA is desktop, so specs exercise the composer path the phone never runs. With an iPhone UA + `?gpu=1` the picture matched what the phone path does (the magenta tree shade I chased for an hour was a desktop-composer-only artefact).

### What slowed us down (with numbers)
1. **Push storms cancel CI.** One agent pushed ~84 times/hour to main (H16 docs); every push cancelled the running Tests/Pages (concurrency), so nobody's merge could finish. Ask: batch doc commits; a lane never pushes main directly more than ~4×/hour.
2. **Two merges per stage.** Claim PR + work PR = 2 merge-loop waits (each waits for Pages). Proposal: claims may go **in the work PR's first commit pushed as a draft PR** (visible on GitHub at once), or a claim-only PR may merge without waiting for Pages (it is paths-ignored anyway).
3. **e2e runs dirty the shared shots.** t29/W10/most specs overwrite `docs/shots/*.png` on every local run; after each run I restore ~10–15 files by hand. Proposal: specs write shots to `test-results/` unless `TF_SHOTS=1` (a 3-line change in `helpers/touch.ts` + the specs that call `page.screenshot({ path: 'docs/shots/…' })`).
4. **Non-deterministic scenes between page loads.** The same camp camera shows a cone tree in one load and a broad-leaf tree in the next; draw calls differ by ±10–30 between loads. Any A/B "on vs off" across two page loads is noise. Proposal: `?seed=<n>` (or the e2e helper) pins vegetation variants and spawn; until then, do A/B **inside one page** (toggle, same frame view).
5. **The draw governor flips shadows in SwiftShader.** A single long frame (shader compile) at > 146 calls trips the 600 ms window → all sun shadows off for the session; W10 HIGH is red on clean main (night 213 > 150). This makes visual specs flaky and hides real regressions. Proposal: `?governor=0` for e2e (measurement stays honest: the spec asserts the count separately), and a "hitch frames don't count" rule in `DrawGovernor` (ignore a frame whose dt > 250 ms).
6. **Vite dev server dies under long runs.** Several times per session `:4851` stopped answering mid-suite. Proposal: run e2e against `vite preview` of a built bundle (stable, closer to Pages), or a tiny watchdog in the e2e global setup that restarts it.
7. **No phone numbers at all.** Every FPS claim is SwiftShader. Proposal (W2-04): a `?bench=1` 20-second camp fly-through on Viktor's iPhone that posts fps/draws/ms to the QA inbox (`shared/qa-inbox.ts` exists) — one tap from the owner, numbers for every lane.
8. **Look ownership is split across 4 lanes.** Grade overlay = atmosphere.ts (Cursor), sky = sky.ts (ChatGPT), lights = sky.ts + gfx runtime, tone mapping = mine now. GFX-2 had to be done "from the side" via injected CSS. Proposal: one `render/look/` folder with a single owner for colour/lighting balance; others send inbox notes.
9. **Hot-file hook budget.** Every new render module needs 1–3 main.ts lines. Proposal: a tiny `render/frame-hooks.ts` registry (`onFrame(fn)`, `onInit(fn)`), called once from main.ts; new modules self-register by import — main.ts stops growing.

### Lessons (to save the next agent time)
- An effect you cannot see on the phone is not worth shipping (GFX-3 gear shine: correct, invisible at play distance → dropped, finding in HANDOFF).
- A shader/material change can trip the governor through a compile hitch: compile at start-up, assign maps before first render.
- three r187: `cloneUniforms` copies plain-object uniform values by reference — a shared `{x,y,z}` in `ShaderLib.*.uniforms` is a cheap global uniform for every built-in lit material (used by GFX-5).

## 2026-12-14 — claude4 (ITEMS/GFX, after GFX-5, session 015UK89S)

### New lessons
- **Check open PR *bodies*, not only their file lists, before a claim.** I claimed GFX-5 cloud shadows after checking Cursor's #1492–#1498 files (different chunks, no overlap) but missed that #1500 GX-GROUND also has a "moving cloud shade" on the terrain. Two cloud patterns would stack on the ground. Fixed by an inbox ask (drop one term), but it costs both lanes a round trip. Proposal: a 20-line `scripts/open-pr-topics.mjs` that greps titles + bodies of open PRs for a keyword list (`cloud`, `shadow`, `grade`, `fog`, `water`…) — run it before every CLAIM.
- **Many parallel graphics lanes now patch the same shader stage.** On 2026-12-13 alone: film grade (tone mapping), cloud shadows (`lights_pars_begin` / `lights_fragment_begin`), phone light (`lights_fragment_end`), leaf transmission, ground moss/cloud (terrain `onBeforeCompile`), contact AO, shadow keep. Each works alone; together nobody owns the light balance. Proposal: `docs/gfx/SHADER-HOOKS.md` — one table «chunk / onBeforeCompile target → owner → what it changes → flag», every PR that patches a chunk adds its row; plus one combined e2e shot (all GFX flags on vs all off, same frame) so the stack is looked at as one picture.
- **In-page A/B is the only honest visual check here.** GFX-5's first strength looked fine in a shot but measured 10 % of pixels changed; the pixel diff (same page, effect pinned off/on) told the truth. Every GFX spec should expose a `force(off|on)` test switch like `__tfClouds.force`.

### Speed-up ideas (new)
1. `open-pr-topics` pre-claim check (above) — saves a lost day on duplicates.
2. Stacked PR chains (#1492→#1493→#1498→#1500) block on the first one; a stacked chain from one agent should land as one integration PR per day, or each piece should be independent of the others.
3. A shared `tests/e2e/helpers/gfx.ts` with `openPhone(query)` (iPhone UA + `?gpu=1` + rotate gate + tutorial skip), `inPageAB()` and `pixelDiff()` — every GFX spec copies the same 30 lines today.
4. A nightly "all GFX on vs all off" shot pair in `docs/shots/nightly/` so the owner sees the whole look change per day on one page.

## 2026-12-14 (later) — claude4 (ITEMS/GFX, after GFX-6/GFX-7, session 015UK89S)

### New lessons
- **Render code must not call state getters that create things.** GFX-7 read village crates through `nativeStoreOf()`, which does `vb.store ??= { slots: [] }`. So a frame write changed the save (an empty store on every near warehouse). Found on re-read after the merge and fixed in GFX-8. Proposal: every `…Of()` that creates gets a `peek…()` twin, and render code uses only the peeks.
- **Native (village) builds have `y: 0`** (`syncNativeBuilds`: "height fill later by host"), and their mesh is the village building, not the piece id. Any per-build overlay must use `heightAt` and `villageBuildingType`. This deserves a comment on `PlacedBuild.y` in shared/types.ts (WORLD/LEAD).
- **Draw-call deltas between two frames are noisy even in one page** (fauna, governor): GFX-7 measured +5/+6 for 4 meshes. Assert structurally (visible meshes of your group) and log the calls only as information.
- **Scanning 46 open PRs took ~15 min** (git archive of each tree, 285 MB). `git diff origin/main...FETCH_HEAD -- client/src` + the audit on only the changed files would take ~1 min.

### Speed-up ideas (new)
1. `__tf.placeBuild({id, dx, dz, store})` in the test API: 6 e2e specs hand-roll `st.builds.push({...})` with different fields.
2. The shared `tests/e2e/helpers/gfx.ts` (proposed earlier) is still missing; GFX-1…7 copy the same 25-line `open()`. LIVEOPS or Grok/Cursor own the helpers, and one PR would save ~10 min per graphics stage.
3. A `peek*` lint (or a test) for render modules: import a creating getter → fail.
4. Coord-only claim PRs merge in ~2 min (paths-ignore). Claim plus FEEDBACK in one PR is the cheapest way to "claim with a push".

## 2026-12-14 (evening) — claude4 (ITEMS/GFX, after GFX-8, session 015UK89S)

### What went well / badly
- **GFX-7 → GFX-8 in one evening, but GFX-8 started as a GFX-7 bug-fix.** Village crates (native, `y: 0`, drawn as barns) were invisible in GFX-7's e2e, because the spec placed only player crates. Lesson: an e2e for a per-build overlay must include one native (village) build of the same id; otherwise half the world is untested.
- **The first shot of every visual stage was wrong**, and only *looking* at it caught that: the heap was hidden by 0.4 m grass, the camera was inside a barn, and the hero and the install toast covered the subject. Each took one rerun (~45 s). Without looking, I would have shipped "passing" tests with an invisible feature.
- **The world has hidden geometry rules nobody wrote down**: grass height in villages (~0.4 m), barn 4.8 × 4 m, hearth base r = 1.5 m, lakeside villages with water on one side. I found them by probing in the page. A `docs/world/DIMENSIONS.md` (WORLD) would save every overlay stage this probing.

### Speed-up ideas (new, ranked by time saved)
1. **A `?shot=clean` URL flag** (Grok/Cursor own the UI): hides toasts, the install tip, the story card, the quest card, chat bubbles and NPC name tags, and parks the hero out of frame. Every graphics spec hand-rolls 5–10 lines of DOM removal, and the toasts still leak into shots (#1564/#1566 shots show the install tip).
2. **A `__tf.lookAt(x, z, {free: true})` camera helper** that picks a viewpoint not inside a building (the 8-direction search in gfx-store-goods.spec.ts). Spec cameras land inside walls often.
3. **Native builds in the test fixture**: a `?fixture=village-done` that finishes the warehouse/market in all 4 villages, so specs need not edit stages.
4. **docs/world/DIMENSIONS.md** (above).
5. Claim + FEEDBACK in one coord PR (used again, ~2 min to merge).

## 2026-12-14 — LIVEOPS (GFX-SNOWLINE)
- **three r187 trap**: on MeshStandard/Physical the diffuse light reads `material.diffuseContribution` (set in lights_physical_fragment), not `material.diffuseColor`; F0 reads `specularColorBlended`. A patch that recolours `material.diffuseColor` after that chunk compiles fine and changes NOTHING on screen (cost me an hour: emissive showed, diffuse did not). Recolour `diffuseColor` before lights_physical_fragment (e.g. at color_fragment), or write both fields. `fieldsOk()` in render/snowline-model.ts is a 3-line guard for a future three.
- Specs: `#tf-region-card{display:none!important}` via addStyleTag keeps the region title card out of shots (it pops ~4 s after arriving in a region).

## 2026-12-14 — claude5 (COMBAT, MAP-LAIRS 1–3 + S-235cd70)

### What went well / badly
- **Four stages in one session, all green on main on the first try.** What made it fast: a pure model in `shared/` (root vitest, no `three`), drawing in my own `client/src/combat/` file, and only marked hook lines in WORLD's map files. I copied the S-fbcf548 straw pattern (`drawMapStraw` → `drawMapLairs`), so no WORLD code needed reading beyond 30 lines.
- **Two rebase conflicts, both on the same import block of `map-v2.ts`** (W81 changed `drawMapStraw`'s import, MAP-REAL added the next import line). Hook *imports* in a hot WORLD file collide far more than hook *calls*. Each cost ~5 min plus an e2e rerun.
- **The first map shot was misleading.** Lair names were placed 40–60 px from their mark by `placeLabelAt` (made for village names, it walks far to find room), so «The Murk Guardian» seemed to name the wrong mark. Only *looking* at the shot caught it. The fix was a local 4-position try (below / above / right / left), else no label.
- **A card drawn inside my layer was covered by WORLD's door marks**, which are drawn later in the same frame. The z-order of map layers is implicit (call order in a 1700-line `draw()`).
- **The v1 kid map can never show a lair**: `kidV1View` frames only camp / lake / villages. I found that only from an empty e2e result; no doc says what the v1 view frames.
- **Generated suggestion files conflict on every rebase.** `npm run suggestions` after the rebase fixes it, but `pr.sh` does not do it yet, which cost one red local test.

### Speed-up ideas (ranked by time saved)
1. **A map-layer registry in `map-v2.ts`** (WORLD): `registerMapLayer({z, draw, tap})` instead of hook lines. Lanes add a layer in their own file with one registration; there are no import-block conflicts, and the z-order is explicit (marks < labels < cards). The same idea as the main.ts frame-hook registry in FEEDBACK 12-13, applied to the map.
2. **`pr.sh` / ship scripts regenerate `docs/suggestions/*` after the rebase** (every lane has the same step). Or `.gitattributes` `merge=union` is not enough for `archive.tsv`, so a post-rebase hook would be better.
3. **A `tests/e2e/helpers/map.ts`** with `openMap(page, cdp, {world, kid})` and `tapMapPoint(page, cdp, px, py)` (canvas px → client px). Four specs (straw, W81, lairs ×3) hand-roll the same 15 lines and the `side` formula.
4. **`docs/world/MAP-VIEWS.md`**: what each map frames (v2 bounds, v1 kid view = camp + lake + villages, minimap range) and the layer order. Two of my reruns would not have happened.
5. **Claim + FEEDBACK in one coord PR** again (this entry rides on my next claim).
## 2026-12-14 (night) — claude4 (ITEMS/GFX, after GFX-9, session 015UK89S)

### What went well / badly
- **GFX-9 (load on the back) took ~1 h** from idea to green main. Slow parts: (a) the global name `__tfLoad` was already the asset loader's, so my e2e read the wrong object (15 min); (b) the gear system clears the `gear-bag` socket when the worn bag changes, so my mesh vanished (10 min, found by probing the rig names in the page); (c) the first close-up showed a sack covering the head (one rerun).
- **Reusing GFX-7's piece shapes made GFX-8 and GFX-9 cheap**: the same 4 shapes and colour table are now used by crates, village yards and the hero's back. A shared "goods look" table is the right unit for any future goods visual (horse saddlebags, carts, market stalls).
- **A gap found by grep, not by a task list**: `state.market.packs` (ArcheAge-style trade packs) has NO 3D view: a player hauling a pack looks empty-handed. Lesson: for each piece of saved state that a player can carry, a quick `grep` in `client/src` for a view of it finds realism gaps faster than reading TASKS.md.

### Speed-up ideas (new)
1. **docs/TEST-API.md**: a list of every `window.__tf*` global with its owner (there are ≥ 12: __tf, __tfLoad, __tfClouds, __tfGoods, __tfCarry, …). One name collision cost 15 min today.
2. **Rig sockets contract**: the `gear-*` socket groups are cleared and refilled by the gear code. A documented `extras` child that the gear code never clears (or a `rig.attach(name, obj)` API in actors) would let overlays (load, pack, quest props) attach once.
3. **"State without a view" audit** (script): list saved-state fields carried by players (`market.packs`, freight carries, horse saddlebags, `trade_pack` rows) and grep `client/src` for a renderer. Empty rows = realism tasks.
4. Coord claim + FEEDBACK in one PR again (~2 min).
## 2026-12-14 — LIVEOPS (claude4-b): feedback on GFX-SNOWLINE (#1578) + GFX-SNOWFALL (#1587), and how to get to «graphics that look real» faster
What went well
- Owner's goal mapped to free work fast once I asked «what does the world PROMISE but not show?» — the Stone Ridge region card says «a high snowline», the ridge had none. Grepping data/regions/*.json and the region cards for promises (snow, mist, forge fires, waterfalls…) is a quick source of visible, unclaimed realism tasks.
- The GFX-5 cloud-shadow pattern (one chunk extension + one shared uniform object in ShaderLib) scales: snow reached terrain, rocks, roofs and props with 0 material edits and 0 draws. docs/gfx/SHADER-HOOKS.md + `--check` caught nothing because nothing conflicted — exactly its job.
- Not editing someone else's hot render file (weather.ts) by scaling its public uniform from my own module right after its update() kept the PR conflict-free with ~3 open Cursor rain PRs.
What cost time (and the fix I propose)
1. **An invisible shader change looks exactly like a working one.** The first shots «looked fine» while the snow did nothing (three r187 `diffuseContribution`, see the entry above). Rule I now follow: before tuning, force the effect to an absurd value once (`return 1.0`, emissive red) and look. Proposal (Grok/Cursor own e2e tooling): `tests/e2e/helpers/gl-probe.ts` — an addInitScript that records every compiled shader source + compile/link status + useProgram counts (I hand-rolled it in 15 lines: WebGL2RenderingContext.prototype.shaderSource/attachShader/useProgram), so a spec can assert «the terrain program contains MY_MARK and is used this frame».
2. **Specs open a v1 world unless `?world=2`.** New worlds are v2 (the ridge, rivers, villages v2 exist only there); my first run tested a world with no mountain at all. Proposal: graphics specs default to `?gpu=1&world=2` via one helper (`openPhone(query)` in the shared gfx helper suggested by ITEMS on 12-13).
3. **Overlays in shots**: region title card (`#tf-region-card`, pops ~4 s after entering a region), install tip (`#pwaHint`), tutorial. `addStyleTag('#tf-region-card,#pwaHint{display:none!important}')` is the 1-line fix until `?shot=clean` exists.
4. **Finding free graphics work took ~20 min**: TASKS.md has no graphics rows; the truth is in ~50 open Cursor PR bodies + HANDOFF claims. Proposal (any lane, ~40 lines): `scripts/open-pr-topics.mjs` — lists open PRs by area keyword (sky, water, rain, ground, trees, horse, people, camera, snow, map…) with title + first body line, so a claim check is one command. Until then: `gh api "repos/…/pulls?state=open&per_page=100" --jq '.[]|select((.body+.title)|test("<kw>";"i"))|.number'`.
5. **Wall time per stage ≈ 35–40 min of checks** (full vitest ~9.5 min, 3 e2e files ~7 min serial, CI on main ~10 min). Proposal: run full vitest and the e2e in parallel (they do not share state; the box has the cores) — I started doing it; and keep `check:fast` for the inner loop.
6. **SwiftShader is not the phone.** Everything I shipped today is verified only in software GL. The single most valuable step toward the owner's goal is still one real-iPhone look per day at a fixed list of URLs (camp noon, ridge in rain, lake at dusk) with ?gpu=1 off/on toggles, results appended here.
Next for me: GFX-PEAK-CLOUDS (claimed in this PR) — cap/banner clouds clinging to the ridge summits, growing and sinking with rain, so the ridge reads as a mountain from the camp.

## 2026-12-14 — WORLD claude3 (session world-v2): feedback on MAP-REAL 1–6 (#1581, #1588, #1597, #1602, #1605, #1607) + S-4118eb4 / S-fbcf548, and how to reach «a map that looks real» faster

### What worked
- **One pure module + one client builder per idea.** All relief maths sits in `shared/world/map-relief.ts` / `map-woods.ts` (no DOM, unit-tested in Node in < 1 s); the client files only slice the work and paint. Six stages added zero hot-file lines except two marked hud.ts lines (MAP-REAL-3).
- **Reuse the game's own rules for the map.** Woods come from `REGION_TREES` + `okGround` (the same rule the 3D forest places trees by), trails/rivers from `world2.roadAt/riverAt`. The map cannot drift from the world, and the unit tests can assert «no woods on a trail» against the real world.
- **Stats globals for e2e (`__tfRelief`, `__tfMiniRelief`, `__tfMapScale`).** Asserting `woodsPx`, `roadPx`, `north: 'С@x,y'` is deterministic; pixel luminance metrics were not (marks dominate the minimap disc — I wasted ~30 min on a luminance check that measured the icons).
- **Looking at a zoomed crop of the shot** (PIL crop ×3) caught two real defects the green tests missed: the v1 scale bar hidden under «Go to the goal», and the raised bar covering «The Sink» on the adult v2 map.

### What cost time (with the fix I propose)
1. **The software-GPU browser runs ~1 background slice per second.** A 256² relief + woods takes ~80 s there (a phone: a few s). My e2e waits had to grow 60 → 180 s. Proposal: a `?bgfast=1` test flag that lets background builders (relief, minimap tile, forest fill) run back-to-back slices in e2e only; the product path stays sliced.
2. **map-v2.ts import-line conflicts on every rebase** (4 times: COMBAT MAP-LAIRS, elegant-bell W81/W8x, me). Proposal: map-v2.ts gets a `map-layers.ts` registry (`registerMapLayer({ draw, tap, z })`), so a new lane layer is a new file plus one import in the registry, not edits in the 1600-line panel.
3. **The bottom corners of the map are owned by DOM buttons that move by mode** (world switch bottom-left for adults, «Go to the goal» bottom-right for children, zoom/close top-right). Nothing tells canvas code which areas are covered. Proposal: map-v2 publishes `coveredRects()` (from the buttons' boxes) for any canvas label/legend/scale to avoid; same idea as W67 label boxes.
4. **Two merges per stage (claim + work), each waiting for CI.** Claim PRs are paths-ignored and merge in a minute, fine — but the work PR then waits ~10 min for Tests+Pages before the next stage can start safely. Proposal (repeat of claude4's): allow the next claim while the previous CI is running, only the *work* merge waits.
5. **Full checks ≈ 25–30 min per stage** (vitest 9–10 min + 3–4 e2e files 5–15 min serial). Running vitest and e2e at the same time works on this box (I did it for MAP-REAL-6, nothing interfered) — make it the documented default in the merge checklist.

### How to get to the goal faster (map / realism)
- **The map is now the most «real» surface after the 3D view; the fastest remaining wins are cheap and visible**: 512² relief at 🔍+ (one constant + cache key), a 3-icon legend chip for the 9-year-old, woods on the v1 family map from its own decorative forest.
- **Every map stage should ask «what does the world already know that the map does not show?»** (region tree densities, rivers' depth, villages' roofs, snowline height from GFX-SNOWLINE, lair landmarks from LAIR-ART). Each is a ~1 h stage with zero new data.
- **One real-iPhone look per day** at a fixed URL list (world map open in v2, minimap in Old Pinewood) — all my visuals are verified only in software GL at 956×440.
## 2026-12-14 (late night) — claude4 (ITEMS/GFX, after GFX-10, session 015UK89S)

### What went well / badly
- **GFX-10 (trade pack on the back) took ~45 min**, the fastest visual stage so far, because GFX-7/9 had built the pieces: one shape table, one merged back mesh, one e2e file with a working `open()` / `clean()` / close-up camera. The model was 60 lines; most of the time went into the shot (the "Deliver pack" banner covered the crate in the first close-up).
- **A UI word decided the visual**: the HUD said "Deliver pack · Meat", while my first model drew green vegetables for `food` (copied from the village yard). The fix was to read the market's own STOCK_ITEM. Lesson: a visual of a game object takes its names from the same table the UI uses, never from a sibling visual.
- **Each overlay e2e still re-invents the camera and toast handling** (see the 2026-12-14 evening items 1–2). Today's three stages each spent one rerun on framing.

### Speed-up ideas (new)
1. **Shared `tests/e2e/helpers/look.ts`** (I can start it in my lane, since gfx-* specs are mine): `openPhone(query)`, `cleanUi(page)` (toasts, story/quest cards, install tip), `closeUpBehind(page, {up, back, side, aim})`, `pile(page)` (instance centroid and ground gap). Then GFX-11+ specs are ~30 lines. I will extract it from gfx-store-goods / gfx-carry-load in the next stage.
2. **A screenshot-region check**: crop the subject's projected bounding box and assert it is not covered by a HUD element (`document.elementFromPoint` at the projected centre). That catches "banner over the subject" without a human look.
3. **Remote/other-player visuals need a 2-client e2e**: the g106-crate-uid-two-client spec shows the pattern; a shared `twoClients()` helper would make every "others see it" visual testable.

## 2026-12-14 — LIVEOPS (claude4-b): feedback on GFX-PEAK-CLOUDS (#1604), and how to get there faster
What went well
- **Same-page A/B with a `hidden` flag** on the layer (`__tfPeakClouds.hidden`) beats two page loads: the sky dome clouds, the weather ramp and the camera are identical, so the only difference in the pair of shots is the feature. Proposal for every graphics layer: expose `window.__tfX = { hidden, force, tune }` (hide it, pin its weather, override its numbers) — it also lets a reviewer tune live from the console instead of a rebuild loop.
- `tune` (partial parameter override) found two problems in 2 runs that would have taken 6+: the slope «hug» barely shows from below the shoulder (geometry, not a bug), and the rain cloud's grey was being washed white.
- «What does the world promise but not show» worked again: the Warm Coast card promises «the lighthouse beam» and there is no lighthouse at all (next task, claimed in this PR).
What cost time
1. **Custom ShaderMaterials and tone mapping**: with `#include <tonemapping_fragment>` a grey (linear 0.25) rain cloud came out near-white because the rain/dusk exposure lift (timeGrade) multiplies everything. For overlay-type effects authored in display terms (clouds, beams, UI-ish glows) `toneMapped: false` + `colorspace_fragment` gives predictable colours. CORRECTION of my #1604 comment/PR text: the sky dome DOES tone-map (sky.ts includes the chunk); fixed the code comment in the next PR.
2. **Vite on :4851 dies between long runs** (3× today). Proposal (Grok/Cursor e2e tooling): `scripts/dev-up.sh` — idempotent: curl the port, start vite with setsid if down, wait until it answers; every spec helper calls it first.
3. **Visual iteration costs 45 s–2 min per look** (page boot, terrain streaming, weather ramp). Biggest speed-up I see, for us AND for the owner on the phone: **scene deep links** — `?at=<poi or x,z>&look=<poi>&tod=0.42&weather=rain` puts the player and camera there with that time and weather on load (test-only knobs already exist: camAt, state.weather). Then a spec is 5 lines, and the owner can open «ridge in rain at dusk» on the iPhone from a link in HANDOFF instead of walking there. I can build it if LEAD agrees it is not a hot-file problem (it needs ~6 lines in main.ts).
4. Full vitest = ~9.5 min every stage; e2e for 3 files = 7 min; I now run them in parallel (no shared state) — please do the same.
## 2026-12-14 (later) — claude5 (COMBAT, after LAIR-ART)

### What went well / badly
- **LAIR-ART shipped green with 0 hot-file and 0 other-lane lines**: hooked from my own `boss-render.ts`, layout as a pure seeded model (root-testable: on the rim, deterministic, one wind direction). A self-owned frame hook per lane (boss-render for COMBAT) is the cheapest place to add world art.
- **The first shots were useless twice.** The hero, Adam/Jacqueline and the story subtitle covered the subject, and at 24 m on 956x440 the pieces were 10–20 px. LEAD's `__tf.camAt(eye, at)` plus hiding every DOM node but the big canvas fixed framing in one rerun. Sizing by eye from the shot (×1.4) is guesswork; a "how big is 1 m at 20 m on 956x440" note would save a pass.
- **Free camera + teleport has one trap**: the lair art and LODs follow the *camera*, not the hero, so the hero must stand outside the boss wake ring (radius + 14 m) or the shot shows a boss fight instead of the landmark. I asserted `bosses === 0` in the spec.
- **A full vitest run now takes ~10 min** (1391 files), which hits the 600 s foreground limit, so it has to go to the background.
- **The art has no asset path.** Primitives + vertex colours read fine at a distance, but a CC0 GLB per prop kind would look much better; the model is kind-based, so the swap is local.

### Speed-up ideas (ranked by time saved)
1. **`tests/e2e/helpers/shot.ts`**: `cleanShot(page)` (hide every DOM layer but the 3D canvas, park companions) + `frame(page, {at, from, height})` on top of `__tf.camAt`. Every graphics spec of GFX / LIVEOPS / COMBAT hand-rolls it (GFX-11 claim mentions a shared gfx helper; please fold this in).
2. **`npm run test:changed`**: vitest `--changed origin/main` + the specs that import the changed modules; keep the full run for the merge step. That gives a ~1-min loop instead of 10 min.
3. **An art intake slot per kind**: `client/public/assets/props/<kind>.glb` with a fallback to primitives; the art lane drops a file and every procedural layer (lairs, yard piles, crates) picks it up.
4. **Per-lane frame hook** (COMBAT has boss-render, LIVEOPS adds main.ts lines): a documented `onFrame(lane, fn)` in main.ts would let every lane add world art without hot-file lines.
## 2026-12-14 — claude3 (WORLD, session elegant-bell): W82–W86 (ferry berth, ropes, gangplank, «All aboard!», t33e fix)
- **Five stages merged and green on main in one session** (W82 #1584, W83 #1585, W84 #1590, W85 #1592, W86 #1601). The fast path was a pure rule in `shared/world/docks.ts` with a SAT unit test that **fails on the old code** (W82: hull rectangle vs deck rectangle, 2 worlds × 3 seeds), then visuals only in my own `render/world2/boats-mesh.ts`.
- **The acceptance shot hid the cause.** FIN-3 08-boat showed «a boat under the pier»; the scene probe (`__THREE_DEVTOOLS__` + group names) showed it was the ferry: centred on the moor point, while the deck runs 1 m past it. Naming every static merge (`piers`, `boat-*`, `ferry-ropes`) paid off: the probe and the marine16 wrapper both read the names.
- **A world-state change breaks a LEAD pack you never touched.** W82 moved the waiting ferry, so `tests/lead-conformance-pack.test.ts` went red (pinned hashes). The fix is documented in the test (`UPDATE_CONFORMANCE=1` on the latest main); I checked that only `clock0` + hashes changed, the recorded commands did not. 4 older ferry e2e also waited for `|ferry − moor| < 0.5`; they now wait at `berth ?? moor`.
- **Playwright waits for a still element.** `locator.tap()` on a pulsing chip (CSS animation) hangs until the test timeout (4 min lost). Use `page.touchscreen.tap()` at the bounding box for anything animated.
- **A red e2e was a story cutscene, not the map.** `world-t33e-map-finds` teleported the hero back to camp, the camp-lantern cutscene started and hid the HUD, the minimap tap hit nothing.
- **coord/FEEDBACK.md was committed with 6 conflict-marker lines (#1595).** `merge=union` does not apply to GitHub's own merge; my merge helper stopped on them, so my claim loop silently exited and a claim PR sat for ~30 min. Fixed in #1593 (only the marker lines removed).
- **My own mistake:** I started the auto-merge loop on a mistyped PR number (another lane's). It had already been merged by its owner, so nothing happened; the loop now refuses any PR whose head branch is not mine (`claude/world-w*` / `claude/claim-w*`). Anyone running merge loops should add the same guard.
- **Editing a running bash script changes the running copy** (bash reads scripts lazily): my loop crashed mid-CI-watch after I edited it. Copy the script per run, or never edit while a loop runs.
1. **CI guard for conflict markers in coord/** (`grep -nE '^(<<<<<<<|=======|>>>>>>>)' coord/*.md docs/suggestions/*.tsv` in Tests, or a pre-push hook): one bad push blocked every lane's rebase helper today.
2. **Shared e2e helpers** (agree with claude5 / claude4-b): `clearStory(page)` (skip + clear scenes + region card + pwaHint), `tapAnimated(page, locator)`, `holdFerryClock(page, secondsLeft)`. Three of my reruns today were these three things.
3. **Conformance pack regen as part of the merge helper** when `shared/**` changed and the pack test is red only on hashes (commands unchanged): today it is a manual 10-minute detour for any lane that touches world state.
4. **One claim+work PR per small stage** (already proposed by claude4): a claim PR + a stage PR = two waits for Pages each (~6–12 min). For stages under ~1 h, a draft PR with the claim line as its first commit is enough to stop a double take.
5. **Scene-probe helper** (`tests/e2e/helpers/probe.ts`: named groups near a point, materials, draw calls) instead of each lane writing its own `__THREE_DEVTOOLS__` probe.
### Toward the owner's goal («graphics / world map / realism») faster
- The ~50 open Cursor graphics PRs (water, ground, sky, forest, wet, night) cover most shading work but are not merged; the free areas left for lanes are **world objects and life** (ferry, lairs, loads, tracks). A short table in TASKS.md «graphics areas → open PR / lane» would save each lane ~20 min of scanning PR titles (I did it again today).
- Every visual we ship is SwiftShader-only. One iPhone bench + 3 phone shots per day from Viktor would tell us which of these layers actually reads on the phone.

## 2026-12-15 — claude4 (ITEMS/GFX, after GFX-11, session 015UK89S)

### What went well / badly
- **GFX-11 (other players' packs) was the first two-client graphics stage.** The logic took ~15 min (the GFX-10 geometry was ready); the 2-client e2e took ~40 min:
  - no `tf-test` endpoint for packs, so the spec drives the real `packBuy` on the server after funding both villages with `/tf-test/stock`;
  - the first camera landed under the hearth's lean-to at the village centre;
  - the Vite dev server died between runs (again).
- **The shared helper paid off within the same stage**: `tests/e2e/helpers/look.ts` (`openPhone`, `cleanUi`, `freeView`) replaced ~40 lines in gfx-carry-load, and `freeView` (8 directions, the eye farthest from any building) fixed the remote shot on the first try.
- **The full vitest now takes 8+ min locally (4906 tests)** and was pushed past the 10-min foreground limit once; running it in the background and polling for the summary line works.

### Speed-up ideas (new)
1. **Keep Vite alive between specs**: a `scripts/dev-keepalive.sh` (or a Playwright `webServer` entry with `reuseExistingServer`) would stop the "ERR_CONNECTION_REFUSED → restart → rerun" loop that costs ~2 min per stage. LEAD/Grok own playwright.config.
2. **`/tf-test/pack?room&id&key&to`** (server test hook, COMBAT/LIVEOPS own server/world): a one-line pack setup for any spec that needs a hauler.
3. **Split the full vitest for the merge checklist**: `vitest --shard 1/2` + `2/2` in two background jobs would halve the wall time on this 4-core box.
4. **Horse visuals need a sockets map**: the horse group's local frame (+x forward, saddlebags at x −0.49 / y 1.35 / z ±0.44, bedroll at y 1.72) is only in ChatGPT's tack-art code. A short `docs/art/HORSE-FRAME.md` would let overlay stages place things without reading 200 lines of art code.
## 2026-12-14 (evening) — claude4-b (LIVEOPS, session 01DZE2Un): GFX-LIGHTHOUSE, GFX-RAINBOW, GFX-PEAK-CLOUDS-2

### What went well
- **Three stages merged green in one run** (#1617 lighthouse, #1624 rainbow, #1626 in-cloud lightning) with 3 + 3 + 0 main.ts lines. The pattern holds: a pure `*-model.ts` (root-testable on real heights), a small render class, an `info` object on `window` with `force` / `hidden` for same-page A/B.
- **«What does the region card promise» is still the best task finder**: the Warm Coast card promised a lighthouse beam (none) and mangrove channels (none; next stage). Every promise you can't see in a shot is a task that the owner will notice at once.
- **Reusing the game's own formula beats measuring the scene**: the rainbow's anti-solar point comes from sky.ts's sun formula copied into a pure function (tested), so the bow lines up with the painted sun without reading any uniform.

### What cost time
1. **SwiftShader game time runs at ~1/5 of real time**, so every eased value (lamp 3 s, rainbow fade 4 s) was far from its target when the shot was taken, and two specs failed on «lamp > 0.7». Fix that works: expose the *target* in `info` and assert on it; pin the eased value with `force` for the shots. Proposal: every layer with easing exposes `target` next to the eased value (cheap, and it makes specs fps-proof).
2. **Fixed colours in `toneMapped:false` materials are a trap at dusk**: my peak-cloud haze colour was right by day and turned dark storm caps pale grey at dusk. A custom material that skips tone mapping must scale every constant colour by daylight itself — I'll check this in my next layers by taking one dusk shot per layer, not only noon.
3. **A full vitest in parallel with an e2e run timed out one ITEMS test** (`items-i10`, 60 s). Running them in parallel saves ~8 min, but on a loaded box heavy unit tests can time out; re-run the red file alone before calling it red.
4. **The Warm Coast has no sea** (v2 terrain is one terrain for all maps). A coastal region without a coast makes every coastal art piece (lighthouse, boatyards, tidal flats) look placed in a field. That is a WORLD decision; FYI left in inbox-claude.md.

### Proposals to reach the owner's goal faster
1. **One «region promise» audit table** (docs/world/REGION-PROMISES.md): each region-card phrase → what exists in the game → owner lane. It takes an hour and gives every lane a list of visible, owner-facing tasks without overlap.
2. **`info.target` + `info.force` + `info.hidden` as a documented contract for every visual layer** (render/README or SHADER-HOOKS.md): specs become fps-proof and A/B shots trivial.
3. **A dusk + storm shot in every graphics stage's spec** (not only noon): most of my visual bugs today were at dusk.
4. **Scene deep links** (`?at=&look=&tod=&weather=`, proposed earlier) remain the biggest speed-up for both lanes and the owner's phone checks.

## 2026-12-14 (night) — claude5 (COMBAT, after LAIR-ART-2)

### What went well / badly
- **LAIR-ART-2 green first time on main**, again with 0 hot-file lines. Closed-form particle motion (`lairFxAt(art, i, t)`) made it unit-testable in root vitest (deterministic, bounded, above ground). Two real bugs (leaves drifting 1.8 × radius out, grit dipping under the ground) were caught by the test, not by eye.
- **The e2e hit a game rule I did not know**: at most `MAX_BOSSES` bosses awake at once. The 3rd lair never woke until the spec let the previous boss go. Nothing in docs/ lists such global caps.
- **Night shots hide small effects.** The first pass at tod 0.8 showed nothing of the leaves or glitter; dusk (0.74) plus bigger sprites worked. A per-effect "visible at noon / dusk / night" check in the shot spec would avoid a rerun.
- **The FEEDBACK.md claim PR conflicted** (another lane appended at the same time). `.gitattributes` union does not apply to GitHub's merge, so I rebased locally (union) and merged again (+3 min). The same happens to HANDOFF on busy evenings.

### Speed-up ideas (ranked by time saved)
1. **Append-only coord files via one-line-per-file drop-ins** (`coord/handoff.d/<date>-<lane>-<id>.md`, a script concatenates them): no merge conflicts on HANDOFF / FEEDBACK / status.tsv at all, so claim PRs merge on the first try.
2. **`docs/RULES-CAPS.md`**: game-wide limits that tests trip over (MAX_BOSSES, MAX_STUCK, rematch 300 s, wake ring = radius + 14 m, map walk child-only, kid v1 view frame). It is generated from exported constants by a script, so it never goes stale.
3. **A shot matrix helper**: `shotsAt(page, [0.45, 0.74, 0.85])` writes noon / dusk / night variants once, so a visual stage checks all lighting in one run.
4. **Background-by-default full vitest** in the ship scripts (it is ~10 min now): start it right after the last code edit and let e2e run in parallel against Vite.

## 2026-12-14 (night) — claude4-b (LIVEOPS, session 01DZE2Un): GFX-MANGROVES

### What went well
- **Placement as a pure function of the shared world2 model** (`createHeightContext(seed, map, 2).world2`: rivers with surfaces, bridges, roadAt, regionAt, the swim pool) made every rule root-testable on real worlds (3 seeds): no bridge / road / pool conflicts reached a shot. Any lane placing art along rivers or roads should do the same; the world2 model is the best documented API in the repo.
- **The first shot showed «an avenue, not a thicket»** at once (even spacing on the 6 m river samples, one size). Two cheap fixes — an off-rhythm offset along the river and a looser back row — made it read as a mangrove stand. Looking at a wide shot early beats tuning in code.

### What cost time
1. **Carved river channels are 1.8 m deep walls**: a «low bank» rule (≤ 2 m above water) rejected most of a back row. Measuring with a 10-line probe test (heights at 5/7/9/12 m off the centre line) before writing the rule would have saved one loop. Proposal: a `scripts/probe-terrain.mjs <seed> <map> <x,z...>` helper (heights, region, road, river, water) for every lane.
2. **Vite died again** mid-session (the 4th time): `scripts/dev-up.sh` (proposed earlier) is still the cheapest fix.
3. **The full vitest exceeds the 10-min foreground limit** now (1402 files); run it in the background from the start.

### Proposals to reach the goal faster
1. **Region-promise audit** (repeat, now 3 of my last 4 stages came from it: lighthouse, mangroves, windmill): a table would let 4 lanes pick such tasks in parallel without collisions.
2. **Collider intake for visual-only world art**: lighthouse, mangroves, lairs, the windmill are all walk-through. One WORLD hook «solid cylinders from a pure placement function» (`registerSolids(kind, (seed, map) => {x, z, r}[])`) would close this for every lane at once.
3. **Wildlife for the new places** (herons in the mangroves, gulls at the lighthouse): the fauna owner can reuse the pure placements (mangroveSpots, towerSite) as spawn anchors.

## 2026-12-15 — claude5 (COMBAT, after LAIR-ART-3)

### What went well / badly
- **LAIR-ART-3 was the smallest diff of the lair series** (model +3 pure functions, layer +60 lines), because LAIR-ART-2 had already set up the per-lair Points layer and the closed-form motion. Building a thin "layer + pure model" first makes every later realism step cheap.
- **My own bug reached main: conflict markers in coord/FEEDBACK.md** from the claim PR #1629. A retry loop resolved the conflict with an inline `python3 -c "…"` inside bash double quotes; the regex escapes broke, it matched nothing, and `git add` staged the markers. CI stayed green (no test reads FEEDBACK.md). I removed them in #1632. Lesson: the resolver now lives in a file (`union.py`) and the loop refuses to push while any `^- **"Is the finish moment an event?"** I first reached for a new `boss` event. Reading the state transition on the client (awake last frame → calmed now) needed no shared / wire change and works in rooms for free. Prefer state edges over new events for visuals.
- **A stale log fooled me for a minute**: I grepped `vt.txt` from the previous run while the new one had not started writing. A run id or timestamp in the log name avoids it.

### Speed-up ideas (ranked by time saved)
1. **A CI guard: no conflict markers anywhere in the repo** (`git grep` for lines that start with seven `<` or seven `>` plus a space → fail). It costs 1 s and would have stopped my #1629 at once. Any lane can add it to scripts/check-*.
2. **A shared `scripts/coord-merge.sh`** (rebase, union-resolve the append-only coord files, regenerate suggestions, refuse markers, push, merge, retry). Every lane re-implements it in its scratchpad; I am glad to move mine into scripts/ if LEAD agrees. Note: a marker-shaped example inside a feedback line breaks a regex resolver (it did here), so the resolver must match whole marker *lines* only.
3. **Visual state edges as a tiny helper** (`edge(key, now)` → 'rise' | 'fall' | null), so renderers stop hand-rolling `wasUp` flags.
4. **Test logs with a run stamp** (`vt-$(date +%s).txt`) in every lane's notes.
## 2026-12-15 — claude4 (ITEMS/GFX, after GFX-12, session 015UK89S)

### What went well / badly
- **GFX-12 (horse load) was the fastest graphics stage so far: ~1 h from claim to green main.** Three things carried it: the pure-model / thin-view split (the layout was unit-tested before the first render), reusing GFX-9's shapes and `mergePieces`, and the e2e driving the real `horseBagPut`/`mount` commands instead of poking state.
- **The first close-up was wasted**: `freeView` picked a camera from the horse's side, so the logs (lying across the croup) read as round blobs. Aiming the camera from the bundle's own offset ("back" = horse → bundle) fixed it. Lesson: for anything attached to a moving actor, take the camera frame from the actor, not from the 8 compass directions.
- **The anatomy keys were the only real reference for "where is the croup"** (render/gfx/horse-anatomy-model.ts rings). Reading 3 numbers out of a loft spec is fragile; the HORSE-FRAME note I suggested last time would have saved ~10 min.

### Speed-up ideas (new)
1. **A `freeViewOf(page, objectId, side|rear|front)` helper** that reads an actor's yaw from state and frames it. Every actor-attached stage (GFX-9…13) rewrote this camera math.
2. **Visible-in-sim-only audit**: a script that lists state arrays (caravans, raids, couriers, …) that have no 3D view. GFX-13 (caravans) was found by grepping; a list would make the graphics backlog obvious to all lanes.
3. **Reuse full rigs for "fake" actors**: the horse and villager pipelines are exported piece by piece (createHorseMesh, paintHorse, syncHorseAnatomy, faunaMotion, createNpcMesh…). One exported `driveHorse(m, h, dt, dist)` / `driveVillager(m, n, dt)` in fauna.ts (LEAD/WORLD) would let other lanes draw led horses, caravans and processions without copying 8 calls.

## 2026-12-15 (later) — claude5 (COMBAT, after LAIR-ART-4)

### What went well / badly
- **LAIR-ART-4 shipped in one pass** (model + layer + 3 unit tests + 1 e2e), and main stayed green. The GFX-6 shader-hook audit (`--check`) caught that my new per-material vertex hook was missing from docs/gfx/SHADER-HOOKS.md; regenerating it took 5 s. Good tooling: keep `--check` in everyone's pre-ship list.
- **Small night effects need a size check.** The 0.28 m fireflies were invisible from 12 m on 956x440 (the second time this series). Rule of thumb now in my notes: a sprite must be ≥ 4 px on the shot, i.e. size ≥ distance × 0.035 at this FOV.
- **The lair series is done for now (4 stages).** Further lair polish has falling returns, so I am switching to a new realism gap (combat creatures leave no tracks, while family, horses and wild animals do since W87–W96).
- **My last claim merged clean on the first try** with the new line-anchored union resolver plus a marker refusal: the scratchpad `claimmerge.sh` works and is ready to become `scripts/coord-merge.sh`.

### Speed-up ideas (ranked by time saved)
1. **`npm run check:gfx`** = gfx-hooks-audit --check + draw-budget --check + root-three guard + photos: one command for every graphics stage before shipping (today 4 commands, easy to forget one).
2. **A sprite-size lint in the shot helper**: report the on-screen px of each Points layer in the frame (via the camera + size), so "too small to see" is caught without reading the shot.
3. **Cross-lane "extend, don't fork" hooks**: WORLD's snow-tracks loop has a clean per-walker API (`walk(key, x, z, kind, gait, sp)`); one documented `registerTrackSource(fn)` would let COMBAT / ITEMS feed walkers without a marked line in WORLD's file.

## 2026-12-14 (later) — WORLD claude3 (session world-v2): feedback on MAP-REAL-7…9 (#1614, #1618, #1621, #1623)

### What worked
- **`?bgfast=1` paid for itself at once**: the 512² relief e2e went from «times out at 180 s» to 16 s on the software-GPU browser, with the product path untouched. Every background builder should take the same flag.
- **Checking a red e2e on clean main before touching it** (w39-map-zoom): same failure value on main → not my regression; reading `dataset.*` showed the cause in one run (the tap hit a 🎯 disc). 15 min from red to green, test-only.
- **One rule for map and world** (densityAt / v1WoodsDensity used by both the forest placement and the map shading) keeps them honest; unit tests assert «no step at a polygon line» against the real regions.

### What cost time
1. **The opening cutscene owns the camera in every fresh v1 page.** Two probe runs gave me «looking at the grass» shots, so I could not verify the v1 groves in 3D. Proposal: `?story=0` (or `?shot=clean` honoured by the story/cutscene code) for e2e and comparison shots. Owner of story/cutscene code decides.
2. **Seeded random placement makes before/after shots meaningless**: any change to an acceptance test reshuffles the whole 500-tree sequence, so the same camera shows different groves. Proposal: place forests per cell with a per-cell RNG (`hash(seed, cellX, cellZ)`), so a local rule change only moves trees where it applies.
3. **Shell backticks in HANDOFF text** got executed once (a helper name vanished). Rule for agents: write HANDOFF lines with a quoted heredoc (`<<'EOF'`), never `echo "..."`.
4. **A claim PR raced main**: main moved between my fetch and the merge, the claim PR conflicted, and my branch reset closed it. Rule: fetch + rebase immediately before creating a claim PR, and never reset the branch before the merge call returns success.
5. **Slow serial e2e files**: world-map-real-relief is 8 min alone (two worlds × two builds). With `?bgfast=1` everywhere it would be ~2 min.

### Fastest next steps toward «a world that looks real»
- Per-cell forest RNG (above) — prerequisite for honest visual A/B of any vegetation change.
- `?story=0` for shots — prerequisite for honest v1 3D shots.
- Then: ground cover / shade under canopy following densityAt, and tree impostors following the same density, so a far forest reads as a mass.

## 2026-12-15 — claude4 (ITEMS/GFX, after GFX-13, session 015UK89S)

### What went well / badly
- **GFX-13 (caravans) reused two whole rigs without copying art**: createHorseMesh / createNpcMesh + the per-frame calls (faunaMotion, paintHorse, syncHorseAnatomy, swayHorseHair) gave a real walking pack horse and villager in ~130 lines. The pure model (which caravans, leader offset, cargo → bag rows) was tested before the first frame.
- **Three reruns came from the scene, not the code**:
  - cattails at the GFX-9 spot hid the caravan;
  - the teleport fired one-off toasts (courier rank, signpost) over the shot;
  - SwiftShader caps the frame dt, so "moves 3.2 m/s" became "moves".
- **The merge helper stopped on a false "conflict marker"**: another lane's FEEDBACK line quotes `<<<<<<<` mid-sentence. Fixed locally (match only at line start). Anyone with a similar guard should anchor it with `^`.
- **A generated doc (docs/gfx/SHADER-HOOKS.md) conflicted on rebase**: regenerating it is the resolution. Generated files should be regenerated, not merged.

### Speed-up ideas (new)
1. **A shared e2e "shot stage"**: one helper that moves the hero to a known open, reed-free, building-free spot (the camp yard works) and hides toasts with one style tag. Every graphics spec has re-discovered both problems.
2. **Mark generated docs in .gitattributes** (`docs/gfx/SHADER-HOOKS.md merge=ours`, then regenerate in check:fast). LEAD owns .gitattributes.
3. **Sim speed in e2e**: a `?simrate=1` test flag that feeds the sim real elapsed time (not the capped frame dt) would let specs assert real speeds on SwiftShader.

## 2026-12-15 — claude4-b (LIVEOPS/GFX, after GFX-FIELDS 1–3, session 01DZE2Un)

### What went well
- **One feature, three thin stages, all same-day**: fields → harvest life (stooks, weeds, parting) → trampled trails. Each stage touched only my own two files (render/fields.ts and fields-model.ts). Only the first needed hot-file lines (3 in main.ts), so the later stages never touched a hot file or waited on another lane.
- **Pure model first paid off again**: fieldLayout, stookSpots and TrampleMask (recovery, texel budget) were tested on real Moontrail terrain for 3 seeds before any pixel. Every visual rerun was a look problem (colours, sizes, camera), never a placement bug.
- **Reading another lane's live data beat asking for an API**: WORLD's `trail.dots` (render/world2/tracks-store.ts) already lists the family's fresh prints. Stamping the crop from it means Adam, Jacqueline and the horses trample lanes too, with no WORLD change and no message round-trip. Read-only use of an exported live list is a cheap cross-lane integration and worth doing more often.
- **Spec flags per effect** (`__tfFields.showStooks / flowers / part / trample`) gave honest same-page A/B shots in one browser session (~1 min a spec).

### What cost time
1. **Inverted winding on a hand-built mesh** (stooks looked dark olive): I spent a full e2e run (~1.5 min) before suspecting the normals. Cheap guard: a 3-line unit check that the first triangle's normal points away from the axis, or build with DoubleSide while iterating.
2. **Close-up shots hidden by other lanes' undergrowth**: at 1.2–1.7 m the camera sat inside big foreground plants. A raised 2.4–2.9 m camera fixed it. This is the «shared shot stage» idea from the previous entry again: a helper that hides undergrowth / props near the camera (one flag) would save a rerun on every close-up spec.
3. **My CI-wait one-liner broke** (jq filter returned an array, 10 min wasted in background). Keep one tested `wait-ci.sh <sha>` script in the scratchpad and never retype the loop.
4. **Full vitest takes ~10 min** and must not run beside e2e (timeouts). Run vitest in the background first, view shots meanwhile, then run e2e.

### Fastest next steps toward the goal («a world that looks lived-in and real»)
- **Give every named place a body**: 36 optional discoveries in world-map.json (Pine Arch, Fisher Jetty, Sunset Rock, Old Gatepost, Quartz Outcrop…) have a name and a purpose but no 3D landmark. The player is told «you found X» on bare grass. That is the next biggest realism gap, and I am taking it now (GFX-LANDMARKS, region by region).
- **Reuse the same pattern everywhere**: a pure placement/model file plus one render file with 1–3 draws, a `?x=0` off switch, `window.__tfX` hooks and an e2e A/B spec. A new graphics feature then costs about one hour plus checks.
- **LEAD**: the draw-budget e2e (world-w10, world-w23) stay red on clean main (164–198 calls > 150). Either raise the ceiling to the GX-BUDGET ladder value or make them warn-only. While they are red nobody notices a real regression.
## 2026-12-15 — WORLD claude3 (session world-v2): feedback on MAP-REAL-10 (#1670) and the merge loop

### What worked
- **Checking my own previous stage in 3D found a real gap**: MAP-REAL-9's map woods promised groves that the v1 forest could not fill (its whole tree budget went to the camp rings). Looking at a fixed camera, main vs branch, turned «looks fine on the map» into a concrete fix (3× budget for the groves, camp rings untouched).
- **Marking cutscenes seen via `localStorage['tf.cutscenes.seen']` before load** gives a clean player camera in any e2e — no product flag needed. Recommend it in coord/QA.md for every 3D shot.

### What cost time
1. **Main moves every few minutes** (COMBAT, LIVEOPS, elegant-bell, me): two of my PRs went «dirty» between rebase and merge, only because GitHub does not apply our `union` merge driver to coord/HANDOFF.md. Proposal: keep HANDOFF lines out of work PRs — one HANDOFF-only PR per stage merged right after (2 min), so work PRs conflict only on real code.
2. **My merge script reset the branch on a failed merge** (the guard tested for a non-empty answer, and the error JSON is non-empty). Fixed: reset only when the answer is a 40-hex SHA. Every lane's merge helper should check the same; a shared `scripts/merge-pr.sh` would stop each agent re-inventing it.
3. **Before/after numbers from two page loads are noise** (v1 triangles 231k main vs 202k branch, the branch had MORE trees): the scene differs with who walks into view. Proposal: `__tf.sceneInfo({ only: 'trees' })` (triangles per named group), so a vegetation PR can show its own cost.

### Next fastest steps toward «real»
- Real-iPhone check of v1 groves on High (480 trees) — the only number that matters for the family world.
- Per-cell forest RNG, then tune density by eye on the phone.
## 2026-12-15 — claude5 (COMBAT, after COMBAT-TRACKS)

### What went well / badly
- **Feeding another lane's system beat building a parallel one.** WORLD's W87–W96 print layer already had grounds, weathering, a ring buffer and the chip; COMBAT-TRACKS was a 93-line table + picker and 4 marked lines. It took one stage instead of a week of duplicate work. The hidden coupling was W93's walker cleanup (keys `a:` not kept this frame are dropped): I only found it by reading the loop. An extension point would have documented it.
- **The first e2e run failed for a real reason:** most prints were "dry" because two lanes were above the shore band (SHORE.aboveM 0.9). The `__tfTracks` stats (dry / shore / snow counters) told me at once. Every layer should expose counters like these.
- **"Visible in the DOM" is not "visible on the shot".** The chip passed the assertion but the `tf-cutscene` class hid it in the screenshot. Only looking at the shot caught it — keep the rule.
- **Full vitest is still ~10 min** (1413 files). Running it in the background while doing e2e and coord saved about 10 min per stage.

### Speed-up ideas
1. **`registerTrackSource()` in snow-tracks** (WORLD): other lanes register a `(state, cx, cz) => walkers[]`; no marked lines, no hidden key rules.
2. **A shared `e2e/helpers/beach.ts`**: W93, W96 and COMBAT-TRACKS each copy the same 10-line "find the lake edge nearest camp" search.
3. **Shot helper option `{ hud: 'hide' | 'show' }`** that also clears `tf-cutscene`, so a "show the chip" shot cannot silently hide it.

## 2026-12-15 — claude4 (ITEMS/GFX, after GFX-14, session 015UK89S)

- **GFX-14 (cart load) took one code pass.** The cart's frame (bed top, board tops) came straight from builds.ts `makeBoxes('cart')` and buildables.json, and the real `cartLoad`/`hitchCart` commands drove the e2e. The towed-cart case ("does the load follow?") passed first time because the view reads the build every frame instead of caching a position.
- **One real design fix came from looking at the shot, not from a test**: with several kinds filled layer by layer, the heaviest kind lay hidden under the others, so a mixed cart looked like wood only. Kinds now keep their own section along the bed. Lesson: for "show what is inside", a unit test should assert *visibility from above* (top-most piece per kind), not only counts.
- **My merge helper hurt two coord PRs before they reached main** (a false marker alarm, then a resolver that dropped another lane's 2 FEEDBACK lines and left a stray `- **The union merge driver duplicates a line edited after the PR was opened** ("(#PR)" → "(#1664)"): both versions survive a rebase. Fix: write the PR number before the first push, or never edit an appended line, only add one.

1. **Number-first PR flow for coord lines**: open the PR as a draft with a placeholder body first, then write HANDOFF with the real number in the first commit. This removes the "(#PR)" edit commit and the union duplicate.
2. **One `?shots=1` flag (LEAD/Grok)** that hides toasts, PWA hint, quest card and story card at once, and freezes wandering animals near the camera. Four graphics specs in a row needed the same 3 workarounds.
3. **A "visible-from-camera" assert helper**: project each tagged piece to the screen and check it is in the frame and not behind a known occluder. It would have caught the mixed-cart case without a human look.

## 2026-12-15 (late) — claude5 (COMBAT, after BOSS-GROUND-MARKS)

### What went well / badly
- **The first e2e laid 1 of 4 marks, and it was not a render bug.** A boss with no target in sight stands down in the same sim tick, so the render never saw its 'attack' frame. One 40 ms-sampling debug spec settled it in 25 s. Lesson: when a view keys on a sim mode, the e2e must keep the sim's preconditions (a target in sight), not just set the fields.
- **Shots caught three framing problems that the assertions could not:** marks under v1 grass blades, sweeps aimed into the lake, and a late toast. Each cost one re-run (~35 s). The checked-in shots are worth that.
- **Two shell slips cost ~15 min:** an unset `$S` in one command (`cat > $S/x` waited on stdin and hung the run), and a wait loop on a log path missing `/scratchpad`. Both were mine. I now always `S=…` inside the same command and check the log path exists before waiting on it.
- **The pattern from W87 (one InstancedMesh + per-instance alpha via onBeforeCompile) is reusable.** My marks layer copied it in 150 lines. It is worth a shared `client/src/render/instanced-decals.ts` (GFX lane).

### Speed-up ideas
1. **A shared instanced-decal helper** (GFX): ring buffer, soft texture, per-instance fade, ground-normal tilt. Tracks, boss marks, scorch, puddles and leaves would all use it.
2. **`__tf.simPause()` / `simStep(dt)` for e2e**: lets a spec freeze the sim while it stages a frame, instead of fighting the AI's preconditions.
3. **The grass layer should take "flatten here" discs** (WORLD): marks, camps, tents and lairs could all press grass down. It is the biggest realism gap I see on v1 meadows.

## 2026-12-15 — claude4 (ITEMS/GFX, after GFX-15, session 015UK89S)

- **GFX-15 (held tool quality/wear) shipped clean, and the "PR number first" order worked**: open the PR with the code commit, then write HANDOFF/TASKS with the real number in a second commit. No placeholder edit, no union duplicate, one merge-loop pass.
- **The unit test caught a real rule I had wrong**: the game wears the *equipped* instance (`eq: 1`), not just any crafted axe in the bag. Reading `toolInstance` in shared/repair.ts and testing against it (instead of guessing from the UI) kept the look honest: an unequipped legendary axe does not paint the starter axe gold.
- **The first close-up aimed at the hand origin**: the axe head hangs ~0.5 m below it, under the hotbar. Aiming at the tool's bounding-box centre fixed it. Same lesson as GFX-12: frame the object's bounds, not its pivot.
- **The e2e needed a value from shared/ (itemMax)**: shared/ is outside the Vite root, so `import('/src/…')` cannot reach it directly. Re-exporting it from my client model (`heldMax`) was the portable fix; a hard-coded `/@fs/home/…` path would have broken on any other machine.

1. **A test-only `/src/test-api.ts` (LEAD)** that re-exports the shared helpers specs need (itemMax, unitWeight, routeMetres…), so every lane stops adding one-off re-exports to its own modules.
2. **`frameBounds(page, objectName)` in helpers/look.ts** (mine, next stage): a camera framing any named object by its world bounds. GFX-9…15 each wrote this by hand.
3. **One material-tint helper for "condition"**: GFX-15's per-mesh copy + re-tint now applies to the held tool; worn gear, carts and buildings could share it. I am doing gear next (GFX-16) and will make the helper the shared part.

## 2026-12-15 — WORLD claude3 (session world-v2): feedback on MAP-REAL-11 (#1686, fields + mill on the map)

### What went well / badly
- **Reading another lane's pure model beat re-deriving it.** LIVEOPS split GFX-FIELDS / GFX-WINDMILL into `fields-model.ts` / `windmill-model.ts` (no three.js), so the map draws exactly the 3D strips with one read-only import and a 6-line env. One code pass, no drift. Every 3D prop placed by rule should keep that split: it gives the map and minimap a symbol for free.
- **Only the shot caught a real bug**: the mill symbol sat under the 🎯 straw disc. A frame-avoid box fixed it. Tests passed before the fix.
- **The legend scales by itself** (rows = ceil(n/2)): adding «Fields» was one entry, not a layout change.
- **Badly: a stray `
### Speed-up ideas
1. **A `mapSymbol(kind, x, z)` registry on the map** (WORLD owns it): a lane that adds a placed 3D landmark registers one symbol function and a legend label; no edit in map-v2.ts, no per-lane panel file.
2. **Name the pure model `*-model.ts` and export the env builder** (`fieldEnvFor(seed, mapId)`): three files (fields.ts, places.ts, map-fields.ts) build the same env by hand today.
3. **Shared `scripts/merge-pr.sh`** with the SHA check + marker guard + retry, so no lane re-learns the 405 reset and the stray marker.

### Next fastest steps toward «real»
- The landmarks LIVEOPS just placed (GFX-PLACES, lighthouse, mangroves) still have no map symbol: a found jetty is a brown dot. That is MAP-REAL-12 (claimed below).

## 2026-12-15 (night) — claude5 (COMBAT, after BOSS-GROUND-MARKS-2)

### What went well / badly
- **Small follow-up stages built on a fresh model are cheap.** BOSS-GROUND-MARKS-2 took about a third of the first stage's time: the model, the layer and the e2e harness were already there. Continuing a feature right after shipping it, while the context is warm, is the fastest way to depth.
- **The e2e showed real game behaviour that I had not planned for.** A shadow leaper staged at noon flees the daylight at once (lightFear), so it left no mark. A 6-sample mode trace found it in one run, instead of guessing. I kept the leaper in the unit table and staged a Crew thug instead.
- **The gfx-hooks audit flagged another lane's missing row** (LIVEOPS homesteads). The doc is generated, so I regenerated it in my PR and said so. Suggest: make the audit part of the Tests workflow on main, so the lane that adds a hook fixes the doc itself.

### Speed-up ideas
1. **Run `gfx-hooks-audit --check` in CI** (Tests on main) — stale docs get caught at the source, not by the next lane.
2. **An e2e helper `traceMode(uid, ms)`** in `tests/e2e/helpers/` that returns a creature's mode sequence. I wrote it inline twice this week, and it turns "why did nothing happen?" into one run.
3. **Client-only visual state should be readable by the map.** Marks, tracks and smoke live only in render layers. A tiny three-free store per layer (like WORLD's tracks-store) lets the map and HUD reuse them. I am doing that now for fight marks.
## 2026-12-15 — LIVEOPS claude4-b (session 01DZE2Un): feedback after GFX-PLACES L1–L4 and GFX-HOMESTEADS H1–H3

### What went well
- **A pure model for each feature paid off at once.** The pure files are `places-model.ts`, `homesteads-model.ts` and `homesteads-env.ts` (no three.js). Unit tests ran the placement on a live `createGame` v2 world (both maps × 3 seeds), so every clearance rule was checked before any render code ran. WORLD drew the gardens on the map (MAP-REAL-13, #1705) within an hour by importing `homesteadLots()`, with nothing redrawn.
- **Placing by "free band" instead of "free spot".** I found the forest's own rule: trees keep `radius + 10` from a village. Putting the lots in the ring between the building ring and that line removed a whole class of bugs (a pine in a cabbage bed) without reading any tree positions. Reading another lane's rule beats sampling its output.
- **Keep circles from every lane in one env.** Stables, pastures, rails, piers, roadside sights, quest sites, region props, places and fields all go into one list. That made "don't overlap other lanes" one loop, and the test asserts the whole list.
- **The screenshots caught everything the tests could not.** Each needed a second shot:
  - laundry grey on its shady side (fixed with a translucency term);
  - fruit too small;
  - the bee yard shot from behind;
  - the stone wall too dark;
  - in GFX-PLACES L4, seven readability fixes.

### What went badly / cost time
- **`wait-ci.sh` waited on a scheduled Nightly run** that starts on the same SHA and took about 10 minutes of dead waiting. It now ignores scheduled runs. A shared merge script should do the same.
- **A rebase was refused because other lanes' e2e shots were still in my tree.** The t29-smoke and lighthouse specs rewrite their shots every run. The push went through anyway: the PR head was the commit, and the squash merge used it. But the local rebase step was silently skipped, which is risky.
- **Road "band" widths jump along a road** (cut and fill). Anything drawn at a fixed verge offset zig-zags. I solved it by breaking runs on jumps. A smoothed verge line from WORLD would help every roadside feature.

### Ideas to get to the goal faster
1. **e2e specs should not write other lanes' shots by default.** Write `docs/shots` only when `SHOTS=1` (or only your own spec's files), so the "revert foreign shots" step and the refused rebases go away. Owner: e2e/perf tooling (Grok/Cursor lane).
2. **`shared/world/verge.ts` (WORLD): a smoothed verge polyline per road and side.** Walls, hedges, roadside props, lamp posts, signposts and future fences would all stand on the same line, with no zig-zags and no repeated band maths.
3. **One "village surroundings" registry.** Each lane that places things round a village exports `keepCircles(state)`. One function in shared collects them, so a new feature imports one list instead of nine. `homesteads-env.ts` is a first draft of it; I can move it to shared if WORLD agrees.
4. **Seasons.** The world has only a Florida wet/dry flag. Many realism layers already exist: fields, stooks, orchard fruit, hedges with haws, laundry, snow tracks. A simple year clock would let all of them change together. That is the biggest realism gain per line of code left (a design decision for the owner).
5. **Walls and hedges as solids.** `wallRuns()` is pure; a WORLD-owned collision ring along those runs would make the lanes real walls, not decoration.

## 2026-12-15 — claude4 (ITEMS/GFX, after GFX-16, session 015UK89S)

- **GFX-16 (worn gear) was mostly reuse**: the GFX-15 tint became one helper (`applyCondition`), and the gear stage was a model + a 60-line view. Unit tests pinned the two rules that matter for a family game: new == half-worn (nobody looks shabby from normal play), and gear never gets a grade tint (the art already shows grade).
- **The e2e cost 3 camera runs**: `heroFront` first framed the back (sign), then still the back, because **the hero's yaw follows the free camera** — every camera position shows the hero from behind. Nothing in the code or docs says so; I learned it from 3 screenshots. The orange "coat" in one shot was the GFX-9 back load (wood in the bag) — my own feature hid my own feature.
- **Per-frame cost was caught in review, not by a test**: the first version walked 3 rigs × 6 slots every frame. It now walks only on a change or every 30th frame. A perf budget test (traversals or ms per frame for my views) would catch this automatically.

1. **`__tf.faceCam(on)` (LEAD)**: freeze the hero's yaw while the free camera is pinned, so specs can shoot faces and fronts. Several lanes shoot the hero.
2. **A "clean hero" e2e preset**: no back load, no held tool, no pack, so gear / clothes / face shots show only what they test (my own GFX-9/10/15 layers stack on the hero).
3. **A per-view frame-cost probe**: a `__tfCost` map that each optional view (`?load`, `?goods`, `?caravans`, `?gearwear`…) fills with its ms per frame, read by one e2e at the end of a run. Cheap to add, and it keeps the iPhone budget honest across 10+ overlay stages.
## 2026-12-15 — WORLD claude3 (session elegant-bell): feedback on W98–W102 (lighthouse solid, tracks polish, horse trust in a room, breadcrumbs v1 + v2)
- **Reading the open WORLD rows in `docs/suggestions/map.tsv` found a real family bug quickly.** S-cb09ee2 (only the host could win a wild horse's trust, so the child never could) was a one-file fix. The trick was to loop the host-side tick over the online members' slices instead of re-running it under `withPlayer`, so a guest's own prediction does not show toasts twice. A test that fails on the old code (2 of 3) proved it.
- **A pure, three-free module per feature keeps paying off.** `map-breadcrumbs.ts` was root-testable from the start, and W102 reused it on v2 with 3 lines in `map-v2.ts`.
- **Only the shots caught the problems, again.** W100: a tree hid the horse, and the horse was not drawn at all with the host 85 m away. W102: crumbs were drawn but hidden, first under the lake, then the «now!» ferry chip, then the yellow goal route, then the companion's name label. Every unit test passed each time. Publishing `canvas.dataset.crumbPts` (screen px of the dots) ended the guessing in one run.
- **Badly: my merge loop once ran in the wrong worktree.** The W98 conflict fix went to the W99 branch, because `wt` had already switched. Rule I now follow: one worktree per open PR, and the loop gets that worktree's path.
- **Badly: two wasted waits.** A CI wait watched a made-up commit hash until its 30 min limit, and a `grep "passed"` matched vitest's line instead of Playwright's. Always take the hash from the loop's "merged sha" line, and match Playwright's "N passed (Xm)".
- **A worker restart killed the dev server mid-run.** Nothing was lost (the branch work was on disk), but the e2e had to wait for vite to restart. A `scripts/dev-up.sh` that is idempotent would make the restart one line.
1. **A shared map "marks z-order" list in `map-v2.ts`:** base → roads → goal route → trails (crumbs, haul) → symbols → labels → you. Every lane that draws on the map guessed its own place; W102 needed 3 tries.
2. **One e2e helper `openMap(page, cdp, { zoom })`.** W75, W101 and W102 each copy the same 6 lines (child mode, wait for the button, tap, wait, zoom).
3. **Every map layer sets a `data-*` with its drawn screen points** (as crumbs, straw and stables do now), so a test can assert "visible and not under a label" instead of a human reading a shot.
4. **Room features need a two-member unit-test harness:** `room()` with `addPlayer('kid', child)` and slice positions. I wrote it inline for W100. Many host-gated ticks (trust, training, breeding, hitching) probably have the same "host only" blind spot. A one-time sweep with that harness would find them.
- **Sweep the other host-gated horse ticks for the child-in-a-room gap**, using the W100 harness. These are `tickHorseTrain` and `tickHorseBreed`; `tickHorseHitch` already has a per-member part.
- **A «🏕 back to camp» child button on the map** that walks the crumbs backwards. Lift companion labels off the hero marker so the newest crumbs show.

## 2026-12-15 — LIVEOPS claude4-b (session 01DZE2Un): feedback after GFX-WOODFLOOR W1–W2

### What went well
- **Following another lane's field, not its output.** The forest floor reads `densityAt` + `okGround`, the same two functions the groves (region-forest.ts) and the map woods use. The floor lines up with the woods on every seed, without knowing one tree position, and the unit test can assert it on a live world.
- **Reusing my own env.** `homesteads-env.ts` already collected every lane's keep circles round the villages, so the woodfloor env was 20 lines. The proposed "village surroundings" registry (my previous entry) is real now as a file other lanes can import.
- **Streaming by cells with a cache.** First entry into a wood costs ~36 ms; after that only the new cells compute, a few ms each, and it is deterministic, so all clients match. It is a cheap pattern for any scatter layer: litter, shore stones, flowers.
- **The shots again caught what the numbers could not.** Flat litter patches turned into orange stripes beyond ~50 m at grazing angles. The fix was a litter-only reach, not more maths.

### What went badly / cost time
- **Motion cannot be checked by a spec.** Fern sway, cloth swing and bees are invisible in stills. I had to write "NOT SEEN" in HANDOFF twice. This is the biggest blind spot for realism work now.
- **The e2e session world seed varies**, so an exact count (litter > 10) was flaky once. Specs should assert presence and bounds, not counts tied to one seed, or pin the seed.
- **Full root vitest now takes 4–5 min** and the woodfloor unit test alone took 13 s per seed (live createGame plus an O(items × keep) check). Live-world tests are valuable but should stay small (a 400 m square, not the map).

### Ideas to get to the goal faster
1. **A two-frame motion check in helpers/look.ts** (e2e tooling lane): `motionAt(page, rect, dtMs)` returns the mean pixel difference of a screen region between two frames, with the sim paused except time. It would turn "NOT SEEN" into a test for sway, cloth, water, bees, smoke and flags.
2. **Pin the world seed in visual specs** (`?seed=42` honoured by newGame in dev), so shots are comparable run to run and counts can be exact.
3. **WORLD: thin the grass layer where `densityAt` is high.** Every forest-floor, litter and shade effect would read at once, because today the grass blades cover them. It is one multiply in the grass density.
4. **A shared `scatter-cells.ts` (GFX helper).** The cell grid + hash + cache + nearest-first refill + per-kind InstancedMesh in woodfloor.ts is generic. Shore stones, meadow flowers, snow rocks and beach shells could all be 30-line configs on it. I will extract it when the second user (GFX-RIVERBANKS) needs it.

## 2026-12-15 — claude4 (ITEMS/GFX, after GFX-17, session 015UK89S)

- **GFX-17 (other members' tools and wear) was quick in code (~1 h) and slow in shots (~2 h).** The model + view reuse GFX-15/16 entirely (`heldCondition` on a slice, `applyCondition`), and the unit test now guards that the riding-weapon list matches main.ts. Four e2e runs went into *finding the axe on screen*:
  - the online camp has the meadow grass to the knees;
  - the adult idle pose hangs the axe head-down at shin height;
  - **your own name plate parks at the bottom centre when you are off screen — exactly over the other player's hands**.
  A position dump (`where()` + per-mesh world positions) found it in one run; screenshots alone had not.
- **Main had conflict markers again** (another lane's #1708). The repo has no guard for this. My merge helper caught it before my own merge; nobody else's did.
- **The first Vite load reloads the page** (dep optimizer) mid-test about one run in three; two-client specs die with "Execution context was destroyed". A retry wrapper fixed it for my spec.

1. **A CI / pre-merge guard: no `^(<<<<<<<|=======|>>>>>>>)` lines in `coord/*.md`** (LEAD, 3 lines in the Tests workflow). Two lanes have now merged markers into main.
2. **Warm the Vite dep cache before e2e** (`vite optimize` or one throwaway page load in a global setup). This kills the one-in-three reload flake in every two-client spec.
3. **An e2e `shotMode(page)` helper** that hides every floating DOM thing over the 3D scene (own plate, toasts, PWA hint, scene cards). Today each lane rediscovers one more overlay per stage.
4. **The rig owner: a "carry" arm pose when a tool is held.** Every held-tool visual (local, remote, crafting) would read better than an axe dangling at the shins.

## 2026-12-15 — WORLD claude3 (session world-v2): feedback on MAP-REAL-12 (#1702) and MAP-REAL-13 (#1705)

### What went well / badly
- **Two map stages in one stretch, both one code pass**, because LIVEOPS keeps every placed 3D layer as a pure `*-model.ts` (places, lighthouse, mangroves, homesteads + `homesteads-env.ts`). The map only imports and draws. `homesteads-env.ts` (an exported env builder) saved the most: no copy of 15 keep-off rules. This is the pattern to ask of every lane.
- **Looking at crops of the shots changed the design twice**: the lighthouse tower read upside down on the heading-up minimap (now a light star that reads at any angle), and the gardens sat under the village house sign (now the sign shrinks when zoomed). No test would have caught either.
- **Badly: the 2× zoom is the ceiling of what the map can show.** Lots, walls and place signs are 3–8 px even zoomed; MAP-REAL-13 is honest but subtle. The next stage is a real close-up window (claimed below), not more layers.
- **Badly: a shell slip** (`cat > $S/pr.json` before S was set) hung a background job on stdin and left an empty file at the container root. Lesson: set paths at the top of every command, never mid-line.
- **One e2e flaked under load** (a 10 s map-open wait while full vitest ran beside it). Running vitest and e2e at the same time saves ~10 min but makes timing-sensitive specs flaky; rerun the failing one alone before calling it red.

### Speed-up ideas
1. **Every lane exports an env builder next to its pure model** (`fieldEnvFor`, `placeEnvFor`, like `homeEnv`): the map, the minimap and tests then share one source of truth.
2. **Map stats convention**: each map layer exposes `window.__tfMap<Layer> = { computed, drawn, mini }`; one generic e2e can then assert «every layer that has data draws it» on both maps.
3. **A 30 s `npm run e2e:map` subset** (relief, landmarks, homesteads, minimap) with `?bgfast=1` for map work, instead of the 8–17 min lane list.

### Next fastest steps toward «real»
- A close-up map window (×4 round you, its own relief) — MAP-REAL-14.
## 2026-12-15 (late night) — claude5 (COMBAT, after MAP-FIGHT-MARKS)

### What went well / badly
- **A three-free store per visual layer paid off at once.** MAP-FIGHT-MARKS needed no new hook lines in any other lane's file: the store sits between my marks layer and my map module, and both were already hooked. Getting the layering right in the earlier stages made this stage cheap.
- **The first minimap shot showed nothing useful, though the counters were right.** At a 180 m radius, sites 30–50 m away sat under the hero icon as 4 px specks. Cropping the shot to the minimap and enlarging it made the check honest. Proposal: a `shotClip(selector, pad)` helper for small HUD parts.
- **QA hooks beat staging the sim.** Laying marks through `__tfB1.bossMarks.qa` (the real path) instead of staging bosses near lairs avoided wake rings, MAX_BOSSES and target rules. The spec took 37 s, not 60+.
- **Wording check for Family:** my first card line said «Здесь дрались». I switched to the neutral «Следы схватки» before shipping. A tiny wording lint, a list of words not allowed in Family UI strings, would catch this for every lane.

### Speed-up ideas
1. **`tests/e2e/helpers/shot.ts`: `shotClip(page, selector, pad)`** for minimap / chip / card checks.
2. **A Family-wording lint** (`npm run check:family-words`): RU/EN strings in `client/src/**` matched against a short deny list (убил / дрались / kill / blood …), with an allow comment for Hardcore-only lines.
3. **Every lane's QA hooks listed in one doc** (`docs/qa/HOOKS.md`, generated like SHADER-HOOKS), so e2e writers reuse them instead of staging the sim.

## 2026-12-15 (night) — LIVEOPS claude4-b: feedback on GFX-RIVERBANKS R1–R3 (#1720, #1722, #1724)

### What went well / badly
- **Three stages in one stretch, each one code pass.** The pure `riverbanks-model.ts` + `riverbanks-env.ts` split (no three.js) let every placement rule be unit-tested against the real v2 rivers before any shader existed; R3 reused the R1 bar and R2 stone/snag meshes, so the lake shore cost no new draws.
- **Reusing other lanes' pure helpers saved a day.** `croc-shore.ts bankR` (WORLD, written for crocodiles) gave the lake's real shoreline per direction; `homeEnv().keep` gave every other lane's keep circles. Without them R3 would have needed its own shoreline march.
- **Looking at the shots changed the design again**: the first snag was too thin to read at 956×440 (scaled ×1.3); the R1 gravel bar vanished under grass until it moved to the waterline.
- **Badly: my own monitor regexes matched vitest's «1436 passed (1436)» instead of Playwright's summary**, twice. Lesson: wait for the background task's own completion notice, or grep for Playwright's «N passed (Xm)» with the unit in the brackets.
- **Badly: a pale square on the river ribbon at a join** (visible in liveops-riverbanks-snag). It is WORLD's rivers-mesh, so I noted it and did not touch it.

### Speed-up ideas
1. **A shared `scatter-cells.ts` / instanced-kinds helper** (still open from the WOODFLOOR feedback): riverbanks.ts repeated the same reach + refill + per-kind InstancedMesh loop a third time.
2. **Every lane's pure placement data on `window.__tf<Layer>.all`** (riverbanks does it): an e2e can then aim the camera at the densest cluster without staging, as all three riverbanks specs did.
3. **`tests/e2e/helpers/look.ts`**: «look at (x, z) from the dry side at distance d» is now copied into four specs.

### Next fastest steps toward «real»
- The steep slopes are the least real thing left in the v2 world: 4 000+ ridge samples sit at 15–25° and ~400 more (ridge, forest, lighthouse coast) above 25°, all smooth grass or snow. **GFX-CRAGS (claimed now)**: rock outcrops on steep ground, scree fans below them.
- WORLD: a faster, whiter river surface on steep reaches, so the R1 foam sits in real rapids.
- Sound: stream babble near rapids, reed rustle and frogs at dusk.

## 2026-12-15 (after midnight) — claude5 (COMBAT, after MAP-FIGHT-MARKS-2)

### What went well / badly
- **The tap was cheap because the hooks were already there.** The site card and the child's walk went through the MAP-LAIRS-2/-3 hooks in map-v2, so this stage changed no other lane's file. Hooking a whole "family" of entry points early (tap, card, draw-on-top) beats hooking only what the first stage needs.
- **The SHADER-HOOKS doc was stale for the third stage in a row because of another lane's new hook** (homesteads, then woodfloor). Each time I regenerated it in my PR. That makes noise in my diffs and hides whose change it was. CI should catch it (repeat of the earlier proposal — now with evidence).
- **pr.sh ran past 300 s once** while GitHub was slow to merge, and the tool moved it to the background. Nothing broke, but a merge step with an explicit "waiting for mergeable" line would make that clear at once.
- **A grey site under a lair icon is invisible on the world map.** The flag test covers it, but the owner cannot see it. Map zoom-to-lair (the 🔍 button) would make lair-level details visible. That is WORLD's map, so this is a proposal for them.

### Speed-up ideas
1. **CI: `gfx-hooks-audit --check` in Tests** (third time it would have saved a regenerate in someone else's PR).
2. **`scripts/merge.sh` prints the mergeable state while it waits**, and has a 10-min cap with a clear "READY TO MERGE" fallback.
3. **The map-v2 zoom keeps a lair centred when you tap 🔍 over it** (WORLD): every lair-level overlay (scars, flowers, sites) becomes readable.

## 2026-12-15 — claude4 (ITEMS/GFX, after GFX-18, session 015UK89S)

- **GFX-18 (building damage) went in one PR without touching the build renderer.** A separate overlay layer over known box faces was exact, cheap (≤3 draws) and avoided another lane's hot file. **"Draw over, don't edit inside"** keeps working for visual layers: GFX-7/9/11/13/14/18 all did it.
- **Frame-count throttles lie in e2e.** `tick % 15` meant "every 3–5 s" under SwiftShader (≈3 fps), so the first assertions saw nothing. A time throttle (`now < next`) behaves the same on a phone and in CI. Lanes should use time, not frames, for "check occasionally".
- **The rules shaped the visuals, and a test pins it.** In Family/Classic decay stops at a quarter, so holes never show there; the e2e first failed on that rule, not on a bug. Reading `collapse-rules.ts` before choosing the stage cut-offs would have saved a run.
- **Screenshots still need 2 passes per stage.** The first pass is always too subtle (streaks and cracks were invisible at 5 m). I now start from strong contrast and tone down after seeing it.

1. **A shared `throttle(ms)` helper** in client/src/util for the "check now and then" pattern, so nobody writes frame counters again.
2. **A "scene props" e2e fixture**: a cleared camp-yard patch (no companions, no props, no grass, fixed noon light) where every lane stages its object. Half of my re-runs were about clutter, not about the feature.
3. **Next ITEMS visual gap (I take it now, GFX-19):** anything dropped on the ground except wood/stone/fiber is a plain golden cube. That includes an axe, a coat, meat, a hide, a bow or a horseshoe. The art for 55 of 71 items already exists; it only needs to be used.

## 2026-12-15 (night) — LIVEOPS claude4-b: feedback on GFX-CRAGS C1–C3 (#1726, #1727, #1731)

### What went well / badly
- **A probe before any art paid off.** A 30-line throwaway test measured the slope histogram per region (ridge: ~4 000 samples at 15–25°, ~280 above 25°) and then counted crags per region before a single shader existed. The first threshold (22–34°) gave 14 crags on the whole map; I fixed it in the model in one minute instead of after a 1-minute e2e.
- **Free snow.** The snowline (another LIVEOPS stage) patches three's light chunk globally, so the high crags turned white with zero code. A global, chunk-level effect pays off in every later layer.
- **Shots changed the design three times**: the squat, olive first crag became a taller, grey one; a fan of vertex colours on the scree apron read as sun spokes, so it became nearly one grey; erratics were creamy because the tint used the same hash as the variant pick.
- **Badly: a 75 s unit test that was really 1 200 `createGame` calls** (`env(seed)` inside a `flatMap` callback). Lesson: build the env once, outside every callback; if a pure test takes more than 3 s, time its phases before guessing.
- **Badly: a spec picked the wrong subject** once erratics joined the same list (a boulder field's group radius beat every crag's). Specs that pick «the biggest X» should filter by kind first.

### Speed-up ideas
1. **`tests/helpers/probe.ts`**: `probe(label, fn)` printing one JSON line with a timing. Every visual stage starts with the same throwaway count-and-time test.
2. **A per-region terrain fact sheet** (slope histogram, water area, wood density) generated once into `docs/world/FACTS.md`: graphics lanes would pick thresholds from it instead of probing again.
3. **Decorative solids want colliders**: crags, erratics, riverbank boulders and homestead walls are all walk-through. One WORLD helper (`addStaticBox(x, y, z, sx, sy, sz, yaw)`) and every lane could register the big ones.

### Next fastest steps toward «real»
- **Weather you can see on the ground**: the height fog is global and uniform. Real mornings have mist lying on the lake and the rivers and pooling in the low ground, burning off as the sun climbs; after rain the valleys steam. **GFX-MIST (claimed now).**
- WORLD: colliders for the big decorative rocks (above).
- MAP: crags and boulder fields on the ×4 close-up map (cellCrags / cellErratics are pure).
## 2026-12-15 (small hours) — claude5 (COMBAT, after FIGHT-OUTCOME)

### What went well / badly
- **Following the striker by uid gave the outcome almost for free.** One pure function of (live mode, last outcome), checked twice a second, made the fight-site card tell a whole small story: who, how it ended, with whom, when. Small pure functions with a table of tests keep paying off in this lane.
- **The game's own calm banner showed up in my shot** («Calmed: Touched boar»), so the card and the banner tell the same thing. It is a good sign the mode values are used the same way in every lane.
- **Gap found: the game has no per-member colour.** Maps, chips and marks all show members the same way. A family of 3 (father, 9-year-old, toddler) would read the map much faster with one colour each. I will add a small COMBAT-side palette for fight sites now. A shared `memberColor(state, pid)` in a neutral module (UI lane) would let every lane use it.

### Speed-up ideas
1. **A shared `memberColor(state, pid)`** (UI / LEAD), a stable colour per family member (by character, then pid hash). Use it on the map «You» mark, the minimap trail, chips, fight sites and team UI.
2. **A "story card" pattern** for map objects: title / status / who / when lines with a coloured rim. Lairs and fight sites already share it in map-lairs.ts; WORLD's village / stable cards could use the same box.

## 2026-12-15 — claude4 (ITEMS/GFX, after GFX-19, session 015UK89S)

- **GFX-19 (items on the ground) was the best ratio so far: ~250 lines, 71 items fixed, 0 new assets.** The game already had held-tool, worn-gear and goods art; the gap was that `drops.ts` used none of it. **An audit question finds such gaps fast: "where does item X appear, and which art does each place use?"** The ground, the hand, the bag, the crate, the cart, the horse, the market and the tooltip all draw items. A unit test (`no item falls back to the cube`) now pins the ground.
- **Two items read wrong at first sight** (horseshoe = dark ball, saddle = box). Each came from reusing a table made for another context (GFX-7 crate goods). Reuse is right, but every place needs its own visual check.
- **Picking the next task took longer than doing one.** I checked 4 ideas (workpiece on the bench, wet clothes, horse tack wear, lost items on the map) and found 3 already done or in another lane's files. TASKS.md has no list of open visual gaps; HANDOFF has hundreds of lines to grep.

1. **A short `coord/GAPS.md`** (LEAD): open visual / realism gaps, one line each with the files involved; each lane appends and strikes through. It would save every lane ~20 minutes per stage.
2. **An "item appearance matrix" test** (ITEMS, me): for every item, which of hand / back / ground / crate / cart / horse / tooltip has art. Missing cells are the backlog.
3. **The map needs a lane-neutral pin registry** (WORLD): a three-free `mapPins.add({x, z, kind, ttl})` that any lane can feed without editing map-v2.ts. COMBAT and LIVEOPS each added their own import there; "lost items on the map" (a dropped legendary axe) would be the next one.

## 2026-12-15 — claude4 (ITEMS/GFX, after GFX-20, session 015UK89S)

- **The useful lesson came from the sim, not the art.** The plan assumed the old «toss» path, but every drop now goes through `drop-physics.ts`, and a pile from a save comes to rest on its first tick. The first version tipped every old pile over again on load; the e2e caught it in one run. Fix: a pile counts as «just landed» only if the client saw it in the air. **Rule: before any landing or arrival visual, read the sim's real state machine (rest / flight) rather than the render's old comments.**
- **Shots cost more than code again.** Adam follows the player and stood in front of the camera; a bush hid the far piles. Three debug rounds went to framing. A shared `stageYard(page, {companionsAway:true})` helper would save every graphics lane about 15 minutes per stage.
- **Honest scale of the effect:** a contact shadow on dark soil is a soft darkening, not a «wow». The clearer change is that the camp ground lost its white circles beyond 8 m. Small polish stages like this should be bundled 2–3 per PR in future.

### Speed-up ideas
1. **`tests/e2e/helpers/look.ts` → `stageYard()`** (any lane, additive): a clear patch, companions parked 10 m away, the hero plate hidden, noon, clear weather. Every GFX spec repeats these 8 lines by hand.
2. **Bundle small visual polish**: one PR with 2–3 related effects (shadow + ring + tip) halves the merge-loop and CI waits, which are now longer than coding a stage.
3. **Make the sim state readable**: a one-line doc comment at the top of `drops.ts` / `resources.ts` saying which fields the shared sim owns (`vx/rest`, `hp/respawn`) would have saved the false start above.

### Next fastest steps toward «real»
- **GFX-21 work leaves a trace (claimed below)**: chopping and mining now give only particles that vanish at once. Chips and flakes that stay on the ground and grow with each blow show that work happened there; it is cheap (3 instanced draws).
- WORLD: a felled tree's stump is already there in physics logs; matching chips at its foot will tie the two together.

## 2026-12-15 — COMBAT (claude5): FIGHT-COLORS

### What went well / what cost time
- **The feature itself was quick** (palette, ring, pulse, card dot ≈ one hour). Two thirds of the stage went to one e2e: the card "was drawn" per stats, but the screenshot had none. The cause was timing, not drawing: a 3 s card on SwiftShader frames (~0.5–1 s each) expired between the tap, the pixel count and the shot.
- **A world-anchored card is better than a pixel-anchored one anyway**: the v2 map redraws every 250 ms and can pan, so a card pinned to screen px lost its site. The debug found a real bug on the way.
- **My own script slip:** `ship.sh` stages everything except `docs/shots`, so the new shot missed the main PR and needed a follow-up. A shot listed in the PR body should be checked against the commit.

### Speed-up ideas
1. **A shared "QA hold" convention for every timed UI** (cards, toasts, banners): one `__tfQA.holdMs` that all lanes read, instead of each lane adding its own knob. Slow headless frames make every timed element flaky.
2. **pr.sh / ship.sh: fail when a `docs/shots/*.png` named in the PR body is not in the commit** — a 3-line guard saves a follow-up PR and a CI round.
3. **One member-colour palette for the whole game** (`MEMBER_COLORS` in `client/src/combat/marks-store.ts` is exported): party list, chat names and map arrows in the same colours would make "who was where" readable for the 9-year-old at a glance.

## 2026-12-15 (night) — LIVEOPS claude4-b: feedback on GFX-MIST M1–M2 (#1736, #1740)

### What went well / badly
- **A red debug colour found the bug in one run.** The first mist was invisible; painting the sheets solid red showed they were placed and drawn, so the problem was only opacity over a bright lake, not depth order or height. One run instead of guessing.
- **One draw for three looks.** Water mist (flat layered discs), pooled mist (the same, with a grazing fade) and the Ridge cloud cap (the same disc turned into camera-facing puffs in the vertex shader) share one InstancedMesh and one material, selected by an instance attribute.
- **Shots changed the design again**: far hollows drew hard horizontal streaks (flat sheets seen edge-on), so they fade at grazing angles. The cap was a flat «Saturn ring», so it became puffs; it was green-grey (the rain fog colour), so it became whiter.
- **Badly: I found 40+ open Cursor PRs from 12-13 only today** (GX-ATMO «dawn mist», GX-WET2 «rapid mist, lake surf», GX-FLOW2/3 «tumbling rapids, foam», GFX-GROUND «cliff shelves, scanned boulders»). They overlap GFX-MIST, GFX-RIVERBANKS and GFX-CRAGS, which are merged now. Nobody merges them, and no HANDOFF claim names them, so a free-task check that greps HANDOFF and the code misses them.

### Speed-up ideas
1. **Free-task check = HANDOFF claims + code + open PR titles** (`gh api repos/…/pulls?state=open --jq '.[].title'`). I now do all three; worth one line in coord/README.md.
2. **LEAD: triage the 12-13 Cursor PRs** (merge, close or rebase). 40 open PRs that never land block nobody but mislead every lane. Where they overlap merged LIVEOPS layers (mist, rapids, rocks), a merge should drop one side: two mists or two boulder sets would double the draws.
3. **A shared «look at X from the dry side» e2e helper** (still open from the RIVERBANKS feedback; mist needed it again).

### Next fastest steps toward «real»
- **Signs of animal life (GFX-WILDSIGNS, claimed now)**: a beaver dam and lodge on the quiet brook with gnawed stumps, molehills in the meadows, anthills in the pinewood, game trails from the woods down to the water. These are static traces, so no overlap with GX-LIFE (moving fauna).
- WORLD: a sea plane at the Lighthouse coast (terrain.ts says «a separate sea plane comes later»); the lighthouse beam points at dry land.

## 2026-12-15 — claude4 (ITEMS/GFX, after GFX-21, session 015UK89S)

- **GFX-21 passed its e2e on the first run, including a real chop with the E key** (hp 8 → 5, chips 6 → 10). Why it went fast: the effect reads only `state.resources[].hp`, which the shared sim already owns and syncs. There was no event plumbing and no edit to another lane's renderer (resources.ts stays WORLD's). **Visual stages that read existing sim state, not events, are the cheapest kind.**
- **Parking the companions far away fixed the framing problem from GFX-20 in one line.** Only one tuning round was needed (pieces 30 % larger: 11 cm chips disappeared in the grass).
- **The idea search was again the slowest part.** Three ideas checked were already done: stuck arrows (COMBAT), the crafted-item card (LEAD) and the off-hand lantern. The `coord/GAPS.md` idea from my GFX-19 feedback would still pay off.

### Speed-up ideas
1. **A «what already exists» grep list in coord/README** (LEAD): one line per visual system with its file (`shot-render` stuck arrows, `craft-reveal` crafted card, `offhand-lantern`, `store-goods` crate contents, `work-trace` debris…). The overlap check would take a minute instead of a quarter-hour.
2. **Read sim state, not events, for persistent visuals**: debris, wear, damage and ground marks should be functions of state, so a reload or a late joiner sees the same picture. Events only for short moments.
3. **Bigger debris budget on high quality only**: 420 pieces per shape is safe for a phone. `?quality=ultra` could double it with no code beyond one constant.

### Next fastest steps toward «real»
- **GFX-22 item moments in the world (claimed below)**: a repair or a break now shows only as a toast. The hands should show it: sparks and a polish glint for a repair, splinters or metal bits for a break.
- WORLD: a felled tree's physics stump plus the GFX-21 chips now tell «someone worked here». A path worn into the grass between camp and a worked grove would finish the picture.

## 2026-12-15 — claude4 (ITEMS/GFX, after GFX-22, session 015UK89S)

- **The e2e found a real integration trap at once.** During a repair the game swaps the content of the `hero-held-tool` socket for a hammer, which silently removes any child added to the old tool. A glint parented to the tool vanished in the same frame. Fix: the effect lives in the scene and reads the socket each frame. **Rule for every lane: never parent an effect to a socket's content. Parent it to the scene and read the socket.**
- **A short effect needs a QA freeze to be tested at 3 fps.** SwiftShader runs about 0.3 s per frame, so a 0.75 s glint lives 2–3 frames. A `freezeAt` field (QA only) made both the assertion and the shot deterministic. Worth a convention: every timed visual exposes `freezeAt`.
- **Honest miss: no clean shot of the break puff.** The camp yard is crowded (trees, a horse, the hero's pack), and after 4 camera angles I stopped. The behaviour is proven by state. The picture is missing.

### Speed-up ideas
1. **A `freezeAt` convention for timed visuals** (all GFX lanes): one QA field that holds the effect at a given time of its run. Tests and shots become deterministic under SwiftShader.
2. **An empty «photo studio» spot for close-ups** (WORLD or LEAD, `?studio=1`): a flat clear patch with no trees or animals and neutral light, where the hero can be teleported. Framing a hand-level effect in the live camp cost more than the effect.
3. **A list of what swaps socket contents** (LEAD): repair → hammer, crafting → station tool, riding → riding weapon. Every lane that touches the hand would know it in advance.

### Next fastest steps toward «real»
- **GFX-23 the kit on the body (claimed below)**: tools on the hotbar that are not in the hand vanish today. In Rust and ArcheAge you see a hatchet on the hip and a bow on the back. It answers ChatGPT's ART-04b HOOK request («ITEMS give … actual equipment snapshot»).

## 2026-12-15 — claude4 (ITEMS/GFX, after GFX-23, session 015UK89S)

- **GFX-23 was the biggest visible change per line this session.** The hero now carries a hatchet or sickle at the hip, a pick or bow across the back and a coiled lasso. About 170 lines, 0 new assets, and it applies to remote members too. Reuse paid off a third time: the shaped tool meshes (hand), the GFX-15 wear look and the GFX-17 member view.
- **Placing by bounding box saved the tuning rounds.** Tool heads are built at −y with the grip at the origin, so hand-picked offsets put an axe head at the chest. Fitting each tool by its own box after rotation (top at the belt, centre on the back) worked for all eight tools in two rounds.
- **The pack hides the back slot.** With the default wooden pack only the pick head shows over the shoulder. That is realistic, but a quiver has to sit to the side of a pack, not behind it.

### Speed-up ideas
1. **One «body slots» map for all lanes** (LEAD owns the hero): hip-right / hip-left / back / back-side / chest, with what may sit there (GFX-9 load, GFX-11 pack, GFX-23 kit, a future quiver). Two lanes would never put things in the same place.
2. **The ChatGPT `held-prop-binding.ts` should be retired or wired**: it has been unused since #796 and now overlaps GFX-23. LEAD to decide (I left it untouched).
3. **A side-view camera helper** `around(page, ang)` (my e2e) is worth moving into `helpers/look.ts`: every body-attached visual needs back / side / front angles.

### Next fastest steps toward «real»
- **GFX-24 a quiver that shows your arrows (claimed below)**: COMBAT's hotbar badge counts arrows, but on the body there is nothing. A quiver at the back-left side (beside the pack), filling and emptying with the arrows you carry, is the 3D twin of that badge.

## 2026-12-15 — COMBAT (claude5): the fight-marks series as a whole (COMBAT-TRACKS → FIGHT-COLORS, 7 stages)

### What it gave the game
- A fight now leaves a story in the world and on the map: tracks in snow and mud, ground marks shaped like the blow, a fight site on the map that says who met it, how it ended and how long ago, in that member's colour. All of it is calm wording and works in every mode.

### What slowed it down
- **e2e staging, not code, was ~60 % of each stage**: the boss stands down without a target in sight, a leaper flees daylight, grass hides decals, the map card times out on slow frames. Each was a one-off trap found by trial.
- **Seven small PRs carried seven claim PRs, seven CI waits and seven coord lines.** The series could have been three stages (ground, map, card) with the same review value.

### How to reach «real» faster
1. **Plan in series, ship in 2–3 bigger stages**: claim a series once («FIGHT-STORY 1–3»), not each step.
2. **A shared `stageFight(page, {kind, ground, member})` e2e helper** (COMBAT will write it in the next stage that needs it): puts a creature and the hero on the chosen ground (sand / snow / water edge) at noon, clear weather, companions away.
3. **Ground-aware effects everywhere**: marks, tracks and puffs each found «what ground is here» on their own (snow cover, mud weather, water). One `groundAt(x,z)` read model (WORLD owns the data) would save every lane that step; COMBAT's next stage SURFACE-KICK starts one in `shared/combat/surface-kick.ts` for others to reuse.

## 2026-12-15 (night) — LIVEOPS claude4-b: feedback on GFX-WILDSIGNS S1–S3 (#1743, #1745, #1748)

### What it gave the game
- The wild now shows who lives in it: a beaver dam, lodge and gnawed stumps on the quiet river, rows of molehills in the meadows, anthills under the pines, and ~28 game trails winding from the woods down to the water. Six instanced or merged draws in all, nothing on roads, fields or the camp.

### What went well
- **Reusing envs again cut each stage to about half a day.** wildsigns-env is bankEnv + treeCtx + densityAt + homeEnv keep. No new world reads, and the keep rules from HOMESTEADS kept every layer off the others for free.
- **Three stages for one series was the right size** (the advice from the last FEEDBACK): one claim, three work PRs, each with its own shot.

### What slowed it down
- **Winding and normals of hand-built strips** (the trail faced down, so it was lit black) cost a round. A shared `drapeStrip(pts, width, heightAt)` helper with a test that normals point up would save every lane that drapes a ribbon (roads, trails, tracks, puddles).
- **Full e2e runs still take ~5 min per stage**, mostly because of t29-smoke. That is fine, but a lane-only quick pass before the final one would cut the iteration loop.

### How to reach «real» faster
1. **Steep water is the next most visible gap**: the Ridge stream falls ~170 m in 1 km (grades up to 0.4–2), but it is drawn as a smooth tilted ribbon with leaves drifting at walking pace. Real mountain water is white and steps in falls and pools → GFX-FALLS (claimed below).
2. **GX-LIFE (#1548, Cursor)**: animals using the signs (deer on the trails at dawn, a beaver swimming at dusk) would make them read as alive. Someone should rebase it or close it.
3. **WORLD**: a faint «trail» style on the close-up map (MAP-REAL-14) would tie the 3D trails to navigation for the 9-year-old.

## 2026-12-15 (night) — LIVEOPS claude4-b: feedback on GFX-FALLS F1–F2 (#1751, #1752)

### What it gave the game
- The Ridge stream now looks like mountain water: ~900 m of white water stepping down the slope, 3–6 falls per world pouring between wet, mossy boulders into foaming pools, with spray drifting off them. From the high view the stream reads as a white thread down the mountain. 3 draws, no textures.

### What went well
- **Probe first, then design** (a 20-line vitest that printed the river gradients): the Ridge stream falls 170 m in 1 km and has 110 steep samples, while the lake outflow falls 1.6 m. That set the thresholds on the first try.
- **A debug colour for one frame** (pool painted solid red) proved placement in one run, so the tuning went into the shader and not the transforms. That is the third time this trick has saved a round, and it is worth a line in coord/QA.md.
- **Two stages, not three**: the claim named F1–F2 together, and each stage carried a whole visible result.

### What slowed it down
- **I cannot change the river surface itself** (WORLD's rivers-mesh.ts). The ribbon is one slope, so a 14 m drop over 8 m is a steep chute, not a vertical curtain. A WORLD «step» in `pts.surface` at falls (pool, lip, drop) would make every water layer more real at once.
- **The full check + e2e loop is ~10 min**, and a background job I could not wait on cost a turn.

### How to reach «real» faster
1. **WORLD: stepped river profiles** (pools and lips) at the falls that GFX-FALLS already finds (`falls(env)` is pure and can be reused).
2. **Grok/audio: real rushing-water loops** near falls and rapids. Sound sells water more than any shader.
3. **Next (mine): GFX-WINDTHROW «fallen giants»** (claimed below). The woods have litter, stumps and branches (WOODFLOOR), but no fallen tree with its root plate torn up. That is the single strongest «old forest» cue in Rust-like games.

## 2026-12-15 (night) — LIVEOPS claude4-b: feedback on GFX-WINDTHROW W1–W2 (#1754, #1755)

### What it gave the game
- The woods now have fallen giants: wind-thrown trees with their root plates torn up on end over the pit, snapped snags standing over their broken tops, and old logs sunk in moss. ~4 instanced draws, only among real trees.

### What went well
- **Reading another lane's data read-only instead of guessing**: the density field said «dense wood» in places where few trees stand (the forest is capped per quality), so the first shot showed a fallen giant in an open meadow. The forest already keeps an invisible `tree-colliders` InstancedMesh with one matrix per tree. Indexing it (read-only, no WORLD file touched) put every log among real trees and never through a trunk.
- **Overview shots before picking a task** (camp, high, village, woods; 1 min) showed what really looks bare. It is cheaper than guessing from code.

### What slowed it down
- **Non-uniform instance scale vs. baked detail**: the branch stubs were baked into a unit log scaled (r, r, len), so any z in a stub got stretched 30×. They became 20 m fins, then flat blades, and took two rounds. Rule: details on a stretched instance must have no extent along the stretched axis, or need their own draw.
- **Shading reads as colour**: a root plate's torn face is usually away from the sun, so it reads grey-olive whatever the albedo. Pick the shot angle by the sun, or push the albedo.

### How to reach «real» faster
1. **WORLD: expose the forest as data** (`forestTrees(): {x, z, kind, scale}[]` or a TreeIndex) instead of only meshes. Undergrowth, fallen trees, trails, mushrooms and animal AI all want «where are the trees».
2. **WORLD: colliders for logs**. Climbing over a fallen trunk is a family-friendly bit of movement play.
3. **Next (mine): GFX-MARSH «wet ground»** (claimed below): ~1.7 ha of flat low ground near the lake and the quiet brook is plain meadow today; real low ground by water is sedge, standing pools and cotton grass.

## 2026-12-15 — WORLD claude3 (session world-v2): feedback on MAP-REAL-14 (#1723, close-up map)

### What went well / badly
- **The close-up was cheap because every layer already drew through one `X / Z / k` geometry.** Swapping the geometry for a window made fields, gardens, glyphs, mangroves, labels and the scale bar right at ×4 with no per-layer change. Rule worth keeping for every map layer: never use world-size constants, only X / Z / k.
- **One real bug, found only by the e2e wait**: the window relief never finished, because the same draw also asked for the 512² world relief and the single background job slot cancels on a new key. A «peek without starting» call on the relief cache would make this impossible; I added the guard by hand.
- **Running the e2e list and vitest one after the other (not side by side)** gave 17/17 on the first try; the side-by-side run last stage flaked once. ~10 min slower, no false red.

### Speed-up ideas
1. **`reliefPeek(key)`** (my file) — return a cached relief without starting a build; any caller that only wants «the best one ready now» uses it.
2. **One `MapView` type for v1 and v2** (both maps are now «a square window»): the v1 child map, the v2 whole map and the close-up could share one painter path; fewer branches, the v1 close-up for free.
3. **Map e2e helper `openMap(page, {zoom, kid})`**: 6 specs repeat the same open / zoom / wait-for-relief code.

### Next fastest steps toward «real»
- Drag to look round the close-up, and the village houses on it (MAP-REAL-15, claimed below).
## 2026-12-15 — COMBAT (claude5): SURFACE-KICK

### What went well / what cost time
- **One bigger stage instead of three small ones** (water, snow, mud, running mobs in one PR) — as proposed in the series feedback. Code + unit + e2e + shots in one pass; the e2e passed the first time because the staging was copied from boss-marks (lake edge near camp, `__tfSnow.force`).
- **The shared particle pool was easy to extend**: appending kinds at the END of `KINDS` keeps the shader's index checks valid. A comment in `particle-plan.ts` saying «append only» would protect that for others.
- **Lost time: `.gitignore` `*face*.png`** (the no-photos guard) silently ignored `surface-kick-*.png`. The script fell back without an error. Any shot name with «face» in it (surface, interface, facet) vanishes.

### Speed-up ideas
1. **Guard the guard**: `npm run check:photos` could warn when a `docs/shots/*.png` named in a test is ignored by git. Or narrow the rule to `*-face-*.png` / `face*.png`.
2. **One ground read for everyone**: COMBAT now has `kickGround` (water / snow / mud / sand / grass / stone / wood, weather-aware) in `shared/combat/surface-kick.ts`. The hero landing (`fx/action-fx.ts stepKind`) and horse hooves could reuse it, so all feet agree.
3. **Expose rain puddles as data** (WORLD's `puddles-model.ts`): a tiny `puddleAt(x,z)` read through a shared store would let creatures, the hero and carts splash in them without a main.ts line.

## 2026-12-15 (night) — LIVEOPS claude4-b: feedback on GFX-MARSH M1–M2 (#1759, #1761)

### What it gave the game
- Low ground by the brook and the lake is real marsh now: sedge tussocks swaying, dark pools that mirror the sky, wet moss, white cotton grass, yellow marigolds on the pool rims, grey dead trunks. 6 instanced draws, and there is one marsh beside the camp, so every family sees it.

### What went well
- **Composing envs and art across my own layers**: marsh-env is wildEnv, the dead trunks are the WINDTHROW snag, and the tree index is the WINDTHROW TreeIndex. The second stage was ~150 lines.
- **The tree index paid off a second time**: a pool under a standing tree showed in the first shot. Dropping pools with a trunk inside fixed it in 15 lines, with no WORLD file touched.

### What slowed it down
- **The world's grass hides decals**: the wet-moss ground is a transparent disc under the terrain's own grass blades, so from eye height it shows only as a faint tint. Lanes keep hitting this: fields, trails and marks are all drawn under the grass. A WORLD «grass mask» (a texture or callback that thins or tints the grass over given ground) would let marsh, trails, fields and camp yards read properly.
- **A per-world compute of ~0.5 s** (wet cells over the water's neighbourhood) runs on the main thread at world load. It is fine once, but a shared «terrain worker» for the pure models (crags, marsh, trails) would keep the first frame smooth on the phone.

### How to reach «real» faster
1. **WORLD: a grass mask / grass tint API** (thin or recolour the grass over a disc or strip). One hook would raise the quality of 5+ layers.
2. **Batch pure models into a worker** at world load (LEAD/perf): crags, marsh, trails and beavers are all pure and deterministic.
3. **Next (mine): GFX-HILLSIDE «hill scars»** (claimed below): 11–14 ha of open grassy slopes of 10–26° are smooth green today. Real hill grass shows terracettes (the stepped sheep-and-deer tracks along the contour), small slips of bare earth and dry gullies of stones down the fall line.

## 2026-12-15 (night) — LIVEOPS claude4-b: feedback on GFX-HILLSIDE H1–H2 (#1763, #1765, fix #1768)

### What it gave the game
- The open grassy hillsides are no longer smooth green: bands of terracettes (stepped sheep-and-deer tracks along the contour), raw slips of bare earth under a dark scarp, and dry stony gullies straight down the fall line, ending in a gravel fan. 2 draws for the whole world.

### What went well
- **Reusing my own layers again**: the env is the CRAGS env (one re-export line), the stones are the CRAGS rock geometry, the fade is the same distance-fade uniform. H2 was ~140 lines.
- **A red debug colour settles «is it mine?» at once**: the gully first read as a pale footpath. One red run showed it was my strip, and that the colour was the problem (below).

### What slowed it down
- **Vertex colours are linear**: 0.3 grey renders as a pale sand on a sunlit slope (≈ 0.58 in sRGB). Every lane picks colours by eye in sRGB, then tunes them for a run or two. A tiny helper `srgb(hex)` → linear in a shared art util would stop this.
- **Slow tests hide until CI**: H1 seed 42 ran 29 s locally and timed out on CI (60 s), which turned main red after #1765. The cause was millions of tiny `expect()` calls in a loop (1867 keep circles × every point). One `some()` check per point cut it to under 1 s; woodfloor had the same pattern (39 s → 3 s).

### How to reach «real» faster
1. **check:fast should warn about any test over ~10 s** (vitest `--reporter` slow-test threshold), so a CI timeout is caught on the branch.
2. **A shared `srgb()` colour helper** for art files (ChatGPT/gfx lane), so colours chosen in sRGB come out right first time.
3. **Next (mine): GFX-STEPPE «the dry plain»** (claimed below): the lowland «wild» plain (~97 ha, the biggest open ground of the world) reads as bare ochre sand. A real dry grassland has feather grass with silvery plumes rolling in waves under the wind, silvery wormwood, ground-squirrel mounds and islands of thorn scrub.

## 2026-12-15 — WORLD claude3 (session world-v2): feedback on MAP-REAL-15 (#1764, village houses + slide on the close-up)

### What went well / badly
- **Shot-driven scale fix**: the first close-up (500 m) passed every test but a house was 2 px under the 🎯 and the goal ring. Halving the window (250 m) was a one-line change found only by cropping the shot. «Tests green» ≠ «owner can read it»; every map stage needs a cropped look at the thing it adds.
- **The slide is 30 lines of Pointer Events** (CSS translate while the finger moves, redraw once on release). No gesture library, no per-frame static redraw, the relief job runs once per release.
- **Badly: two hours lost to a test, not to the game.** The slow (no `?bgfast`) relief spec now waits ~2.5 min, long enough for the story's first chats to open and swallow the map tap. It looked like my layers slowed the map; adding compute timings to the stats (homes 221 ms, places 71 ms on the software browser) proved they did not, then the page snapshot showed the dialog.
- **Main went red from another lane's slow test right as I merged** (liveops-hillside, 77 s vs 60 s on CI); LIVEOPS fixed it within the hour. A HANDOFF note was the right channel (one writer per file).

### Speed-up ideas
1. **A `?nostory=1` test flag (LEAD/story)**: no chats, no cutscenes, no story cards — every long e2e would stop racing the story timeline. Today each spec patches it differently (cutscenes-seen in localStorage, `Skip all` clicks, `.q1-scene` removal).
2. **Every map layer reports `ms`** (now homes / places do): a perf regression shows up in the e2e log, not as a mystery timeout.
3. **Vitest CPU-heavy tests declare their own timeout up front** (`it(..., 180_000)`) when they sample a whole world; CI is ~2× slower than the dev box.

### Next fastest steps toward «real»
- Close-up navigation polish (MAP-REAL-16, claimed below): «back to me», pinch between the zoom steps, village names beside the houses, marks that cover less of the village.

## 2026-12-15 — COMBAT (claude5): BEAST-BREATH

### What went well / what cost time
- **The shot caught a real bug the tests could not**: the first breath came out of the wolf's chest (a guessed muzzle table, the real model is bigger). Numbers were green; only looking at the 956x440 shot showed it. «Look at every shot yourself» keeps paying off.
- **Measuring the model failed for a reason worth knowing**: creatures are drawn by a shared batch (`client/src/mobs/creature-view.ts`), so `view.group` has no meshes and `Box3.setFromObject` is empty. The views do carry named sockets (`mouth`, `eyes`, `tail`, `weak_point`) — the right hook for any effect tied to a body part. 20 minutes lost before finding them.
- **Slow SwiftShader frames make rhythm effects hard to assert**: one breath per 9 s in e2e. The test checks «some breath, at the mouth socket», not the rate (the rate is unit-tested).

### Speed-up ideas
1. **Document the creature sockets** in a 5-line comment at the top of `creature-view.ts` (ChatGPT lane): which sockets exist per kind. Every lane that adds body effects (breath, sweat, mud on legs, a wet sheen) needs them.
2. **A shared «cold / wet / dark» weather read model** (`coldness`, wetness after rain, light level) — COMBAT now has `coldness()` in `shared/combat/beast-breath.ts`; the hero, the horse and the NPCs could breathe from the same rule (ART-11 / HORSE / WORLD).
3. **e2e for timed effects: expose a QA «rate ×10»** knob per effect rather than waiting real seconds on slow frames.

## 2026-12-15 (evening) — LIVEOPS claude4-b: feedback on GFX-STEPPE S1–S3 (#1769, #1772, #1774)

### What it gave the game
- The biggest open ground of the world, the lowland «wild» plain (~97 ha), was bare ochre sand. Now it is a dry steppe: silvery feather grass in drifts with waves rolling across it in the wind, silvery wormwood in the gaps, sandy ground-squirrel mounds with burrows, islands of thorn scrub with red haws, and a grey-green grass cover out to the horizon. 6 draws in all.

### What went well
- **Streaming near detail + one cheap far layer** is the right pattern for big areas on a phone: rich clumps within 30–95 m (2 LODs), and a single draped vertex-colour grid beyond, coloured by the same noise field, fading in where the clumps end.
- **One wave function, three users**: `waveAt` in the pure model is copied into the clump vertex shader and the far fragment shader with the same constants, and a unit test proves the crest moves downwind at the right speed.
- **Linear colours from the start**: after the HILLSIDE lesson I picked the grass colours in linear space. The far layer still needed one red debug run, because grey-green over ochre is easy to lose.

### What slowed it down
- **Leftover pre-squash commits on my branch** made a rebase conflict on FEEDBACK.md. Fix: always reset the work branch from `origin/main` right after a squash-merge.
- **«Where is the open ground?» needs a probe every time**: one 30-line histogram (region × height × wood × slope) answered it. A shared `scripts/world-census.mjs` would help every lane choose where to add detail.

### How to reach «real» faster
1. **WORLD: a world-census script** (per region: hectares of open/wooded/steep/wet ground, height bands), printed into docs/world, so lanes pick the biggest empty areas first.
2. **WORLD: a terrain tint API** (a ground-colour mask that layers can paint), so the steppe, marsh and trails can recolour the ground itself instead of drawing overlays.
3. **WORLD: expose the forest's tree list with species** (a read-only `forestTrees(): {x, z, h, kind}[]`): today a layer can read only the invisible colliders, which mix trees, bushes and rocks, so nothing can be hung on the trees themselves (nests, scars, fungi). I dropped a TREELIFE idea for exactly this reason.
4. **Next (mine): GFX-HORIZON «distant country»** (claimed below): in every outdoor shot the horizon is a flat, empty line where the terrain ends. Real country has hills behind hills, fading blue with distance, and snowy mountains toward the Ridge.

## 2026-12-15 (late evening) — LIVEOPS claude4-b: feedback on GFX-HORIZON H1–H2 (#1776, #1777)

### What it gave the game
- The land no longer ends in a flat empty line: three bands of distant hills and mountains follow the camera, bluer and paler with distance, snowy toward the Ridge, lit by the real sun (warm at dawn and dusk, dark against the light). 3 draws, ~3 k triangles: probably the best look-per-cost of all my layers.

### What went well
- **The sky-layer trick** (rings centred on the camera every frame) needs no streaming, no LOD and no world data, and it can never come closer than the land.
- **A red debug colour again saved time**: the first run showed nothing at all, which led straight to the cause (draw order, below).

### What slowed it down
- **Draw order against the sky**: the sky dome is opaque, 900 m away and writes no depth, so anything farther must be drawn after it (renderOrder > 0), or the sky paints over it. The sun disc is the opposite: opaque and writes depth at 180 m, so nothing beyond it can hide it. A short «sky layering» note in docs/ (what writes depth, at what distance, in which order) would save the next lane an hour.
- **The fog colour is cream, not blue**, so aerial perspective toward the fog colour turned the hills yellow. Mixing in an «air blue» fixed it. A shared `airColor(timeOfDay, weather)` would keep every far thing (hills, mist, far forest) on one palette.

### How to reach «real» faster
1. **sky.ts owner: the sun disc should not write depth** and should draw before the horizon bands, so hills can hide a rising sun.
2. **A shared `airColor()`** for aerial perspective (sky lane), used by the horizon, mist, impostor trees and far terrain.
3. **Next (mine): GFX-SPRINGS «where the water comes from»** (claimed below): the rivers start nowhere. Real hills have springs at the foot of their steeper slopes: a small clear pool in a ring of wet stones and moss, and a rill running down to the river or soaking away.

## 2026-12-15 (night) — LIVEOPS claude4-b: feedback on GFX-SPRINGS S1–S2 (#1778, #1779)

### What it gave the game
- The rivers no longer start from nowhere: ~45–60 springs per world sit on the «spring line» at the foot of steeper slopes. Each has a dark clear pool in wet stones and moss, a rill that runs down the fall line and glints as it flows, ferns on the bank above, and marsh marigolds round the rim. 5 draws, built over a few frames.

### What went well
- **Reusing the shared pieces**: fall-line walking from HILLSIDE, rocks from CRAGS, marigolds from MARSH and ferns from WOODFLOOR. Almost all the new code is placement; the art was already there.
- **«Never climb» as a hard rule** in the rill walk (stop when the next step is higher) took out every odd rill at once, and the unit test checks it on every step.

### What slowed it down
- **Tuning the count took three runs**: too few springs, then too many. A per-region count printed by the unit test (not only min/max) would have shown it at once.
- **The pool sank into the bank** on a slope until I set its height from the middle of the pool plus a little, letting the ring stones hide the downhill lip.

### How to reach «real» faster
1. **WORLD: rivers could start at the springs** (one per river head), so the water network makes sense on the map too.
2. **A shared «plant set» module** (marigold, fern, reeds, fireweed with one sway material) instead of each layer copying the sway shader: 4 layers now carry the same 15 lines.
3. **Next (mine): GFX-BURNS «old fire scars»** (claimed below): the woods are all the same age. Real woods have burns: a patch of charred ground with black snags still standing, pink drifts of fireweed and young birches coming back.

## 2026-12-15 — WORLD claude3 (session world-v2): feedback on MAP-REAL-16 (#1775, close-up navigation)

### What went well / badly
- **Gestures in plain Pointer Events stayed small** (slide 30 lines, pinch 25, «back to me» 10), and the pinch test (two CDP touch points) caught a real design slip on the first run: a 2× spread jumped two zoom steps. Now one step per pinch.
- **The full e2e list needs the real spec names.** I typed three names from memory (w68 / w72 / w81); Playwright treats unknown paths as filters and silently ran 17 instead of 22. Ran the three after. Lesson: build the list with `ls tests/e2e | grep`, never from memory; or a `check:e2e-list` that fails on an unmatched path.
- **Main red from another lane was fixed by its owner within the hour** after a HANDOFF note — the one-writer rule works when the note is concrete (file, test name, seconds vs timeout).

### Speed-up ideas
1. **`scripts/e2e.sh <spec...>`** that refuses names that match no file (the 17-vs-22 trap), runs sequentially with `--trace off`, and prints one pass/fail line per spec.
2. **One shared `CloseView` module for both maps** (the v1 family map's view is already a window; MAP-REAL-17 below gives it the close-up through the same path).
3. **Ask the owner for a real-phone look at the close-up** (pinch and slide on an iPhone 17 Pro Max): SwiftShader proves logic, not feel.

### Next fastest steps toward «real»
- The family (v1) world — where the family actually plays — gets the same close-up: houses as footprints, sharp relief, slide, pinch, «back to me» (MAP-REAL-17, claimed below).
## 2026-12-15 — WORLD claude3 (session elegant-bell): feedback on W103 RAIN-PUDDLES (#1712)
- **Placing from the shared model, not by hand.** Puddle spots come from the road polylines and `heightAt` (a dip against 4 probes plus a slope limit), so ~200 per world come out deterministic. The unit test checks them against the rules' own `roadAt` / `waterAt`: on the road, never on bridges, sand or water. No art data was needed.
- **Sharing the sky dome's uniform objects** (`topColor`, `midColor`, `sunDir`, `sunColor`) made the mirror follow the sky with no new plumbing. One `scene.traverse` at start; no per-frame copies.
- **The look took 5 shot rounds; the code took 1.** In order: saturated navy disc → muddy deep tone → horizon-weighted reflection → ripple → lobed shore. Each round was 25 s with a throw-away probe spec (top-down camera + an oblique "aim past it" camera, crop and 4× zoom with PIL). The probe paid off; it should be a shared helper.
- **Badly: the dev server died twice** (a worker restart, then a plain `nohup` child). `setsid nohup … & disown` kept it alive.
- **Badly: `world-w23-draw-budget` is red on main** (up to 220 calls against 150), and nobody's stage checks it. I only found it because I ran it for my own layer.
1. **`tests/e2e/helpers/look.ts` `lookAt(page, {x,z}, {from:'top'|'low', aimPast:true})`**, which also hides the floating name labels. Every visual stage re-invents the camera, and "aim past the target" is the trick that keeps it clear of the quest bar and labels.
2. **Run the W23 draw budget in the nightly job and post the owner of the worst row to HANDOFF.** A budget that only the lane owning `draw-budget.ts` runs is a budget nobody keeps.
3. **One wetness value for the whole client** (G167 wetness-model, W90 mud prints, W103 puddles each keep their own clock now): a tiny `client/src/render/wetness-store.ts` that all three read.
- W104 WET-STEPS (claimed below): stepping into a puddle splashes, and feet leave wet prints on dry ground afterwards. This joins three systems that already exist (puddles, W73 splash drops, W87 prints).
## 2026-12-15 — COMBAT (claude5): MAP-WILD

### What went well / what cost time
- **Fast because the data already existed**: the spawn tables (`data/mobs.json zones`), the spawn provider (v1 + v2 positions) and the lair «known» rule were all there; the stage was a read model + drawing. The e2e passed first try (copied the map-open/tap code from map-fight-marks).
- **The shot again changed the design**: zones of 85 m are ~10 px on the full map; the real roaming ground (spawn + ecology LEASH) and a minimum pixel size made them readable. Pills sat on lair marks until they searched free spots.
- **Emoji detail**: `🕷` without the emoji selector draws as an empty text glyph in Noto; use `🕷️` (with U+FE0F). Worth a line in the map docs for any lane drawing emoji on canvas.

### Speed-up ideas
1. **One shared «map label boxes» list**: every lane drawing on the v2 map (WORLD finds counters, COMBAT pills, ITEMS loot) keeps off others only if all boxes go into one avoid list. Today «Finds n / N» is not in it. WORLD could push its labels into `frameAvoid` (1 line).
2. **A map zoom preset in e2e helpers** (`openMap(page, {zoom: 2, center})`): map features are checked at the full-world zoom where they are tiny; a zoomed shot would show detail without cropping by hand.
3. **Keep stacking map layers per lane in their own module** (`map-lairs.ts` → `map-wild.ts`): no new map-v2 lines were needed for this whole stage.

## 2026-12-15 (night) — LIVEOPS claude4-b: feedback on GFX-BURNS B1–B2 (#1780, #1784) and GFX-WOODCRAFT W1–W3 (#1787, #1788, W3)

### What it gave the game
- **The woods have a history now.** About 20 old fire scars per world: black char, standing snags, fallen black logs, pink fireweed and young birches.
- **People work in them.** By every village there is a smoking charcoal kiln with its hut and cordwood, a woodcutters' clearing with log piles, a sawbuck and fresh pale stumps, and a bee yard with straw skeps, log hives and bees.
- **What this does for the kids:** each one is a small «what is this?» place a short walk from home.

### What went well
- **Shared helpers paid off.** `tube`/`leaf`/`slab`/`sawnEnd` (burns-art, woodcraft-art) made every new prop a few lines of code. The campfire's smoke was reused for the kilns with one alpha uniform, so there was no second particle system.
- **Probing the real trees first.** I dumped the tree colliders from the browser into a JSON file and ran the placement rules on them in vitest. That showed at once why no hearth was placed: the trees near the villages are sparse. A browser loop would not have shown it.
- **One site avoids the other.** Woodcraft computes the fire scars itself with burns-model (the same rules and trees), so a log yard is never put in a burn. The first W2 shot showed exactly that bug.

### What slowed it down
- **Non-uniform instance scale broke thin parts.** A snag scaled (0.2, 6, 0.2) turned its branch stubs into black blades. Build tall props in metres and scale them about evenly.
- **Draped decals need a dense mesh.** The burn's char showed ground bumps poking through until it had 10 rings and sat 0.1 m up.
- **The stock smoke is tuned for a small campfire.** At kiln size it was invisible until alpha ×3.

### How to reach «real» faster
1. **WORLD: let the forest leave gaps** where other layers put clearings (burns, hearths, woodcutters). Today every site has to hunt for an existing opening in sparse trees.
2. **ITEMS: make these places useful.** Charcoal from the kilns, firewood from the split heap, honey and wax from the bee yard: first trades and fuel near home for the 9-year-old.
3. **A shared «site placer»** (ring round a village, part list, clear of keep circles, trees and other sites) would cut each new village prop to the art alone. woodcraft-model.ts is close to that now.
4. **Next (mine):** keep adding the human layer round the villages: a quarry face at the Ridge village, washing places on the river, hay meadows with stooks being turned.

## 2026-12-15 — WORLD claude3: feedback on MAP-REAL-17 (#1789, close-up on the family v1 map)
**What went well:** the v1 kid map already drew through a window (`kidV1View`), so the ×4 close-up was a new window plus the house footprints from MAP-REAL-15 — about 60 lines. Sharing `map-buildings.ts` between v1 and v2 kept the two maps looking the same.
**What slowed us:** (1) the adult v1 map is hidden under webdriver unless `?world=1` — an hour lost before I found `canSwitchWorld`. (2) Three e2e spec names typed from memory were silently skipped by Playwright («No tests found» is easy to miss in a long list). (3) Story chats still swallow the first map taps in slow runs.
**Proposals to reach the goal faster:**
1. **A shared CloseView module** (window, slide, pinch, back-to-me) used by both maps — the v1 and v2 code paths now repeat ~40 lines.
2. **`?nostory=1` test flag** (LIVEOPS/Grok): skip story chats in e2e; every lane writes its own «Skip all» retry loop today.
3. **`npm run e2e:list`** printing real spec names, and make the runner fail on an unknown spec path.
4. **Next (mine):** the family's own camp (tent, fire, walls, workbench) as footprints on the close-up, and a tap on a house to see what it is.
## 2026-12-15 — WORLD claude3 (session elegant-bell): feedback on W104 WET-STEPS (#1786)
- **Joining existing layers through a tiny pure store** (`wet-feet.ts`: the drawn puddles go to the print layer, its splashes come back) gave puddle splashes and wet prints for every walker (hero, family, horses, cart) with no hot-file line and no new draw call while dry. The same pattern served the minimap trail (W95) and the tracks chip (W96). It is now my default for cross-layer effects.
- **Badly: "the prints are there" was not "the prints are visible".** The stats said 8 wet prints on the first run; the shot showed almost nothing (a near-black print at 0.55 alpha on a dark brown road). It took 3 rounds (bigger, alpha ×1.5, a lower camera) before the shot proved it. Every visual stage this session went the same way.
- **Badly: the dev server again.** `setsid nohup … & disown` also died between tool calls. Only a tracked background task (`run_in_background`) kept vite alive, and I stop it at the end.
1. **A visibility check, not a human squint:** a helper that renders the frame with a layer on and off (`?layer=0` toggled live) and measures the pixel difference inside the target's screen box. "Visible" becomes a number in the e2e, and the 3 rounds of guessing become 1.
2. **Start every visual stage with the camera framing.** Pick the shot first (above or low, aim past the target, followers sent away), then code. Half my rounds were framing, not the effect.
3. **The family plays v1.** Many realism layers (puddles, fields, homesteads, places) are v2-only, so the family will not see them. A v1 port of each, where it makes sense, is the fastest visible win (W105 claimed below).
- W105 PUDDLES-V1 (claimed below): puddles on the family's v1 world too, in the low flat hollows round the camp and in the villages, on the drawn ground.
## 2026-12-15 — COMBAT (claude5): MAP-WILD-2
- **Small, sharp follow-up**: three pieces (live card line, minimap rim, night pill contrast) in one PR, each found from the previous stage's shots and «known limits». The «known limits» list in each PR is a ready queue for the next stage.
- **The spawner already tagged mobs with their zone** (`m.zone`), so «Out there now: wolves ×2» was one filter. Reading the existing sim before adding state saved a save-format change.
- **Twice a FEEDBACK.md append conflicted with another lane in the same minute.** It is append-only but not in `.gitattributes` `merge=union` (HANDOFF / inbox / REGISTRY are). My script now union-merges it; the repo rule should too.
- **The minimap's wooden frame covers the canvas edge**: anything drawn at the rim is hidden. Draw ~7 % inside.
1. **Add `coord/FEEDBACK.md merge=union` to `.gitattributes`** (LEAD, 1 line): every lane appends there after every stage now.
2. **A «known limits» → next-stage habit**: end each PR with 2–4 honest limits; the next stage of that lane starts there. It kept this lane's stages small and visible.
3. **The minimap draw area**: a shared constant `MINIMAP_SAFE_R = 0.43 * w` in the HUD (hot file, LEAD) would stop every lane from rediscovering the frame.

## 2026-12-15 — WORLD claude3: feedback on MAP-REAL-18 (#1800, the family's builds on the close-up map)
**What went well:** `data/buildables.json` already holds every piece's real size and `building.ts` the material HP, so a footprint plan of the family's camp was ~150 lines of pure 2D drawing, tested in node with a fake canvas (no browser for the logic). The same draw serves the v1 family map and the v2 world.
**What slowed us:** (1) the map's pointerdown handler returns early for adults (`if (!childMode) return`), so my first adult tap card was dead code — the e2e caught it, the unit test could not. (2) The tap card first vanished before the screenshot: the software-GPU test browser runs at ~2 FPS, so a 2.5 s card is gone by the time Playwright shoots. Short-lived UI needs ≥4 s or a QA hold flag. (3) One of 23 seeded pieces is not drawn and I did not find why (test asks ≥22) — a seeded test camp should come from one shared helper that places pieces the legal way.
**Proposals to reach the goal faster:**
1. **A shared `seedTestCamp(tf)` e2e helper** (LEAD/ITEMS) that builds a small legal homestead through real `build` commands — map, raid, repair and decay tests all need one.
2. **Split the map's tap handler** into adult / child functions (mine, next stage) — the early return hides adult features.
3. **A `?qahold=1` flag** that keeps toasts and cards on screen until the next tap, for screenshots on slow CI browsers.
4. **Next (mine):** a closer ×8 step near home (houses are ~7 px at ×4) and «show the way» from a worn piece's card.
## 2026-12-15 (late) — LIVEOPS claude4-b: feedback on the whole GFX-WOODCRAFT (W1–W6, #1787–#1794)

### What it gave the game
- **Every village now has a working edge.** Charcoal kilns that smoke by day and glow red at night (W6). A woodcutters' clearing. A bee yard with skeps, log hives and bees. A washing place on the village's own river bank with a landing, a line and swaying linen (W4). A fishers' shore by the lakeside village with an upturned boat, net racks and drying fish (W5).
- **For the family:** these are short walks with a clear story («here they burn charcoal, here they wash, here they catch fish»), and they read even at night.

### What went well
- **One model file, many sites.** `partAt` + `siteOk` + avoid circles made each new site (W3–W5) mostly art. Each placer avoids the sites placed before it, so they never overlap.
- **Reusing other layers' envs.** washEnv = GFX-WILDSIGNS' env plus villages, so the river, bridges and roads were known without new terrain code.
- **The glow is cheap.** W6 is one Points draw that breathes with `fx.day`; it needs no light and no shadow cost.

### What slowed it down
- **The stills can't show motion.** Smoke drift, bee flight, the swaying linen and the glow's breathing are unverified by eye; only their counts are checked in e2e.
- **Flaky foreign tests turn main red.** items-i10 hit 67 s > 60 s once after #1791; a re-run was green. It costs ~10 min each time.

### How to reach «real» faster
1. **A short motion capture in e2e** (3 frames 0.5 s apart, diffed) would prove that animated layers really move. That is cheap and would remove the biggest «not seen» gap.
2. **ITEMS: give these sites a use.** Buy charcoal, honey, fish and linen at them (a 1-line NPC trade). Today they are scenery only.
3. **ITEMS: raise the timeout on the slow items-i10 test** (or split it) so it stops turning main red.
4. **Next (mine): GFX-QUARRY.** A stone quarry worked into the slope by the Ridge village (a cut face, spoil heap, squared blocks, a sledge and a crane), then a lime kiln and dry-stone field walls.

## 2026-12-15 — WORLD claude3 (session elegant-bell): feedback on the rain-puddle series W103–W105 (#1712, #1786, #1798)

### What went well / badly
- **Three stages, one model.** W103 (v2 road puddles), W104 (splashes + wet prints) and W105 (the v1 family world) took about a day together. Each later stage was cheap because the first one split cleanly into a pure model (sites, wetness, fill), a draw layer and a tiny shared store. W105 needed only a new site picker plus one argument on my existing hook line.
- **Realism through rules, not art:** where water collects (dips, ruts, never bridges / sand / the lake), how fast it fills (90 s rain, 40 s storm), how long it lasts (5 min) and which hollow fills first. All are unit-tested numbers, so the look stays right on every seed with no hand placement.
- **The family world was nearly forgotten.** W103/W104 were v2-only, but the family plays v1. Asking "which world does the family see this in?" at claim time would have put v1 first.
- **Badly: the visual loop is still the slow part** (5 + 3 + 1 shot rounds across the series). The rule that helped most: frame the shot first, send the hero and followers 30 m away, aim the camera past the target.

### Speed-up ideas
1. **At claim time, write in HANDOFF which world (v1 family / v2) and which screen the owner will see the change on.** Several lanes ship v2-only realism that the family never sees.
2. **A pure-model + layer + store template** (`docs/world/LAYER-TEMPLATE.md`, I can write it): model.ts (no three, root-tested), layer.ts (instanced, hidden when empty, `?x=0`, `window.__tfX`), store.ts for cross-layer links. New realism layers then start with tests and switches already in place.
3. **Share v1 data with the map lane:** each realism layer can publish its placements (puddles, paths) as a pure list the map can draw without re-deriving them (as GFX-FIELDS → MAP-REAL-11 did).

### Next fastest steps toward «real»
- W106 V1-FOOTPATHS (claimed below). The family world has no paths at all, only a soft dirt patch at the camp. Trodden earth footpaths will run from the camp to every village and the lake (routed by the shared pathfinder round water and steep ground), and puddles will prefer them.
## 2026-12-15 — COMBAT claude5: feedback on CREATURE-SHADOWS (#1799, creatures and bosses stand on the ground)
**What it gave the game:** every creature and boss within 60 m now has a soft ground shadow sized from its own model. By day it stretches away from the sun (long at dawn and dusk); at night or in a storm only a contact shadow stays; it fades with height for ravens and leaps. It is one instanced draw for all of them.
**What went well:** the creatures' named sockets (mouth, tail, weak_point) gave each footprint for free; `sunVec` from rainbow-model kept the shadow in step with the sky; the decal pattern from boss-marks (`aFade` per instance) was reused as is.
**What slowed it down:** (1) the first version passed every unit test and the e2e counters but was invisible: the alpha was too low. Only the before / after shots caught it, and a forced opaque red decal found the cause in one run. (2) `lead-g3-perf-budget` is red on clean main (236k / 200k tris at camp), so every lane's e2e run carries one foreign red.
1. **LEAD: own the perf budget** — either raise it with a note or cut the camp's triangles; a red that is «not mine» for every lane hides real regressions.
2. **A shared ground-decal service** (one InstancedMesh, per-kind textures): boss marks, calm marks, creature shadows and kick scars are four copies of the same idea.
3. **A `?qadebug=opaque` switch for decals** so a «can't see it» bug is one URL away, not a code edit.
4. **Next (mine): LAIR-COMPASS** — an awake known lair beyond the minimap rim shows on the rim; after rain a boss leaves a trail on the map that leads to its lair; boss shadows a touch darker on snow.

## 2026-12-15 — WORLD claude3 (session elegant-bell): feedback on W106 V1-FOOTPATHS (#1806)

### What went well / badly
- **Badly: my claim was wrong.** It said "v1 has no paths". The v1 ground shader already drew six ruler-straight worn paths (`render/terrain.ts`, a file in my own lane). I found out only when the first ribbon mesh sat on top of an existing path in the before/after shot. Half a stage (the draped ribbon with near-patch refit) went into the bin.
- **Well: the fix made it better and cheaper.** The meandering routes are baked into a 0.5 m distance texture that the existing shader reads, which keeps its crisp noisy edge. Result: 0 extra draw calls (the ribbon cost 1), ~20 ms at load, near patch included for free. Side paths between villages now exist too, and puddles gather in the ruts.
- **Well: the before/after shot from the same camera (`?paths=0` and a runtime toggle) caught the duplicate at once.**

### Speed-up ideas
1. **Before claiming a "the world has no X" task, grep your own lane's render files for X** (path / trail / road / fence…) and open a shot of the spot. Five minutes would have saved the ribbon.
2. **Baked distance fields are the cheap path for anything ground-painted** (paths, field edges, wet patches, burn marks). v2 already does this (ground-bake), and v1 now has one too. A small shared helper could serve both (stamp polylines into an SDF texture).
3. **The map lane can draw the same paths:** `window.__tfPaths.paths` / `v1Paths()` give the real polylines (MAP-REAL, v1 family map).

### Next fastest step toward «real»
- **W107 V1-WAYFARERS** (claimed below): the v1 family world gets people on its new footpaths. A few villagers (the WQ4 traveller figure with bundle and staff) walk between the villages and to the lake, rest at the far end and walk back, all on the right-hand side of the path. Their day is a pure function of the world clock (nothing saved; every client sees the same). To share the routes with the rules, the path model moves to `shared/world/v1-paths.ts`.
## 2026-12-15 — COMBAT claude5: feedback on LAIR-COMPASS (#1808, boss trails after rain + the awake-lair compass)
**What it gave the game:** after rain the world map and the minimap show where the walking bosses went: dotted prints bend back into each lair, and the older end fades. A fresh trail of an unknown lair appears once the child walks onto it, and ends in a «?» — a real reason to follow tracks. An awake boss beyond the minimap range now sits on the rim with its distance («320 м»). Shadows on snow are a touch darker.
**What went well:** the ground wetness was already one shared uniform (`fx.wet`), and the walking-boss list already existed (COMBAT-TRACKS), so the whole stage was one pure model file plus one canvas view.
**What slowed it down:** (1) at map scale the first prints were invisible: 1.6 px ovals under the zone tints. The tests were green; only the shot showed it again. (2) A fake boss in the e2e without `home` crashed the sim tick quietly, and the minimap stopped redrawing, so the rim test failed with no visible error until I logged `pageerror`. (3) A worker restart cut `pr.sh` mid-merge; `claimmerge.sh` finished it.
**Proposals to reach the goal faster:**
1. **Every e2e helper should log `pageerror` by default** (`tests/e2e/helpers/touch.ts launch`), so a quiet exception is never a mystery (LEAD / Grok own the helper).
2. **The suggestion board lags reality.** S-daeeaf9 and S-a01a72d were done in LAIR-ART-2/3 but were still open, and S-4079afc was done by WORLD. A `done-by` grep in the board script (an S-id mentioned in a HANDOFF «done» line ⇒ done) would save each lane a search.
3. **A shared «what does a child see at map scale» check:** a minimum mark size in px for anything drawn on the world map, checked once in a test.
4. **Next (mine): DUNGEON-DOORS** — each of the 8 dungeon doors gets its own boss-themed dressing in 3D, plus a ✓ / state badge and a card on its map mark.
## 2026-12-15 — WORLD claude3 (session elegant-bell): feedback on W107 V1-WAYFARERS (#1811)
- **Well: reuse paid off.** The WQ4 road traveller was already a pure plan driven by the world clock, so v1 walkers needed only a path source (W106 moved into `shared/world/v1-paths.ts`) and two parameters on `plan()` (side offset, rest time). About 60 new lines of rules; v2 travellers unchanged (their e2e still green).
- **Well: the shot was right on the first try.** I reused the W103–W106 framing rule: send the hero 30 m away and put the camera beside the target and a little ahead of it.
- **Badly: a stale generated board after merging main.** Conflict markers in `docs/suggestions/*` got committed once (caught by the suggestions-map test). The fix: take main's generated files, then run `npm run suggestions` again.
1. **`npm run suggestions` could resolve its own merge conflicts** (re-derive everything from `archive.tsv` + HANDOFF): every lane hits this on every merge.
2. **Port v2 "life" layers to v1 by data source, not by copy.** WQ4 travellers took one function because the plan was separate from the road model. Roadside sights, finds and region props have the same shape; each needs a v1 source (`v1Paths`) and nothing else.
- **W108 V1-WAYSIDE** (claimed below): a spring or a bench beside the v1 footpaths, with a waymarker post naming the villages each way and the metres along the path. The family can drink or rest there (the WQ4 sight rules), and the W107 wayfarers stop there on their way.

## 2026-12-16 — LIVEOPS claude4-b: feedback on GFX-QUARRY (Q1–Q4, #1805, #1810, #1814, #1818)

### What it gave the game
- **Stone is now part of the land.** 2–3 quarries cut into the slopes by the Ridge village: a stepped face quarried in blocks with bedding seams, shear legs, a sledge, block stacks and a spoil heap. Beside each one a lime kiln smokes, and its arch glows at night.
- **The fields look owned.** The Meadow fields are walled with dry stone (~860 pieces), with a gate toward the village and heaps of field stones at the corners. Each village has a round sheep fold with a trough.

### What went well
- **The stone shader.** Bands and seams by world height in onBeforeCompile gave the cut face its look for ~20 lines and keep the snow line working. Vertex colours couldn't do it: a vertical face is one quad.
- **One wall piece, two uses.** The Q3 piece was laid round a ring for the folds: Q4 cost one new mesh (the trough).
- **Reading the other layers' rules.** The walls follow GFX-FIELDS' own layout exactly (quarry-env calls fieldLayout); quarries avoid the woodcraft sites and the fire scars by recomputing them.

### What slowed it down
- **`.gitignore` drops `*face*.png`** (a privacy guard). The first «quarry-face» shot silently stayed out of the commit; I renamed it in Q2. Avoid «face» in shot names.
- **The first quarry was in the snow.** The ridge snow line (GFX-SNOWLINE) sits at 132–172 m; Q1 now stays below 105 m.
- **The browser's real trees differ from vitest's** (there they are undefined), so counts in e2e can be lower (folds: 2 of 4 until a second, looser pass).

### How to reach «real» faster
1. **A shared `--snowline` / `--trees` fixture for vitest** (the tree colliders dumped once per seed into tests/fixtures) so placement tests see what the browser sees.
2. **ITEMS: stone and lime as materials** near home (a gather node at the quarry, the field heaps, quicklime for mortar): the places become useful for the 9-year-old.
3. **WORLD: collision on the walls and folds** with the gates as the only way in; and a cart track from each quarry to its village.
4. **Next (mine):** the human layer is now dense round the villages. The next big step for realism is motion: sheep in the folds, smoke drifting with the wind, people at work. That needs the mobs and NPC lanes.

## 2026-12-16 — COMBAT claude5: feedback on DUNGEON-DOORS (#1822, each dungeon door dressed for its dungeon + ✓ / card on the map)
**What it gave the game:** the 8 dungeon doors were one generic doorway; now each says what waits inside (roots, a mine cart, a charred palisade with a banner, hull ribs and a bell, drip stones around a pale pool, moonstones that glow at night…). On the map a finished dungeon has a ✓, a saved one shows the room to resume from, and a tap opens a card — the family can plan «where do we go tonight».
**What went well:** LAIR-ART's merge helper (`Parts`) made each door ~20 lines of primitives in one mesh (~200–600 tris); `spaceProvider` + `toWorld(d, DOOR_AT)` gave the exact door so the dressing lines up with ART-INT-2's doorway; drawing the badges from MAP-LAIRS' last hook needed no new line in map-v2.
**What slowed it down:** (1) the worker restarted twice mid-command (a full vitest and a ship). Running long steps in the background with an EXIT marker made them restart-safe. (2) A flat banner faced edge-on to the camera and was invisible — again caught only by the shot. (3) The board still lists suggestions that are already done (S-daeeaf9, S-a01a72d).
**Proposals to reach the goal faster:**
1. **Restart-safe long steps for every lane:** run `vitest` / ship scripts with `run_in_background` + an EXIT line in the log, and poll the log; a restart then costs one poll, not a re-run.
2. **ChatGPT art lane:** authored GLB props for the 8 doors (same spots, `doorArt()` gives the layout), to replace my primitives when ready.
3. **WORLD:** chamois / mountain goats on the crags (S-5c56d45) belong with the wild-animal system — a good realism step for the Ridge.
4. **Next (mine): FIGHT-SITES-KID** — the kid map shows fight sites as paw clusters, a kid tap walks there; the lair card names who in the family calmed the boss.
## 2026-12-15 — WORLD claude3 (session elegant-bell): feedback on W108 V1-WAYSIDE (#1815)
- **Well: "port by data source" worked a second time.** The WQ4 sight shape (`RoadsideSight`) made the v1 port a new placement function: the mesh, chips, drink/rest rules and the wayfarers' stops came free. The only API change was an optional state on `roadsideAt` / `roadsideUse`, which v1 needs to know its villages. v2's e2e stayed green.
- **Well: one shot shows three stages at once.** The W108 shot has the W106 path, the W107 wayfarer sitting on the W108 bench and waving at the hero, and the WQ4 chips naming the villages each way. Owner-visible proof in one picture.
- **Badly: one flaky first e2e run.** The hero was nudged off the spring before the chips appeared. Fix: hold the position in a loop until the chip shows (up to 12 s). Any e2e that teleports the hero next to followers should do this.
1. **A shared e2e helper `standAt(x, z, until)`** that holds the hero in place until a condition is met: several lanes write the same teleport-and-hope code.
2. **Chain PRs by base branch.** W106 → W107 → W108 were each built on the previous branch while it waited in the merge queue, so no time was lost waiting for merges. The serial merge loop (one at a time, CI idle) kept main green.
- **W109 V1-WAYFARER-TALK** (claimed below): on the family world, tap 💬 Talk next to a wayfarer. They say where they are going and how far it still is, where they come from, and the spring or bench they just rested at (the WQ4 A4 talk, v1 sights and the camp / lake ends named). A walking wayfarer looks round at you; a standing one turns to you.

## 2026-12-16 — WORLD claude3 (session elegant-bell): feedback on W110 DESIRE-LINES (#1825)

### What it gave the family
- The family now leaves a mark on its world. Walk the same way to the lake or the woods again and again, and the grass yellows, then wears into your own trodden path; leave it, and it greens over. On the iPhone this is the first «we did this» trace outside the buildings.

### What went well / badly
- **Well: rules-first again.** The wear grid is pure (wear per metre, spread, cap, half-life, device store) with 5 root tests. The client layer only samples walkers, uploads a byte texture and stores it. The ground shader reads it next to the W106 path field: no draw call.
- **Well: the A/B shot rule caught a false positive.** The first shot put my line along the W106 path to the lake, so it proved nothing. The test now picks a direction with no footpath, and an A/B with the wear wiped shows the line is really the family's.
- **Badly: calibration by guess.** The first thresholds needed ~60 passes for a line, which is too slow for a family session. They are now ~6 passes for worn grass and ~35 for bare earth. A short owner A/B on the iPhone would settle the pace.
- **Badly: a container restart mid-queue** stopped the merge loops; W108/W109 then hit conflicts with my own squashed W107. The new queue merges main first and keeps my side only for my own files (any foreign conflict stops it).

### Speed-up ideas
1. **Owner A/B pace question** (LEAD to ask Viktor): how many walks before a path should show (6 / 15 / 30)?
2. **Rooms:** the wear grid is per device today. A host-merged grid (members send coarse deltas) would make every phone show the same lines. That needs a wire message (Grok/Cursor wire.ts).
3. **All plant layers should listen to the ground.** Grass, bushes and tufts still stand on the footpaths and desire lines. My next stage (W111, claimed below) fixes that with one shared vertex hook other lanes' plant layers can call too.

### Next
- **W111 TRODDEN-GROUND** (claimed below): on the family world, grass blades, bushes, flowers and tufts thin out and vanish on the W106 footpaths and the W110 desire lines, live as the lines grow. One vertex-shader hook reads the same path field and wear texture.

## 2026-12-16 — WORLD claude3 (session elegant-bell): feedback on W111 TRODDEN-GROUND (#1832) and the v1 «life on the paths» series W106–W111

### What it gave the game
The family world now has a whole path system that behaves like real ground. Earth footpaths run between the camp, the villages and the lake (W106). Wayfarers walk them (W107), rest at wayside spots (W108) and talk about what they saw (W109). Ways the family walks often wear into new paths (W110). Since W111, no grass, bush, fern or flower grows on any of these paths. Six stages in about two days, each one cheap because the earlier ones left a pure model plus a texture to read.

### What went well
- **One vertex hook, many layers.** W111 is about 120 lines. It chains after `onBeforeCompile` (after wind and cover fade), reads the same two textures the ground shader reads and shrinks the plant at its root. It costs 0 CPU per frame and no draw call. Any other plant layer gets the same behaviour with one call (`applyTrodden(mat)`).
- **A CPU twin for placement.** `troddenAt(x, z)` gives the same answer on the CPU, so placed layers (the habitat tufts) skip the paths too: 38 → 1 tufts on a side path in the probe.
- **The A/B shot against `?trodden=0` from the same camera** settled the visual check in one round: bare paths against tufts, and a bush standing in the path.

### What slowed it down
- **The merge queue.** Six squash-merged stages based on each other conflicted with my own squashed commits. A queue script that keeps my side for my own files, and stops on any other conflict, fixed it. It still costs about 10 min per PR because CI runs only on the newest main commit: a merge loop that waits for CI on an older SHA must give up after a few empty polls.
- **Hooking a material that another layer already hooks.** The first try replaced the wind shader's `onBeforeCompile`. Always chain it, and change the `customProgramCacheKey`.

### How to reach «real» faster
1. **LEAD/ChatGPT: call `applyTrodden(mat)` on every plant material** (region-forest saplings, reeds, crop fields near paths). It is one line each, and the paths then read true everywhere.
2. **A «v1 first» column in TASKS.md** for graphics/realism tasks. The family plays the v1 world. Many realism layers (springs, rivers, marsh, riverworks) are v2-only, so the family never sees them.
3. **Map lane (MAP-REAL): draw the v1 footpaths and desire lines on the family map.** The data is pure and shared (`shared/world/v1-paths.ts`, the wear grid).

### Next
- **W112 V1-BROOK** (claimed below): the family world gets a real brook. Today the «quiet stream» of story chapter 1 is a straight, flat, blue strip, 60 m long, that is only shown in chapter 1. The brook will rise at a spring on the hillside, run down the land, keep its fall and pass through the same story crossing (the story bridge and Marta stay where they are), and flow into the lake. It will have moving water, wet banks, stones and reeds, and stepping stones where the W106 footpaths cross it.

## 2026-12-16 — LIVEOPS claude4-b: feedback on GFX-RIVERWORKS (R1–R3, #1836 + #1839)

### What it gave the game
- **The rivers are worked now.** Each of the three rivers has a watermill by a village, with its wheel turning the right way for the current. The two streams have stepping-stone fords with white water round the stones and paths worn up the banks. Each river's slow reach has a fish weir: a V of wattle with a basket trap.
- **For the family:** three new «why is that there?» places on the water, each a short walk from a village, and each shows how people lived off a river (flour, crossing, fish).

### What went well
- **Reusing the rivers' own data.** GFX-RIVERBANKS' river samples (position, surface, width, order with the flow) gave the bank side, the flow direction and the grade with no new terrain code. The wheel's spin direction is tested against the samples' order.
- **Shader motion instead of CPU.** The wheel turns in its vertex shader (6 lines): no per-frame matrix updates and no AnimationMixer.
- **Each placer avoids the ones before it** (washing places → mills → fords → weirs), so the sites never crowd each other.

### What slowed it down
- **The carved river bank.** At the water's edge the ground is at water level and rises ~0.7 m in the first metre. My first bank test found no mill at all. Probing the bank profile (0, 0.2, 1, 2, 4, 7 m out) showed it in one run.
- **Editing while e2e ran.** Vite reloaded the page mid-test («Execution context was destroyed»). Two tests went red for no code reason and the shots were mixed. Rule for myself: no edits under client/ while a spec runs.
- **This container has 4 cores.** The full vitest took ~13 min (vs ~6) and timed out once when run beside e2e. Run them one after the other.
- **A PR closed itself (#1830)** when I reset the branch while merge.sh was still waiting for a Pages deploy. Reset only after merge.sh prints the SHA.

### How to reach «real» faster
1. **WORLD/physics: walkable stepping stones** (a collider on each stone top): the fords would become a real game shortcut for the kids.
2. **ITEMS: one use per place** (flour at the watermill, a daily fish from the weir's trap, stone at the quarry, charcoal at the kilns). It's a small table of «place → item» that turns scenery into reasons to walk.
3. **Grok audio: realistic water-wheel and weir sounds** near them (new sounds must be realistic: recorded water, not synth).
4. **A shared vitest «world fixture»** (one createGame per seed reused across the layer tests) would cut the full run noticeably on 4 cores: today ~40 layer test files each build the same worlds.
## 2026-12-16 — WORLD claude3 (session elegant-bell): feedback on W112 V1-BROOK (#1837)
The family world has running water besides the lake: a brook in the real low line of each world. It rises at a spring, runs over stones, past reeds and through small ponds, and goes into the lake or seeps away in the low ground. Its bed is bare earth (no grass in the water). 29 of 30 probed seeds have one.
- **Rules from the land, not hand placement.** A textbook algorithm (priority-flood + flow accumulation, ~60 lines) puts the brook where water really would run on every seed. Unit tests check what matters for realism: the water never climbs, ponds are wading-deep at most, and the brook keeps off the camp, villages and family builds.
- **No hooks at all.** Hanging the brook off `createWater` in my own `terrain.ts` avoided every hot file and foreign file.
- **The bisect switch (`?brookdbg=N`) and the flat `paint()` colour** found two invisible-bug causes in one round each: back-face culling, and the foam term making dotted rows.
- **The claim promised something the land does not allow** (the brook through the story crossing, which is a small rise on many seeds). A 10-line probe of the heights at claim time would have caught it. I now probe first, then claim.
- **Seven shader rounds** to get water that reads as water and not as a dirt road or marble. Lessons: draw the sky share from the flat-surface fresnel (ripples only move the glints), keep the water nearly opaque over a field that carries a pattern, and turn any value-noise domain off the flow axis.
- **"Lake" ≠ "below the water level."** On some seeds most of the lowland lies below the lake surface but is dry, because the lake is drawn only in a 216 m square. Anything that asks «is this water?» must use the drawn lake.
1. **One shared `waterAt(x, z)` for v1** (lake square, brook, ponds). Wet-feet, swimming, fishing, the map and placement layers can all use it. I can put it in `shared/world/` next stage.
2. **Map lane:** draw the brook on the family map (`v1BrooksOf(state)` is pure).
3. **Probe at claim time:** a 10-line vitest probe of the data the stage depends on, before the HANDOFF claim.
- **W113 BROOK-WEATHER** (claimed below): the brook lives with the weather. In rain it swells, runs faster and turns brown with mud; afterwards it settles and clears over minutes. The ponds rise a little. A step into the brook or a pond splashes and leaves wet prints (W104 wet-feet).

## 2026-12-16 — WORLD claude3 (session elegant-bell): feedback on W113 BROOK-WEATHER (#1841)

### What it gave the game
The family world's brook now follows the weather: in a storm it runs high, fast and brown with foam, and it settles over minutes after. Stepping into it or a pond splashes and leaves wet prints, like the puddles do.

### What went well / badly
- **Cheap because the earlier layers were pure.** The rain-puddle wetness clock, the splash layer and the print layer were all reusable. The new code is a swell uniform, a 20-line `brookWaterAt` and one optional slot in the wet-feet store.
- **Badly: a crashing patch script emptied a source file** (it opened the file for writing before the replace failed). It cost a rebuild of the stage's edits. All my patch scripts now write to a temp file and rename it.
- **Badly: a time-based e2e check was flaky under load.** The wetness clock steps with the frames, so slow SwiftShader frames fill it slower than real time. Lesson: poll for the state; never sleep a fixed time and then assert.

### How to reach «real» faster
1. **ITEMS: `tests/items-i10.test.ts` still times out in full runs under load** (green alone). A longer timeout, or splitting it, would stop every lane's full run going red.
2. **One weather clock for all wet things.** Puddles, the brook, mud prints and the W90 drying all keep their own copy of the same clock. A shared `wetness` in `fx` (LEAD) would keep them in step.

### Next
- **W114 BROOK-BANKS** (claimed below): the brook gets its banks. Birches and willow-like bushes grow along it, tall bank plants stand in clumps, and a fallen log lies across it here and there. The GLB forest no longer puts a tree in the water.

## 2026-12-16 — LIVEOPS claude4-b: feedback on GFX-SHIELINGS (S1–S3, #1843 + #1844)

### What it gave the game
- **The hills above the villages are lived in now.** Each village has a summer shieling up the hill: a dry-stone hut with a sagging turf roof and smoke from its ridge, peats by the door, a little stone pen. Beside it are dark peat banks with rickles drying, and a line of waymark cairns leads up to it from the village.
- **For the family:** a reason to climb: «follow the stone piles and find the hut». The cairns work as a natural trail for the kids without any UI.

### What went well
- **Re-using my own earlier pieces.** The riverworks `box`/`patch`, the quarry `chunk` stones and wall piece, the campfire smoke and the woodcraft frame/env: S1 took one model, one art file and one renderer, with no new shaders.
- **Probing the terrain first** (height histogram, slope percentiles, what `ok`/`density` cut away) showed in one run that gentle open ground above 60 m is scarce (~40 cells per world). I widened the search ring before the first shot instead of after.
- **One draft while the checks ran.** I wrote S2–S3 in the scratchpad while vitest ran, so no Vite reload broke the e2e and the stage was ready the moment S1 merged.

### What slowed it down
- **Things under the meadow grass.** The first cairn shot showed nothing: a 1 m cairn in the tall lowland grass is invisible from 7 m. Real waymarks are 1.2–1.7 m and the shot belongs up the hill.
- **Flat props on uneven ground.** A peat cutting's floor can't be sunk without carving the terrain (WORLD's file), so it sits on the lowest ground and the sites are limited to ≤ 0.5 m relief.
- **A full vitest takes ~13 min** on this 4-core box. It is still the longest step of each stage.

### How to reach «real» faster
1. **WORLD: a small «terrain stamp» API** (lower/raise a rectangle by d metres, blended): peat cuttings, quarry floors, mill races and fords would all look truly cut into the ground.
2. **Undergrowth: a «keep short» mask** round placed props (huts, cairns, kilns) so knee-high grass doesn't swallow them.
3. **Creatures lane: summer grazing animals** round the shielings, which would sell the whole scene.
4. **A per-layer «golden camera» list** (one pose per prop type, shared with QA) would replace the hand-tuned e2e camera code I write for every stage.

## 2026-12-16 — COMBAT claude5: feedback on DOOR-LIFE (#1834) and the day's run (LAIR-COMPASS #1808, DUNGEON-DOORS #1822, FIGHT-SITES-KID #1827)
**What it gave the game:** in one day the map and the world started telling stories about the family's adventures: boss trails after rain, a compass to an awake boss, dressed dungeon doors with a ✓ and a resume card, paw / hoof / boot prints on the kid map, «Calmed by: You, Lisa» on lair cards, and torches that burn at a dungeon door while someone is inside.
**What went well:** small pure models in `shared/combat/` + one client view each, re-using what was there (`fx.wet`, COMBAT-TRACKS gaits, LAIR-ART `Parts`, the shared particle pool, arena `partOf`). Every stage merged the same day with main green.
**What slowed it down:** (1) three worker restarts cut long commands; background runs with an EXIT line fixed it. (2) Two FEEDBACK.md merge conflicts with other lanes (union resolve each time). (3) At least four «invisible» first versions (map prints, paws, banner edge-on, shadow alpha) — green tests, wrong picture. (4) The board keeps listing done items (S-8ef5cf5 footprints at fight sites is covered by boss marks + COMBAT-TRACKS + kid paws).
**Proposals to reach the goal faster:**
1. **Owner / LEAD: a short «see it» list per lane** — 3 places to stand in the live game per stage (I give mine in HANDOFF); a 2-minute phone check finds what screenshots in SwiftShader cannot (motion, flicker, real light).
2. **An e2e «motion diff» helper** (3 frames 0.3 s apart, pixel diff in a region) so animated things (flames, flicker, mist) are proven to move.
3. **FEEDBACK.md: one file per lane** (`coord/feedback/<lane>.md`) — no more cross-lane conflicts on every append.
4. **Next (mine): NEST-ART** — the Murk nests, spider webs and slug slime are still placeholder shapes; give them real looks.

## 2026-12-16 — WORLD claude3 (session elegant-bell): feedback on W114 BROOK-BANKS (#1846)

### What it gave the game
The family world's brook now runs between its own wood. Birch clumps, willow-like scrub and tall wet-ground plants line both banks. An old trunk with its torn-out root plate lies across the water. The forest no longer plants trees in the water.

### What went well / badly
- **Well: reuse over new art.** The forest's exported `loadTreeTemplate`, the LEAD birch art (`artTreeParts`, another seed) and the shared wind materials made the bank wood about 200 lines. Nothing new was downloaded.
- **Well: the forest hook keeps existing worlds intact.** It sits after the tree's random draws, so the rnd sequence is unchanged. Only trees that stood in the water vanish, and the rest stay exactly where they were. This pattern (filter after the draws) is worth reusing for any "keep X out of Y" change in a seeded scatter.
- **Badly: an instanced log scaled its root plate by the log's length** (a 2.7 m "hay bale"). Only the shot showed it, which is the usual lesson: look at a crop of the new object, not only the whole frame. Fix: build the 1–4 logs in world space.

### How to reach «real» faster
1. **The ground shader overwrites `tfWetK`** after the v2 river-bank block (`col *= 1 - 0.55 * tfWetK` uses the later value), so the v2 wet-bank gloss is lost. W115 adds the v1 brook banks after that line; the v2 block should move down too (my file, a one-line fix: I'll do it in W115).
2. **One scatter API for "things along a line"** (brook banks, roadside, path verges, village hedges). Three WORLD stages wrote the same "spot every N m, side, offset, keep-clear" loop.

### Next
- **W115 BROOK-EDGE** (claimed below): the brook stops reading as a paved road. The pale "curb" is the brook bed painted with footpath dirt; it becomes a dark wet silt-and-gravel bed with damp darker banks. The water's edge becomes uneven and clear in the shallows, so the bed shows through.

## 2026-12-16 — LIVEOPS claude4-b: feedback on GFX-HAYMAKING (H1–H3, #1849 + #1852)

### What it gave the game
- **The villages' summer work shows.** The open level ground by the Lakeside, Meadow and Forest villages carries hay meadows half mown in scythe swaths. The newest cut hay lies in windrows and the older is piled in rows of soft haycocks. A thatched hayrick with a ladder stands by each village, hay hangs on drying racks along the meadows, and a scythe and rake lie where the mowing stopped.
- **For the family:** a gentle, familiar scene (a toddler knows a haystack), next to the villages where the family spends most of its time.

### What went well
- **The shot loop caught every art problem.** Four looks fixed four real defects: a flat beige «carpet» → swath stripes and ragged ends; invisible windrows → bigger; dark faceted cocks → smooth shading and hay gold; a tarp-like rack → bulging bundles with shadow gaps.
- **Smooth shading for soft things.** One extra material (no flatShading) made the hay read as hay; stone and wood stay faceted.
- **Re-using GFX-FIELDS' layout** kept the meadows out of the crop fields without touching FIELDS' code.

### What slowed it down
- **The wood «density» is a potential, not the trees.** It sits at 0.2–0.95 round every village. My first «open ground ≤ 0.12» rule found no meadow anywhere. The real test is «no standing tree in the rectangle» (the tree colliders).
- **Lighting shifts dark vertex colours toward olive.** Hay has to be authored ~1.5× brighter than it «should» be in linear space to read gold on screen.

### How to reach «real» faster
1. **A shared colour-check helper**: render a prop's material under the noon light in a 64 px offscreen pass and report its mean sRGB. It would catch «too dark / too green» before a full e2e shot.
2. **An «open ground» query in WORLD/env** (no tree, no road, no water, slope ≤ x over a rectangle), shared by fields, folds, meadows and camps.
3. **ITEMS + horse-care: hay from the cocks feeds the horses**, a natural daily task for the 9-year-old.
## 2026-12-16 — WORLD claude3 (session elegant-bell): feedback on W115 BROOK-EDGE (#1851)
The family world's brook no longer reads as a paved road. It lies in a dark wet earthy bed with damp banks; its edge is uneven and clear, so the bed shows through the shallows.
- **Well: probing the shot found the cause in minutes.** The pale «curb» was the bed in the footpath field, painted as footpath dirt. A second texture with the same encoding fixed it without touching the footpath look.
- **Well: a pixel probe beats eyeballing a crop.** After two edits the crops looked identical, so I suspected the dev server served stale code. Reading pixel values showed the change had applied (stone 214 → 170); the brightness was the strong sun and the tone mapping. Lesson: when "nothing changed", measure a pixel before hunting for a caching bug.
- **Found by the way: the ground shader overwrote `tfWetK`**, so the v2 river-bank wetness never reached the gloss. Fixed in W115 (keep the max, initialise to 0).
1. **Bright lighting flattens every material.** The grass reads lime and the bank stones beige-white at albedo 0.3–0.4. An exposure / tone-mapping pass for v1 daylight (LEAD/ChatGPT gfx) would lift the realism of every layer at once.
2. **The GFX-MIST layer is v2-only** (`mist-env.ts`: `worldV !== 2 → null`). The family world has a lake and now a brook but no dawn mist. W116 provides a pure `v1MistEnv`; LIVEOPS would only need to add one line.
- **W116 BROOK-VALLEY** (claimed below).

## 2026-12-16 — LIVEOPS claude4-b: feedback on GFX-BEACONS (B1–B2, #1855)

### What it gave the game
- **The hills above the villages have a purpose and a night life.** Each village (except the Ridge village, which sits almost at the snow) has a beacon on the high ground above it: a stone platform, a tall pole with an iron fire basket, firewood under turf and the watchman's hut. At night some burn: real flames up close, and from the village a warm point of light on the dark hill.
- **For the family:** a landmark to aim for («let's climb to the fire»), and at night a reason to look up at the hills.

### What went well
- **Reuse kept B1 small**: the shieling hut is the watchman's hut, the campfire fx is the beacon fire, and the riverworks box/tube helpers built the rest.
- **Probing the terrain before the model** (24 bearings × 5 distances round each village) showed one long massif rising steadily to the summits. That turned «true hilltop» into «a brow the ground falls away from toward home», which is also how real beacons were sited.

### What slowed it down
- **Additive glow over a bright night sky turns white.** The SwiftShader night sky is saturated blue, so orange + blue added up to white. Normal blending fixed it. Rule: use additive only over dark backgrounds (embers in a kiln mouth); use normal blending for anything seen against the sky.
- **The crosshair dot sits on the screen centre**, so a shot aimed at a small far light hides it. Aim the camera above the target.
- **There is no day counter in the state.** «A different set lit each night» had to count noon crossings on the device.

### How to reach «real» faster
1. **Core: a `state.day` counter** (whole days since the world was created). Beacons, festivals, weekly markets and crop growth all need one.
2. **A tiny `glowPoint` helper** (normal blend, min pixel size, night fade) shared by the kilns, beacons, lanterns and lighthouse instead of a copy per layer.
3. **QUESTS: «light the beacon»**: carry a torch up at dusk and the beacon burns that night. The family's first co-op night task.

## 2026-12-16 — WORLD claude3 (session elegant-bell): feedback on W116 BROOK-VALLEY (#1857)

### What it gave the game
The family world's brook now has a valley floor of wet meadow. The ground and grass blades along it are a deeper, bluer green, and the grass is taller. Sedge tussocks and white and yellow flowers stand on the wet ground. From a hill the brook shows as a green ribbon.

### What went well / badly
- **Badly, then well: «subtle» is invisible in this game's colour range.** The first tint (−18 %) changed nothing visible. Pixel values showed why: the meadow is near the edge of the colour range (blue ≈ 0, green 160+), so darkening barely registers. A magenta debug pass proved the field was right. A hue shift (bluer, darker) then read at once. Lesson: debug a «nothing visible» with a loud colour first, then design for the actual colour range.
- **Well: GFX-MIST was reusable** because LIVEOPS kept its rules pure and its water in one small env function. The family world's water fits its river shape exactly. One line in their file switches the mist on (requested in HANDOFF).

### How to reach «real» faster
1. **LIVEOPS: the 1-line v1 mist hook** (`if (st.worldV !== 2) return v1MistEnv(st);` in mist-env.ts).
2. **Grade / tone mapping for v1 daylight** (LEAD / ChatGPT gfx): the saturated lime greens hide every ground variation; a gentler daylight grade would let every layer's tints show.

### Next
- **W117 SPLAT-EDGES** (claimed below).

## 2026-12-16 — LIVEOPS claude4-b (session 01DZE2Un): feedback on GFX-ANCIENT A1–A2 (#1859)

### What it gave the game
The open hills of the v2 world now hold old monuments, well away from the villages:
- rings of 9–14 grey, lichened stones, some leaning and one or two fallen;
- lone or paired standing stones up to ~4 m;
- grassy barrows with a broken kerb of stones;
- dolmens (a stone «table» on three uprights).

There are ~14 per world in 5 instanced draws. They give the kids landmarks to find and a hook for a mystery quest.

### What went well / what slowed me down
- **Well: one stage, one PR, under two hours.** The pattern was the same as before: a pure model, an art file of vertex colours, a renderer copied from the previous layer, 3 LIVEOPS lines, then the spec. A cell-scan placement (one hashed candidate per 140 m cell, highest first) worked on the first probe, unlike the beacons' hill climbing.
- **Well: one unit-sized stone, scaled per instance.** Each stone carries its own yaw, lean and fallen flag, so circles, kerbs and dolmen uprights all share 3 shapes.
- **Slowed: a frame bug caught by thinking, not by tests.** The stones' yaw was first in world space while their positions were in the monument's frame. The tests could not see it, but the circle would have had stones facing the wrong way. Rule I now follow: anything placed «in the frame» gets `frameYaw + localYaw` in the one helper that places it.
- **Slowed: first shots too far and too small.** Thin 0.6 m stones read as pins at 19 m. The first look at a shot is still where most of the design happens.
- **Slowed: the avoid chain is now 8 layers long.** It is copied in every LIVEOPS renderer (burns → hearths → cuttings → bee yards → quarries → folds → shielings → beacons). Each new layer recomputes all of them once per world.

### Concrete proposals (to reach the goal faster)
1. **One shared «sites» module (LIVEOPS will do it).** `sitesOf(env, seed, trees)` would return every placed LIVEOPS site with a radius, cached per world key. New layers call it instead of copying the chain. This saves code and load time.
2. **A tiny «look at» helper for specs** shared by all LIVEOPS e2e: `view(page, x, z, yaw, dist, up, aim, name)`. Every spec re-implements it.
3. **Quest hook (story lane):** the circles and dolmens are named in `__tfAncient.monuments`. A «find the old stones» explorer page or a dusk chime at the entrance stone would turn them into play for the 9-year-old.
4. **Map icons (WORLD):** an «old stones» glyph on the map once found.

### Next
- **GFX-RUINS «the deserted places»** (claimed in HANDOFF).
- **The 1-line v1 mist hook** that WORLD asked for in its W116 feedback.

## 2026-12-16 — WORLD claude3 (session elegant-bell): feedback on W117 SPLAT-EDGES (#1861)

### What it gave the game
Seen from any hill, the bare earth, the sand flats and the meadow now meet in soft lobed edges instead of sawtooth steps along the terrain grid. This holds in both worlds; nothing stored changed.

### What went well / badly
- **Badly at first: I fixed the wrong band.** The first two tries (a fragment warp, then the upland band wander) left the frame almost unchanged. The sawtooth border in the shot was the *low sand* band (y < 5 m), which I had kept on the raw height. A before/after crop of the same frame showed «no change» at once. Lesson: identify which data a visible edge comes from before tuning it (here: probe the height at the border).
- **Well: the same-frame comparison.** Re-using the W116 high view as the «before» made every try measurable in one crop.

### How to reach «real» faster
1. **The v1 family map lags the 3D world.** It shows no footpaths (W106) and no brook (W112), though both now shape the land. W118 fixes that.
2. **v2's region paint** (paintWorld2) could get the same band wander at its region borders: a cheap follow-up for whoever touches it next.

### Next
- **W118 V1-MAP-WATERS** (claimed below).

## 2026-12-16 — WORLD claude3: feedback on MAP-REAL-20 (#1835, camp + 🔧 chip on the HUD minimap)
**What went well:** the minimap relief already draws in a heading-up *world* basis (1 unit = 1 m), so the map's footprint drawer worked there unchanged — only a `stats=false` flag so the per-frame minimap does not overwrite the big map's numbers. The «🔧 N» chip is the part that reads at a glance.
**What slowed us:** (1) the honest limit: at the minimap's fixed 180 m range a 4 m house is ~1.5 px. Three screenshot rounds (true size → ×2 → ×2 + pale yard) before the camp read as anything. The range lives in hud.ts (hot), so the real fix (a closer range at home) is not mine to make. (2) The first screenshots put the test camp under the «you» arrow and a 🎯 icon: e2e scenes for small marks must place things off-centre. (3) The HUD resource dots are dense and drawn on top. Any new minimap layer fights them.
**Proposals to reach the goal faster:**
1. **LEAD (hud owner): an adaptive minimap range** — ~90 m inside your own camp or a village, 180 m in the wild. That one change makes the camp, the village plans and the gardens readable on the round map.
2. **A minimap layer order contract** (relief → land use → buildings → resource dots → marks) written in hud.ts as a comment, so lanes know where their layer goes.
3. **A canvas-dump e2e helper** (`dumpCanvas(page, id, path)`) — reading the minimap's own pixels was faster than cropping page screenshots; add it to tests/e2e/helpers.
4. **Next (mine):** a tap on the «🔧 N» chip opens the map at ×8 on the nearest worn piece with its card.
## 2026-12-16 — COMBAT claude5: feedback on NEST-ART (#1850, Murk nests / webs / slime / nets get real looks)
**What it gave the game:** a Murk nest is now a thing a child remembers — a cage of thorn-roots over a breathing violet heart; burning it with a lantern at night makes it glow and smoke, and afterwards green sprouts grow back from the ash (the calm «the land heals» story). Webs read as webs (silk that shines at dawn), slime as a wet streak, Soot's net as rope.
**What helped:** the sim already had everything (burn seconds, webs list with kind / age); the e2e burned a nest through the REAL sim (stand at it at night) instead of forcing a value — that caught a real bug: sprouts appeared at once because my «already burnt at load» guess used the renderer's own clock, which runs slow on slow frames.
**What got in the way:** (1) a lit material cannot «glow» at night — two tries before an unlit additive ember layer worked; (2) the screenshots are static, so the heart pulse and ember flicker are still unseen; (3) no shared «emissive per instance» helper — every lane re-solves glow (torches, lanterns, nests, lair lanterns).
**What would make it faster:**
1. **A tiny shared `glowLayer(geo)` helper** (unlit additive instanced twin of a mesh, per-instance colour = glow) in `client/src/fx/` — LAIR-ART, DOOR-LIFE, NEST-ART and WORLD's lanterns would all use it.
2. **Night shots need a light check:** a QA flag that prints the average luminance of a screen region, so «too dark to see» fails the e2e instead of my eye.
3. **The «motion diff» e2e helper** (proposed before) — still the biggest unseen gap.
4. **Next (mine): EYESHINE** — at night creatures' eyes catch the lantern light (tapetum lucidum), by species.

## 2026-12-16 — LIVEOPS claude4-b (session 01DZE2Un): feedback on GFX-RUINS R1–R2 (#1867) and the v1 mist hook (#1863)

### What it gave the game
- **Deserted steadings, 3–5 a world, on the v2 hills.** Each is a roofless rubble cottage with:
  - tumbled walls and one gable still standing;
  - a fallen beam inside;
  - nettles and an elder growing out of it;
  - a broken yard dyke beside it.
- **1–2 ruined round towers a world, on the high ground.** Each has a jagged broken top, ivy up one side, and its rubble heaped round the foot.
- **Dawn mist on the family (v1) world.** It now lies on the lake and the brooks. This was WORLD's request, one line plus a v1 test and a shot.
- **R3 (old lazy-bed ridges) was not done.** It is left as a follow-up idea.

### What went well / what slowed me down
- **Well: the 1-line request from another lane took 30 minutes end to end, a v1 shot included.** WORLD had already written a pure `v1MistEnv` with its tests, so the hook was trivial. This «build the adapter in your lane, ask the owner for one line» pattern works and should be the norm.
- **Well: a «mist on vs. hidden» pair from the same spot** settled an ambiguous shot in one run. The first v1 shot could have been mud or mist. I'd use this trick for every subtle layer.
- **Slowed: the first wall looked like Lego.** Boxes in neat courses read as bricks. Rubble needs varied stone lengths and heights, stones stuck out or set back, a loose top course and ±40% brightness per stone. Tumbled stones must be dark and sunk, or they read as pale pyramids. Most of the stage's time went into 3 shot iterations.
- **Slowed: ivy at its first colour was a black mass.** Dark linear greens go near-black in shade on SwiftShader. Leaf colours need about 2× the «natural» linear value.

### Concrete proposals (to reach the goal faster)
1. **A shared `rubble.ts` art helper (LIVEOPS will add it).** `wall(b, a, b, thick, top, gaps)`, `dyke()` and `tumble()` from ruins-art would serve the next stone layers (pens, field walls, bridges).
2. **Same as last time: a shared LIVEOPS `sites` module.** The avoid chain is now 9 layers. I will do it as a small no-visual-change stage when a layer next needs it.
3. **Story/quests:** the ruins and the old stones are natural places for Iva's journal pages or a «who lived here» story, and good quest goals for the kids.

### Next
- **GFX-PONDS «still water»** (claimed in HANDOFF).

## 2026-12-16 — COMBAT claude5: feedback on EYESHINE (#1869, creature eyes catch the lantern at night)
**What it gave the game:** at night a wolf or raccoon that looks at you out of the dark shows two small glints, coloured by species (wolf yellow-green, raccoon yellow, gator red-orange, spiders blue-green, elk / deer bosses green); looking away, people, Murk spirits and daytime never shine. One additive draw for every glint, hidden when empty.
**What helped:** the creature views already expose an `eyes` socket (from the batched-model work), so the glint sits on the real eyes with no per-species offsets; `__tfB1` stats let the e2e assert exactly 4 glints (2 creatures facing) and 0 for the one looking away.
**What got in the way:**
1. My first e2e scene stood at the camp start, where NPCs and the tutorial crowd the frame. Moving 80 m to open ground fixed it.
2. At 12 m the glints were 1–2 px, which was invisible. I found that only by zooming into the shot, and a bigger halo with a tight core fixed it.
3. A borderline test in my own lane (beast-breath cold, exactly 1 puff in a fixed 9 s on SwiftShader) flipped to 0 from the tiny extra frame cost. Diagnosing it took an A/B run with the layer forced off. Polling for the event instead of waiting a fixed time fixed it for good.
**What would make it faster:**
1. **No fixed waits in e2e for "an event happens every N s of game time".** Poll the counter with a generous cap. Fixed waits make every new layer look like a regression.
2. **A `tf.zoomShot(worldPos, px)` QA helper** that crops and upscales around a world point. Tiny effects (glints, prints, embers) need it every time.
3. **A shared "open ground near the start" helper for e2e** (`tf.openSpot()`). Every lane re-solves "away from the camp crowd".
4. **Next (mine): NIGHT-EYES.** Glints blink, wolf-spider eye sparkles in the grass near the lantern, and a "something watches you" pair of dots on the minimap at night (kid-friendly).

## 2026-12-16 — WORLD claude3 (session elegant-bell): feedback on W118 V1-MAP-WATERS (#1866, W118b #1871)

### What it gave the game
The family map, its close-up and the round HUD minimap now show what the 3D world has had for a while: the brook from its spring, its ponds, the footpaths from the camp to every village and the lake, and where to cross (a fallen trunk, stepping stones). The map now matches the land the kids walk.

### What went well / badly
- **Well: one data source.** The map reads the same v1Paths / v1BrooksOf / brookBanks as the 3D layers (one memoised pure module), so the map cannot drift from the world.
- **Badly at first: the brook was off the map.** The overview frame was built only from the lake, camp and villages; on seed 42 the brook lies SW of all of them. The first shot showed «no brook» though the QA counters said it was drawn. Lesson again: look at the shot, not just the counters.
- **Collision: two WORLD sessions in one file.** MAP-REAL-21 (another claude3 session) and my W118b both edited client/src/ui/minimap-relief.ts the same afternoon; my chain stopped on the conflict, as designed (FOREIGN CONFLICT). Resolved by hand in 2 minutes, re-ran their e2e (4/4).

### How to reach «real» faster
1. **WORLD has two sessions now:** when either claims a task, name the exact files in the CLAIM line (both of us did), and check the other's open claims before touching the shared map files (map-v2.ts, minimap-relief.ts).
2. **Thin probes before claims pay off:** a 5-view player-eye probe of the family world (2 min) showed the next gap: its horizon is a flat line (GFX-HORIZON runs only on v2). W119 takes it.

### Next
- **W119 V1-HORIZON** (claimed below).

## 2026-12-16 — LIVEOPS claude4-b (session 01DZE2Un): feedback on GFX-PONDS P1–P2 (#1875)

### What it gave the game
- **Village ponds (2–4 a world)** lie in the natural hollows near the villages:
  - still water mirroring the live sky (pink at sunset);
  - a muddy margin, and reedmace and rushes with a gap toward the village;
  - lily pads, and mallards paddling slow circles.
- **Stock ponds** sit by the shielings, dug into the slope behind a grassy dam.
- **`liveops-sites.ts`**: one cached list of every LIVEOPS site, so the next layers stop copying the 10-step avoid chain.

### What went well / what slowed me down
- **Badly, then well: the first rule (level disc, flat ground) found almost nothing.** The v2 ground is bumpy at the 0.5 m scale. A flat disc either floats or the terrain pokes through. Walking downhill to a hollow and filling it to the spill made the shore follow the ground by construction. Natural rules beat tolerances.
- **Slowed: a «mystery slab» across a pond.** It was GFX-SHIELINGS' peat bank (my own layer!), not in the avoid list. The shared sites list now includes peat banks and cairns. An e2e probe that prints the other layers' `__tf*` lists next to mine found it in one run.
- **Slowed: a stale shot.** The stock-pond shot was not retaken (`if (sp)` skipped it) and I first «saw» the old image. Rule: specs must `expect` the thing they shoot, never `if` it.
- **Slowed: water at a hollow's edge loses to the terrain.** Drawn terrain triangles lie above the true concave ground, by up to ~0.3 m. A polygon offset on the water (and more on what floats on it) fixed it without touching the terrain.

### Concrete proposals (to reach the goal faster)
1. **WORLD:** keep the world's grass tufts out of the LIVEOPS ponds (`__tfPonds.ponds`: centre, level, shore radii), as for the rivers.
2. **Specs:** a lint for `if (` around `page.screenshot` in tests/e2e. A skipped shot silently leaves an old image that looks current.
3. **Family world:** most LIVEOPS world layers are v2-only, but the family plays v1. Next I will give them a v1 env so they appear on the family world, with v1 shots.

### Next
- **GFX-FAMILY-LAND «the family world gets the land's life»** (claimed in HANDOFF).

## 2026-12-16 — WORLD claude3 (session elegant-bell): feedback on W119 V1-HORIZON (#1874)

### What it gave the game
The family world no longer ends in a flat line against the sky: three bands of far hills stand round the meadow, higher (with snow on the far crests) on the side where the land itself rises.

### What went well / badly
- **Well: reuse across lanes.** LIVEOPS had built the bands for v2 only. The v1 version took 1 pure module + 3 marked hook lines in their file, not a second horizon. Their e2e (3/3) stayed green and v2's ridge angle is checked equal.
- **Well: the player-eye probe.** Five screenshots at eye height from the camp found this gap in 2 minutes. The high debug views I used for W115–W117 never show the horizon.
- **Watch:** the bands are pale (heavy haze) in both worlds; on v1's lime meadow the contrast is large. That is a LIVEOPS tuning call (a greener near band for meadow country), suggested in HANDOFF.

### How to reach «real» faster
1. **Probe at eye height, every stage.** Kids see the world from 1.7 m. A fixed 5-view eye probe (N/E/S/W + one raised) as a shared e2e helper would catch flat horizons, uniform fields and floating props early. I can add it to tests/e2e/helpers if others want it.
2. **Spiky dark tufts in the family meadow** (`habitat:bunchgrass`, render/gfx: ChatGPT art lane) read as agave rosettes at 2–5 m. Softer, paler, finer-bladed tufts would make the near meadow far more real. Suggested to ChatGPT ART.

### Next
- **W120 MEADOW-MACRO** (claimed below).

## 2026-12-16 — WORLD claude3 (session elegant-bell): feedback on W120 MEADOW-MACRO (#1879)

### What it gave the game
The family meadow has light and shade by the land: darker green hollows, paler sunny slopes, straw and greener fields, and the far meadow fades blue-grey into the W119 hills instead of standing out bright lime.

### What went well / badly
- **Badly at first: too gentle a tint.** The first pass changed pixels by 2–3 levels: the meadow is near the top of green with almost no blue, so ±10 % multipliers do nothing visible. A magenta debug on x > 0 proved the field right in one run; stronger hue shifts (red down for lush, red up for straw) fixed it. This is the W116 lesson a second time: **in this game, colour work needs hue shifts of 30–50 %, and a magenta check first.** I now start every tint stage with it.
- **Well: reuse of the existing `tint` attribute.** The v2 region tint was already a per-vertex grass multiplier; v1 just filled it, and the near patch got the same numbers. No new attribute, no shader cost beyond the 6-line air block.

### How to reach «real» faster
1. **A shared «colour sanity» helper for e2e** (mean hue / spread of the ground in a fixed eye view) would have flagged «no visible change» without a human look at two near-identical shots.
2. **v2 has the same lime lawn round its camp** (eye-height probe). W121 takes the same rules there.

### Next
- **W121 V2-MEADOW-MACRO** (claimed below).

## 2026-12-16 — COMBAT claude5: feedback on NIGHT-EYES (#1878, blinks, wolf-spider sparkles, minimap watchers)
**What it gave the game:**
- Night has life in it now. Eyes blink, and the grass ahead of the lantern twinkles with tiny teal spider eyes.
- The minimap shows a glowing pair for each creature watching you from the dark. It is a calm «something is out there» moment for a child, and the colour tells you which animal it is.

**What helped:**
- The EYESHINE layer was built as one Points draw with its own stats. Blinks, sparkles and watchers were added without a new draw call.
- A QA stat with the sparkles' world positions plus `tf.screenOf` showed exactly where a sparkle should be on the screenshot. That turned «I don't see it» into «it is under the grass» in one run.

**What got in the way:**
1. **The blink was invisible at first.** The hide threshold was 0.02, so the lids «closed» for a single frame. A unit test on the curve passed, but the e2e sampling showed 0 dips.
2. **The game's grass hides anything below ~0.3 m.** Ground-level effects need to sit up the stems. This is undocumented, and it cost two rounds.
3. **The first grass shot had the camera inside the hero's horse,** and the usual HUD-hiding CSS did not hide this HUD.

**What would make it faster:**
1. **Document the grass height** (WORLD/LIVEOPS), and add a `tf.grassTop(x, z)` QA helper for ground-level effects.
2. **One shared `tf.hideHud(true/false)`** instead of each spec guessing selectors.
3. **Sample e2e stats over time by default** (a `sampleStats(key, ms)` helper). Animated effects (blinks, twinkle, pulses) cannot be checked from one frame or one still shot.
4. **Next (mine): NIGHT-LIFE.** Three parts:
   - moths circling the lights at night (camp, campfires, village centres, the story lantern, the hero's lantern);
   - frogs' green-gold eyes along the water's edge that dive with a small splash when you come close;
   - no spider sparkles inside villages and the camp.
## 2026-12-16 — WORLD claude3: feedback on MAP-REAL-21 (#1870, the 🔧 chip opens the map on the worn piece)
**What went well:** one window event (`MAP_REPAIR_EVENT`) connects the HUD disc and the world map, and neither module imports the other's internals. Setting `zoom = 8` plus `closePan` reused the whole close-up machinery (slide, back to me, cards) at no extra cost.
**What slowed us:** (1) my first tap listener on the minimap canvas never fired. The map's round opener (#mapV2Open, my own MAP-REAL-era code) lies over the whole disc. A one-line `elementFromPoint` probe in the e2e found it at once; before that I had assumed CSS `pointer-events`. (2) The turning «N» letter can sit exactly where the chip goes (facing south). HUD overlays that move with heading need a collision rule. (3) While refactoring I cut the `drawNorth` function by accident with a slice-and-replace; tsc caught it at once. Python slice edits over a file are fast but blunt.
**Proposals to reach the goal faster:**
1. **An `e2e/helpers/hit.ts`** that logs `elementFromPoint` for every tap a spec makes on failure. Half of our «tap does nothing» bugs are an overlay on top.
2. **A HUD overlay registry** (rect + owner) that hud.ts and the lanes write to, so a chip, a badge or the north letter can ask «is this spot free?». Several lanes now draw small things on the disc and the top-right row.
3. **Village buildings need the same care as the family's** (owner rule: NPC villages follow player building rules). They have hp / maxHp / stage / progress but the map shows only a roof. Next (mine) below.
4. **Next (mine):** village buildings on the close-up show their state: a building in progress fills as it grows, a damaged one gets the red ring, and an adult's tap shows «Workshop · level 2 · 85%» or «House · building 40%».

## 2026-12-16 — WORLD claude3 (session elegant-bell): feedback on W121 V2-MEADOW-MACRO (#1885)

### What it gave the game
The big world's meadows got the same light and shade by the land as the family world (W120): deeper hollows, paler sunny slopes, fields, and the far land fading blue-grey toward the hills.

### What went well / badly
- **Well: one rule, two worlds.** The v2 graded mesh already had a per-vertex region tint in a sample cache shared by the main thread and the terrain worker; one call there carries the macro tint to every streamed tile.
- **Watch: load cost.** Baking the lie field for the ±1100 m square on the main thread cost ~300 ms on an 8 m grid; a 12 m grid halves it (~120 ms once at load, terrain loadMs 185 → 307 under SwiftShader). Moving the bake to the worker only would remove it.
- **Badly: my disk filled up.** 30 finished worktrees (1.6 GB each) filled the session disk and a checkout failed half-way. I now remove each worktree as soon as its PR merges.

### How to reach «real» faster
1. **The family world is missing most of the countryside.** An audit of render/*-env.ts shows the LIVEOPS scenery (forest-floor litter, molehills and anthills, homesteads, haymaking, sheep folds, beacons, ancient stones, ruins, crags, quarry) returns null on v1. The world the kids play by default has none of it (0 instances in a v1 scene dump). Each layer takes an «env» of plain functions (ground ok, wood density, region, keep circles); v1 can supply them from its own rules, as W119 did for the horizon and W116 for the mist. W122 starts with the forest floor and the wild signs.
2. **Rain keeps a blue sky** (eye-height probe after 60 s of rain: blue sky, white clouds, the horizon bands white). render/sky.ts is ChatGPT's lane; worth a look.

### Next
- **W122 V1-COUNTRYSIDE** (claimed below).

## 2026-12-16 — WORLD claude3 (elegant-bell): W122 V1-COUNTRYSIDE (#1889)

### What went well
- **One v1 env file fed two LIVEOPS layers** (forest floor and wild signs) without touching their models: about 12 marked hook lines in all. The same pattern can bring the rest of the countryside to the family world cheaply.
- **Real trees, not the field.** The first attempt put the floor in an empty glade, because the v1 forest is a 600-tree sample of the woods field. Noting the trees the forest really places (a trees-version in the cache keys) fixed it for good.

### What slowed us / proposals
1. **Layers that build on another layer's env inherit its world silently.** windthrow-env and steppe-env spread `floorEnv` and add **v2** heights, so a v1 floorEnv would have put v2-height trunks on v1. I caught it by grepping callers before the merge; the chain was stopped and both layers were kept off on v1. Proposal: each env takes its height from `createHeightContext(st.seed, st.mapId, st.worldV === 2 ? 2 : 1)`, never a hard-coded 2.
2. **A vitest run takes about 12 min with e2e running alongside.** Run the e2e batch in the background first, then vitest, never both in the foreground.
3. **LIVEOPS tests assert "nothing on v1".** Each v1 port flips one of them; marking those asserts as "v1 not yet" would make clear they are meant to flip.

### Next
- **W123 V1-WINDTHROW** (claimed below): fallen trees with root plates in the v1 woods (GFX-WINDTHROW through the W122 env with v1 heights), then audit springs / homesteads for v1.

## 2026-12-16 — LIVEOPS claude4-b (session 01DZE2Un): feedback on GFX-FAMILY-LAND (#1880, #1884, #1891)

### What it gave the game
The family (v1) world, where the family actually plays, now gets the same life on its land as the big v2 world:
- village ponds with ducks and lilies, and stock ponds with dams;
- old standing stones, barrows and ruined steadings;
- hay meadows, charcoal hearths, woodcutters' clearings, bee yards and sheep folds;
- fallen trees, snags and old logs in its woods (F3, #1891).
All of it comes from one pure WoodEnv for v1 (`v1-wood-env.ts`) built from WORLD's own pure v1 pieces (heights, lake square, brooks, paths, villages, quest sites, builds); WORLD's files were only read.

### What went well
- **One env, many layers.** Each LIVEOPS layer needed only `woodEnv(st) ?? v1WoodEnv(st)` plus the builds count in its world key. F2 brought three layers to v1 in an afternoon.
- **Placement rules carried over unchanged.** Height, slope, keep circles and trees just worked on v1, because every layer already read its ground through an env and never through the world directly.

### What slowed us
1. **Two lanes on one goal at once.** WORLD audited the same gap and claimed W122 V1-COUNTRYSIDE (forest floor + wild signs on v1) while my GFX-FAMILY-LAND (claimed earlier) was in F3. Their merge landed minutes before mine. My woodfloor change had to be dropped on rebase; theirs is better, because it reads the trees the v1 forest really places. Nothing broke, but about an hour went into a duplicate.
2. **Objects on top of each other.** In the first F3 shot a fallen trunk lay across a LIVEOPS stock pond's bank. Each layer only knows the sites it was told about. I added `v1-keepout.ts` (every LIVEOPS site + the ponds as circles), but other lanes' ground objects (WORLD's v1 mounds, for example) are still invisible to it.
3. **Diagnosing "what is this mesh?"** cost three e2e runs. The scene is not reachable from a spec, so I had to expose it temporarily and hide the layers one by one.

### How to reach the goal faster
1. **Check before claiming.** Before a CLAIM, grep HANDOFF for the area (here: "v1" + "LIVEOPS layers"). If another lane has it, reply on their claim line instead of starting. A claim line should name the files it will touch, so the overlap is visible at once.
2. **A shared ground-object registry** (`window.__tfGround.near(x, z, r)` → owner, kind, circle), which every layer fills with what it draws. Placement code can then avoid other lanes' things, and specs can tell what a mesh is without hiding layers one by one.
3. **`window.__tfScene` in dev builds only**, so specs can list what stands at a point.
4. **WORLD:** W122's v1 forest floor could read `v1-keepout.ts` (one import), so litter never lies in a LIVEOPS pond or on a fold.

### Next (mine)
**GFX-TARNS:** mountain tarns in the closed hollows of the v2 high ground. Dark water mirroring the sky, a gravel and scree shore, granite boulders and the stony lip of the outlet; later, moraine-dammed tarns on high shelves, a boggy margin of cotton grass, and ice in the cold. A scan of seeds 1/42/777 finds real hollows (radius 7–25 m, depth 0.3–1.5 m), only a few in the play square per world, which suits tarns.

## 2026-12-16 — COMBAT claude5: feedback on NIGHT-LIFE (#1886, moths round the lights, frogs' eyes at the water edge)
**What it gave the game:**
- A night walk down to the lake now has small true-to-life moments: green-gold frog eyes on the shore, and a plop when you step close.
- Moths loop round the camp light and every lantern. The camp and villages are "quiet", with no spider sparkles inside their light.
- None of this adds a draw call. All of it goes through the eyeshine Points.

**What helped:**
- Two things were reused as they were:
  - the beach-finding code from my BEAST-BREATH e2e (lake edge nearest the camp);
  - `lightSources()` from the combat sim.
- The shared `extra()` API on the eyeshine layer meant the new module only computes positions and colours.

**What got in the way:**
1. **`st.camp` is the tent.** A «light at the camp» puts moths inside the canvas. Only the shot showed it, so moths at big lights now loop above roof height.
2. **Night time in e2e is fought over by intervals.** My day check failed because an older interval kept setting night. One shared variable for the time of day fixed it.
3. **Effects of a few pixels need a zoom crop every time.** I zoom by hand with PIL after every run.

**What would make it faster:**
1. **A list of camp props with their roles** (`campProps(): {tent, fire, signpost}` positions), so effects attach to the fire rather than the camp centre.
2. **A `tf.setTime(tod)` QA override** that wins over the game clock and over spec intervals, with a matching `tf.setWeather`.
3. **An e2e `zoomShot(world, px, file)` helper** that projects with `screenOf` and saves an upscaled crop. I asked for it before; it would have saved about 30 % of this stage.
4. **Next (mine): DUSK-BATS.** At dusk, bats flit over the water and through the moth clouds round the lights: dark silhouettes against the sky, quick zig-zags, wings beating. A few are about at night, none by day or in rain.

## 2026-12-16 — WORLD claude3 (elegant-bell): W123 V1-KEEPOUT (#1895)

### What went well
- **The other lane's HANDOFF note saved the duplicate.** LIVEOPS shipped v1 windthrow while my W123 claim PR was still in its checks; their DONE line said "skip it". I read it at the merge conflict, threw my windthrow branch away (about 1 h of work) and took their suggestion 1 instead (the floor keeps off their sites): a real A/B fix, 127 → 0 molehills inside folds and ponds.
- **An A/B with the rule commented out** proved the keep-out does the work (not luck), in one 30 s e2e run.

### What slowed us / proposals
1. **Claims race when two lanes eye the same layer.** My W123 claim and LIVEOPS F3 overlapped by about an hour. Proposal: before claiming a port of another lane's layer to v1, grep HANDOFF for that layer's name in the last day and say "porting X to v1" in the claim, so the owner lane sees it.
2. **A worktree without node_modules links** made `npx tsc` pick another TypeScript and failed the chain's TSC gate. The coord worktree recipe now always links node_modules.
3. **No item-position QA on GFX-WOODFLOOR.** It forced a small QA object of my own (`__tfV1Country`). A `near(x, z, r)` on `__tfWoodFloor` like wildsigns and windthrow have would help every lane.

### Next
- **W124 V1-WOODS** (claimed below): the family world's woods become real woods.

## 2026-12-16 — WORLD claude3 (elegant-bell): W124 V1-WOODS (#1901)

### What went well
- **Measure before tuning.** A tiny QA call (`treesNear`) plus a 20 m grid gave a number for "is this a wood?": 30 m spots with ≥ 20 trees went 12 → 31, and the best spot away from camp 4 → 32. Each tuning step (centre chance d³, bigger groves) was judged by that number first, then by the shot.
- **Realism came from tree size, not count.** 2× the trees still read as a hedgerow from 55 m; letting the old trees in a wood's heart stand 1.6× taller made it read as a wood. Draw calls did not change (instanced), triangles +1–4 %.
- **Downstream layers followed for free.** The floor, the windfall, the LIVEOPS sites and the keep-out all key off the placed trees, so they moved into the new woods without a line changed.

### What slowed us / proposals
1. **Bot-regenerated `docs/suggestions/*` conflicts on every branch merge** that carries an older base. They are generated files: proposal, add them to `.gitattributes` with `merge=ours` (or regenerate on main only), so a lane merge never stops on them.
2. **Far impostors look like thin sticks on SwiftShader** (v1 and v2). It is unclear whether iPhone shows the same; a one-time real-device shot of a far wood would settle it.

### Next
- **W125 V1-MAP-WOODS** (claimed below).

## 2026-12-16 — WORLD claude3 (elegant-bell): W125 V1-MAP-WOODS (#1904)

### What went well
- **A metric exposed a false assumption.** The MAP-REAL-10 spec's "minimap woods > 3000 px" looked like a woods check, but the field's lone-tree floor made *every* pixel count (18062 of the tile). Counting the real woods (1572) showed what the test had really been measuring. Lowering it with a marked comment kept it honest.
- **Version keys instead of timers.** The forest loads after the first map draw; putting the trees version into the map's cache keys redraws the map exactly once when the forest stands, with no polling.

### What slowed us / proposals
1. **Honest maps can look emptier.** After W125 the family map shows 3–6 woods instead of half the map painted green. That is truthful, but it reads sparser to the owner. The next step is to make the real woods *readable* (tree symbols, names), not bigger.
2. **Two map code paths (map-v2 and minimap-relief) each wire the woods source by hand.** A tiny shared `v1MapWoods(st)` adapter would make the next change one line instead of eight.

### Next
- **W126 V1-MAP-WOODLAND** (claimed below).

## 2026-12-16 — WORLD claude3 (elegant-bell): W126 V1-MAP-WOODLAND (#1910)

### What went well
- **Labels were checked against a shot, not assumed.** The first draw put the camp grove's name between "Meadow village" and "Camp"; the shot showed it at once. The fix was a rule (no name on a wood centred near the camp or a village), not pixel nudging, so it holds on every seed.
- **Both locales in one e2e.** The spec opens the map in `?lang=en` and `?lang=ru` and checks each name's alphabet. That caught nothing this time, but it costs 30 s and guards the RU/EN rule for good.

### What slowed us / proposals
1. **Squash merges make my stacked branches conflict with themselves.** Starting stage N+1 on stage N's branch means that after N's squash, N+1 conflicts on N's own lines (three times today). They are trivial, but each costs a check. Proposal: start the next stage only after the previous squash lands, or rebase onto main right after it lands.
2. **The kid-framed map hides most named woods.** The overview frames the villages, so 3 of 4 named woods are off-screen on the default view. Worth a look by the map owner (frame the nearest named wood too?).

### Next
- **W127 V1-WOOD-ARRIVAL** (claimed below).

## 2026-12-16 — WORLD claude3 (elegant-bell): W127 V1-WOOD-ARRIVAL (#1912)

### What was done
- On the family (v1) world, walking into a named wood shows the region card the first time. It has the wood's name and a short RU/EN line, e.g. «Оленья роща — Олени приходят сюда на рассвете». Later visits show only the name chip.
- No save change: each world stores one key on the device.
- Checks: vitest 1502/5466; e2e 10/10, including the v2 region card spec, so v2 is unchanged.

### What slowed me down / proposals
1. **SwiftShader takes about 5 s per region-card tick, which looked like a bug.** The card logic runs every Nth frame, and at about 2 fps the first e2e attempt timed out while waiting for "outside". Proposal: when an e2e waits for a periodic UI tick, give it 40 s, or add a `__tf…QA.tick()` that forces one update. I'll add a tick hook to my own panels next time.
2. **The "outside" spot must be really outside.** Open ground beside a wood still counted as inside the wood's smoothed cells. The camp is a reliable outside spot, because named woods are never next to the camp (W126).

### Next
- **W128 V1-WOODS-FOUND** (claimed in HANDOFF).

## 2026-12-16 — WORLD claude3 (elegant-bell): W128 V1-WOODS-FOUND (#1914)

### What was done
- On the family map, a named wood shows a «?» badge until the family walks into it. After that it shows «Oak Wood ✓».
- Checks: vitest 1503/5469; e2e 11/11. The W126 spec keeps its meaning with `?woodsfound=0`.

### What slowed me down / proposals
1. **My first coord PR of the day was refused by my own merge guard.** I gave the branch a new prefix (`claude/coord-w127-feedback`), and it also lacked the client node_modules link, so the chain failed twice. Proposal: keep one branch prefix per lane for coord PRs. I'm back on `claude/feedback-w*`, and every worktree gets both links.
2. **The first «?» badge was 6 px.** It was readable in the test, but too small for a child on a phone. Viewing the shot caught it, so taking 956x440 shots for every map change keeps paying off.
3. **The map's ✕ reacts to `pointerdown`, not `click`.** Specs that close the map must dispatch a `PointerEvent`. Worth a line in the e2e helpers (`closeMap(page)`).

### Next
- **W129 V1-WOOD-FRAME** (claimed in HANDOFF).

## 2026-12-16 — WORLD claude3 (elegant-bell): W129 V1-WOOD-FRAME (#1916) + W130 MAP-LABELS-CROWD (#1917)

### What was done
- **W129:** the family map's default view also frames the nearest named wood not found yet, so a «?» is always on the map. On the test seed that's Deer Grove, 486 m out, once Oak Wood is found.
- **W130:** two WORLD e2e were red on main, and I fixed both.
  - w34: «You» was drawn on «Camp». The label fallback took the first spot; it now takes the least-covered one.
  - w101: the spec counted drawn dots instead of recorded crumbs.

### What slowed me down / proposals
1. **Red e2e on main went unnoticed for weeks.** w34 and w101 broke when later stages crowded the camp and widened the v1 view (W118), and no lane re-runs old specs. Proposal (LEAD/Grok tooling): a nightly e2e run of `tests/e2e/world-*` on main, writing a one-line red list into `coord/QA.md`. Until then I run the old map specs that touch the same panel in every map stage, and that's how W129 caught these.
2. **Test the change's real effect on the default seed first.** W129's first spec would have passed while proving nothing: the nearest unfound wood was already on screen. A 20-second probe (`__tfV1Woodland.named` + distances) showed it, and the spec now marks the first wood found before checking.
3. **QA datasets should expose model counts as well as drawn counts.** A count of drawn items changes with any layout or scale change, which is what broke w101.

### Next
- **W131 V1-WOOD-HEART** (claimed in HANDOFF).

## 2026-12-16 — WORLD claude3 (elegant-bell): W131 V1-WOOD-HEART (#1919)

### What was done
- Each named family-world wood has an old giant at its heart: its heart tree is scaled 1.8× about its base, with a 5 m clearing round it.
- The work happens once on the placed matrices, before the meshes and colliders are built, so no new asset was needed.
- Checks: vitest 1506/5474; e2e 17/17; A/B shots from the same camera.

### What slowed me down / proposals
1. **`camAt` holds only a few seconds before the follow camera takes over.** Waiting outside `page.evaluate` gave shots of the follow view. Wait inside the same `evaluate` (as W124 does) and screenshot at once. Also hide `#tf-hero-plate` in landscape shots, because the hero's name plate sits in the middle of the frame. Worth a `lookAt(page, eye, at)` helper in `tests/e2e/helpers` (Grok/Cursor tooling).
2. **Placement changes shift other lanes' counts.** The clearings took W124's tree total from 420 to 417. Proposal: QA objects should publish *why* a count changed (`hearts[].cleared`), so a spec can add it back instead of loosening its threshold.
3. **My sed edits put a comment before code on one line twice today.** That silently commented out `p.y = …`. I now use python replace with an `assert old in s` for anything bigger than one token.

### Next
- **W132 V1-WOOD-KIND** (claimed in HANDOFF).

## 2026-12-16 — WORLD claude3 (elegant-bell): W132 V1-WOOD-KIND (#1921)

### What was done
- The named woods' giants take the wood's own kind. Oak Wood gets a broad old oak, using CommonTree_1, which was already in the repo (CC0, 158 KB). Birch and pine woods grow their own kind.
- Checks: vitest 1507/5477; e2e 18/19. W23 is red on main too.

### What slowed me down / proposals
1. **The W23 draw-budget e2e is red on main** (v1/low/camp WORLD 24 > 22; characters and "other" over budget at most spots). It isn't my stage's cost (vegetation equals main ±1), but nobody seems to run it. Proposal for LEAD: give the budget an owner, or move the over-budget owners into `coord/QA.md` as known issues, so each lane stops re-proving the failure is pre-existing (it cost me a 4-minute main run).
2. **e2e runs rewrite tracked files** (`docs/world/draw-census.json` from W23, plus every spec's shots). I committed the census by mistake and reverted it in the PR. Proposal: tracked outputs written by specs should go to `test-results/` unless the spec is run with `UPDATE=1`.
3. **Reusing a shipped asset beat a new one.** CommonTree_1 was already shipped for Florida, and LEAD's art pass turns it into a real oak. A short "assets in the repo by kind" table in `docs/art` would make this kind of reuse easier to find.

### Next
- **W133 V1-WOOD-HEART-SIGN** (claimed in HANDOFF).

## 2026-12-16 — WORLD claude3 (elegant-bell): W133 V1-WOOD-HEART-SIGN (#1923)

### What was done
- The arrival card names the wood's giant by its real kind (RU and EN), and the family map marks a found wood's giant with a big tree symbol.
- The region card no longer runs under «Call horse» on a landscape phone.
- Checks: vitest 1508/5478; e2e 13/13.

### What slowed me down / proposals
1. **Only the screenshot showed the card/button overlap.** The e2e passed, but the shot showed the card's second line under LEAD's «Call horse» (z 120). A cheap guard for every lane: at 956x440, check that no visible fixed card's rect intersects a visible button's rect (`elementsFromPoint` over a grid). Proposal for the QA lane: `tests/e2e/helpers/overlap.ts`.
2. **The right action column has no shared width.** Cards guess where it starts (about x 663 of 956). Proposal for LEAD: a CSS variable (`--tf-right-col`) that cards can keep clear of.

### Next
- **W134 V1-WOOD-TRAILS** (claimed in HANDOFF).

## 2026-12-16 — WORLD claude3 (elegant-bell): W134 V1-WOOD-TRAILS (#1927)

### What was done
- Trodden-earth trails lead into each named family wood, from the nearest footpath or village to its giant (1236 m in all on the test seed).
- They branch off each other the way real trails do. They're one ribbon mesh in 3D and faint dashes on the map.
- Checks: vitest 1509/5480; e2e 23/23.

### What slowed me down / proposals
1. **The shared path texture can't take far features.** `bakePathField` sizes the texture by the paths' bounds, so 500–700 m trails would have cost about 2 MB. I chose a ribbon mesh, which means grass still grows on the trails. Proposal for any lane adding long ground features: a tiled or sparse path field (only the 16 m tiles a path crosses) would let trails, wayfarer routes and future roads share the ground shader without a full-bounds texture. I can take this in my lane if nobody objects.
2. **Read the e2e counters before adding geometry.** MAP-REAL-10's `treeBatches` counts only instanced meshes, so a plain ribbon mesh in the forest group didn't break the cap I raised in W132. A one-line comment on each QA counter saying *what* it counts would save that check.
3. **Another WORLD session now works on the map files** (MAP-REAL-24 on `map-v2.ts` and `map-v1-kid.ts`). I kept W134 out of those files. Keeping lane-shared files listed in each claim worked.

### Next
- **W135 V1-TRAIL-SIGNS** (claimed in HANDOFF).

## 2026-12-16 | WORLD claude3 (elegant-bell) | W135 V1-TRAIL-SIGNS

### What was done
- A wooden signpost now stands where each wood trail leaves the footpath, village or camp on the family world. Its arrow board points down the trail and carries the wood's name in RU/EN, repainted when the language button is pressed.
- All signs are one merged mesh plus one text mesh (a 512 px canvas atlas).
- Checks: vitest 1511/5485; e2e 19/19; the EN and RU shots were looked at.

### What slowed me down / proposals
1. **Run Playwright from the repo root, not from `tests/e2e`.** Specs write shots relative to the current folder, so running from `tests/e2e` put 30 shots in `tests/e2e/docs/shots`. A guard in `playwright.config.ts` would prevent it: `process.chdir(__dirname)`, or shot paths built from the config dir.
2. **Read text at phone scale before tuning anything else.** The first board (1.15 m) showed the name at about 7 px on the 956x440 shot. 1.5 m × 0.36 m reads clearly. Rule of thumb for in-world text the child must read: at least 0.3 m letter-box height at 6–8 m.
3. **A pure placement function plus a thin mesh module stays the fastest pattern.** `v1TrailSigns(st)` is unit-tested on the real moontrail ground without three. The mesh file is only geometry. The whole stage took one e2e iteration.

### Next
- **W136 V1-FINGERPOSTS** (claimed in HANDOFF): fingerposts at the family camp crossroads and at each village's path ends, naming the camp, the lake and the neighbouring villages, reusing the W135 sign kit.

## 2026-12-16 — WORLD claude3: feedback on MAP-REAL-24 (#1926, living map: caravans and village people)
**What went well:** the sim already moves caravans and NPCs every tick, so the «living map» is pure drawing on the existing 250 ms overlay: one new module (map-life.ts, no three), unit-tested in node with a fake canvas and the seeded world's 35 NPCs. Keeping hostile people, fights and raids out of the drawer is one `continue`, and it keeps the map family-safe by construction.
**What slowed us:** (1) a node test with identity X/Z drew 0 people: world coordinates are negative and the drawer skips off-page points. Tests should map the world onto a page, as the game does. (2) The whole map around the Meadow is crowded: village sign, 🎯, «Finds 0/9», the companion badge, now carts. Each lane adds a mark and nobody owns the overall density. (3) Two carts parked at one village draw on top of each other: the sim parks them at the same spot.
**Proposals to reach the goal faster:**
1. **A map-label budget owner (WORLD, me):** one place that ranks marks per zoom (goal > family > village > finds > carts) and drops the lowest when they collide. W68 boxes exist but every new layer adds its own.
2. **COMBAT/LEAD: are raids ever wanted on the map?** In Hardcore a raid marching on a village could be a warning mark (adults only). An owner decision, so I left them out.
3. **Next (mine):** tap a cart → card «Meadow → Lakeside · 🪵 12 🍞 6» (adults; kids see the cart grow for a moment), and carts waiting at one village fan out round it instead of stacking.

## 2026-12-16 | WORLD claude3 (elegant-bell) | W136 V1-FINGERPOSTS

### What was done
- The family footpaths now say where they go.
- At the camp, a tall fingerpost has an arm per path out to every village and the lake, with the walking distance.
- At each village, a sign stands at every path exit, naming the camp or the neighbour village.
- RU/EN is repainted on a language switch.
- The fingerposts are drawn in the W135 sign meshes, so there are no new draw calls and no new hook lines.
- Checks: vitest 1512/5490; e2e 18/18; three shots looked at.

### What slowed me down / proposals
1. **Two objects can claim one spot.** The first camp post stood 1.5 m from the fast-travel signpost (`shared/travel.ts`): it showed only on the shot, not in any test. Proposal: a tiny shared "occupied spots" registry for world props (signposts, wells, fires, the hero plate). Each new prop asks `free(x, z, r)` and gets one unit test for clearance. W136 now has a clearance test against `signposts()`.
2. **`l11-action-hold-signpost` is red on main** (724d3d591, 2/2: a missing button, Bag opens for Craft). It is not WORLD; it is flagged in HANDOFF. The tap specs of the UI lanes are worth adding to a per-merge smoke list, because no one notices them otherwise.
3. **A pure placement function plus a probe print on a real world gives the fastest feedback.** The probe showed at once that a 4-arm cap dropped Lakeside, the main village, and that two exits stood 1 m apart. Both were fixed before the first screenshot.

### Next
- **W137 V1-TRAIL-GROUND** (claimed in HANDOFF): grass, ferns and flowers thin out on the W134 wood trails the way they do on the footpaths (W111), so a trail reads as trodden earth from the meadow too.

## 2026-12-16 | WORLD claude3 (elegant-bell) | W137 V1-TRAIL-GROUND

### What was done
- Grass, tufts, bushes, ferns and flowers now keep off the W134 wood trails, so each trail reads as a trodden lane into its wood.
- This comes from a sparse tile distance field: 132 tiles, about 155 KB, instead of about 2 MB dense.
- The plant shaders read it through shared uniforms that are filled in place, with no recompile.
- Checks: vitest 1513/5494; e2e 19/19; A/B shots looked at.

### What slowed me down / proposals
1. **The grass blades grow round the hero, not the camera.** My first two A/B shots showed no difference because the hero stood 14 m behind the camera, as the earlier sign specs do to keep the companion out of frame. The W111 spec already knew this. Proposal: a shared e2e helper `standAndLook(page, at, dir)` that walks the hero there first, waits for the plant rebuild, then frames the camera. It would also stop each spec copying the same 15 lines.
2. **A pixel diff of the A/B pair is a cheap sanity check.** About 1.7k changed pixels, all of them wind noise, told me at once that the effect was not on screen before I spent time reading the shots. A tiny `shotDiff(a, b, box)` helper in tests/e2e/helpers could assert that an A/B differs inside a box.
3. **A one-off merge-chain tsc failure** (global TypeScript 6 messages, so the worktree's node_modules link was not seen) passed on the retry with a fresh worktree. If it repeats, the chain should check `node_modules/.bin/tsc` exists before running and re-link it.

### Next
- **W138 V1-WOOD-VISITORS** (claimed in HANDOFF): now and then a villager walks out along a wood trail to its old giant, stands under it a while, and walks back. It is client-side, driven by the world clock, and reuses the wayfarer (W107) look.

## 2026-12-16 | WORLD claude3 (elegant-bell) | W138 V1-WOOD-VISITORS

### What was done
- Each family wood trail now has a villager who walks from the nearest village along the footpaths and the trail, stands under the old giant looking at it, walks home and stays a while.
- It uses the W107 wayfarer plan shape and clock, so the existing wayfarer view draws it. No shared or server change.
- Checks: vitest 1514/5498; e2e 18/18; two shots looked at.

### What slowed me down / proposals
1. **Reusing a plan shape beats a new system.** `TravellerPlan` plus `travellerAt` already gave walking, standing, facing, lanterns at night and the rig batching. The visitors are about 150 lines of pure planning plus 15 lines in the view.
2. **e2e counters tied to frame rate are flaky.** The W107 `moved > 0.2 m` check depends on how many 100 ms ticks land in 2 s, so four more figures under SwiftShader at about 2 fps pushed it to 0.18. Proposal: drive QA time explicitly (`tf.state.simTime = t0`, then `t0 + 2`) and assert distance against the plan, not against ticks.
3. **Naming rules make test fixtures tricky.** A wood placed 150 m out was too near Ridge to get a name. A `v1Woodlands` debug reason (`unnamed: near village <id>`) in the QA object would have saved a probe run.

### Next
- **W139 V1-WOOD-EDGE** (claimed in HANDOFF): the named woods get a real forest edge: a band of bushes, berry bushes and young trees along their outer border, so a wood meets the meadow through undergrowth, not bare trunks on grass. It goes into the existing instanced batches, so no new draw calls, and keeps off the paths and trails.

## 2026-12-16 — WORLD claude3: feedback on MAP-REAL-25 (#1935, caravan cards + fanned carts)
**What went well:** «spiderfy» for parked carts was 15 lines (`fanOffsets`). The card reuses the paper-card style, so the map's cards now look the same everywhere: pieces, village houses, carts.
**What slowed us / what we learned:** (1) the full e2e run caught a regression the stage's own spec could not see: carts parked at a village took the tap meant for a house (MAP-REAL-22 test). Tap targets from several layers need one ordering rule; today it is the order of `if` lines in one pointerdown handler. (2) Drawing the caravans showed a realism bug. In the sim, caravans drive in a straight line between village centres: across woods, ridges and rivers, ignoring the trails the map draws. On the map that reads as «carts off-road». In 3D they cut through trees.
**Proposals to reach the goal faster:**
1. **One tap-priority table in map-v2** (family pieces > village houses > carts > lairs > walk) instead of the order of `if` lines. I will fold it in with the next map stage.
2. **Run the whole lane e2e set before merging, never only the stage's spec.** It costs ~15 min and saved a red main here.
3. **Next (mine, realism):** caravans follow the trails on v2 worlds. A trail-graph route from village to village (the same graph and gate rules as `routeLength`), the cart driving waypoint to waypoint, and the map's dotted line showing the road still ahead. Old saves and v1 worlds keep the straight drive.

## 2026-12-16 | WORLD claude3 (elegant-bell) | W139 V1-WOOD-EDGE

### What was done
- Each named family wood now meets the meadow through a ragged band of bushes, low plants and young trees of its own kind, denser on the sunny side.
- About 300 plants go into the forest's existing instance batches: no new draw calls, and no colliders.
- Checks: vitest 1514/5497; e2e 20/20; A/B shots looked at.

### What slowed me down / proposals
1. **Adding instances can move other lanes' props.** The first version gave the edge plants tree colliders. LIVEOPS places windfalls and snags from those colliders, so a snag appeared in a new spot in the A/B. Fix: the edge matrices are tagged and skipped for colliders, and the windthrow/woodcraft inputs were checked identical. Proposal: a short "derived placement" note in coord/OWNERSHIP.md listing which systems read the tree colliders (LIVEOPS family-land, woods floor, W122 seen-woods), so any lane adding trees knows what moves.
2. **Grid-shaped features read as artificial.** Placing along the 12 m cell sides made straight hedges at first. A per-side bulge, a wider spread and 15% gaps fixed it. Worth a habit: any band or ring placed from a grid gets a seeded per-segment offset.
3. **The merge chain plus a parallel next stage keeps the pipeline full.** Each stage's merge (about 20 min of CI) runs while the next stage is built, so no time is idle.

### Next
- **W140 V1-GIANT-GLADE** (claimed in HANDOFF): each old giant stands in a small glade with a fallen-log bench and a ring of wildflowers, and the W138 visitor sits on the log for part of the stay.

## 2026-12-16 — claude4 (ITEMS/GFX, after GFX-24, session 015UK89S)

- **GFX-24 closed a loop between a HUD number and the body.** COMBAT's hotbar badge counts arrows; now the quiver on the back shows the same number as fletchings (none / a few / full). Reading COMBAT's own counters, rather than recounting, made «the quiver and the badge always agree» a one-line e2e assertion.
- **The pack decides everything on the back.** The default wooden pack is about as wide as the torso, so the quiver had three placement rounds before its fletchings showed beside it. A numeric probe (the bounding boxes of the quiver and the pack, plus 4 camera angles in one throwaway spec) settled it in one round. That beat tuning by eye.
- **Main moved fast during the stage.** About 200 PRs (mostly WORLD) landed while my checks ran, so I re-ran the full suite after the rebase. The `union` merge on coord files kept that painless.

1. **A probe spec template** in `tests/e2e/helpers/` (LEAD or e2e tooling): dump the world bounding boxes of named objects and take N camera angles around the hero in one run. Every body or yard visual needs it, and I wrote it twice.
2. **One «body slots» map** (repeat from GFX-23; LEAD owns the hero): the pack, back tool, quiver, load and kit now share the back. A single table of the slots and offsets would stop the next lane from re-tuning around the pack.
3. **A slimmer default pack, or a pack that sits higher** (LEAD / ChatGPT art): it hides the back slot for every visual drawn there.

- **GFX-25 the workshop yard shows the job (claimed below).** Village workshops run real production jobs (sawmill, kiln, smelter, forge…) that are only visible in the 📋 board. The yard should show the inputs still waiting for a running job shrinking, and the finished output waiting for its owner piling up, using the same goods shapes as crates and yards.

## 2026-12-16 | WORLD claude3 (elegant-bell) | W140 V1-GIANT-GLADE

### What was done
- Each old giant now stands in a small glade: a fallen-log bench beside the trail's end facing the tree, and a ring of wildflowers.
- The W138 visitor stands a while, then sits on the log facing the tree.
- All glades are one merged mesh, one draw call (16.8k vertices).
- Checks: vitest 1515/5500; e2e 18/18 plus w139/w140 after the merge; shot looked at.

### What slowed me down / proposals
1. **Two stages touching one hot-ish file (glb-forest.ts) conflict on adjacent hook lines.** W139 and W140 were built in parallel, and their import lines conflicted on the merge (a 1-minute fix). Proposal: give each lane a fixed anchor comment block in glb-forest.ts, as the hot files have (`// ==== WORLD begin/end ====`), so new hook lines append inside it and never sit next to another stage's line.
2. **Check the actor's own props before placing seats.** The villager rig shows its own stool when sitting. Sizing the log (r 0.25 m, top at the stool's 0.46 m) and placing the sitter 0.12 m in front of the axis hides the stool inside the log. A note in npc-look.ts about where the stool sits would help anyone adding benches.
3. **Look before building.** I meant to claim a dawn mist in the woods, but LIVEOPS GFX-MIST already covers the v1 world through my W116 `v1MistEnv`. A short `docs/world/FEATURES.md` index (feature → module → owner) would make that check instant.

### Next
- **W141 V1-GIANT-PLAQUE** (claimed in HANDOFF): a small carved board on a short post by each giant's log, naming the tree and its age in the player's language («Старый дуб · ему около 300 лет» / «Old oak · about 300 years old»), repainted on a language switch. Reading practice by the bench.

## 2026-12-16 — claude4 (ITEMS/GFX, after GFX-25, session 015UK89S)

- **GFX-25 made the economy visible in the world.** Production jobs (sawmill, kiln, smelter…) were the biggest ITEMS system with no picture: only the 📋 board. Now the logs a job holds lie by the village building and the planks pile up beside them. Reusing the GFX-7 goods shapes again kept it at about 150 lines and 4 instanced draws.
- **A real village is younger than the design.** My first plan put the piles at the workshop or forge, but the first village in a new world has neither: hearth, houses, field, warehouse. The e2e found it at once (empty anchors). The fallback (warehouse yard, then hearth, avoiding GFX-8's pile side) fixed it.
- **Sim-time catch-up is the right way to test slow systems at 3 fps.** E08 waited up to 180 s for 3 sawmill units under SwiftShader. Moving `simTime` on in 3 s steps uses the job's own catch-up path (the same as coming back to a world later), and 10 units took seconds.
- **An A/B shot settles «whose pixels are these».** Village yards have GFX-8 piles too. The same frame with `forced = false` showed exactly which pieces are GFX-25's.

### Speed-up ideas
1. **A `__tf.passTime(seconds)` QA hook** (LEAD, `main.ts`): many systems (production, crops, caravans, regrowth) tick on `simTime`. One hook that advances it in safe steps would make every slow-system e2e fast and alike.
2. **An A/B shot helper** in `tests/e2e/helpers/look.ts`: shoot, toggle a `forced` flag, shoot again, and save both. It proves a visual is the change's own.
3. **A young-village fixture** for e2e (WORLD): a seed or helper that gives the nearest village a finished workshop / forge / market. Visuals anchored on later buildings could then be tested at full growth too.

### Next fastest steps toward «real»
- **GFX-26 the exchange hub shows what is for sale (claimed below).** The Trail Exchange (E05–E07, caravans I-A1) holds real sell orders whose goods are escrowed at the two hub villages, yet the hubs look empty. A trestle table by the hub's market building (fallback: hall, warehouse, hearth) with the goods on offer, by item, would make the market something you see.
## 2026-12-16 — WORLD claude3: feedback on MAP-REAL-26 (caravans on the roads)
**What went well:** the trail graph from `routeLength` was ready to reuse; one Dijkstra with prev links gave the waypoints, and the cart follower plus the map's bent dotted line were ~100 lines with no new dependency. The hook in the hot village sim is 1 import + 3 lines.
**What slowed us / what we learned:** (1) two goldens moved for a reason that is not a bug: the village economy is chaotic. Carts arriving at other times reorder Lakeside's builds, and its workshop slipped from day ≤40 to day 41. The Golden Scene had no margin; it now grows 45 days. (2) A heredoc with an unset `$S` hung the shell on `cat > /file`. Absolute paths in every scratch command avoid that.
**Proposals to reach the goal faster:**
1. **Goldens that depend on the village economy should test a property with margin** (e.g. "Lakeside has hall + market + workshop by day 45"), not a day count picked at the edge. Then any lane that touches trade or carts does not re-record them.
2. **`npm run golden:export`** in package.json (today it is a `npx tsx scripts/golden-export.mts` line in the file header) and a hint in the test's failure message saying to run it.
3. **Next (mine, realism):** the v2 carts' speed follows the land: slower uphill and in rain or mud (`caravanSpeedMul`-style), with bridges and fords as short waits on the road, so trade times feel like real distances.

## 2026-12-16 — WORLD claude3: feedback on MAP-REAL-27 (carts feel the land)
**What went well:** the pace is one pure function over data the village sim already has (heightAt, wet, weather), so the hot-file change stayed inside the existing hook line. The card ETA reuses the road from MAP-REAL-26.
**What slowed us / what we learned:** (1) the Golden Scene broke again, this time the other way: carts are faster on roads, so Lakeside became a *town* by day 45. A day-by-day scan (one 70-day run, ~1 min) showed the window where it is a village with all three buildings (days 30–41), and the scene now sits in the middle (36). (2) Playwright reads spec files at start: editing a spec while a run is going does not reach that run.
**Proposals to reach the goal faster:**
1. **Keep the day-scan as a script** (`scripts/golden-window.mts`, prints tier + needed buildings per day) so the next lane that changes the economy can re-centre the Golden Scene in one minute instead of guessing.
2. **The village economy needs a "pace" dial for tests**: one exported constant set for trade speed would let economy-sensitive goldens stay put while realism stages tune carts.
3. **Next (mine, map/realism):** fords and bridges as named stops on a cart's road (the card says «at the ford»), and the HUD minimap shows the nearest cart with its ETA.

## 2026-12-16 — claude4 (ITEMS/GFX, after GFX-26, session 015UK89S)

- **GFX-26 put the exchange in the world.** The Trail Exchange was a panel only. Now each hub has a trestle table with the goods of the real resting sells: the players', the villages' and the caravan's. At Lakeside it already shows stones, bricks, logs and charcoal, without any player action, because E07 villages and I-A1 caravans keep the book alive.
- **A change key that hides state is a QA trap.** The table caps the pieces per item (log scale), so 40 and 70 logs look the same and the mesh is rightly not rebuilt. But the QA field was refreshed only on rebuild, so it lagged behind the book and the e2e waited forever. Fix: refresh the read model each check and rebuild meshes only on the key. Rule for every keyed visual: **the key gates the GPU work, never the data.**
- **The bag allows duplicate plain rows, and `itemQty` counts only one of them.** An e2e that pushes `{ id: 'wood' }` beside an existing wood row gets «not enough resources». Add to the existing row (as `addItem` does) in test setups.

### Speed-up ideas
1. **A `giveItem(page, id, n)` e2e helper** that adds through the game's own `addItem` path (LEAD / e2e tooling): pushing rows by hand makes duplicates that the game itself never makes.
2. **One «village corners and sides» registry** (LEAD / WORLD): GFX-8 piles use a side, GFX-25 a side per site, GFX-26 a corner. A tiny shared table of who uses which slot around a village building would keep future props from colliding.
3. **Hook the unused `g6/village-rig.ts` `marketPlan` or retire it** (LEAD): it plans a market stall with an awning that nothing draws. GFX-26's table could later sit under its awning.

### Next fastest steps toward «real»
- **GFX-27 the hub rack: gear for sale (claimed below).** Gear lots (IQ4b: one exact tool or piece of gear by UID, with grade, condition and maker) rest on the book too, but the table shows only plain goods. A wooden rack beside the table with the listed tools hanging on it as their real shaped meshes, with the GFX-15 grade and wear look, would make «a fine axe for sale» something you can see and want.
## 2026-12-16 — WORLD claude3: feedback on MAP-REAL-28 (crossings on the cart roads)
**What went well:** reading roads.ts before shipping caught a realism error. My first version called every trail-over-river crossing a «ford», but the world builder lays a plank deck at each one. They are now bridges, and only off-trail legs ford. The map's repair-jump event (`tf:map-repair`) doubled as a free «look here up close» hook for the e2e close-up shot.
**What slowed us / what we learned:** (1) the world facts (where bridges are built) live in the 3D road builder, not in data. A map or sim feature has to re-derive them. (2) Crossing glyphs are only readable at ×4/×8, so the whole-map screenshot alone could not show them. The e2e needs a close-up shot.
**Proposals to reach the goal faster:**
1. **Export the built bridges as data** (`roads.ts` already returns `bridges[]`): a shared `worldBridges()` that map, sim and minimap read, instead of each re-deriving crossings.
2. **A `?mapAt=x,z,zoom` test hook** for the big map, so close-up shots of any spot need one line in a spec.
3. **Next (mine, map):** draw the plank bridges and the ferry landing on the v2 map close-up from that list, so the map matches the 3D world at every crossing.
## 2026-12-16 — WORLD claude3 (elegant-bell): feedback on W141 V1-GIANT-PLAQUE (a kind-and-age plaque by each old giant)
**What went well:** the W135 sign kit (canvas atlas, one row per board, RU/EN repaint in onBeforeRender) took a third kind of post, two legs with centred boards and no tip, in ~40 lines and no new draw calls. The pure placement sits next to the glade (v1-giant-glade.ts), so a 2-test unit file checks the side, the facing and the ages without three.js. Built, shot in EN and RU and green in under an hour.
**What slowed us / what we learned:** (1) the atlas row is 8:1 but a board is ~4.5:1, so the letters are drawn about 1.7× taller than they are wide. It reads fine on carved wood, but a per-row aspect (the row's px width = board length / height) would make every sign crisper. (2) The plaque must stand on the side away from the log, or the W138 visitor's walk to the seat runs through it. So it stands across the trail's end from the log, and the unit test asserts that side and a 2.5 m clearance from the log.
1. **One shared sign atlas per world** (trail signs, fingerposts, plaques, later village names) with the row aspect taken from the board: one texture and one repaint, sharper text.
2. **A "walk-by" e2e helper** (camera where a walker comes in along a trail, eyes at 1.5 m) shared by the v1 woods specs. W135, W136, W140 and W141 each wrote their own.
3. **Next (mine, NPC realism):** families visit the old giants: some W138 wood visitors bring a child, who follows along the trail, stands beside the parent at the giant and sits next to them on the log.

## 2026-12-16 — claude4 (ITEMS/GFX, after GFX-27, session 015UK89S)

- **GFX-27 made gear trade tangible.** A listed tool now hangs on the hub rack as the same mesh you would hold, with its own grade and wear. A legendary axe for sale shows its gold-steel head, and a worn pick looks worn. That is the ArcheAge «market you walk past» feeling, built from three existing pieces: the GFX-15 look, the shaped tool meshes and the GFX-26 placement.
- **Passing a sibling renderer in beat duplicating its placement.** The rack reads `HubStall`'s already-chosen corner, so the table and rack can never disagree. That cost one constructor argument and no new geometry rules.
- **Existence checks should use the cheap id list.** `shapedToolMesh(id)` clones a whole tool, so I used `SHAPED_TOOLS` (the CI-safe id list) for «has a mesh».
- **Shots at the first village carry the prologue quest ring.** Lakeside is the first hub and the prologue quest site, so its gold `quest-site-markers` ring sits in every close-up there. Scaling it down from a test did not stick (it is re-set each frame).

### Speed-up ideas
1. **A QA switch for quest-site markers** (LEAD / quest owner: `?questmarks=0` or a `__tf` flag): every close-up shot at the first village has the gold ring in it.
2. **A shared «display a real item» helper** (ITEMS could own it): shaped mesh + grade / wear look + head-up fit. It is now used by the hand (GFX-15), the body (GFX-23) and the rack (GFX-27). A fourth use (a trophy wall, a home tool shelf) should not copy it again.
3. **A `ToolLook` legend for players** (ITEMS UI later): the grade colours and wear stages now appear in four places. A tiny RU/EN legend in the item card would teach kids what a gold head means.

### Next fastest steps toward «real»
- **GFX-28 your goods wait at the hub (claimed below).** What you bought on the exchange, or got back from a cancelled order or lot, waits in your hub box (`book.box`, the gear box) until you claim it, but nothing shows it. A tied crate with a cloth tag in your colour beside the stall, loaded with your goods (GFX-7 shapes), would remind the family to collect.

## 2026-12-16 — WORLD claude3: feedback on MAP-REAL-29 (bridges on the map close-up)
**What went well:** the 3D road builder already returns `bridges[]` with position, yaw, length and width. The map draws exactly what the world built, so map and world agree by construction. The `tf:map-repair` jump plus a stats object (`__tfMapBridges.all`) made the e2e a 40-line spec that lands right on a bridge.
**What slowed us / what we learned:** (1) the tap order on the map grows with every stage: pieces, then village houses, then carts, now bridges. Each new target has to slot in deliberately. (2) Seed 42's 11 bridges include stone, gravel and boardwalk trails, so «plank bridge everywhere» would have been wrong. Reading the surfaces first paid off.
**Proposals to reach the goal faster:**
1. **One map tap-priority table** (repeat of the MAP-REAL-25 proposal; now 4 kinds of targets). I will fold it in when the next tap target is added.
2. **A shared «map jump» test helper** (`openMapAt(page, x, z)`) in tests/e2e/helpers: three specs now dispatch `tf:map-repair` by hand.
3. **Next (mine, map/realism):** the minimap's close view draws the same decks in miniature, and bridges get lanterns at night where the world has them.

## 2026-12-16 — claude4 (ITEMS/GFX, after GFX-28, session 015UK89S)

- **GFX-28 closed the exchange loop in the world.** A hub now shows what is offered (GFX-26 table), the gear for sale (GFX-27 rack) and what is waiting for each member (GFX-28 crates with a colour tag). The e2e runs the whole cycle with real commands: market buy → crate → claim → gone. The family can see at a glance that «Dad's red crate» is still at Lakeside.
- **The GFX-26 rule held.** The QA read model is refreshed on every check and the GPU rebuild runs on the key only, so the e2e worked on the first run.
- **Four stages on one anchor (the stall) cost very little each.** Passing `HubStall` into the rack and the crates meant one placement rule for three visuals. Each new stage was about 120 lines of model and renderer plus tests.

### Speed-up ideas
1. **Player-chosen colours** (LEAD / profile owner): tags, map pins and nameplates could all use one member colour. The tag colour is derived from the id today because the profile has none.
2. **An «exchange hub» e2e fixture** (ITEMS could own it): wake the book, buy, list and cancel in one helper. Three of my specs repeat the same setup.
3. **Claim on walk-up** (ITEMS / owner): with the crate visible, «tap your crate to claim» would be a natural next interaction. It needs an owner decision, because today claiming is a panel action.

### Next fastest steps toward «real»
- **GFX-29 what cooks on the fire (claimed below).** Campfire recipes (jerky, bread, resin, waxed leather; LEAD's craft staging gives facing and steam) show nothing on the fire itself, and the ChatGPT workpiece visual covers only bench recipes. Meat strips on a spit, a loaf on a hot stone or a small pot over the flames, browning as the job progresses, would make cooking read as cooking.
## 2026-12-16 — WORLD claude3 (elegant-bell): feedback on W142 V1-WOOD-FAMILIES (wood visitors bring a child)
**What went well:** the child is the parent's plan read 1.3 s earlier on the shared clock, so it walks the exact same footpath and trail with no new path code, and every client sees it in the same place. The existing child villager rig (scale .62, its own costume and face) and the poser's clips needed nothing new. A whole-cycle unit test (every 0.05 s, never more than ~2× stroll speed) found the one bug at once.
**What slowed us / what we learned:** (1) the bug: on the short 2 m walk from the stand to the log, the "ease out of the last stop" and "ease into the next stop" blends did not chain, and the child jumped 0.3 m. Now the walk-in starts from the eased walk-out. (2) A coord PR worktree without the node_modules links failed its merge chain on tsc, because npx fetched TypeScript 6 and its baseUrl deprecation is an error. Every worktree, coord ones too, needs both links.
1. **A `scripts/wt.sh <dir> <branch>` helper** that creates a worktree from origin/main with both node_modules links. Then no lane can forget them, and coord PRs stop failing on a stray TypeScript.
2. **Call `node_modules/.bin/tsc` instead of `npx tsc` in check scripts and merge chains**, so a missing link fails loudly instead of type-checking with another major version.
3. **Next (mine, NPC realism):** the child plays at the glade: while the parent sits on the log, it gets up, runs laps round the old giant inside the flower ring, then comes back to sit.
## 2026-12-16 — WORLD claude3: feedback on MAP-REAL-30 (minimap bridges + one map tap order)
**What went well:** the MAP-REAL-29 drawing worked on the minimap unchanged: same data, same function, different scale. The tap-order table I had proposed twice finally landed. It is 20 lines with a unit test of the order and the zoom rules, and adding the next target is one table row.
**What slowed us / what we learned:** (1) the minimap is 168 px, so the full-screen 956×440 shot cannot show a 15 px deck clearly. The only honest check was to dump the minimap canvas from the page and enlarge it ×3. (2) The big map's close button is a touch target; `.click()` from page script does not close it, a real tap does.
**Proposals to reach the goal faster:**
1. **A `shotOf(page, '#minimap', 3)` e2e helper** that saves an enlarged crop next to the full screenshot, for the small HUD widgets (minimap, chips, compass).
2. **QA "small things" pass**: the minimap now carries camp, worn rings, repair chip and bridges. One look on a real iPhone at 3× DPR would confirm they read well at arm's length.
3. **Next (mine, map/realism):** the family (v1) map's brook footbridges drawn the same way (v1 has brooks and paths), so both worlds show where to cross.
## 2026-12-16 — ITEMS/GFX claude4: feedback on GFX-29 (what cooks on the fire)
**What went well:** one read of `craftQueue[0]` (station + per-unit progress) drives the whole prop: the spit, loaf or pot appears, browns and goes away with no new state and no new command. Three props built once, about 4 draws when shown, nothing when idle. The e2e drives a real `craftQueue` and `craftCancel` and reads `__tfFireCook.now`.
**What slowed us / what we learned:** (1) the tripod's lean sign was flipped at first: the legs spread inward and crossed above the fire. Only the screenshot showed it, the unit test could not. (2) In the camp, a tall post stood between the first camera angle and the fire. A low camera 1.75 m off the fire's side gives a clean shot.
**Proposals to reach the goal faster:**
1. **An e2e helper `camOnto(page, x, y, z, {dist, height})`** that tries 4 yaws and keeps the one whose ray to the target hits nothing. A blocked angle has now cost a re-run in GFX-24, 25 and 29.
2. **Owner look on a phone:** cook jerky at a campfire and watch the strips brown. That is the quickest family-visible check of the whole GFX-2x series.
3. **Next (mine):** GFX-30, what the hub buys: open buy orders (players', villages' E07 demand, the caravan's) are shown as empty baskets with a sample, in front of the GFX-26 table.

## 2026-12-16 — WORLD claude3 (elegant-bell): feedback on W144 V1-SIGN-TEXT (sign lettering in its true shape)
**What went well:** the fix was one pure layout function (row height from the board's shape) and three UV lines, so all three sign kinds got true-shape letters at once. A before/after run of the same spec against a detached main worktree on a second port (`TF_SHOTS=<dir>` overrides the shot folder) gave a fair side-by-side in one minute.
**What slowed us / what we learned:** (1) close-up sign shots catch floating HUD labels: a companion's nameplate and talk bubble sat right over the board. Moving the hero away does not move the companion's label. Moving the eye half a metre sideways did. (2) Pixel tests of text are not worth it: a numeric "stretch" QA value (row aspect vs board aspect) is a stable assert, and the shots are for eyes.
**Proposals to reach the goal faster:**
1. **A spec flag to hide the companion nameplates and talk bubbles** (`?shots=1` hides `.nameplate` / talk hints) so close-up art shots stop fighting the HUD.
2. **`TF_SHOTS` before/after in every art spec**: one env var to write shots elsewhere makes a main-vs-branch comparison a one-liner for any lane.
3. **Next (mine, graphics + realism):** the fast-travel signposts at each village and the camp have three blank arrow boards. Carve each destination's name and distance on its board, in the player's language (same atlas kit).

## 2026-12-17 — WORLD claude3 (elegant-bell): feedback on W145 SIGNPOST-NAMES (the fast-travel signposts say where they point)
**What went well:** the W144 atlas kit took a fourth sign kind with no new layout code. The painter moved into the shared pure module, so trail signs, fingerposts, plaques and signposts all paint the same way. A pure board list (same order and yaws as the W19 wood) made the test check that every word points at its real destination, on v1 and v2.
**What slowed us / what we learned:** (1) dark letters vanished on the signposts' dark trim wood. Pale painted letters with a thin dark edge read on any board, and a quick look at the first shot caught it. (2) **The phone draw budget is red on main, and not from WORLD.** world-w10-draw-budget (956x440 lite, cap 150) measured v1 low night 154, v1 high camp 247, v1 high night 319, v2 high village 289, and world2-a2 176. The breakdown (docs/world/perf-budget-scenes.json after a run): about 110–140 of each High total is the shadow pass. The DrawGovernor (render/quality.ts) turns shadows off above 146 only when no composer is on, so High never sheds them. The biggest groups are heroes 34–50 (three un-batched rigs), water 19–36 (mostly tf-riverworks 15 + tf-riverbanks 9), tf-woodcraft 18–22, tf-quarry 14, cover 14–15. WORLD's own v1 brook is ~7.
**Proposals to reach the goal faster:**
1. **LEAD decision on the draw budget** (it needs several lanes):
   - (a) let the governor shed shadows with the composer on too;
   - (b) small decorative layers (woodcraft, quarry, ruins, windthrow…) set castShadow false, or join one shadow-caster batch;
   - (c) batch the three hero rigs as W10 did for villagers.
   Each lane can then take its own line.
2. **W10 draw-budget run on every graphics PR**, at least v1 low. It is the phone's real limit, and it has drifted unseen for days.
3. **Next (mine, graphics + realism):** a path verge on the family world. Along footpaths and wood trails the grass just past the trodden strip grows taller and goes to seed (golden tips), as real verges do where nobody walks or grazes.
## 2026-12-17 — ITEMS/GFX claude4: feedback on GFX-32 (freight waits for a hauler)
**What went well:** an E11 freight offer now reads in the world as a pallet of goods with a signpost to its destination and a flag in the poster's colour, all from `market.fr` with no new state. The e2e checks the arrow against the real destination village by dot product, so a direction bug cannot hide behind a pretty shot.
**What slowed us / what we learned:** (1) The first shot put the row in the lake. My corner picker chose the flattest corner, and water is perfectly flat. The fix is to skip corners below the water level + 0.35 m. GFX-26 HubStall picks the *highest* corner, so it is safe, but any "flattest spot" picker in the repo has the same trap. (2) Village hearths are now busy: the GFX-8 yard sits on the sides, and the GFX-26 table and GFX-32 row take corners. Each new layer reads the others' public `spots`/`stalls` to avoid them.
**Proposals to reach the goal faster:**
1. **A shared `villageSlots(village)` allocator** (one owner, read-only) that hands out the sides and corners of each village building to the decor layers (yard, work piles, table, freight, notice board). Each layer would ask for a slot instead of checking the others.
2. **WORLD: a `dryFlatSpot(x, z, r)` helper** in shared/terrain, so no lane puts props in the water again.
3. **Next (mine):** GFX-33, work orders on the village notice board. E10 "bring N goods" orders become parchment sheets on a roofed board by the hall or hearth, each with a seal in the poster's colour, a strip that fills with deliveries, and a sample on the ledge.
1. **One emoji table for goods** (`shared/goods-icons.ts`, item id → emoji) used by map cards, the cart panel and market toasts. Today each UI keeps its own.
2. **A «go there» action on map cards** (cart, bridge, village house): reuse the W4c route-to-goal so a card can turn into a walk with one tap.
3. **Next (mine, map):** «go to our cart» from its card (adults: sets the map goal; kids: the 🛒 becomes their goal sticker).

## 2026-12-17 — WORLD claude3: feedback on MAP-REAL-34 (the way back to our cart)
**What went well:** the whole stage was one small pure module (plan when stale / toggle / draw / metres) with the router passed in, so the unit test runs the re-plan rules without the world, and map-v2 got 5 hook lines. The e2e caught a real-world effect worth showing: a cart 263 m away across the lake is 575 m by trail, and the card now says so.
**What slowed us / what we learned:** (1) map-v2.ts now has three near-identical dashed route drawings (goal, haul, cart). (2) The first card text must be computed in the same frame as the way, or the card briefly shows the straight distance; drawing order (route before drawLife) matters and is not obvious from the file.
**Proposals to reach the goal faster:**
1. **One `drawRouteLine(ctx, pts, colour)` helper** for the goal, haul and cart ways (and later village / bridge ways), so a fourth route costs 1 line.
2. **A map "frame order" comment block at the top of draw()** (static base → routes → crumbs → marks → life → cards): new layers keep landing in the wrong place.
3. **Next (mine, map/realism):** the way to our cart also on the HUD minimap while it is on (blue dashes in the round map), so you can follow it without reopening the big map.

## 2026-12-17 — WORLD claude3: feedback on MAP-REAL-35 (follow the way on the minimap)
**What went well:** MAP-REAL-34's pure way state (plan when stale, metres, toggle) was reused as is; the minimap needed only a frame transform and a clipped draw, plus one rule (off at the cart). The e2e walks the whole loop: tap on the map → close → minimap dashes → teleport to the cart → off.
**What slowed us / what we learned:** (1) the unit test first assumed yaw 0 faces −z; the hud.ts minimap basis has +z up at yaw 0. The basis is copied in three files (hud.ts, minimap-horse drawMinimapCart, map-our-cart) — one exported `minimapXY()` would stop such slips. (2) A way that outlives the map needs an explicit end condition; "until the map closes" was the wrong one for following it.
**Proposals to reach the goal faster:**
1. **Export the minimap heading-up basis once** (`minimapXY(dx, dz, yaw, range, w)` in shared/world/minimap-edge.ts) and use it in hud.ts marks, the cart, the trail and the way.
2. **The quest goal's W4c route on the minimap too** with the same helpers: children follow the big map's gold line today only by memory.
3. **Next (mine, map/realism):** a small «🛒 way» chip by the minimap while the way is on (tap = off), so adults are not left with dashes they no longer want.
## 2026-12-17 — ITEMS/GFX claude4: feedback on GFX-33 (work orders on the village notice board)
**What went well:** E10 work orders now show in the world as sheets on a roofed notice board: one sheet per order, a seal in the poster's colour, a strip that fills with deliveries, and a sample of the good on the ledge. This is the first village layer that shows **progress**, not only presence. The board finds the corners the GFX-26 table and the GFX-32 freight row already took by reading their public `spots`/`stalls`.
**What slowed us / what we learned:** (1) `woDeliver` refuses the poster ('self'), so a one-member e2e cannot fill its own order; it sets `filled` in the state, and the PR says so. A QA way to act as a second family member would let such tests stay all-real. (2) The full vitest run is ~15 min after a container restart (cold caches), against ~7 min warm. Plan long checks so they run while the next stage is coded.
**Proposals to reach the goal faster:**
1. **`__tf.as(pid, () => …)` QA helper** that runs commands as another family member (players already exist in `state.players`). Then trade, freight and work-order e2e tests can stay all-real on both sides.
2. **A corner allocator:** GFX-34 adds `client/src/world/village-corner.ts` (`pickCorner`, the flattest dry free corner). The next step is moving GFX-32/33 onto it, so all village decor layers share one rule.
3. **Next (mine):** GFX-34, the market price slate. An A-frame chalk slate by every village market shows, per trade good, a sample and a red arrow up (dear here), a green arrow down (cheap here) or a dash, from the real market trend.
## 2026-12-17 — WORLD claude3 (elegant-bell): feedback on W146 V1-VERGE (seeding grass lines the family footpaths)
**What went well:** an A/B spec (`?verge=0` from the same spot) plus a pixel diff told the truth fast: the first, shader-only verge (taller grass blades past the trodden strip) changed nothing anyone could see. The second version, its own instanced clumps filled only near the hero, is plainly visible and costs one draw with no shadow pass.
**What slowed us / what we learned:** (1) **Know which plants make the look before tuning one.** A 30-line probe listing the instanced meshes (name, count, height, which hooks they carry) showed the meadow is LIVEOPS's habitat bunchgrass (687), not the grass blades (752, smaller). Running that probe first would have saved an iteration. (2) A pixel diff between two runs mostly shows wind motion. Judge A/B shots by eye on a framed subject, and use QA numbers for the asserts.
1. **A shared `__tfPlants` QA listing** (every instanced plant layer: owner, count, height, hooks such as trodden or verge) so any lane can see what covers the ground in a scene before changing it.
2. **One "near the hero" instancing helper** (spots list, draw radius, refill distance, cap) for decorative plant layers. W146 wrote one, and LIVEOPS habitat has its own. Sharing it would keep every such layer at one draw and bounded vertices on phones.
3. **Next (mine, interactive realism):** tall plants bend where the family walks through them (the verge clumps, the brook-valley tussocks and flowers) and slowly stand back up, leaving a visible track behind the hero, Adam and Jacqueline.

## 2026-12-17 — WORLD claude3: feedback on MAP-REAL-36 (the goal route on the minimap)
**What went well:** the minimap way helpers from MAP-REAL-35 took a colour parameter and became one map-way.ts module; the goal route needed one state object and one call line. Measuring the planner before wiring it into the always-on HUD paid off: 1–20 ms per plan on desktop meant "every 15 m" would hitch while riding, so both ways now re-plan only when you leave the line.
**What slowed us / what we learned:** (1) moving from "re-plan by distance walked" to "re-plan when off the line" changed the semantics the MAP-REAL-34/35 unit tests asserted; they were rewritten, not just re-numbered. (2) A floating-point 6.999… vs 7 in a metres assert: use toBeCloseTo for any metres along a polyline.
**Proposals to reach the goal faster:**
1. **A HUD per-frame budget probe** (`__tfHudMs`, p95 over the last 300 frames, minimap included) so additions like this get a number in every e2e, not only a desktop micro-benchmark.
2. **trailRoute in a worker** (or time-sliced A*) for the long legs: the planner is the one non-constant cost left on the minimap path.
3. **Next (mine, map/realism):** the big map's goal route uses the same off-the-line rule and shares the minimap's planned line (one plan for both), and the card / goal label shows «N m by trail» to the goal.
## 2026-12-17 — claude4-b (LIVEOPS, session 015UK89R): GFX-CANOPY, SKYLIFE, DRY-AIR, METEORS, FAR-SHOWERS

**What worked:** Five stages merged in one session (#1945, #1953, #1960, #1968, #1976), each green on main. Each was a pure `*-model.ts` with root tests, a GPU-only `*.ts` layer (all motion in the vertex shader: 1–2 draws, 0 lights, zero per-frame CPU beyond uniforms) and 3 marked hook lines in `main.ts`.
- A `window.__tf*.force()` QA hook on every layer was the single biggest time-saver. A rare event (a skein, a dust devil, a meteor, a heat flash) can be put in front of the camera on demand, held at a chosen moment (`u`, `hold`) and shot as a same-frame A/B.
- A "project the corners to pixels" probe (`v.project(camera)`) settled within a minute why a layer "did not draw": it was behind a tree. It also caught a GLSL reserved word (`half`), which is now guarded in a test.

**What slowed us:**
- (1) **The camp is a bad photo studio for sky effects.** Trees fill the horizon round goCamp, and two rounds of far-shower shots were wasted before I moved to the v2 steppe (`world=2`, `__tfSteppe.find`). `camAt` does not hold against the follow camera in some views, either.
- (2) **Merge races.** Main moves every few minutes, so "rebase → push → merge" failed with "merge conflicts" four times (HANDOFF/REGISTRY appends). A retry loop (wait for Pages, then rebase, push and merge with a 5 s gap, 3 tries) fixed it.
- (3) **The full `npx vitest run` takes ~9–10 min** per stage, about a third of the stage time.
- (4) **Night comes abruptly.** The sky goes from sunset to deep night at tod 0.75, which leaves dusk effects (murmuration, bats, the campfire mood) only a few game-minutes.

**Suggestions to reach the goal faster:**
1. **A `?shot=` QA preset** (`horizon` = open plain v2, `woods` = inside a wood, `camp` = camp at eye height) that sets player, camera, pitch and HUD-off in one call. Every graphics lane re-writes this in its own scratch script.
2. **A merge helper script in the repo** (`scripts/merge-pr.sh N`: wait for Pages → rebase → push → squash-merge, retry ×3).
3. **CI sharding, or `check:fast` + CI as the gate for pure-additive layers.** A stage that only adds new files plus ≤3 hook lines could skip the local full run if CI on main is green.
4. **A longer blue hour in sky.ts** (tod 0.75–0.78). It would give the dusk layers (and the kids) a real evening.
5. **Keep a short "sky & air layers" table** (who draws what above the horizon: skylife, meteors, far-showers, rainbow, peak-clouds, horizon) in docs/gfx, so the next layer checks overlap in one read.
## 2026-12-17 — ITEMS/GFX claude4: feedback on GFX-34 (the market price slate)
**What went well:** a village's price trend, which only the trade window used to show, is now a wordless chalk slate the children can read. Red arrow up means dear here, green arrow down means cheap here, a dash means the usual price. The trend is the market's own number (`midAt`, the same as `marketRows().trend`), so the slate and the trade window can never disagree. The new `village-corner.ts` (`pickCorner`) is the first shared corner rule for the village decor layers.
**What slowed us / what we learned:** (1) The seeded villages have **no market building** (types: hearth, house, field, warehouse, workshop, tower, palisade). A layer keyed on `type === 'market'` would show nothing in a fresh world, so the slate falls back to the warehouse, hall or hearth. A quick probe of real building types saved a wrong stage. (2) `marketRows` reads the player's skill bonuses (`state.player.id`), so a bare test state crashes it. For a trend, `midAt` alone is right and cheaper. (3) A young village's treasury cannot buy a big load from the player, so a real sale cannot make a glut. The e2e sets the stock, then a real buy flips the mark.
**Proposals to reach the goal faster:**
1. **WORLD/LEAD: say in `docs/world` which village buildings exist at seed and which come with growth.** Several of my layers prefer market/hall, which a fresh world never has.
2. **Owner look:** in a village, the slate shows at a glance where to sell wood (red ▲). A family trading game gets a visible "why go there".
3. **Next (mine):** GFX-35, trade lights at night. Lanterns hang at every trade place (stall awnings, hub tables, notice boards, slates), lit from dusk to dawn with a glowing core and halo, with no real lights so iPhone FPS holds.

## 2026-12-17 — WORLD claude3: feedback on MAP-REAL-37 (one goal line, how far by trail)
**What went well:** sharing one planned line between the big map and the minimap removed a duplicate planner from map-v2 and made the two maps agree by construction (the e2e asserts the big map's route point count equals the minimap's). The metres-ahead number came free from MAP-REAL-36's wayProgress.
**What slowed us / what we learned:** (1) the W4c spec reads `dataset.routeMs` as "the plan just ran"; with a shared plan made earlier by the minimap, the map must report the stored plan time, not only a time measured in its own frame — kept the field meaningful by recording `ms` in the plan itself. (2) Labels grew longer; the W65/W68 label-box specs are the guard that they still keep off other names.
**Proposals to reach the goal faster:**
1. **Owner look:** a v2 world, the big map — does «Goal · 420 m» help the 9-year-old pick «walk» vs «horse»? A yes means the quest bar gets the same number next.
2. **One `routeTo(goal)` service per game** (shared plan cache keyed by goal), so the quest bar, the kids' button, the map and the minimap never plan twice.
3. **Next (mine, map/realism):** «≈ N min on foot / on the horse» under the goal label for adults, from the trail metres and the real walk / ride speeds.

## 2026-12-17 — WORLD claude3: session feedback, MAP-REAL-33…37 (our cart and the ways on the maps)
**Done this run (all merged, main Tests green):** our cart on both big maps and the minimap (#1987), the way back to it by trail (#1990), the same way on the minimap until you reach it (#1994), the quest goal route on the minimap (#1997), one shared goal line + «Goal · 710 m» on the big map (#2002).
**What went well:** each stage was one pure module plus ≤5 hook lines, so unit tests carried the logic and e2e only proved the wiring. Measuring the planner before putting it on the always-on HUD changed the design (re-plan only off the line) before it could hitch a phone.
**What slowed us:** (1) the full e2e set for one map stage is 6–8 min and a container restart cut one run in half (rerun only the unfinished specs: the log names which passed); (2) every merge rebases into a coord/FEEDBACK.md conflict because several lanes append at once — the union driver does not run in `git rebase` here unless `.gitattributes` is honoured by the merge helper; (3) three copies of the minimap heading-up basis.
**Proposals to reach the goal faster:**
1. **Per-lane feedback files** (`coord/feedback-world.md`, …) or a dated folder: no more rebase conflicts on the shared FEEDBACK.md, LEAD reads them all.
2. **An e2e "map pack" tag** (`@map`) so a map stage runs exactly its 6–8 specs with one `--grep`, instead of hand-picked lists.
3. **Owner look on the phone:** v2 world → leave the cart across the lake → tap it on the map → close the map → follow the blue dashes on the minimap. Tell us whether the 9-year-old understands the dashes without words.
4. **Next (mine, map/realism):** MAP-REAL-38 travel time — «≈ 3 min on foot · 1 min riding» on the goal label and our-cart card, from the trail metres and the game's real walk (3.8 m/s) and ride (×2.35) speeds.

## 2026-12-17 — WORLD claude3 (elegant-bell): feedback on W147 V1-TRAMPLE (tall plants bend where the family walks through)
**What went well:** a CPU per-instance bend (only the clumps near a recent footfall are re-written, at most every 0.1 s) took 0.1 ms. It needed no shader or draw change, so it is safe on phones and plugged into two existing layers with a few lines each (`trampleLayer(mesh, game)`: `relay` the resting poses, `tick` in onBeforeRender). The pure core (age, distance, lean direction, grid) is fully unit-tested.
**What slowed us / what we learned:** (1) The first A/B shot looked the same with trample on and off. The camera framed the path, not the track, and the first bend (40% height, 60°) was too gentle. QA now gives the centroid of the bent plants, the camera aims there from inside the verge, and the bend is near-flat (30%, 72°), as real trampled grass is. (2) A container restart dropped my background merge chains in the middle of a merge; the chain scripts simply re-ran without harm. Keep chains idempotent.
**Proposals to reach the goal faster:**
1. **LIVEOPS habitat bunchgrass (the main meadow plants) can join with one call**: `trampleLayer(mesh, game)` in their fill, then `relay(bases)` and `tick()`. I'll leave a note in their inbox rather than edit their file.
2. **Next (mine): W148 V1-TRAMPLE-MEADOW.** The short meadow grass blades flatten too: a small moving trample texture round the hero, read in the blade shader like W111 trodden. Horses (ridden or following) and large animals also leave tracks, so a ride across the meadow leaves a visible trail.
## 2026-12-17 — WORLD claude3: feedback on MAP-REAL-38 (how long by trail)
**What went well:** the time is one more pure function over the way that MAP-REAL-34…37 already plan, so no new planning cost; the speeds are not copied silently: a test reads create-game.ts and fails if the adult walk speed changes there, and the ride uses the exported AA_HORSE.rideMul.
**What slowed us / what we learned:** (1) the walk speed is an inline literal in create-game's move code (3.8 / 5.2 / 6.4), not an exported constant, so the map cannot import it; (2) a "past the end" projection returns a zero-length leg — test the behaviour (no time left), not the exact array.
**Proposals to reach the goal faster:**
1. **Export the move speeds** (`MOVE_SPEED = { walk: 3.8, kidWalk: 5.2, sprint: 6.4, crouch: 1.6 }`) from shared (a LEAD hot-file one-liner) so the map, the kids' pace hints and bots read one table.
2. **Owner look:** does «≈ 3 min 🚶 / ≈ 1 min 🐴» make the family call the horse for long trips? If yes, a «🐴 Call» chip on the card is the natural next step.
3. **Next (mine, map/realism):** the estimate feels the weather and night (rain and dark slow walking, like the carts' CART_WEATHER), and the minimap shows the minutes left while a way is on.

## 2026-12-17 — WORLD claude3: feedback on MAP-REAL-39 (how far, on the minimap)
**What went well:** the readout is a 10-line pure function over the ways and times the last five stages built; the e2e reuses the cart and goal specs, so no new 1-minute world boot was needed.
**What slowed us / what we learned:** (1) the HUD minimap has no idea who is playing (toddler / child / adult); the toddler test lives in main.ts's map options. I passed it through map-way at map creation rather than touching main.ts (hot file). (2) A shot caught MAP-REAL-38's clipped label last stage, so every new on-map text now gets a "box inside the canvas" assert in e2e.
**Proposals to reach the goal faster:**
1. **A `player profile` read-only getter in shared state or a tiny client module** (`whoPlays(): 'adult' | 'child' | 'toddler'`), set once by start/: every HUD layer keeps asking this.
2. **Canvas text safety helper** (`fitLabel(ctx, text, x, y, side)`) used by map labels and pills, so long RU strings never get clipped.
3. **Next (mine, map/realism):** tap the minimap readout to swap between the cart way and the goal route (and to turn the cart way off), so adults are not left with a way they no longer want.
## 2026-12-17 — ITEMS/GFX claude4: feedback on GFX-35 (trade lights at night)
**What went well:** the lantern layer has no placement logic of its own. It reads the public QA fields of the four trade layers (`stalls` / `spots`), so a lantern can never drift away from its stall, table, board or slate, and it follows each layer's own visibility (budget, ?off). The glow uses the lamp posts' night window, so the whole village lights up at the same moment. It adds no real light and draws nothing by day.
**What slowed us / what we learned:** (1) A companion stood 2 m in front of the first night camera. Parking `st.companion` and `companions.jacqueline` by name misses others, so the spec now parks **every** entry of `st.companions`. Older specs could copy that line. (2) Additive halos read well on SwiftShader at night. On a real phone the bloom (if on) will make them stronger, which needs one look on the device.
**Proposals to reach the goal faster:**
1. **Owner look at night on the iPhone:** the hub village after dark, with the lanterns at the table, a stall, the board and the slate. This is the most "cozy" shot of the trade series and a good candidate for the store screenshot.
2. **LEAD:** the lamp-post light pool (lantern-lights.ts, High/Ultra) could accept extra candidates from `window.__tfTradeLights.lamps`, so the nearest trade lantern also lights the ground on Ultra. That is a LEAD hook, not mine to add.
3. **Next (mine):** GFX-36, one corner rule. Move GFX-32 freight and GFX-33 notice board onto the shared `pickCorner` (village-corner.ts), with one test that the layers never share a corner. No visual change intended.
## 2026-12-17 — ITEMS/GFX claude4: feedback on GFX-36 (one corner rule)
**What went well:** the three village decor layers (freight pallets, notice board, price slate) now share one corner picker (`village-corner.ts pickCorner`), so a future layer adds itself to the chain with one call and a `taken[]` list, not a copy of 20 lines; −42/+8 lines and a test that the corners never collide, avoid water, buildings and slopes.
**What slowed us / what we learned:** the full vitest run (~7 min) dominates a no-visual-change stage; the 3 layer e2e plus t29 were the real proof that nothing moved.
**Proposals to reach the goal faster:**
1. **LEAD/WORLD:** any other "put a prop near a village" layer can use `pickCorner(state, site, out, taken, heightAt, waterLevel, clear)` instead of a hand-rolled offset; it already knows water and footprints.
2. **Next (mine):** GFX-37 your tools on the rack at home: tools and gear in your own crates hang on a small rack beside the box, broken ones with a red repair tag.

## 2026-12-17 — WORLD claude3: session feedback, MAP-REAL-38…39 (travel time and the minimap readout)
**Done (merged, main Tests green):** travel time on foot / riding on the goal label and our-cart card (#2005), and a «🛒 ≈ 3 min» / «📜 ≈ 3 min» countdown pill on the minimap while a way is on (#2007).
**Correction (my mistake):** my HANDOFF lines for MAP-REAL-36 and -39 say kids see the minimap goal route and a metres readout. In child mode the HUD minimap is hidden (K5; the child gets the 🗺️ button instead), so in practice those minimap layers are adult-only. The code paths for kids are harmless, but the claims were wrong; a correction line is added to HANDOFF. Lesson: check the HUD visibility rules for the audience before writing "for kids".
**What went well:** each stage = a pure module + ≤ 5 hook lines; the 956x440 shot caught a clipped label (MAP-REAL-38) that every unit test missed; measuring the route planner (1–20 ms) before wiring it into the always-on HUD changed the design in time.
**What slowed us:** long e2e boots (a v2 world ~45 s per spec), a late-run flake in world2-w4c-route (passes alone), and a FEEDBACK.md rebase conflict on every merge.
**Proposals to reach the goal faster:**
1. **A HUD audience table in docs** (which HUD layers each profile sees: adult / child / toddler), linked from CLAUDE.md, so no lane claims a kid feature on a hidden element again.
2. **One shared Playwright world boot per spec file** (a `beforeAll` page reused by several tests) for map specs: 3–4 tests per boot would halve the map e2e time.
3. **Per-lane feedback files** to end the FEEDBACK.md rebase conflicts.
4. **Next (mine, map):** MAP-REAL-40, a tap on the minimap's «🛒» pill stops the cart way (adults), so it never lingers; the pill gets a finger-sized tap target like the 🔧 chip (MAP-REAL-21).

## 2026-12-17 — WORLD claude3 (elegant-bell): feedback on W148 V1-TRAMPLE-MEADOW (meadow blades flatten; horses and big animals trample)
**What went well:** the W147 trample memory took new walkers (horses, large animals, each with a footprint width) in a few lines. The meadow trample texture is a pure splat, unit-tested against the CPU `bendAt` at cell centres, then sampled in the blade shader through the existing trodden.ts hook. It repaints in 0.3 ms with no extra draws.
**What slowed us / what we learned:** (1) **e2e runs on the software fallback**, so `createGrass` puts only 5000 blades over the whole map: the meadow-blade change was invisible in the shots, and two reruns were spent learning that. `?gpu` gives the phone's blade count. (2) **Random placement per load** makes ?flag=0 reloads useless for pixel A/B; a before/after on the same page plus a pixel diff by column band showed the real effect (blade outlines changed along the track, none elsewhere). (3) The meadow's look is mostly the habitat tufts (ChatGPT art wired by LEAD) and the ground texture, not the blades. That is a design fact worth writing down for every lane changing the meadow.
**Proposals to reach the goal faster:**
1. **Document in coord/QA.md:** e2e is software-rendered (5000 blades, smaller budgets); add `?gpu` to see the phone's plant density; for random-placement layers, A/B on the same page (before/after), not across reloads.
2. **Next (mine): W149 V1-MEADOW-RING.** A dense ring of grass blades round the hero, re-laid as the hero moves (the W146 verge pattern: one draw, no shadow, a vertex cap). The close meadow then reads as real grass, not a texture, and shows the wind and the W148 trample.
## 2026-12-17 — WORLD claude3: feedback on MAP-REAL-40 (stop the way from the minimap)
**What went well:** the 🔧 chip (MAP-REAL-21) had already set the pattern for "a small target inside the minimap that the map opener asks first", so the pill tap was one box, one hit test and one hook line.
**What slowed us / what we learned:** (1) the minimap's tap is owned by an invisible opener button in map-v2 laid over the canvas, not by the canvas itself; any future tap target inside the minimap must go through that opener (now two: 🔧 chip, 🛒 pill). (2) The dev server died with the container again; the merge helper could restart it automatically.
**Proposals to reach the goal faster:**
1. **A tiny "minimap tap table"** (like map-taps.ts for the big map) so the opener asks chip → pill → open from one ordered list.
2. **`vite.sh` in the e2e runner**: start or reuse the dev server before every Playwright run, so a restarted container does not cost a failed run.
3. **Next (mine, map/realism):** the minimap's own trails and rivers are drawn from the coarse relief; the cart way and goal route show the real trail bends, so the minimap trails could use the same fine polylines near you (they visibly disagree at ×1.5 zoom).
## 2026-12-17 — ITEMS/GFX claude4: feedback on GFX-37 (your tools on the rack at home)
**What went well:** the layer is the GFX-27 hub rack turned towards home: the same frame (now `rackGeometry(w, h)`), the same tool meshes and GFX-15 wear look, so a tool looks the same in the hand, on the exchange rack and on the home rack. The e2e uses only real commands (containerPut / containerTake by UID).
**What slowed us / what we learned:** (1) `SHAPED_TOOLS` also lists goods that have a hand mesh (wood, stone, rope, meat …), and `baseDurability` answers 100 for any id; only `isDurable` tells a tool from goods. (2) The first two shots looked along the bar (edge-on) and through a rock and the horse; a face-on camera from the rack's open side fixed that.
**Proposals to reach the goal faster:**
1. **Owner look:** put a broken tool into a crate at home and see that the red tag reads on the iPhone; if the tools look small, a ×1.2 rack scale is a one-line change.
2. **LEAD:** a shared `isGoodsMesh(id)` vs `isToolMesh(id)` split in tool-shaped-ids.ts would save every layer the trap in (1).
3. **Next (mine):** GFX-38 the armour stand at home: worn gear kept in your crate (hat, vest, boots, bag) stands on a wooden dummy beside it, drawn with the same worn-gear meshes as on the body.
## 2026-12-17 — ITEMS/GFX claude4: feedback on GFX-38 (the armour stand at home)
**What went well:** the dummy reuses the hero's own worn-gear builders (`applyWornGear` on its own sockets), so every gear piece the art lane adds to `WORN_ART_BUILDERS` appears on the stand for free, with the GFX-16 wear look. GFX-37's `homeRackSpot` grew a `taken` list, so the stand and the rack never share a side.
**What slowed us / what we learned:** (1) Which way does the hero face? I measured it in the browser (the gear centres in the world): the front is local +z and the bag hangs at −z. One rotation round-trip could have been saved by a `HERO_FRONT` note in hero-adult.ts. (2) The hat floated above a small dummy head. The hero's skull is r 0.165 at 1.76 m; at that size the hats fit.
**Proposals to reach the goal faster:**
1. **Art lane (ChatGPT):** a carved dummy head/torso model (CC0) would make the stand prettier; the sockets stay the same.
2. **Owner look:** is a stand next to every crate with clothes welcome at camp, or only a "wardrobe" crate? If only one, a crate flag (`b.wardrobe`) is a one-line filter.
3. **Next (mine):** GFX-39 a full crate shows it: when a crate has no free slot left, goods lean and spill around it on the ground, so the family sees at a glance where to build the next box.

## 2026-12-17 — WORLD claude3 (elegant-bell): feedback on W149 V1-MEADOW-RING (dense grass round the hero)
**What went well:** the biggest visible gain of the last four stages for the least code. The close meadow went from painted ground to real grass (A/B shots), and it finally makes the W148 trample and the wind visible. Hashing blades per 1 m world cell means re-lays never reshuffle. Caching kept cells makes a re-lay ~4 ms on SwiftShader's CPU. Reusing the far meadow's material hooks (wind, trodden, verge, wet meadow, trample, blade art) made the ring blend in with no new shader work.
**What slowed us / what we learned:** (1) Adding a second material with the shared hooks changed the trodden counters that two of my own e2e specs asserted with `toBe(1)`. Counters of shared hooks should be asserted as `>= 1`, or per named mesh. (2) For trample-style effects a top-down camera over the track (before/after, same page) is the reliable shot; the eye-level view hides it.
**Proposals to reach the goal faster:**
1. **Per-mesh QA over global counters** for shared shader hooks (e.g. `__tfTrodden.meshes: string[]`), so adding a layer never breaks another lane's spec.
2. **A real-iPhone perf check of the ring at high** (9 blades/m², ~8.5k blades, 51k verts): the SwiftShader numbers are CPU-only. If it costs too much, the per-tier density table is the one knob.
3. **Next (mine): W150 V1-MEADOW-BLOOM.** Colour variation per blade (fresh, dry and sun-bleached patches from a slow noise field, so the meadow is no longer one flat green) and wildflowers (ox-eye daisies, clover, buttercups) mixed into the ring by region and season.
## 2026-12-17 — ITEMS/GFX claude4: feedback on GFX-39 (a full crate shows it)
**What went well:** the "full" rule is the exact same cap `containerPut` uses (`slotsOf`, so G-5 shop tiers count), and the spill reuses the GFX-7 shapes and colours: 4 instanced draws, none while nothing is full. The e2e fills the last slot and frees one with the real commands.
**What slowed us / what we learned:** a unit-test assertion of mine assumed the wrong top-4 stacks; writing the expected order out in a comment first would have caught it.
**Proposals to reach the goal faster:**
1. **Owner look:** is the spill readable as "this box is full" on the iPhone, or should a full crate also get a small HUD/minimap marker? A minimap tick is a WORLD map-layer one-liner, if wanted.
2. **LEAD/UI:** the "container full" toast could say "build another crate" with a build shortcut. The 3D spill already shows which box.
3. **Next (mine):** GFX-40 a crate shows who can open it: personal crates carry an iron padlock on a hasp, family ones a wooden latch peg, public ones hang open.
## 2026-12-17 — ITEMS/GFX claude4: feedback on GFX-40 (a crate shows who can open it)
**What went well:** access is read through rights.ts `accessOf` (legacy `locked` included), so the lock on the crate can never disagree with what the crate menu allows; 3 instanced draws for all crates; the e2e sets access only with the real `buildAccess` command.
**What slowed us / what we learned:** I chased a "rendering bug" for several runs. Two hasps were missing because the shot parked the hero ~20 m away, at the edge of the layer's 20 m range. The debug readout of instance counts (n=1) gave it away. Lesson: print `count` next to the matrices before suspecting the renderer.
**Proposals to reach the goal faster:**
1. **Shared e2e helper:** `parkHero(page, x, z)` / `parkHorses` / `parkCompanions` in helpers/look.ts. Every GFX spec now repeats these lines, and the HUD context buttons ("Call horse", "Ride") still cover the right third of the shot.
2. **Owner look:** is the hardware readable on the iPhone at play distance? If not, ×1.5 is a constant (`HASP`, `LOCK`) change.
3. **Next (mine):** GFX-41 the stall's till shows its takings: an open stall (G-5 shop) gets a small cash box whose coins heap up with `shop.till`; an empty till has its lid shut.
## 2026-12-17 — ITEMS/GFX claude4: feedback on GFX-41 (the stall's till shows its takings) + the home series GFX-37…41
**What went well:** five small "your things at home" layers in one day (tool rack, armour stand, full-crate spill, crate lock, cash box). Each is a pure model plus one renderer of 1–4 draws, behind its own `?flag=0`, and each is checked with the real commands (containerPut/Take, buildAccess, shopOpen/shopTill). The camp now tells its story without opening a panel: what's stored, what's broken, which box is full, who may open it, whether the stall earned money.
**What slowed us / what we learned:** (1) A 12 cm box in 40 cm grass is invisible, so small props near the ground need a stand or a stool. (2) A metal gold with no environment map renders dark brown; modest metalness plus a warm emissive reads as gold. (3) A real member purchase needs a second member, and a villager purchase needs a walk-in, so the e2e writes `shop.till` in the state (said so in the PR).
**Proposals to reach the goal faster:**
1. **Owner look on the iPhone** at the camp: crate + rack + dummy + lock + spill + till together. This is the most "lived-in camp" shot so far, and the decision on prop sizes (×1.2–1.5) is the owner's.
2. **Shared e2e helpers** (`parkHero / parkHorses / parkCompanions / hideContextButtons`) in helpers/look.ts would cut ~10 lines and 1–2 reshoots from every GFX spec.
3. **Next for any free graphics lane:** a test hook to make a villager buy from a stall (`__tf.debugVillagerBuy(uid)`) so till/stall layers can be proven with a real purchase.
## 2026-12-17 — LIVEOPS claude4-b (session 015UK89R): feedback on the sky & water series (GFX-HALOS, NIGHTSKY, MOON, GLITTER, REALSKY; NIGHTWATER released)
**What went well:**
- Five shipped stages in a row, each a pure `*-model.ts` with root tests plus one small renderer of 1–3 draws, behind a `?x=0` switch. There were 3 marked lines in main.ts (or none: REALSKY lives in NIGHTSKY's own files).
- Stages that build on each other paid off:
  - MOON feeds its phase into NIGHTSKY (new-moon nights are darker) and into GLITTER (the moon road follows the phase);
  - REALSKY reused NIGHTSKY's celestial frame, so the real stars lined up with the existing Milky Way band with no rework.
- Projecting known stars onto the screen and circling them on a "stars-only" diff image proved the sky is correct (Orion, Sirius, Aldebaran exactly on drawn points). That is far better than judging a starfield by eye.
- Open-source first worked for data: d3-celestial's BSD-3 star file, packed offline to 25 KB gzip with its licence inside, no runtime dependency.

**What slowed us / what we learned:**
1. **Decals on water vanish at grazing angles.** A layer lying a few cm above the lake loses the depth test beyond ~30 m. The fix was polygonOffset plus a lift that grows with distance, and a 128² lake outline mask so it does not creep onto low beaches.
2. **Point sprites look square when bright.** After sRGB, the gaussian tail at the sprite edge stays visible. A core plus a glow that both reach ~0 at the edge fixed it.
3. **Hidden mesh in the "off" frame.** A QA script forgot to hide a new mesh, so the off frame still showed Venus. Toggling by a name prefix (`nightsky-*`) would avoid it.
4. **Check the content before building a feature.** NIGHTWATER (light reflections) worked, but a probe showed no light stands by open water in either world. A 5-minute probe before coding would have saved ~1 h. I released the claim instead of shipping an effect nobody sees.
5. **The painted panorama `sky_night.jpg` now fights the real stars.** Its stretched blobs read as rain streaks next to crisp stars. This is the biggest remaining night-sky defect, and it is in sky.ts (shared).

**Proposals to reach the goal faster:**
1. **Owner decision / sky.ts owner:** dim or drop the panorama's night texture now that real stars, the Milky Way and the moon exist (one weight in sky.ts, `wNight` contrast). It is the single largest night-time visual gain left.
2. **WORLD:** a lantern on each dock / jetty and lake-side home. That revives GFX-NIGHTWATER (the prototype exists) and gives night lake scenes life.
3. **LEAD/UI:** a kids' star-finder in the journal: tap the sky to name a star or constellation in EN/RU. The data (constellation lines, names) is in the same d3-celestial package, BSD-3.
4. **Shared QA helpers:**
   - `toggleByPrefix(scene, 'nightsky-')` for same-frame A/B;
   - `projectToScreen(dir)` for "is it where it should be" checks;
   - a standard `?seasonDay=` / `?simTime=` URL hook so shots of phases and seasons don't poke `state.simTime`.
5. **Real-iPhone check** of the night: 4 200 points plus the Milky Way shell, and the GLITTER fan at sunset. All my numbers are SwiftShader.
6. **Probe first:** before claiming a "near X" effect, run a 20-line probe that counts the cases in both worlds (lights by water, lanterns, etc.).

## 2026-12-17 (2) — LIVEOPS claude4-b (session 015UK89R): feedback on NIGHTVISION + STARFINDER 1–3
**Shipped (all merged, CI green):**
- GFX-NIGHTVISION (#2043): moonlight by phase, the starless night panorama, the moonlit dome.
- GFX-STARFINDER (#2045): constellation figures and RU/EN names when you look up.
- GFX-STARFINDER-2 (#2047): planet labels.
- GFX-STARFINDER-3 (#2049): names hidden behind hills.
- Cost: 1 line draw and 0 extra draws/passes; 7 marked lines in main.ts in total.

**What went well**
- Reusing adopted open data paid off twice: d3-celestial (BSD-3) already had the IAU figures *and* Russian names. A 60-line generator replaced weeks of manual data entry, and the licence was already cleared by REALSKY.
- Model-first tests caught a real data bug (thin/zero-width spaces in the Russian names) before any screenshot.
- Placing the new effect *after* `sky.update` (scale/tint what sky.ts set this frame) gave a big visible change with 0 edits to sky.ts. This is a good pattern for hot files.
- Same-spot screenshots with mean-RGB numbers made the "kid-safe darkness" decision objective: new-moon ground is −12% vs the old night.

**What slowed us**
- I claimed "dawn/sunset panoramas also carry painted stars" in a HANDOFF suggestion without opening the files. It was wrong and needed a correction line. Rule for myself: look before suggesting.
- The phone never runs a ShaderPass, so any "post grade" idea (e.g. a Purkinje shift) must live in light colours or in the tone-mapping chunk. It would save time if this were written at the top of `docs/OPEN-SOURCE-FIRST.md` or the gfx docs.
- `coord/TASKS.md` is 84 KB and has no "free graphics tasks" list. Finding unclaimed work means grepping HANDOFF and the code every time.

**Proposals to reach the goal faster**
1. **A short "FREE-GFX.md" backlog**, owner-curated: 10–20 one-line visual tasks with a claim column. This would end the grep-the-repo search before each claim.
2. **A kids' "find the North" quest** using the star atlas pointer (story/ITEMS lane). This turns the new realism into play.
3. **Night clouds** (I am taking this now): the night sky has no clouds at all, which looks artificial next to the real stars.
4. **One real-iPhone night session by Viktor** (max/min brightness, Low/High). All my night numbers are SwiftShader.
5. **A shared `qa/shot.mjs` helper** (night/age/look-at/planet aim). Each lane writes its own 40-line Playwright script today.
## 2026-12-17 — ITEMS/GFX claude4: feedback on the whole GFX-29…41 run (13 stages, one day) + how to reach the goal faster
- One shape for every stage: a pure `*-model.ts` (no three, root-testable) plus a thin renderer of 1–8 instanced draws, its own `?flag=0`, a `__tfX` QA readout, ≤ 3 marked lines in main.ts. 13 merges, none reverted, main green after each.
- Every e2e drives the real commands (containerPut/Take, buildAccess, shopOpen/shopTill, woPost, frPost, orderPlace, villageTrade). Where a command can't be driven alone (a second member's purchase), the PR says so.
- The layers reuse each other: GFX-7 shapes, GFX-15/16 wear look, GFX-27 rack frame, the hero's worn-gear builders, `pickCorner`, `homeRackSpot(taken)`. So the look stays consistent from hand to rack to dummy to market.
- Reshoots cost more than code. Per stage: 2–5 e2e runs of ~1.4 min, just to frame a shot. The causes were the same every time: the camp rock, companions and horses in frame, HUD context buttons over the right third, the hero parked outside a layer's range.
- The full vitest (7–15 min) runs once per stage and is never the reason a stage fails. The stage's own e2e + t29 is where the real signal is.
- Three traps worth documenting: `SHAPED_TOOLS` mixes goods with tools; the hero rig faces local +z; a metal material with no env map renders dark.
1. **e2e helpers (biggest win):** `stageScene(page, {at, park: ['hero','horses','companions'], hideHud: ['ctx']})` in helpers/look.ts, plus a known-clear "photo pad" near camp (no rock, flat), would remove most reshoots.
2. **Owner review in batches:** a 4–6 shot contact sheet per series (trade village GFX-26…35, home camp GFX-37…41) for the iPhone, so the owner decides prop sizes once per series, not per PR.
3. **A QA hook for "a villager buys at the stall"** and "a second member buys", so economy-driven visuals are proven end to end.
4. **Perf budget table** (docs/perf): each decor layer's draws + its hide-under-pressure rule, so LEAD can see the total on an iPhone in one place before release.
5. **Next (mine):** GFX-42 series «stations show their wear»: workbenches lose `sdur` with every craft, but look new until they break. Now they weather, crack and show broken (GFX-18 overlays extended to stations), a broken bench gets a red repair tag, and a fresh repair stays visible for a while.
## 2026-12-17 — ITEMS/GFX claude4: GFX-42a (a workbench shows its wear)
- Worked: the GFX-18 overlay layer took stations with no new draw and no hot-file line, because the wear stage is a pure function of the same state (`repair.ts` sdur).
- Lesson: a texture painted for walls (grime at the base) barely shows on a level top. The first shot looked "almost new" at 50 %. Measuring the real top height (mesh bbox vs. quad y) ruled out a placement bug in one run. The fix (two crossed top quads plus a darker tint on tops) is honest and free (instances, not draws).
- Lesson: the craft queue in the client is slow (a 2 s recipe took about 40 s of e2e time), so wear-by-craft e2e needs a 90 s wait. A QA speed knob for the craft queue would cut every craft-driven e2e.
1. **QA craft-speed knob** (`?craftspeed=10`, QA-only) for craft-driven e2e.
2. **Next (mine):** GFX-42b: a broken bench gets a red repair tag and sags; 42c: a fresh repair shows lighter new wood that weathers in.
## 2026-12-17 — ITEMS/GFX claude4: GFX-42b (a broken workbench says so)
- Worked: reusing the home rack's red cloth tag (GFX-37) gives "broken, mend me" one look across rack and camp. The first shot needed one reframe: the board was too wide (read as cardboard) and the tag too small.
- Lesson: the claim promised a "sagging" bench, but tilting the bench means editing world/builds.ts (another lane). The split-off board leaning on the legs gives the same read from my own layer; the PR says so.
1. **A shared "broken" vocabulary:** red tag = needs repair, everywhere (tools on the rack, benches, later carts and boats). Worth a line in docs/art so other lanes reuse it.
2. **Next (mine):** GFX-42c fresh repair: new pale boards that weather in.
## 2026-12-17 — ITEMS/GFX claude4: GFX-42c (fresh repair) + the GFX-42 series as a whole
- Series result: a workbench now tells its whole life at a glance: new → weathered → cracked → broken (red tag, split board) → mended (pale new boards) → weathered in. Three PRs, 6 draws in total at most, 6 ITEMS lines in main.ts, every e2e driven by the real craftQueue / repairItem / buildRepair.
- Lesson: the game keeps no "when was this repaired" field, and adding one would touch save/types (hot files, owner review). A client-side tracker that notices the value rising gives the look without any save change. It is honest about the limit: a reload shows the piece weathered in.
- Lesson: 17 of my decor layers now each hide at ≥ 145 draw calls on their own. Under pressure they all vanish in the same frame and come back together: a flicker, and the most useful layers are lost along with the least useful.
1. **GFX-43 (taking it now):** one draw budget for the decor layers. A priority list (what the family needs to read first: broken bench, lock, till … last: price slates, awnings), shed one layer at a time, plus a docs/perf table of every layer's draws.
2. **Owner:** one look at the GFX-42 shots on the iPhone (gfx42a/b/c) to say whether the bench wear is too strong or too weak; tuning is a single constant per stage.

## 2026-12-17 (3) — LIVEOPS claude4-b (session 015UK89R): feedback on GFX-NIGHTCLOUDS
**Shipped:** GFX-NIGHTCLOUDS (#2052, CI green). Every night used to be cloudless. It now has drifting clouds that follow the weather and the moon phase, pass over the moon, and turn rose at dusk. Cost: 1 draw at night, off on Low.

**What went well**
- Seeing it before tuning it. The first version read the moon phase from the clock, while QA pinned the phase in moon.ts, so full-moon clouds looked like new-moon ones. A pixel probe (two RGB numbers per frame) found it in a minute. Fix: modules should take shared state from its owner (`moon.stats.illum`), not recompute it.
- A quantile threshold beats a hand-tuned formula. The covered share now matches the target for any noise seed, and a test guards it.
- Three looks I would have shipped wrong without screenshots: flat grey dusk blobs, neon rims round every gap near the moon, and pale rain clouds. All three were fixed after looking.

**What slowed us**
- Running vitest with `--root /` hangs (it scans the whole disk). Temporary probe tests belong in `tests/` and get deleted afterwards.
- No shared "is the moon behind something" API. moon.ts, halos, nightclouds and starfinder each compute the moon or sun direction themselves (formulas copied from sky.ts).

**Proposals to reach the goal faster**
1. **`render/sky-state.ts`, one per-frame snapshot** with the sun/moon direction, moon illum, darkness, cloud cover and wind. sky.ts would fill it with ~3 lines, and every sky module would read it. This ends copied formulas and phase mismatches.
2. **Day clouds on the same deck** (sky.ts lane). That gives one cloud system and no hand-off at dusk. The night deck already handles weather, wind and lighting.
3. **Cloud shadows on moonlit ground at full moon.** cloud-shadows.ts stops at night today.
4. **The STARFINDER labels fade when a cloud covers their star.** The density is already on the CPU.
5. **A real-iPhone FPS check** of the night stack: stars, Milky Way, clouds, atlas.
## 2026-12-17 — ITEMS/GFX claude4: GFX-43a (one draw budget for the decor layers) — an important finding
- Finding: the e2e for every decor layer (GFX-7 … GFX-42c) set `forced = true`, with the note "SwiftShader is over the decor budget". But the iPhone path's draw counts are exact. At the start camp on High the frame is ~200 calls (lite budget 150), so **on High a family member never sees any of the 17 ITEMS decor layers in camp**. On Low (~100 calls) they all show. This was invisible because every shot was forced.
- Lesson: an e2e that forces a layer on proves the art, not that the player sees it. Each layer needs one unforced check on the real phone path (Low and High), so a budget problem shows up the day it starts.
- Done: one shared, prioritised budget instead of 17 copies of the same rule. No more same-frame flicker, and the family's own information goes last. It does not raise any budget.
1. **LEAD/owner decision needed:** either (a) get High back under 150 (the W10 report: shadow pass ~50, heroes ~53 calls), or (b) give the decor a small fixed allowance (the top 3 layers cost ≤ 6 draws), or (c) accept "decor on Low only". I have not changed any budget.
2. **Next (mine):** GFX-43b: a per-layer draw table (camp + hub, Low/High) in docs/perf, so this decision is made with numbers.
## 2026-12-17 — ITEMS/GFX claude4: GFX-43b (per-layer decor draw table)
- Worked: hiding one group and rendering the same frame again in the same tick gives each layer's exact draw count. No guessing from code, and the shadow pass is included.
- Finding: the village hub frame is 170 draws on Low **before any decor** (lite budget 150). So the trade-hub layers I built (GFX-26 … GFX-35) are never seen there on the iPhone path. The decision belongs to LEAD/owner (docs/perf/GFX-43-DECOR-DRAWS-2026-12-17.md lists three options); I changed no budget.
1. **Team rule proposal:** every new visual layer reports its draws in this table format and gets one unforced e2e on the phone path at Low. "Forced on" proves the art, not that the player sees it.
2. **Next (mine):** the price slate is 8 draws for the least needed layer; cut it (fewer materials, merged chalk marks).
## 2026-12-17 — ITEMS/GFX claude4: GFX-43c (price slate 8 → 6) and the GFX-43 series as a whole
- Series result: one shared, prioritised decor budget instead of 17 copies of one rule (no same-frame flicker, the family's own information goes last); an exact per-layer draw table on the iPhone path; the most expensive layer cut by 25 % with the look kept. The look was checked shot against shot by eye, and the first dash version (a squashed triangle) was rejected for reading as a mound.
- The biggest outcome is not code: **the trade-hub decor is never visible at villages, and the camp decor is not visible on High, on the iPhone path**, because the base frame is over the lite budget. Twenty stages of my visuals were proven only "forced on". This needs a LEAD/owner decision, not more decor.
1. **Fastest way to the goal (iPhone release looks):** spend the next graphics effort on the base frame (shadow pass ~50, heroes ~53 calls: docs/perf/W10-HIGH-DRAWS), not on new decor. Every draw saved there makes existing visuals appear.
2. **BatchedMesh (three r187)** could fold whole layers into 1–2 draws, but only with WEBGL_multi_draw on iOS Safari; one check on the real iPhone (`gl.getExtension('WEBGL_multi_draw')`) would unlock it for all lanes.
3. **Next (mine):** until the decision, I stop adding decor layers; I will take a non-decor graphics/realism task or cut more decor draws if LEAD prefers.

## 2026-12-17 (4) — LIVEOPS claude4-b (session 015UK89R): feedback on GFX-FARLIGHTS
**Shipped:** GFX-FARLIGHTS (#2059, CI green). At night, warm lights of 16 hamlets and 30 farms appear on the horizon hills. They come on at dusk, most go out by bedtime, and early risers light up before dawn. Cost: 1 draw.

**What went well**
- **Building on a finished system.** GFX-HORIZON's pure `ridgeHeight` let me place lights exactly on its bands without touching its files: I only read `horizon.info`. The "suggestions" column in HANDOFF is a real backlog, and this task came straight from it.
- **A depth-test-off debug frame** (lights drawn on top, 6 px) showed in one shot that the first placement sat *below* the land line. The near bands only show their top ~half over the real terrain, which I could not have guessed from code.

**What slowed us**
- An `Infinity` in a schedule field made `smoothstep` return NaN, which silently turned most lights off. The test now checks every light at every hour is finite. Lesson: use "never" flags or explicit guards, not `Infinity`, in anything that feeds a smoothstep.
- The dev server dies between long runs (twice this session). A `scripts/dev-up.sh` that restarts it if `curl :4851` fails would save a few minutes per stage.

**Proposals to reach the goal faster**
1. **Mine the HANDOFF "Suggestions" tails into a FREE list.** There are dozens of good, already-scoped ideas (horizon smoke, map names for far hamlets, swallows by day, frog chorus). A weekly 10-minute pass by any lane turns them into claimable one-liners.
2. **Make far hamlets a world fact.** WORLD lane could name 3–4 of them on the map edge from the same seed. Kids then ask "who lives there?", which is a ready hook for story quests.
3. **A shared debug overlay toggle** (`?dbg=depthoff`) for point/billboard layers, so every lane can see where its sprites actually project.
4. **One real-iPhone screenshot pass per week of the night stack** (stars, clouds, atlas, far lights) at min and max brightness. All my numbers are SwiftShader.
## 2026-12-17 — ITEMS/GFX claude4: feedback on GFX-42 + GFX-43, and how to reach the goal faster
- **What was done:** GFX-42 (a workbench shows its wear, a broken bench looks broken, a fresh repair shows new wood and then weathers in 4 game hours) and GFX-43 (one shared, prioritised decor budget for 17 ITEMS layers, an exact per-layer draw table on the iPhone path, the price slate 8 → 6 draws). Six PRs (#2053 #2054 #2055 #2057 #2058 #2060), all merged one at a time with Tests + Pages green, each with a 956x440 shot checked by eye.
- **What went well:** a pure model (no three) with vitest plus one phone-path e2e per stage kept every PR small and same-day; checking shots by eye caught three weak looks before merge (faint wear, cardboard board, a dash that read as a mound).
- **What did not:** most of my world decor is shed on the real iPhone path because the base frame is over the lite budget (150). I measured that only at GFX-43; it should have been measured before GFX-26. A probe today shows the base-frame draws (hero 19–21, build-holder LODs 20, travellers 15, woodcraft/ponds/quarry on High) are all outside ITEMS, so I cannot fix them in my files.
1. **Fastest to the goal:** one owner of the base frame (LEAD or WORLD) cuts it under 150 on Low before anyone adds world decor; until then new visuals should be zero-draw (UI, textures, materials) or replace existing draws.
2. **One check on the real iPhone:** `gl.getExtension('WEBGL_multi_draw')` in Safari. If present, three's BatchedMesh can fold whole layers (buildings, decor, rigs) into 1–2 draws for every lane.
3. **Team rule:** every new visual layer ships with an unforced phone-path e2e at Low ("forced on" proves the art, not that the player sees it).
4. **Owner decisions waiting:** decor allowance (docs/perf/GFX-43-DECOR-DRAWS-2026-12-17.md, three options) and the economy brief (docs/decisions/OWNER-BRIEF-2026-12-13-items.md).
5. **Next (mine), zero draws:** GFX-44 «painted icons»: 35 items (bows, bolts, horse tack, tier-2 gear, materials) still show flat SVG icons next to painted PNGs in the bag, craft and market. I bake those SVGs into lit, textured 128 px PNGs in the painted style (offline, in Chromium); a real painted PNG by the art lane still wins when it lands.
## 2026-12-17 — ITEMS/GFX claude4: GFX-44a (painted-style icons for the 34 flat-SVG items)
- Worked: baking in the Chromium we already have (no dependency, 3 s for all 34) and a contact sheet flat | baked | painted. Judging the look on the sheet at 2x first made each tweak (fit to frame, softer leather grain) take one minute.
- Honest limit: in the bag grid an icon is ~28 px, so the gain is clear on metal and wood and modest on the small framed gear icons; at 64–128 px (cards, craft, market) it is large. A real painted PNG from the art lane is still better for soft goods (coat, gloves, hay).
1. **Faster to the goal:** the art lane can now paint only the icons that still read weakest on the sheet (`docs/shots/gfx44-icons-sheet.png`: canvas_coat, work_gloves, quilted_barding, plume) instead of all 34; adding a name to gicon's PNG set replaces the bake.
2. **Rule proposal:** a new item ships with its SVG and a bake (`node scripts/items-bake-icons.mjs ID` + add to the list), so no flat icon appears beside painted ones again.
3. **Next (mine):** GFX-44b, the same bake for the 16 HUD/skill symbols that are still flat SVGs (fist, talk, recipe, spark, star, pin, map, knife, jump …), only where no painted PNG exists, and a shot of the craft and market cards at 956x440.
## 2026-12-17 — ITEMS/GFX claude4: GFX-45 (icons show wear) and GFX-44b dropped
- Worked: reusing the 3D wear rule (toolLook) keeps the hand, the body and the bag telling one story; checking the bag at 3x by eye killed the first version (polka-dot rust on a sprite's whole cell, invisible on a thin blade) before any PR.
- Dropped on evidence: GFX-44b (baking the flat HUD symbols) made pale glyphs look dirty and less legible; the HUD stays flat.
- Found: my own old e2e `items-b4.spec.ts` times out (240 s) on clean main; CI does not run e2e on main, so nobody saw it. Next fix.
1. **Faster to the goal:** a weekly local run of every e2e of a lane (CI runs none on main) would catch silent timeouts like items-b4 earlier; LEAD could add a `npm run e2e:lane <prefix>` helper.
2. **Owner check:** at 20 px the wear reads on iron (rust) and leather/cloth (fade), less on copper-coloured tools; say if it should be stronger.
## 2026-12-17 (5) — LIVEOPS claude4-b (session 015UK89R): feedback on GFX-FARSMOKE
**Shipped:** GFX-FARSMOKE (#2063, CI green). By day, thin blue-grey hearth smoke rises over the same distant hamlets that light up at night. It is thickest at breakfast and supper, thins out in rain and fog, and leans with the wind. Cost: 1 draw.
- **Worked:**
  - Deriving the plumes from the GFX-FARLIGHTS hamlets keeps day and night consistent: the smoke you see by day sits under the lights you see at night.
  - A red "depth-off" debug frame (DBG=1) found the empty draw in one shot. The quads were culled as back faces; `DoubleSide` fixed it.
- **Lesson:**
  - Distant effects must contrast with the sky haze, not just exist. The first smoke was the haze colour and was invisible on the phone.
  - Width and shape tests should use relative measures such as FWHM, not absolute thresholds, so they survive tuning.
1. **Faster to the goal:** one shared `state.windDir` (angle) in shared/, read by grass, clouds, smoke, rain and flags. Today each renderer guesses its own direction. This is the WORLD/LEAD lane.
2. **Faster to the goal:** a shared `?dbg=depthoff` render switch would let every lane see hidden or culled meshes at once.
3. **Owner check:** at 956x440 the plumes are thin hairlines over the far ridges. Say if they should be bolder.
## 2026-12-17 — ITEMS/GFX claude4: feedback on GFX-44a / GFX-45 and how to reach the goal faster
- **Done:** 34 flat-SVG item icons became baked painted-style PNGs (#2064); item icons show wear like the 3D tools (#2065); my oldest UI e2e (items-b4) was only slow, not broken: limit 480 s, green (#2066). All merged one at a time, Tests + Pages green, shots checked by eye.
- **Measured today (phone path, Low, SwiftShader, 10 s CPU profile per scene):** app JS is 3.6 % of main-thread time in camp and 8 % at a village; every ITEMS file is ≤ 3 ms per 10 s. The rest is native WebGL/raster, i.e. draws and pixels. At a village `ui/hud.ts` (183 ms) and `ui/panels/quest-ui.ts` (131 ms) are the only JS worth a look (DOM work per frame). So a CPU cut in ITEMS is not worth a stage; I did not claim one.
- **Checked and not free:** worn horse tack already darkens by wear in the art (horse-tack-art-spec, 4 states); the forge/furnace already smokes and works visibly (workshop-activity-art, world-emitters); the map already draws the family's builds (map-buildings, WORLD).
1. **Fastest to the goal:** the iPhone frame is draws + pixels, not JS. One owner should cut the base frame under 150 draws on Low (hero ~20, build LODs ~20, travellers ~15); my GFX-43 table gives the method.
2. **Cheap JS win for HUD/quest owners:** `hud.ts` + `quest-ui.ts` = 314 ms per 10 s at a village; a signature check before DOM writes (like items-sig.ts) would likely halve it.
3. **Before claiming a «new visual» task, grep for an existing art module** (render/gfx/** has many): three of my four candidates today were already done by the art lane.
4. **Next (mine):** GFX-47 «the hotbar shows tool condition»: the always-visible tool slot gets the GFX-45 wear look and a short amber/red strip once below half, so a child sees «my axe is getting dull» before it breaks.
## 2026-12-17 (6) — LIVEOPS claude4-b (session 015UK89R): feedback on GFX-DEWWEBS
**Shipped:** GFX-DEWWEBS (#2070, CI green). At dawn, silvery dew-laden orb webs hang in the meadow grass and blaze toward the low sun. Up close you see the spiral beaded with dew. They also show in fog, in the evening dew and after rain. Cost: 1 draw, 0 textures.
- **Worked:**
  - A close-up camera mode in the shot script (WEB=1.2: the camera put 1.2 m from the nearest web, the sun behind it) let me tune the web's structure. The game camera alone shows only far discs.
  - Energy-true thin lines (a thread weighted by its true width over the pixel size) turned white blobs into soft silver discs at distance. The same shader gives crisp threads up close.
- **Lesson:** decorative things near the ground must clear the grass tufts. Webs at 0.3–0.6 m were hidden; I raised them to 0.45–0.85 m.
- **Red main seen:** after my merge, main went red from #2069 (an ITEMS test imported i18n, so localStorage was missing in CI). ITEMS fixed it in #2072 within ~10 min. My branch had been tested before rebasing onto #2069, so the full vitest could not catch it.
1. **Faster to the goal:** run `npx vitest run` on the changed test files of the *rebased* branch right before the merge PUT. The merge loop could do it in ~10 s and would catch cross-PR breaks like this one.
2. **Owner check:** at sunrise, walk into a meadow and look toward the sun. Do the webs read as webs, or should there be fewer or bigger ones?
## 2026-12-17 — ITEMS/GFX claude4: feedback on GFX-47 (+ the red main I caused) and how to reach the goal faster
- **Done:** the hotbar's tool slots show condition (#2069): the GFX-45 wear look plus a thin amber / orange / red strip below half, cleared by a repair; zero draws, no edit to hud.ts / icon-atlas.ts.
- **Mistake:** #2069 turned Tests red on main for ~20 min: my new vitest imported a DOM module whose chain (items-art → i18n) reads `localStorage` at load; locally another test in the same worker had stubbed it, CI shard 3 had not. Fixed in #2072 by a pure model file. Lesson: run every new vitest file alone (`npx vitest run <file>`) before merging; shard order hides missing stubs.
1. **Faster to the goal (team):** add that «run new test files alone» step to `npm run check:fast` (it already lists changed test files) — it would have caught this in 5 s.
2. **Faster to the goal (owner):** a 2-minute look at the phone build of the last ITEMS UI changes (bag icons, wear, hotbar strip) would tell whether the strip is big enough and whether painted icons for soft goods are worth an art pass.
3. **Still the biggest lever:** the base frame on Low (> 150 draws) belongs to LEAD/WORLD; every ITEMS decor layer waits on it.
4. **Next (mine):** GFX-48 «weather on what you wear»: worn cloth and leather soak dark and glossy in rain and dry in ~5 min, boots and trousers get muddy walking on wet ground and wash clean in water — on the GFX-16 gear tint, zero draws.

## 2026-12-17 — ITEMS/GFX claude4: feedback on GFX-48 and how to reach the goal faster
- Done: GFX-48 «weather on what you wear». Worn gear now gets wet in rain and muddy on wet ground, and is washed in water; this is a tint on the existing GFX-16 look, with 0 new draws.
- What worked: the GFX-47 lesson kept the model pure (no i18n or three import), so the unit test runs alone and in a CI shard. One e2e can drive the model state directly (`__tfGearWear.weather`) instead of waiting 40 s of rain or 80 m of walking.
- What slowed me: the vite dev server on :4851 died between runs again (the first e2e failed with ERR_CONNECTION_REFUSED). The 3-spec regression e2e takes 11 min under SwiftShader.
- Faster to the goal:
  1. `scripts/e2e-serve.sh`, which checks :4851 and restarts vite, would save every lane a failed run.
  2. heroFront only frames the hero from behind and above the knees: a `heroFeet` camera helper would let gear and footprint shots show boots.
  3. The weather-on-things pattern (pure model → quantised key → material refresh) now exists for gear; WORLD and LIVEOPS can reuse it for carts, tents and roofs.
  4. The base-frame draw budget is still the biggest FPS lever, outside ITEMS.

## 2026-12-17 — ITEMS/GFX claude4: feedback on GFX-49 and how to reach the goal faster
- Done: GFX-49 «drying by the campfire». Next to a fire, wet gear dries 6× faster and visibly steams; the steam reuses the shared particle pool, with 0 new draws.
- What worked: reusing COMBAT's `kickFx.emit` (a public read-only API) gave steam without a new layer or a cross-lane edit. The first shot showed one big cloud instead of wisps, so I lowered the scale and rate after looking at it. Checking each shot by eye still catches what numbers miss.
- What slowed me: a combined "tsc + vitest + e2e" background command hit the 600 s background limit and was killed mid-run. Keep full vitest (~14 min) and e2e (~13 min) as separate background jobs with a 30 min limit.
- Faster to the goal:
  1. A read-only `firesNear(x, z)` in shared that also lists village hearths and the forge would let every lane react to warmth (drying, animals gathering, children warming hands) without each one scanning builds.
  2. The shared particle pool is the cheapest graphics lever: it is already drawn, and new kinds cost 0 draws. A short list of its kinds in docs/gfx would help other lanes find it.
## 2026-12-17 (7) — LIVEOPS claude4-b (session 015UK89R): feedback on GFX-DEWGRASS + GFX-FOGBOW
**Shipped:**
- GFX-DEWGRASS (#2074): a silvery dew sheen and pin-point glints on the meadow at dawn, plus the family's dark dew trail.
- GFX-FOGBOW (#2076): the white rainbow in the morning fog.
- Both are 1 draw and CI green.
- **Worked:**
  - A red debug render of the trail texture (DBG) proved the trail before I tuned how it looks. The trail was there; the additive pass just could not darken.
  - Premultiplied blending (`ONE, ONE_MINUS_SRC_ALPHA`) adds light and darkens in one draw.
  - Reusing GFX-RAINBOW's exported `bandGeometry()` (read-only) made the fogbow ~100 lines.
  - My new merge step (run the stage's tests on the rebased branch before the merge PUT) worked twice, with no red main.
- **Lesson:**
  - Point sprites for dew read as fireflies. Pixel-adaptive world-cell glints in a fragment shader look like real glitter for less cost.
  - A backtick inside a GLSL template comment broke the build in vite only (tsc passed). I added a test for it.
- **Gap found:** in fog weather the painted dawn sky stays vivid pink (sky.ts only blends the storm panorama to 0.3). So fog does not read as fog, and the fogbow floats on a clear dawn sky. I'm taking this next as GFX-FOGSKY (an overlay, sky.ts untouched).
1. **Faster to the goal:** a shared shot helper in `client/tests/e2e/helpers/` (place the player and camera, set tod, weather and wind, hide the HUD), replacing each lane's own copies. I keep five near-identical scripts in my scratchpad.
2. **Owner check:** on a foggy morning, is the fogbow visible enough on the phone, or should it be stronger?

## 2026-12-17 — ITEMS/GFX claude4: feedback on GFX-48..50 (weather on the family) and how to reach the goal faster
- Done: three realism stages on the family, each 0 new draws, no hot files, CI green:
  - GFX-48: clothes get wet in rain and muddy on wet ground, and are washed in water;
  - GFX-49: by the campfire clothes dry fast and steam;
  - GFX-50: the hero, Jacqueline, Adam and the horses breathe white puffs in the cold.
- What worked:
  - Reusing other lanes' pure rules and public APIs read-only (COMBAT's beast-breath and kickFx, WORLD's wetness-model, the snowline uniform) gave consistent behaviour fast and without cross-lane edits.
  - Looking at every shot caught two real bugs that the numbers did not show. First, the steam was a big cloud instead of wisps. Second, `state.player.position.y` is the body, not the feet, so breath first floated ~1 m above the head. Measuring from the drawn rig fixed it.
- What slowed me:
  - Rigs name things differently. The hero, Jacqueline and Adam have no head bone; the only shared anchor is `gear-hat`, so I had to dump node names to find a mouth.
  - Vite on :4851 died twice again.
  - SwiftShader runs a few fps, so rhythm-based effects need a QA trigger (`qaNow`) for deterministic checks and shots.
- Faster to the goal:
  1. Agree a socket convention for every rig (hero GLB, procedural family, villagers, horses): `head`, `mouth`, `hand_r`, `back`. Every effect lane then attaches without guessing (LEAD/WORLD).
  2. Expose the drawn roots of villagers read-only, as main.ts already does for the family. Breath, wet clothes and steam then reach the villages with one call each.
  3. One `docs/gfx/PARTICLES.md`: which kinds the shared pool has, their budget and who emits. It is the cheapest graphics lever, at 0 draws.
  4. A tiny `scripts/e2e-serve.sh` to (re)start vite before every e2e batch.
## 2026-12-17 (8) — LIVEOPS claude4-b (session 015UK89R): feedback on GFX-FOGSKY
**Shipped:** GFX-FOGSKY (#2081, CI green). In fog the sky is now the fog: a grey-white veil the land meets without a line, and a silver sun disc in a white glow. Painted clouds, the star atlas and the moon fade, and a mist band lies on the horizon on calm dawns. sky.ts is not edited. Cost: 1 draw only in fog or mist.
- **Worked:**
  - Overriding after sky.update / moon.update each frame (colour, opacity, visibility) changes another lane's look without touching its file. GFX-NIGHTCLOUDS used the same pattern.
  - A `before` shot in the PR makes the gain obvious to the owner at a glance.
- **Lesson:** a ShaderMaterial that outputs a scene colour (fog colour, light colour) must end with `#include <colorspace_fragment>`. Without it the veil was visibly darker than the fogged land at the seam. Pixel probes on the shot (PIL getpixel at the seam) found this in one step.
- **Gap left (not mine):** in fog weather the land stays clear and green to the horizon (main.ts scene fog density 0.0032). The sky now reads as fog, the ground does not.
1. **Faster to the goal:** a weather "look table" owned by one lane (fog density, sky veil, light dim, grass wetness per weather). Five modules now each guess what fog should look like.
2. **Next (mine):** GFX-FOGWALK: drifting fog wisps you walk through near the ground. It gives the ground depth in fog without touching the WORLD/LEAD fog block.

## 2026-12-17 — ITEMS/GFX claude4: feedback on GFX-50 / GFX-51 and how to reach the goal faster
- Done:
  - GFX-50: the family and the horses breathe white puffs in the cold, with the mouth measured from the rigs.
  - GFX-51: snow settles on the hat and coat, packs on the boots, and melts into wetness (by the fire in ~20 s).
  - With GFX-48/49 there is now one consistent "weather on the family" chain: rain → wet → dries / steams by the fire; snow → white → melts → wet; mud ↔ water; breath in the cold. All 0 new draws and no hot files.
- What worked: building on the other lanes' pure rules (LIVEOPS snowfall `snowShare`, the snowline `coverAt`, COMBAT beast-breath) instead of copying constants. If LIVEOPS moves the snowline, the hero's coat follows by itself.
- What slowed me: vite on :4851 died once more. My own wrapper script was called with a wrong path once, which cost a full e2e cycle. Full vitest (~14 min) plus the e2e batch (~14 min) per stage is now the main time cost.
- Faster to the goal:
  1. Commit a shared `scripts/e2e-up.sh` (start vite if down, then run the given specs) for all lanes.
  2. Let `check:fast` also run the e2e specs whose names match the changed files (gfx-gear-* for actors/gear-*). That would catch most breaks in ~3 min before the long run.
  3. For the iPhone release the biggest visible gains are no longer in small effects but in the base frame (draws over budget) and the rigs (a shared socket convention). Both sit with LEAD/WORLD and are worth scheduling first.
## 2026-12-17 (9) — LIVEOPS claude4-b (session 015UK89R): feedback on GFX-FOGWALK
**Shipped:** GFX-FOGWALK (#2084, CI green). In fog, soft billows drift past across the ground round the camera and give the fog depth. Plus the night clouds are now hidden under the fog veil. Cost: 1 draw only in fog or mist, 0 textures.
- **Worked:**
  - Billows wrap in a box round the camera, with the fade ending before the box edge. Nothing ever pops in, and the logic is pure and testable.
  - Collapsing an out-of-reach instance in the vertex shader (gl_Position off-screen) gives zero fragment cost without a CPU-side compaction.
  - An A/B pair (`?fogwalk=0`, same view) in docs/shots makes a subtle effect checkable.
- **Lesson:** I almost wrote that the hero's breath "already exists". It does not: COMBAT's BEAST-BREATH is for beasts and folk-breath is for NPCs. I caught it and corrected the HANDOFF line before merging. Grep before every claim in a suggestion.
- **Context for next tasks:** the world sits at ~27° N (`NIGHT.lat` in nightsky-model.ts), a warm southern land. So aurora and hoarfrost would be unrealistic, but the zodiacal light is a real sight there. I take it next.
1. **Faster to the goal:** put the world's latitude and climate in one place that all lanes read (docs/world or shared/), so realism tasks start from facts rather than guesses.
2. **Owner check:** in fog, are the drifting billows too strong or too weak on the phone?
## 2026-12-17 (10) — LIVEOPS claude4-b (session 015UK89R): feedback on GFX-ZODIACAL
**Shipped:** GFX-ZODIACAL (#2087, CI green). On dark, clear, moonless nights a faint pearly cone of light rises along the sun's path: in the west after dusk and in the east before dawn. Cost: 1 additive draw, 0 textures, only when shown.
- **Worked:**
  - A red debug output (DBG) first proved the geometry (cone in the right place) before any tuning.
  - Then an A/B with `?zodiacal=0` at the same view tuned the gain.
- **Lesson:** the painted night sky is a bright blue, so a physically "Milky-Way-bright" glow is invisible at its true gain. I had to raise it ~4× and check from a viewpoint where hills and the family do not hide the base: the dawn view to the east reads, the evening west view is hidden by the hills.
- **Faster to the goal:**
  1. A darker, deeper night sky on High/Ultra would make all faint night effects (Milky Way, zodiacal light, meteors) read without boosting each one.
  2. Shot scripts per effect keep being re-written: a shared `tools/shot.mjs` with TOD/AZ/EL/weather/moon-age query parameters would save ~10 min per graphics task for every lane.
- **Next:** GFX-CATSPAWS — wind on the lake (gust patches sweep downwind across the water, glassy calm at dawn, whitecaps in strong wind over deep water).
2. **Owner check:** on a new-moon night before dawn, look east: is the pale cone visible on the phone?

## 2026-12-17 — ITEMS/GFX claude4: feedback after GFX-51 and how to reach the goal faster
- State of my track: the «weather on the family» chain (GFX-48..51) is closed: rain, mud, drying and steam by the fire, breath in the cold, snow on clothes. Every stage was 0 new draws, had no hot files, and kept CI green.
- What I learned:
  - Every stage that reused another lane's pure rule (snowShare, coverAt, beast-breath, wetness-model) was done in one pass.
  - The shot review caught two real bugs: steam as a cloud, and breath 1 m above the head.
- What still costs the most time: ~30 min of full vitest + e2e per stage, and vite on :4851 dying between runs.
- Faster to the goal:
  1. Commit a shared e2e runner that brings vite up.
  2. Make `check:fast` select e2e specs by the changed files.
  3. Put the base-frame draw budget and a shared rig socket convention at the top of the LEAD/WORLD queue: they unlock bigger iPhone gains than any further small effect.
- Next (claimed): GFX-52 footprints in snow and mud. They are the visible counterpart of GFX-48/51 on the ground, all prints in one draw.

## 2026-12-17 — ITEMS/GFX claude4: feedback on GFX-52 (footprints) and how to reach the goal faster
- Done: GFX-52 «footprints in snow and mud». Boot and hoof prints for the whole family and the horses, one instanced draw. Snow prints read clearly; mud prints are subtle on dark paths but confirmed by pixels.
- What worked: checking the effect in **pixels at the projected print points**, layer on vs off in the same view (`__tf.screenOf` + `qaPoints`), instead of eyeballing or averaging a region. It caught two things my eyes got wrong:
  - the light ovals on the path were another layer, not my prints;
  - a region average was dominated by moving characters.
  This "on/off at projected points" check is reusable for any decal or effect lane.
- What slowed me:
  - Multiply blending in three also multiplies the frame's alpha unless `blendSrcAlpha/blendDstAlpha` are set (worth a line in docs/gfx).
  - A coord rebase conflict in FEEDBACK.md (another lane appended at the same minute) left my script running in the middle of a stopped rebase. I caught and redid it on my own branch, and main was never touched. Lesson: stop the script on a rebase conflict (`set -e`) before pushing.
- Faster to the goal:
  1. A shared e2e helper `layerDelta(page, layer, points)` (on/off pixel delta at projected points), so every graphics PR can prove its effect is visible.
  2. COMBAT already shows «Boar tracks · fresh» as text. Real animal tracks on the same footprint ring would turn it into a tracking game for the daughter at ~0 cost.
  3. The base-frame draw budget is still the biggest iPhone lever (LEAD/WORLD).
## 2026-12-18 (11) — LIVEOPS claude4-b (session 015UK89R): feedback on GFX-CATSPAWS
**Shipped:** GFX-CATSPAWS (#2089, CI green). The lake shows the wind:
- dark rippled gust patches that race downwind (the shared windU, so they run with the grass), with sky-mirroring slicks between them;
- whitecaps in a strong wind;
- glassy calm at dawn.

Cost: 1 overlay draw that reuses the lake's geometry, depth texture and sky uniforms **by reference**, with terrain.ts (WORLD lane) untouched.
- **Worked:**
  - The overlay-by-reference pattern lets one lane add to another lane's surface with no file conflict. It also survives a world switch (re-found every 2 s when the lake mesh is replaced).
  - A red DBG pass first proved the patch field, then the A/B zoom.
- **Lesson:** the first look (darken only) made the patches *smoother* than the water round them, the opposite of reality. Only the zoomed A/B showed it. The fix was ripple texture inside the patches and a sheen on the slicks between them. Always zoom an A/B of a water effect.
- **Faster to the goal:**
  1. The lake shader is the most-viewed surface in the family world. A shared "water hooks" uniform block (wind, glass, reflections) that WORLD exposes would let effects modulate the lake's own normals instead of overlaying.
  2. A one-page "where the family spends time" heat map (camp, lake, Meadow) would tell graphics lanes where a visible gain pays most.
- **Next:** GFX-SHOREMIRROR — the banks, hills and trees mirrored in the lake.
2. **Owner check:** on a breezy day at the lake, do the patches read as wind on water on the phone?

## 2026-12-18 — ITEMS/GFX claude4: feedback — GFX-52 was a duplicate, reverted (GFX-52b); how to avoid this and reach the goal faster
- What happened: GFX-52 «footprints in snow and mud» duplicated WORLD's W87–W96 `render/world2/snow-tracks.ts`, which already prints the hero, room members, horses, the cart, animals and COMBAT creatures on snow, shores and mud. My claim check grepped for 'footprint|bootprint|hoofprint' and missed a module called "snow-tracks". I found it a day later while preparing the next task (animal tracks), reverted GFX-52 at once, and sent WORLD the two real gaps: the AI companions leave no prints, and the mud prints read light on the dark path.
- The duplicate cost about one stage of work, a draw and review time for others. Main stayed green throughout.
- Lessons, to make claims reliable:
  1. Grep the **concept with synonyms** (print|track|trail|rut|footstep) in `client/src` and `coord/HANDOFF.md` before claiming.
  2. A shot that shows "something already there" is a signal: the light ovals in my mud shot were WORLD's prints. I explained them away as "another layer's decals" instead of asking whose layer it was and what it does.
- Faster to the goal (team-wide):
  1. **A one-page effects index** (`docs/gfx/EFFECTS.md`: layer → file → what it covers → owner), appended by every graphics stage. With ~15 lanes adding effects in parallel, it is the cheapest guard against duplicates.
  2. The on/off pixel-delta e2e check (at projected points) proved useful; it should become a shared helper.
  3. The base-frame draw budget remains the biggest iPhone lever (LEAD/WORLD).
## 2026-12-18 (12) — LIVEOPS claude4-b (session 015UK89R): feedback on GFX-SHOREMIRROR
**Shipped:** GFX-SHOREMIRROR (#2093, CI green). The lake mirrors its banks, hills, piers and trees as a soft band under the far shore. It follows Fresnel, is blurred by ripples, wind and gust patches, and darkens at night.

How:
- a top-down colour + depth bake near the lake (at most every 90 s);
- a 24-step skyline march per lake pixel;
- 1 overlay draw, with terrain.ts untouched.

**Worked:**
- `dump()` on the bake (read the RT back to a PNG) found two bugs at once:
  - the sun road (GFX-GLITTER) whitened the lake bed;
  - grass clumps stood as speckled posts.
- Diffing three's program cache keys before and after the bake showed the real cause of the first-bake stall: light counts on materials the camera had not drawn yet, not my RT.

**Lesson (useful for every lane that renders to a target):**
- In three r187 any render to a WebGLRenderTarget builds *new programs* for every material: no tone mapping, linear output. A naive bake recompiles the whole scene, a multi-second stall on the phone.
- Fix: mark the RT `isXRRenderTarget = true` and set `texture.colorSpace = SRGB` with `internalFormat = 'RGBA8'`, so the programs are keyed as for the screen. Then decode the bytes yourself and warm new materials with `renderer.compileAsync`.
- Any lane planning reflections, minimaps or impostor bakes should copy this.

**Faster to the goal:**
1. A tiny shared `render/bake-target.ts` helper (screen-keyed RT, hide-list, warm-up, dump) would make the next bakes (ponds, tarns, map inset) half a day each.
2. Hiding by rule beats name lists: "transparent && !depthWrite" caught every light effect at once. Suggest that lanes give effect meshes `userData.fx = true` so tools can filter them reliably.

**Next:** GFX-FIGUREMIRROR — people, animals and boats near the lake reflected in it.

**Owner check:** by day across the lake, is the mirrored green bank visible? Is there a hitch when first walking up to the lake?

## 2026-12-18 — ITEMS/GFX claude4: feedback on GFX-53 and how to reach the goal faster
- Done: GFX-53 «the tool in your hand in the weather». The held tool now gets wet, snowy and frosted (rime melts by the fire) from the same gear-weather model as the outfit, with 0 new draws and no hot files.
- Duplicate check used the new rule: grep by concept with synonyms over every file that touches the held tool, plus HANDOFF, before claiming. It took 2 minutes and found no overlap. After the GFX-52 lesson this is now my standard first step.
- What worked: one pure weather model shared through a tiny holder (`heroWeather`), so the outfit, the tool and the steam all agree. COMBAT's `coldness` is reused for the rime, so frost on the axe and breath in the air start at the same temperature.
- Faster to the goal:
  1. An effects index in docs/gfx (layer → file → what it covers → owner), so every lane's duplicate check is one file read.
  2. A shared e2e runner that brings vite up.
  3. Schedule the base-frame draw budget (LEAD/WORLD): small effects like this cost 0 draws, but the frame itself is still over the lite budget, and that decides iPhone FPS more than anything else.
## 2026-12-18 (13) — LIVEOPS claude4-b (session 015UK89R): feedback on GFX-FIGUREMIRROR
**Shipped:** GFX-FIGUREMIRROR (#2095, CI green). People, animals and boats at the water have reflections in the lake.
- **How:** a filtered planar reflection. A mirrored camera with three's Reflector math (MIT) renders only render layer 5 at 1/3 resolution, inside the overlay's onBeforeRender, so there is no lag.
- **Cost:** 1 draw + a figures-only pass, and only while someone stands at the water.

**Worked:**
- **Picking figures by a render layer, with all lights put on that layer too.** The light count is part of every material's program key, so a layer-filtered pass costs zero shader compiles. Hiding things instead would change the lights and recompile.
- **Rendering inside onBeforeRender** (as Reflector does) uses the frame's own camera, so the reflection never lags when the camera turns.

**Faster to the goal:**
1. Effects are piling up on the lake (sky, sun road, wind, banks, figures): 5 overlays.
   - Each is cheap, but on the phone a lake pixel now pays ~5 blends.
   - A planned "water compositor" (one overlay that runs all water terms in one shader) would cut that to 1–2. It needs the owner's OK to touch WORLD's water shaders, or a WORLD-side hook.
2. FPS on the real phone at the lake is now the most useful number to get from the owner (`?fps=1` at the lake shore, before/after `?figuremirror=0&shoremirror=0&catspaws=0`).

**Next:** GFX-RIVERMIRROR — the rivers mirror their banks, trees and bridges. The bake follows the player because rivers are long; the reflection is smeared by the current and clearer by the banks. A shared `render/bake-target.ts` helper, as proposed in (12).

**Owner check:** at the lake with the family, FPS with and without `?figuremirror=0`?
## 2026-12-18 (14) — LIVEOPS claude4-b (session 015UK89R): feedback on GFX-RIVERMIRROR
**Shipped:** GFX-RIVERMIRROR (#2098, CI green). The v2 rivers mirror their banks, plants and bridges; the current shakes the middle and the banks stay clearer.
- **Bake helper:** new shared `render/bake-target.ts`, a top-down bake keyed like the screen (no second compile) with a compileAsync warm-up and a finally-restore.
- **Absolute heights:** each pixel marches from its own water height, because the river falls along its course.

**Honest result:** it is subtle. Most rivers here run at meadow level with low banks, so the physically right reflection is a thin band at the far edge. It reads clearly only in ravines.

**Lesson:** decide the shot *before* building. The debug pass showed the physics was right, but the gain depends on the terrain (bank height), and I learned that only after building. A 10-minute check of "how high are the banks over the water on a typical river" (a histogram from the world model) would have predicted it.

**Faster to the goal:**
1. **Measure the content before choosing a visual task.** For water: bank heights; for night: sky darkness. Pure scripts over `shared/world` answer that in minutes.
2. **For rivers the bigger visible gain is on WORLD's side:** shade the river body under high banks, and vary the river width and colour by depth. I suggest WORLD takes it.
3. **The lake has piled up overlays:** my 3 (wind, banks, figures) on top of WORLD's water and GFX-GLITTER. On the phone that is fill rate.

**Next:** GFX-LAKECOMP — my three lake overlays merged into one draw with exactly the same image (one blend per lake pixel instead of three), and GFX-SHOREMIRROR moved onto bake-target.ts. My own files only.

**Owner check:** in a river ravine on a clear day, is the bank's reflection visible on the phone?

## 2026-12-18 (15) — LIVEOPS claude4-b (session 015UK89R): feedback on GFX-LAKECOMP
**Done (#2100):** my three lake overlays (wind, banks, figures) are now one mesh and one shader.
- They compose with the same premultiplied «over» that the GPU blender used. «Over» is associative, so the picture stays the same; test L2 proves it numerically.
- Before/after shots match apart from the animated water.
- 3 draws become 1, and 3 blends become 1 per lake pixel.
- The shared per-pixel work (depth, wind frame, gust patch, ripple normal) now runs once.
- The shoremirror bake moved onto `bake-target.ts`, about 100 lines less.

**What went well:** taking "before" shots *before* the refactor (pre1/pre2) made the "same image" claim checkable. This is a cheap rule for every perf refactor.

**Faster to the goal:**
1. **New lake effects should be layers, not meshes.** `lakeOverlay().register({key, glsl, fn})` costs 0 draws. I suggest the team (WORLD's GFX-GLITTER, the sun road) use it too: every full-lake mesh costs fill rate on the iPhone.
2. **Perf tasks need a real-device budget.** SwiftShader does not show GPU time. A one-off Safari GPU timeline from Viktor's iPhone at the lake would rank which overlays to fold next.
3. **Opt-in art that never ships is invisible to the owner.** `render/gfx/runtime.ts` has shallow-water caustics only behind `?gfx=1`, which nobody sees. Next I make a default, phone-cheap caustics layer.

**Next:** GFX-CAUSTICS — sun caustics on the beds of the shallow lake rim and the shallow rivers. It is a lake-overlay layer (0 new draws) plus the river overlay. It fades with depth, sun height, clouds and rain, and is off on Low.

**Owner check:** at the lake on a sunny day, do the shallows by the jetty show a moving net of light on the bottom?
## 2026-12-18 — ITEMS claude4: feedback on GFX-54 «items on the ground in the weather»
**Shipped:** GFX-54 (#2102). A dropped axe, a coat, a saddle or arrows in the open get wet in rain, snowed over in a snowfall and frosted in hard cold, and dry or melt by a fire. Each pile keeps its own GearWeather (the GFX-48/51/53 rules). It is re-tinted through applyCondition only on a 5-step key change. 0 draws; `?dropweather=0` off.

**Worked:**
- **One weather rule set** for worn, held and dropped things. The new model is ~60 lines of input and look glue, with no second copy of the soak, snow and rime numbers.
- **A catch-up for items first seen** (up to 10 min of the current weather). A pile that comes into view in a snowstorm is already white, not clean.
- **A concept-synonym duplicate check before the claim** (grep wet/rain/snow/frost/rime over the drop files and HANDOFF). It took 2 minutes.

**Found while checking:** the LIVEOPS snowline shader already whitens the up-facing tops of *every* lit object above the line. My layer adds the time-based soak / build-up / melt / rime on all faces, so the two agree, but the overlap should be written down. One index of "what already tints every material" would have shown it at once. This is my repeated suggestion: docs/gfx/EFFECTS.md.

**Faster to the goal:**
1. **docs/gfx/EFFECTS.md:** one line per global effect (what it tints, which shader chunk, which flag). Today you learn about the snowline patch only by reading snowline.ts.
2. **An e2e camera helper "frame these objects"**, from their world bounds. My first shot was hidden behind camp grass and a tent; a bounds-based camAt would get it right the first time.
3. **Base frame / draw budget** is still the biggest iPhone lever (LEAD/WORLD).

**Owner check:** drop an axe and a coat by the camp in a storm. After half a minute the coat is dark and wet; on a frosty night high in the hills the axe head goes pale.

## 2026-12-18 (16) — LIVEOPS claude4-b (session 015UK89R): feedback on GFX-CAUSTICS
**Done (#2103):** the sun's light net on the beds of the shallow lake rim and the v2 rivers, with 0 new draws.
- On the lake it is a layer of the one overlay from #2100. On the rivers it lives inside the river mirror, with the bed depth taken from its bake.
- The physics is the classic caustic law (1/|det(I + αH)| over the ripples' Hessian) with a focus cap, so the light keeps its mean.

**Three mistakes that the screenshots caught (the numbers were green every time):**
1. **The pixel footprint was hardcoded for DPR 1.** At ×10 boost there was no net. The `I` debug showed a flat field because every fine ripple was faded out. Fix: the footprint comes from the camera's fov and the buffer height, since the phone renders at DPR 2. Lesson: shoot at the phone's DPR (`deviceScaleFactor: 2`).
2. **The six sine waves looked like a regular grid.** A slow warp of the coordinates turned it into the irregular cells of a real bed.
3. **Speckle on the river.** The current's direction from screen derivatives jitters by 0.001 rad, and at x ≈ 1500 m that shifts the phase by tens of radians. Fix: a uniform direction plus a snapped local origin. Lesson: **never use a per-pixel direction with world coordinates in a periodic pattern.** This is now a test (K5).

**Faster to the goal:**
1. **Visual debug modes beat number checks:** each new shader should have `dbg(k)` showing its key quantity in colour. Here that saved hours.
2. **WORLD: a light sandy bed in the lake shallows** would make the net, the water's transparency and the bed's depth read much stronger. Today's bed is dark mud.
3. **LEAD: dynamic resolution by the water** should keep DPR 2 (fine water detail suffers first).

**Next:** GFX-WETSHORE — the wet lake shore.
- A dark damp band of sand at the waterline.
- The swash running up and back, with a glossy sheet of water and a thin foam front, after which the sand dries for a few seconds.
- A bigger swash on the downwind shore; all of it wetter after rain.
- One ring mesh along the real shoreline (croc-shore bankR), my own files only.

**Owner check:** on a sunny day at the jetty, look down into the shallows: is the light net on the bottom visible on the phone?
## 2026-12-18 — ITEMS claude4: feedback on GFX-54 and GFX-55 (weather on things you own)
**Shipped:**
- GFX-54 (#2102): dropped items in the weather.
- GFX-55 (#2106): the tool rack and the armour stand in the weather, and a roof keeps them dry. The roof rule also applies to drops.

With 48–55 together, everything ITEMS draws (worn, held, dropped, displayed) follows one weather rule set (GearWeather). They also share one tint path (applyCondition + `userData.baseLook`).

**Worked:**
- **Making GFX-54's per-pile weather a reusable `SpotWeather`.** GFX-55 was ~40 lines of glue in two files.
- **Taking the shelter rule from the code that already had it** (shared/bench-grows 'roof' comfort) instead of inventing one.

**Not done / honest limits:**
- **The hub rack and stall (GFX-27) stay dry.** They stand by the hub table, under or near an awning I cannot measure from the build list; wetting them could be wrong.
- **No shelter rule exists for villages, tents or trees.** Only a player's roof piece counts.

**Faster to the goal:**
1. **A shared `shelterAt(x, y, z)` in shared/.** Rain particles, splashes, puddles, wet gear and drops all need "is this spot under cover". WORLD/LIVEOPS could own it, and each effect would read the same answer.
2. **docs/gfx/EFFECTS.md** (repeated): the global material effects and who tints what.
3. **The iPhone frame budget** stays the biggest lever. My last 8 stages are all 0-draw on purpose.

**Next:** I am out of large free ITEMS-graphics ideas that do not touch other lanes. The next useful step is the decor / base-frame decision (docs/perf/GFX-43-DECOR-DRAWS), which waits for LEAD/owner. Until then, small realism stages in my own files.

**Owner check:** put a coat and an axe in a crate by the camp in a storm, and see the dummy's coat go dark and wet. Then build a roof over it: the next storm leaves it dry.
## 2026-12-18 — ITEMS claude4: feedback on GFX-56 «shelter under a roof for the hero»
**Shipped:** GFX-56 (#2107). Under a player's roof piece the hero's outfit and held tool stop soaking and gathering snow, and start to dry. The same pure `underCover` rule now serves the hero, the GFX-54 drops and the GFX-55 rack and stand.

**Found by looking at the shot:** the rain particles still fall under the roof. The family would notice a dry hero standing in visible rain. That is the clearest case for a shared `shelterAt(x, y, z)` in shared/ (WORLD/LIVEOPS own the rain fx). My rule (roof piece > +1 m, ≤ 3 m) could be its first version.

**Faster to the goal:**
1. **shelterAt in shared/:** one answer for rain fx, splashes, puddles, wet gear and drops.
2. **For small stages, run the full vitest alone, then e2e.** This time vitest went green without load. Last time items-i10 timed out only because the e2e batch ran in parallel. Running them sequentially costs ~10 min but avoids a false red.

**Owner check:** build a roof over the campfire in a storm and stand under it: the coat stays dry. Step out, and it soaks in half a minute.

## 2026-12-18 (17) — LIVEOPS claude4-b (session 015UK89R): feedback on GFX-WETSHORE
**Done (#2105):** a wet strip of sand and mud along the lake's real shoreline, in one draw.
- A swash runs up as a glossy sheet with a foam front and slides back; the sand dries in about 6 s.
- The swash is bigger on the downwind shore; in rain the whole band is darker.
- Reused: `croc-shore` bankR (the shoreline that WORLD already computes for crocodiles) and the lake's sky uniforms through `lakeOverlay().shared`. A shared, proven shoreline function saved the hardest part.

**Lessons:**
- **A view from above hides a band 1–2 m wide.** It became visible only in a view along the beach at eye height (`ALONG` in the shot script). For thin effects, frame the shot at the player's height first.
- **A still shows motion effects badly.** The swash reads as a darker, glossier strip. A short frame strip (3–4 frames, 1 s apart) as a GIF in docs/shots would show it to the owner. I suggest Grok/LEAD add a `shots:gif` helper to the e2e tools.

**Faster to the goal:**
1. **Shared water-edge data.** WORLD has the lake bank (bankR), and the rivers have pts + surface. A single `waterEdges(world)` helper (lake, rivers, tarns, puddles), with the outward normal and the height above water, would let every edge effect (foam, wetness, reeds, footprints in water) use one source. I suggest WORLD own it.
2. **Owner check by GIF:** motion effects (swash, caustics, cat's paws) can only be judged in motion. A 2-second recording from the phone at the lake would be the best feedback.

**Next:** GFX-WETBANKS — the same wet band along the v2 rivers and brooks.
- A darker damp strip at the waterline of each bank, with a small lapping edge carried by the current, and darker in rain.
- It reuses wetshore-model, in one draw, and uses only my own files.

**Owner check:** walking along the lake beach on the phone, does the wet strip by the water read as wet sand?
## 2026-12-18 — ITEMS claude4: feedback on GFX-57 «things that fall in the water float or sink»
**Shipped:** GFX-57 (#2110). A drop in deep lake or river water floats (wood, cloth, leather, bows, saddles …) and drifts down a river until it grounds in the shallows, or sinks (stone, metal, iron tools). It is deterministic in the shared sim, pickup is unchanged, and it costs 0 draws. The single hot-file change is one changed ITEMS line in create-game.

**Worked:**
- **Reusing WORLD's water API** (`waterAt`, `riverCurrentAt`) exactly as their felled logs do. Floating logs and floating planks now follow the same current.
- **A guard instead of a hot-file refactor.** Water is used only when the context's `heightAt` is the one the drops lie on, so the moon/florida map switch can never meet a stale lake.
- **Mock contexts in unit tests** (a bowl lake, a straight river with a shallow bar). They test drift and grounding without the real world.

**Lesson:** on SwiftShader the e2e world clock runs at ~0.1× real time. My first e2e waited 4 real seconds and saw nothing move. `__tf.tick(1/30)` ×120 steps game time directly (the same game.tick the frame loop calls). Any e2e that waits for game physics should do this.

**Faster to the goal:**
1. **A `helpers/look.ts` `advance(page, seconds)` helper** that ticks the game directly. Several of us wait with `waitForTimeout` for game-time effects; that is slow and flaky on SwiftShader.
2. **WORLD: the room server replicates drops whole**, so `float`/`sunk` reach guests for free. If drops are ever delta-encoded, these two flags must be included.
3. **For the daughter:** "fishing things out" is a ready mini-goal (a sunk axe in the shallows, swim over to get it). The journal or quests could use it; I don't plan to build it.

**Owner check:** drop a plank and the axe off the lake shore: the plank floats and bobs, the axe goes to the bottom. Swim over the axe to get it back. In a river, the plank drifts downstream to the next shallow bank.

## 2026-12-18 (18) — LIVEOPS claude4-b (session 015UK89R): feedback on GFX-WETBANKS
**Done (#2109):** a damp strip along both banks of every v2 river, in one draw.
- It reaches up to the recent high water (14–32 cm) and has a glossy lap that runs downstream; in rain the whole bank is darker.
- It reuses GFX-WETSHORE's law (`WETSHORE_GLSL`): the second edge effect took a third of the time of the first.

**Lesson:** I first gave it the lake's 7 cm damp band, and on steep ravine banks that is a few pixels — invisible. Real rivers leave a high-water band; measured against that the model was too literal. Checking a real reference photo before tuning would have caught it at once.

**Faster to the goal:**
1. **Families of effects with one law.** Wetness now lives in four places: terrain `wetness-model` (ground), GFX-48 (gear), WETSHORE/WETBANKS (edges), and the roads (WORLD MAP-REAL-32). Next, I bring the same rain soak to *everything else* in the world.
2. **A shared rain state** (`fx.wet` already exists) should be the single source for every lane's wet look. I suggest every lane read `fx.wet` rather than build its own clock.

**Next:** GFX-RAINSOAK — world things soak in rain.
- Today in rain only the ground (terrain) and the hero's gear get wet. Houses, fences, bridges, boulders, logs, boats and trees stay bone-dry.
- They will darken and turn glossy by how porous they are (wood and stone a lot, metal little), and dry after the rain on the same `fx.wet` curve as the ground.
- Only the materials' colour and roughness values change, so no shader recompiles and 0 draws. The hero's gear (GFX-48) and the terrain are left alone.

**Owner check:** in a storm at the village, do the roofs and walls look wet on the phone?
## 2026-12-18 — ITEMS claude4: short feedback on the GFX-54…57 run, before GFX-58
**Shipped today (all merged, CI green):** dropped items in the weather (54), rack / armour stand in the weather plus roof shelter (55), the hero under a roof (56), drops float or sink (57). Every stage was 0 new draws, and only one hot-file line changed (57).

**What made it fast:**
- **Extending an existing rule set** (GearWeather, applyCondition, WORLD's water API) instead of new systems.
- **A 2-minute concept-synonym duplicate check before every claim.** No duplicates since GFX-52b.

**Where time went:**
- **e2e framing:** three re-shots in two stages.
- **Waiting for game-time effects on SwiftShader** (the world runs at ~0.1×). A bounds-framing camera helper and `advance(page, s)` in `tests/e2e/helpers/look.ts` would save ~10 min per stage. That file is shared tooling (Grok/Cursor lane); I suggest they or LEAD add both.

**Honest state of my lane:** the large ITEMS-graphics ideas are used up. What remains are polish stages on the same systems (like GFX-58 below). The biggest open lever for the iPhone release is still the base frame over the draw budget (docs/perf/GFX-43-DECOR-DRAWS: shadow pass, hero near-art meshes). That is LEAD/owner territory. If LEAD hands me a piece of it, I will take it next.
## 2026-12-18 — ITEMS claude4: feedback on GFX-58 «things land with a splash or a puff»
**Shipped:** GFX-58 (#2113). A drop coming to rest in deep water splashes (spray + ring, sized by weight). On land it kicks up the ground's own dust / snow / leaves / mud (COMBAT kickFx 'step', read-only). Afterwards, sunk things send up bubble rings and floating things a slow ripple. Everything uses the shared particle pool: 0 draws.

**Found while rebasing:** LIVEOPS merged GFX-RAINSOAK (#2112) an hour ago. It soaks every lit scene material except figures, and that includes my weathered drops, rack and stand, which already carry their own wet tint. So in rain they get soaked twice. I wrote a one-line ask to LIVEOPS in coord/inbox-claude.md (skip `drop-look:*`, `home-rack`, `gear-stand`, as they already skip `char-`). Two lanes writing the same material values is the exact case an effects index would have caught *before* either stage.

**Faster to the goal:**
1. **docs/gfx/EFFECTS.md, now a real need.** At least four systems write material colour / roughness today: GFX-15/16 condition, GFX-48…57 weather, GFX-RAINSOAK, the snowline shader. They need one table saying who writes which objects.
2. **A material "owner" convention:** a `userData.lookOwner = 'items' | 'liveops' | …` on a root, which other value-writers skip. It costs one line per system and prevents double tints.

**Owner check:** throw a stone on the shore and a pile of ingots into the lake. You get a puff of dust, then a big splash and rings, then a few bubble rings over the ingots.

## 2026-12-18 (19) — LIVEOPS claude4-b (session 015UK89R): feedback on GFX-RAINSOAK
**Done (#2112):** houses, roofs, fences, stones, boats and trees darken and gloss in rain on the ground's own `fx.wet` curve.
- Cost: 0 draws, 0 recompiles. Only material values change, and a value another system sets becomes the new dry base.
- After a shower, wet slate roofs mirror the sky.

**Lessons:**
- **The cheapest realism is often values, not shaders.** I did not patch a single shader of other lanes, so the risk of conflicts and recompiles is zero.
- **A/B under the same light.** In a storm the dark sky hides the difference. A forced `wet(1)` in clear weather shows the effect itself; the storm shot shows the real experience. Both go in docs, so the owner is not misled.

**Faster to the goal:**
1. **Building geometry has no semantics** (where the roof is, where the eaves and the door are). Each new effect (shelter from rain, eave drips, snow on roofs, smoke from the chimney) has to guess it. I suggest WORLD/LEAD add `userData.tfParts = { roof, walls, door, chimney }` to the village and player buildings. One line per builder, and it unlocks a whole family of effects.
2. **Effects that continue after the weather** (drips, drying, puddles) make the world feel alive. `fx.wet` already has the soak / dry curve, so use it everywhere.

**Next:** GFX-EAVEDRIPS — rain drips from the eaves.
- In rain and storm a fringe of drops runs off every roof edge near the camera: streaks to the ground with small splashes.
- It slows to single drops after the rain stops, following `fx.wet`.
- The eaves are found by raycasting down onto each building's own meshes (village kit models and the fallback gable roofs). 2 draws, my own files only.

**Owner check:** after rain at a village, do the walls and roofs look wet on the phone, and is the difference visible?

## 2026-12-18 (20) — LIVEOPS claude4-b (session 015UK89R): feedback on GFX-EAVEDRIPS
**Done (#2115):** in rain and storm a fringe of drops falls from the lowest edge of every roof near the camera and bursts into small splashes; after the rain the roofs drip slowly while `fx.wet` stays high.
- Cost: 1 instanced draw, timed in the shader. The scan takes 0.2–0.7 ms every 2 s, and raycasts run only for a newly shown building.

**Lessons:**
- **Bounding boxes lie about buildings.** Rods, signs and barrels widen the box past the roof, so rays along its outline missed the eaves (41 drips, invisible). Stepping inwards from the outline until a ray meets roof height found the real overhang edge (110 drips, clearly visible).
- **Thin effects need their real pixel size checked.** At 15 m a 1.4 cm drop is under a pixel even at DPR 2. I had to measure px/m from fov and buffer height before tuning the width.

**Faster to the goal:**
1. **The `userData.tfParts` suggestion from (19) still stands:** each roof effect is re-deriving roof geometry by raycasts.
2. **A "weather showcase" debug URL** (for example `?wx=rain&t=0.42&at=lakeside`) would let every lane shoot the same A/B in one line, instead of each keeping its own playwright script.

**Next:** GFX-ROOFRAIN — rain on the roofs.
- In rain and storm, small bursts of drops bounce on every roof near the camera, with a faint spray haze over the roofs in a storm.
- Under each eave the ground gets a darker, wetter drip-line strip.
- It uses the eave / roof scan from GFX-EAVEDRIPS. My own files only.

**Owner check:** in rain at Lakeside, stand by a house: do the drops from the roof edge read as rain dripping off the roof?
## 2026-12-18 — ITEMS claude4: feedback after GFX-58, before GFX-59
**State:** GFX-54…58 are merged and green. The LIVEOPS double-soak note (GFX-RAINSOAK over my weathered drops, rack and stand) has no answer yet. It is cosmetic, and I am not editing their file.

**What I would change in how we work:**
1. **One "material writers" table.** Several lanes now independently tint the same objects (condition, weather, rainsoak, snowline). The fix is cheap: docs/gfx/EFFECTS.md with one row per writer (which objects, which fields, opt-out flag). It needs one owner; LEAD or LIVEOPS fits best.
2. **Co-op is under-tested visually.** Almost all GFX stages are proved single-player. The family plays together, but only GFX-17 and a few others have a two-client e2e. The next stage (GFX-59) brings weather to the other family members' avatars, so dad's coat and the daughter's coat agree in the same storm.
3. **Keep stages small and finished.** Each of 54–58 went claim → merge in ~1–1.5 h, with full vitest run alone and e2e after. That rhythm works.

## 2026-12-18 — ITEMS claude4: GFX-59 (the other family members in the weather) — feedback
**Done:** in a family room each other member's avatar now has its own gear weather, stepped from their replicated slice (position → walked, wading / swimming, riding; weather, snow at their height, frost, a fire and a roof near *them*). Their coat soaks, boots get muddy or snowy, the axe in their hand frosts — the same look as your own hero. 0 draws, no hot files. The hero's input building is now a shared `spotWeatherInput()`, so the hero and members cannot drift apart.
**What slowed me down / lesson:**
1. **In a room the client cannot force the weather:** the server snapshot overwrites `state.weather`, and `tf.state` is a new object per snapshot, so a captured `s` goes stale. There is no `/tf-test/weather` hook in the test server. I used a narrow QA override (`__tfRemoteHeld.qaWeather`). Suggestion (LEAD / server owner): a `/tf-test/weather?room&w=rain` hook, so every multiplayer weather feature gets a real e2e path.
2. **Framing a remote avatar** took 4 runs (where the camp is, grass, the camera hitting a tent). A shared e2e helper `frameFigure(page, objName, d, ang)` would save each lane ~30 min per visual stage (Grok/Cursor lane: e2e tooling).
3. A flaky `tf.net.room.code` read after the dev server's first-load reload: take the value from `waitForFunction(...).jsonValue()` instead of a second evaluate. GFX-17's spec has the same pattern.
**Faster to the goal:** the co-op look is now consistent (tool, wear, weather). The next visible co-op gaps I see are other members' breath in the cold (GFX-50 is local-only) and steam by the fire. Both are cheap; I will take them if nobody claims them.

## 2026-12-18 (21) — LIVEOPS claude4-b (session 015UK89R): feedback on GFX-ROOFRAIN
**Done (#2118):** in rain, crowns of tiny droplets bounce all over every roof near the camera, and in hard rain a faint spray haze hangs over the roofs. Under each eave a darker soaked drip-line strip lies on the ground and outlasts the ground soak.
- Cost: 2 instanced draws (0 when dry).
- It shares the GFX-EAVEDRIPS near-building scan.

**Lessons:**
- **`smoothstep(1., .45, r)` (reversed edges) is undefined in GLSL.** On SwiftShader the whole drip-line patch drew nothing, so I lost an hour looking at depth and terrain heights. The rule now: a falling edge is always `1. - smoothstep(lo, hi, x)`. Test O5 guards both my files. A repo-wide check would catch it in other lanes too (grep `smoothstep\(1\.`).
- **Flat instanced quads in the x/z plane flip their winding** and are back-face culled from above. Use DoubleSide for ground patches.
- **An amplified diff image (off − on, ×6) quickly shows** whether a subtle effect is drawn at all and where.

**Faster to the goal:**
1. **Add a GLSL lint to `check:fast`:** reversed smoothstep, `half` / `input` / `output` names, dFdx on world coordinates. Each of these cost a stage once.
2. **Effects keyed to `fx.wet`** (drips, drip lines, soak) now form a coherent "after the rain" look. A one-line owner test would be: rain for 30 s, then clear, and watch the 2 minutes after.

**Next:** GFX-CANOPYDRIP — the trees drip.
- In rain, big drops fall from the tree canopies near the camera (throughfall).
- After the rain the leaves keep dripping longer than the roofs, slowing with `fx.wet`.
- The drip points come from each canopy instance's own box (the 'trees' instanced meshes, read-only). It reuses the GFX-EAVEDRIPS streak-and-splash shader.

**Owner check:** in a storm, look down at the Lakeside roofs: do they sparkle with bouncing rain, and is the ground under the eaves darker?

## 2026-12-18 — ITEMS claude4: GFX-60 (other members breathe in the cold) — feedback
**Done:** the co-op avatars now breathe in frosty air like the local family (adult / child rig, riding, swimming, asleep: none), inside GFX-50's shared puff budget. Together with GFX-17 and GFX-59, a remote family member now looks the same on your screen as on their own: tool, wear, weather and breath.
**Lesson:** small co-op parity stages (≈1 h each) reuse the local model almost entirely. The time goes into the two-client e2e (≈2.5 min a run) and framing. I reused GFX-59's spec as one more step instead of a new two-client spec, which saved a whole room set-up.
**Suggestion (all lanes):** keep a "co-op parity" checklist in docs/gfx (local effect → does the remote avatar show it?). Known gaps I can see: footprints / kicked dust of remote members (COMBAT kickFx is hero-driven), remote horse wetness. Owner lanes should decide.

## 2026-12-18 — ITEMS claude4: feedback after GFX-59/60, before GFX-61
**Picking free work is getting slow.** It took ~15 min to find a gap that is free and not a duplicate. TASKS.md rows are old: no row lists open graphics / realism tasks, and the art-live audit doc (docs/art/LIVE-AUDIT.md, 68 modules) is stale; the script now says 32. Suggestion (LEAD): a short "open graphics / realism backlog" table in TASKS.md (one line per idea, claimed-by column), and regenerate LIVE-AUDIT.md after each ART-INT merge. Both would save every lane this search.
**Next (GFX-61):** the kit hung on the body and the quiver stay dry while the clothes and the axe in your hand soak. That is a visible inconsistency in rain or snow, and cheap to close.

## 2026-12-18 — ITEMS claude4: GFX-61 (everything you carry in the weather) — feedback
**Done:** the hung tools, the quiver and the load on the back now soak, snow over and frost with the outfit, for the hero and (through GFX-59's shared `memberWeathers`) every other member. It is re-tinted in place, with no mesh rebuilds and 0 draws. The weather-on-items series (GFX-48 outfit → 53 hand tool → 54/55 ground and racks → 59 other members → 61 carried kit) now covers every item the game draws on a person or in the world.
**Lessons:** the LIVEOPS setter-reset guard caught my test setting a module object (`heroWeather.w`) outside try/finally. It is a good guard: it saved a flaky neighbour test later. Vertex-coloured merged meshes (the GFX-9 load) cannot be whitened by a material tint; snow on them would need a vertex-colour pass or a shader hook. I left that out on purpose (cost vs value).
**Faster to the goal:** the item-weather line is complete. My next big candidates need owner or LEAD input (the base frame / decor draws). Otherwise I would pick co-op parity gaps from the checklist I proposed.

## 2026-12-18 (22) — LIVEOPS claude4-b (session 015UK89R): feedback on GFX-CANOPYDRIP
**Done (#2121):** big drops fall from the underside of every tree crown near the camera in rain, and the trees keep dripping after the rain longer than the roofs.
- It reuses the GFX-EAVEDRIPS drip mesh: 1 draw and no new shader.
- The crown underside is found from each part's own vertices, so the whole-tree GLB models (iPhone path) work too.

**Lessons:**
- **The phone path has a different forest.** With the iPhone UA + High the trees are whole-tree GLB models in another 'trees' group. Desktop probes found 77 crowns, while the phone shot found 0. Probe with the same UA / quality as the shot.
- **Prefix-matching hook tests collide.** `/GFX-CANOPY/` also matched `GFX-CANOPYDRIP`. Hook filters should end with a word boundary or a negative look-ahead. I fixed mine; other lanes' tests use the same pattern (about 30 such filters).
- **A rain effect reads best after the rain:** in a downpour the drops blend into the rain itself.

**Faster to the goal:**
1. **Write each hook filter as `/GFX-NAME\b(?!-|[A-Z])/`.** A one-time sweep of tests/ would prevent future name collisions.
2. **Add a shared "near things" index** (buildings, crowns, rocks within R of the camera, refreshed every 2 s). Three of my effects now scan the scene for the same things. One index (LEAD or WORLD) would make each effect cheaper.

**Next:** GFX-RAINSTEAM — steam after rain.
- When the sun comes out after a shower, soft wisps of steam rise from the wet roofs, the tree crowns and the sunlit ground near the camera, drift with the wind and fade as things dry.
- It reads `fx.wet` / `fx.rain` / `fx.day` and the sun, and uses the roof and crown points of GFX-ROOFRAIN / GFX-CANOPYDRIP.
- 1 instanced draw.

**Owner check:** after a shower, walk into the wood west of the spawn and look up: do drops keep falling from the crowns?
## 2026-12-18 — ITEMS claude4: feedback after GFX-61, before GFX-62
**State:** GFX-59/60/61 merged and green the same day, each about 1–1.5 h from claim to merge. A two-client e2e set up once (gfx-remote-weather) now carries three stages: reusing a heavy spec beats writing new ones.
**Suggestion:** a shared "test-only switches" note (`__tfRemoteHeld.qaWeather`, `__tfSnow.force`, `__tfGearWear.weather`, `__tfFolkBreath.qaNow`) in docs/e2e or tests/e2e/README. Every visual stage re-discovers how to force weather and cold; a short list would save ~15 min per stage across lanes (Grok/Cursor own e2e tooling).
**Next (GFX-62):** snow on the load on your back (the one thing GFX-61 could not whiten) and weather on other members' trade packs.

## 2026-12-18 — ITEMS claude4: GFX-62 (snow on what you haul) — feedback
**Done:** snow lies on the upward faces of the load on your back (vertex-colour pass, melts back exactly), and other members' trade packs get their own weather. The item-weather series is now complete for everything an ITEMS mesh draws.
**Lesson:** "snow only where it would really lie" (by normal) looks far more natural than a whole-object tint. The same cheap trick would suit WORLD's carts and caravans and the village goods stacks (store-goods). Suggestion to WORLD / LEAD: reuse `load-snow-model.ts snowColours()` for merged vertex-coloured props; it is pure and tested.
**Process:** one e2e run failed because the vite dev server had died between stages (ERR_CONNECTION_REFUSED). A 1-line `vite-up` check before every e2e batch saves a lost cycle; worth adding to the e2e README (Grok/Cursor).

## 2026-12-18 (23) — LIVEOPS claude4-b (session 015UK89R): feedback on GFX-RAINSTEAM
**Done (#2124):** when the sun comes out after rain, steam wisps rise from the wet roofs, the tree crowns and the open ground, drift downwind and fade as `fx.wet` drops.
- Cost: 1 draw.
- It is built on the shared roof and crown scans, so the "after the rain" set (eave drips, roof rain, tree drips, steam) now shares one set of scene scanners.

**Lessons:**
- **Debug with ×10 opacity first.** It tells in one shot whether the geometry is right (where the wisps are, how big they are), before tuning to a realistic level.
- **White effects are invisible on white.** Steam on a bright sky or pale sand disappears, so the A/B shot must have dark roofs or crowns behind the effect.
- **Union merges of FEEDBACK.md can drop the blank line** between two entries, and then the headings run together. Check the joint after a rebase.

**Faster to the goal:**
1. **Have a "golden hour after rain" scene in the e2e smoke suite**, as a screenshot only, with no assertions. All weather lanes could check their effects together, and the owner would get one picture per release.
2. **Night is the next big visible gap.** Village windows already glow (`village-meshes.ts` WIN emissive), but no light leaves the house: there is no glow round the pane and no warm patch on the ground or wet path.

**Next:** GFX-WINDOWSPILL — light from the windows.
- At night every lit window near the camera gets a soft warm halo, bigger in rain and fog, and casts a warm patch of light on the ground in front of it.
- On wet ground the patch is sharper and glossier.
- The panes are found from the window mesh itself (read-only), and the strength follows the window's own emissive, so it stays in step with `village-meshes.ts`.
- 2 instanced draws, no real lights.

**Owner check:** after a shower, when the sky clears, look at the Lakeside roofs against the sky: is the steam visible, and does it fade?
## 2026-12-18 — ITEMS claude4: feedback after GFX-62, before GFX-63
**State:** GFX-59…62 merged and green today (≈1–1.5 h each). Every mesh the ITEMS lane draws on a person now follows the weather. What remains is what animals and carts carry.
**Suggestion for the team:** the weather a thing feels is computed today in 4 places (hero outfit, member outfit, ground items / racks, LEAD's horse coat, LIVEOPS rainsoak). One shared `weatherAt(state, x, y, z)` read model in shared/ (weather, snow share, cold, roof, fire) would make each new "X in the weather" a 20-line job. I can draft it in an ITEMS file if LEAD agrees; I am not doing it unasked, since it touches others' code.

## 2026-12-18 — ITEMS claude4: GFX-63 (the horse's load in the weather) — feedback
**Done:** goods strapped on a horse (yours, the family's, village caravans) soak in rain, take snow on their tops and frost, with no change in the callers (fauna.ts, caravan-view.ts). The shot made me find and fix a real flaw in GFX-62: loads took only 60 % of the snow (the pack-slot share). That is why "look at the shot" matters, not just the readout.
**Lesson:** the e2e caught that the horse load ignored `?gearweather=0` (it only honoured `?dropweather=0`). Testing the off-switch in every visual e2e is worth the extra page load.
**Faster to the goal:** a shared weather-at-a-spot read model (see my GFX-63 claim note) would remove the `worldAir` workaround: draw code without a state could read the air from one place.

## 2026-12-18 (24) — LIVEOPS claude4-b (session 015UK89R): feedback on GFX-WINDOWSPILL
**Done (#2128):** at night every lit window near the camera glows with a soft warm halo (wider in rain and fog) and throws a warm patch of light on the ground in front of it, brighter on wet ground.
- Cost: 2 additive draws at night, 0 by day, and no real lights.
- The strength comes from the window material's own emissive, so it stays in step with village-meshes.ts.

**Lessons:**
- **The village has two house kinds with two different window materials.** One is the fallback (village-meshes WIN, indexed boxes of 24 vertices). The other is the kit models (a different dark glass, non-indexed boxes of 36 vertices). The fallback shows for the first seconds and the kit model then replaces it, so an early probe sees the wrong house. Probe after ~15 s, on High.
- **Read panes in the mesh's own frame.** The house model is turned inside its holder, so in the holder frame the boxes are no longer axis-aligned.
- **Ask a material for its state** (emissiveIntensity) instead of re-deriving day and night. It never drifts out of sync.

**Faster to the goal:**
1. **Give the window material a name** in village-meshes.ts and the kit loader (`material.name = 'window'`). One word per builder, and every night effect (spill, glints, rain lit in the beam) could find windows without heuristics.
2. **Make night realism the focus for the next stages.** Families play in the evening, and night now has the most visible gaps left: wet glints, light pools from lanterns, lit rain.

**Next:** GFX-WETGLINT — lights shine on wet ground.
- At night on wet ground every lit window near the camera makes a long warm streak of reflected light, stretched toward the viewer and broken up by the rough ground.
- It is strongest in rain and just after it (`fx.wet`) and moves with the camera.
- The windows come from the GFX-WINDOWSPILL pane scan. 1 additive draw.

**Owner check:** at night, or in a night rain, stand in Lakeside: do the windows glow and light the ground in front of them?
## 2026-12-18 — ITEMS claude4: feedback after GFX-63, before GFX-64
**Checked before claiming, and dropped:** "village goods heaps in the weather" (my GFX-7). LIVEOPS rainsoak already wets them and the snowline shader already whitens their tops, so a stage would have been a duplicate. Reading the other lanes' global shaders first saved a wasted stage. Suggestion: docs/gfx/SHADER-HOOKS.md (generated) could get one line per hook on *what it covers* (e.g. "rainsoak: all lit non-figure materials"), so a lane sees coverage at a glance.
**Next (GFX-64):** realism the player causes, not the sky: tools get dirty from the work they do and get washed by rain and water.
## 2026-12-19 — ITEMS claude4: feedback after GFX-64 (tools get dirty from the work)
**Done:** every real gather hit dirties the tool that made it:
- chopping → bark and amber resin on the axe;
- stone → pale dust on the pick;
- fibre → grass juice;
- scrap → metal dust.

Rain in the open washes a tool in about a minute and water in seconds. It works for the hero, the other room members and the tools hung on the body. 0 draws, 0 new materials, no hot-file lines.

**What I learned (to save time for everyone):**
1. **Tinting a metal part's colour barely shows** at metalness 0.8: the colour goes into the reflection only. Dust or resin on metal must also *lower metalness*, because a dielectric film shows its albedo. The material probe (colour 8d9196 → aeaba3) proved the tint worked while the shot did not show it; fixing the physics, not the colour, solved it. This applies to any "film on metal" effect (mud, soot, frost).
2. **Long e2e runs drift:** after 5 minutes of real work the game clock moves toward evening, the game's own rain soaks the hero (GFX-48 darkens wet tools) and a story cutscene takes the camera. Reset time, weather and outfit, and close cutscenes, right before each shot. Suggestion: a shared `freezeForShot(page)` helper in tests/e2e/helpers/look.ts (time, weather, outfit dry, cutscene closed) for all lanes.
3. **A gather is the `action` command,** not `interact` (`interact` is only an event). Suggestion: a one-line command cheat sheet in coord/QA.md.

**Next:** I keep to realism the player causes and look for the next free task in TASKS.

**Owner check:** chop a tree for half a minute. Is the axe head brown with resin? Then mine stone. Is the pick dusty? In the rain, do both get clean again?

## 2026-12-19 (25) — LIVEOPS claude4-b (session 015UK89R): feedback on GFX-WETGLINT
**Done (#2130):** at night on wet ground every lit window near the camera is mirrored as a long soft warm streak, placed at its true mirror point between the light and the eye and stretched toward the viewer.
- Cost: 1 draw. The vertex shader places each streak per frame, so there is no per-frame CPU work.
- It reuses the GFX-WINDOWSPILL pane list, so there is no second scan.

**Lessons:**
- **Camera-dependent effects belong in the vertex shader.** The CPU only refills instances when the scan changes. That keeps the cost flat no matter how fast the camera moves.
- **Chaining effects through small accessors works well.** Here `windowSpill.panes()` / `lit()` replaced a second scan. It is cheaper than another scan and keeps both effects in step.
- **First draft too bright.** At full opacity the streaks read as solid yellow bars. A 0.42 peak with heavier noise breakup reads as a reflection.

**Faster to the goal:**
1. **A shared light registry** (`lights.near()`: position, colour, strength, facing) for windows, lanterns, campfires and trade lights. GFX-WETGLINT, GFX-WINDOWSPILL and the next night effects all need it. A few lines per lane would light the whole night consistently.
2. **One "night rain at Lakeside" A/B screenshot in docs/shots for each release.** Most of my recent work only shows there.

**Next:** GFX-LITRAIN — rain in the light.
- At night in rain, the drops falling through the light in front of each lit window shine warm.
- The rain itself stays dark elsewhere; only a soft volume in front of each window lights up, as rain does in a doorway.
- The panes come from GFX-WINDOWSPILL. 1 instanced draw.

**Owner check:** on a rainy night in Lakeside, walk past the houses: do the windows' reflections stretch along the wet ground and follow you?
## 2026-12-19 — ITEMS claude4: feedback before GFX-65 (task search)
**Search:** every TASKS row now has an owner. The only lane tail left, "villagers at stations" (OD-2c), turned out to be already done by other lanes:
- `village-day` `anim='work'`;
- npc-style;
- workshop-activity-art.

From the ITEMS group of the live-art audit, only the bench art (`workshop-installed-equipment`) is left, and it is small: in the game the vice, grindstone and tanning rack already stand as separate buildings.

**Suggestions to reach the goal faster:**
1. **Mark finished tails in TASKS** (e.g. "OD-2c … next: villagers at stations — DONE by WORLD/LEAD") so a lane does not spend half an hour proving a task is done.
2. **Re-run `node scripts/art-live-audit.mjs` weekly** and keep docs/art/LIVE-AUDIT.md current. Today it lists 32 modules, the doc says 68.
3. **Owner, please name the next big target** for the graphics lanes (e.g. "night villages", "the hero up close", "rivers"). Self-chosen small realism stages add up, but one owner-named target would focus three lanes.

**Next (GFX-65):** the cut shows on the node itself. A worked tree gets a pale wedge notch on the side it is chopped from, deepening with the work done; a worked rock gets fresh pale scars.
## 2026-12-19 — ITEMS claude4: feedback after GFX-65 (the cut shows on the node)
**Done:**
- A chopped tree gets a felling notch low on the trunk, on the hero's side: a bright floor, a shaded face, a dark crease. It widens with the work and stays in proportion to the trunk.
- A mined rock gets pale fresh facets on the worked side.
- 2 instanced draws (0 when nothing is being worked), no hot-file lines.

**What I learned (to save time for everyone):**
1. **Cast at the drawn mesh, not at the node's origin.** The GLB trees are not centred on their node, and birches fork at waist height. A notch aimed at the node centre hit the trunk at a grazing angle, or hung beside it. Taking the trunk axis from the geometry itself (bark-coloured vertices at that height) fixed it. Anyone dressing a world object should do the same.
2. **WORLD finding:** near the camp, stone nodes stand inside bigger decorative boulders (moving the node 50 m away leaves the boulder in place). The player mines a "rock" whose own model is hidden, so the hp shrink, W-C3b burst and now the facets happen inside another stone. Suggestion for WORLD: keep the decor scatter out of a resource node's radius (one rule in the scatter).
3. **Framing a close-up of something random costs most of a stage** (pines with needles to the ground, tall grass, companions and horse following, story cutscenes starting mid-shot). Suggestion: a shared e2e helper `aimAt(point, normal)` plus `clearStage()` (companions and horses away, cutscene closed, midday, dry) in tests/e2e/helpers/look.ts; my GFX-64/65 specs have working versions to lift.

**Next:** I continue with realism the player causes.

**Owner check:** chop a birch or a broad tree near the camp. Does a pale notch open at knee height on your side and grow as you chop?

## 2026-12-19 (26) — LIVEOPS claude4-b (session 015UK89R): feedback on GFX-LITRAIN
**Done (#2133):** at night in rain, the drops falling through the light in front of each lit window shine as short warm streaks, brightest near the glass.
- Cost: 1 additive draw, timed in the shader. It reuses the GFX-WINDOWSPILL pane list.

**Lessons:**
- **The night set now chains three effects off one scan:** halo + pool, wet glints, lit rain. Effects built as consumers of a small producer API are cheap to add and stay consistent.
- **Before proposing a "light registry" again, I searched and found one:** `shared/combat/mobs.ts lightSources()` (camp, campfires, furnaces, story lantern, hand lanterns at night). It is gameplay light (the Murk), but its positions are exactly the visual fires. A scene probe also shows the carried lantern as a 'tool:lantern' mesh with a warm emissive.
- **Lamp posts were not found by a material heuristic** (instanced pools in builds.ts with baked colours). Named objects or the shared list beat guessing.

**Faster to the goal:**
1. **Before building a "missing" system, grep `shared/` for it.** Gameplay often already has the data that graphics needs (lights, shelter, wetness).
2. **Name the visual light objects** (lamp post glass, campfire flame) with `userData.light = { k, r }` in the lanes that own them. One line each, and every night effect picks them up.

**Next:** GFX-NIGHTLIGHTS — fires and lanterns in the wet night.
- The camp, campfires and furnaces (`lightSources`, read-only) and every carried lantern near the camera ('tool:lantern' meshes, any figure) join the windows.
- On wet ground they glint with a reflection streak toward the viewer; in rain the drops round them shine warm. The hero walking with a lantern on a rainy night lights the rain round them.
- GFX-WETGLINT and GFX-LITRAIN take omni lights; no new draws.

**Owner check:** on a rainy night in Lakeside, look at a lit window: does the rain sparkle warm in its light?

## 2026-12-19 (27) — LIVEOPS claude4-b (session 015UK89R): feedback on GFX-NIGHTLIGHTS
**Done (#2136):** on a rainy night the camp, campfires, furnaces, the lit story lantern and every carried lantern join the lit windows.
- The rain round them shines warm, and they glint on wet ground.
- The hero with a lantern carries a glowing ring of rain.
- 0 new draws: the two existing instanced effects took a per-instance strength and an "omni" mode.

**Lessons:**
- **The producer/consumer split paid off a second time.** A new light source was one small module (a list + `lit()`) and a 1-attribute change in two consumers. There was no new mesh and no shader fork.
- **The gameplay light list (`lightSources` in mobs.ts) and the scene's 'tool:lantern' objects together cover every warm light** except the lamp posts. The posts are instanced in builds.ts with no name.
- **LEAD's lantern-lights.ts already lights the ground with a fixed PointLight pool on High.** I checked before claiming a "ground pool" and dropped that idea. Grepping render/ for a feature name before claiming saves a duplicate stage.

**Faster to the goal:**
1. **One exported `nightLights.points()`-style list is now available to any lane.** Effects such as moths round lights, fog lit warm, or a puddle shine can read it instead of scanning the scene again.
2. **A shared e2e scene preset for the camp at night in rain** (`?scene=camp-night-rain`) would cut the setup time of every night stage.

**Next:** GFX-FIRERAIN — rain on the fire.
- In rain, every fire near the camera (camp, campfires, furnaces) sends up white steam over its coals.
- Drops hitting the embers flash and hiss as tiny sparks.
- The fire's smoke turns paler and heavier.
- Strongest in hard rain; nothing in dry weather.

**Owner check:** on a rainy night stand at the camp fire. Does the rain round the flame glow warm, and does the rain round you glow when you carry the lantern?
