# Feedback (2026-12-13)

From the phone graphics stack (GX-LIGHT → LEAF → WATER → GROUND → DEW → FIRE → **CLIMATE**). For Viktor. RU/EN.

## What landed in this slice (GX-CLIMATE)

Day/night and weather now *read* on the iPhone path without a new mesh, light, or pass.

- **Sky:** the existing 8 cloud billboards drift with the wind instead of only the clock, and the sky dome itself gets a cheap moving cloud layer (same shader the lake reflects). `?climate=0` puts the old clock-orbit back.
- **Ground:** cloud shadows on live terrain follow the same wind vector (not a second shadow map).
- **Haze:** extra FogExp2 falloff from humidity (rain / leftover wet / fog). This is **not** GFX-2. GFX-2 (#1501) is the CSS `#tf-grade` mix-blend that stopped the blue-hour lavender wash. We did not touch that overlay.
- **Water:** rain slightly darkens the lake body (the drop rings were already there).
- Medium+ only. Low / battery saver / software GL unchanged (sky.update already gets `'low'` when atmosphere is off).

**How to see it:** High, dusk, look at the horizon — clouds slide with the wind, far grass is a bit milky. At night the distance goes softer, not a screen tint. Add `?climate=0`.

## Honest notes (realism vs the phone)

1. The sunset *picture* is still the painted panorama. ALU clouds on top of it are easy to miss; the thing you actually notice at dusk is the **billboards changing place**. A real volume cloud would cost draws we do not have (W10 High is already over 150).
2. Night haze is gentle on purpose. Pushing FogExp2 harder turns the forest into grey soup (that is why density was lowered in G167). Humidity is the right knob, not a bigger number.
3. Rain on *props* (tent canvas, rocks, NPCs) is still missing. Terrain damp + lake darken are cheap; characters would need another wrap on MeshStandard and a wet map.
4. GFX-2 CSS blend and this 3D haze can both be on. They solve different bugs. Do not merge them.
5. SwiftShader e2e is not iPhone FPS. Draw/tri counts below are SwiftShader, 956×440, `?gpu=1`.

## Measured (this PR, dusk / night, on vs off)

| Shot | Draws on/off | Tris on/off | Pixel note |
|---|---|---|---|
| Dusk | 149 / 149 | 890647 / 890647 | sky mean shift 3.38; ground 0.76; sky-band luma share 1.00 / 1.00 |
| Night | 146 / 145 | 892001 / 891099 | sky 0.78 + far 9.1 (haze); share 0.998 / 0.998 |

No extra draw calls, no extra triangles. Night ±1 call is the existing governor, not a new mesh.

## Proposals (next large realism, still ALU-first)

1. **Wet materials on the camp** — tent, stones, hero clothes pick up `fx.wet` roughness/darken (same pattern as GX-FIRE, no new light). Biggest remaining “it just rained” tell.
2. **Match dome clouds to the panorama** — fade the 8 billboards when the pano already shows clouds, or tint ALU clouds with `sunColor` harder at golden hour so they are not a grey stain on the painting.
3. **Far habitat impostors** only if W10 High is back under 150. Today they would be extra draws on a red budget.
4. **6-tri flowers** belong in WORLD `terrain.ts` (LIVEOPS already budgeted undergrowth). Do not steal that file.
5. **Keep film-grade and shadow-keep** with their owners. Climate must not retune `#tf-grade` or the caster list.

## Stack for the owner

Merge to `main` in order so CI (Tests) actually runs: #1492 LIGHT → #1493 LEAF → #1498 WATER → #1500 GROUND → #1503 DEW → #1507 FIRE → this climate PR. Branches do not run Tests.

---

# Feedback (GX-WET, 2026-12-13)

Same humidity / wind state as GX-CLIMATE. Tent canvas, camp clothes (bedroll / pack), painted wood, and WORLD horse-coat hexes (not anatomical vertex-colour horses — LEAD already soaks those in `horse-anatomy-live`). Rain streaks in the play camera, splash rings, puddles on the path.

## What landed

- **Materials:** `tfSurfWet` + `tfWetKind` on classified MeshStandard only. Grass / `tfwind-*` / `gx-ground` skipped. Hero/NPC files untouched.
- **Dry clock:** G167 `wetApproach` (soak 0.2, dry 0.008). No second timer.
- **Rain:** existing WeatherFx streaks no longer fade out inside 4 m when the feature is on (`uNear`).
- **Splashes + puddles:** two instanced ring meshes on the existing `weather.group` (already in the scene). Extra 1–2 draws when on, zero when off / Low / `?wet=0`.
- **0 new `main.ts` lines.** Hook from `bindPhoneClimate` + `WeatherFx.update`.

**How to see it:** High, rain, stand at camp looking at the tent. Canvas goes dark and a bit glossy; streaks and small puddles sit in front of the camera. Add `?wet=0`.

## Honest notes

1. Anatomical horses already darken in LEAD's `wetCoat` (its own dt/25 clock). GX-WET does not double that ALU; WORLD painted coats (palette hex, no vertex colours) and tack still soak with `fx.wet`.
2. "Clothes" here is camp canvas / bedroll / pack, not ART-11 hero cloth. Touching hero files would collide.
3. Puddles are instanced discs around the player, not a WORLD terrain splat. They sit a few cm above the ground so they do not fight the terrain shader.
4. Extra draws are real: splash + puddle when wet. Climate was 0 extra; this one is not.
5. SwiftShader e2e is not iPhone FPS.

## Measured (this PR, rain at camp, on vs off)

| Shot | Draws on/off | Tris on/off | Pixel note |
|---|---|---|---|
| Rain tent | 143 / 136 | 887310 / 886666 | tent-band shift 5.71; luma share 0.744 / 0.768; 36 wet compiles |

Extra ~7 draw calls when on (splash + puddle + governor jitter). Tris +0.07%. Not zero-cost like climate.

## Proposals (next)

1. **Match dome clouds to the panorama** — still the leftover from climate.
2. **6-tri flowers** belong in WORLD `terrain.ts`. Do not steal that file.
3. **Far habitat impostors** only if W10 High is back under 150.
4. Keep film-grade and shadow-keep with their owners.
5. If LEAD wants one wet clock on anatomical horses, they can read `fx.wet` instead of dt/25 — out of this lane.

## Stack for the owner

Merge to `main` in order: #1492 → #1493 → #1498 → #1500 → #1503 → #1507 → #1514 climate → this wet PR.

---

# Feedback (GX-SKYFIT, 2026-12-13)

The leftover from climate: ALU dome clouds were a grey stain on the painted sunset. They now take the sun colour, light from `sunDir`, and step back when the pano already shows clouds. Cheap crepuscular shafts at dawn/dusk live in the same `SKY_GLSL` (the lake reflects them). 0 extra meshes.

## What landed

- **Colour:** ALU layer and the 8 billboards mix toward `sunColor` at golden hour instead of grey/white.
- **Density:** when dawn/sunset/storm pano weights are up, ALU cover drops (~72% of the painted cloud weight) so the picture stays the picture.
- **Light direction:** lit cloud edges follow `sunDir` (same vector the sky disc uses).
- **Shafts:** ALU spokes through the cloud field at sunrise/sunset only, not noon, night, or rain. The two unused midday cones in `sky.ts` stay as they were (almost invisible, midday only) — we did not add draws.
- **0 new `main.ts` lines.** `?skyfit=0`.

**How to see it:** High, dusk, look at the horizon. The floating clouds go orange with the painting; a little light fans from the sun. Add `?skyfit=0` — they go pale again.

## Honest notes

1. Shafts are a few ALU spokes, not a ray-march. On SwiftShader they read as extra sun glow more than beams. On the phone, dusk with the sun in frame is the tell.
2. The painted pano still *is* the sky. We stopped fighting it; we did not replace it.
3. Billboard fade when the pano is strong can make the horizon look emptier — that is the point (the painting already has clouds).
4. 0 extra draws, 0 extra tris. Climate was the same shape.
5. Flowers / terrain / trees / characters were not touched.

## Measured (this PR, dusk, on vs off)

| Shot | Draws on/off | Tris on/off | Pixel note |
|---|---|---|---|
| Dusk horizon | 150 / 150 | 898653 / 898653 | sky-band shift 5.6; luma share 1.00 / 1.00; shaft 0.83 |

## Proposals (next)

1. **6-tri flowers** belong in WORLD `terrain.ts`. Do not steal that file.
2. **Far habitat impostors** only if W10 High is back under 150.
3. Keep film-grade and shadow-keep with their owners.
4. If shafts need to read as beams on the phone, the existing 2 cone meshes in `sky.ts` could turn on at dusk instead of midday — that is +2 draws, so only after W10 is green.
5. Dawn-only shot for the owner if dusk is not enough.

## Stack for the owner

Merge to `main` in order: #1492 → #1493 → #1498 → #1500 → #1503 → #1507 → #1514 climate → #1519 wet → this skyfit PR.

---

# GFX phone water (GX-FLOW) — 2026-12-13

Stacked on #1525. Phone path `?gpu=1` Medium+. Off: Low / software / `?flow=0`. 0 new `main.ts` lines (hooks from existing GROK:water `syncPhoneWater`). Did not edit WORLD `terrain.ts`, `rivers-mesh.ts`, trees, characters, or sky files.

## What landed

- Lake: stronger pano mix + a wet rim that tints to GFX-GROUND #1524 mud `vec3(0.30, 0.22, 0.14)` then foam.
- Rivers (`world2-rivers`): Beer-Lambert from `|vEdge| * vHalf`, flowing noise normals along `vUv.y`, screen-space-free pano sample + sun glint (same pano uniforms as the lake), same mud foam at the banks.
- Rapids: one `InstancedMesh` of up to 8 cards on the steepest ribbon segments (slope ≥ 0.085). Hidden when off.

## Costs (956×440, `?gpu=1&world=2`, High, midday)

| Shot | Draws on/off | Tris on/off | Pixel note |
|---|---|---|---|
| Lake | 66 / 59 | 286144 / 277484 | water-band shift 2.16 |
| River | (same session) | | water-band shift 11.59 |

Rapids are **one extra draw** when on (~16 tris). The other ~6 draw / ~3 % tri delta is world-v2 census noise (trees/fauna/LOD), not extra water passes. Lake+river patches are ALU on existing ShaderMaterials (0 extra draws).

## Still weak

1. Fake pano reflect, not SSR / planar reflection — no trees or banks in the water, only sky+sun.
2. Rapids are flat foam cards, not falling water geometry. They often sit off-camera from the e2e river look.
3. #1524 wet sandy banks live on another PR; we only match the mud colour from the water side. Until that merges, the dry beach still meets a dark wet rim.
4. Lake foam is a thin band; close shore still reads more “pool” than “pebble beach.”
5. No underwater view / refraction. Depth is a colour tint, not a volume.

## How to see it

High, `?gpu=1`, world v2. Stand in the lake — deep water goes darker teal and picks up sky. Walk a river — the middle is deeper, the banks go muddy then white, the surface crawls downstream. Add `?flow=0` to compare.

## Proposals (next)

1. Wait for #1524 banks, then retune the wet rim so foam sits in the pebble strip.
2. A true vertical waterfall mesh only where WORLD authors a drop (needs a WORLD hook).
3. 6-tri flowers still belong in WORLD `terrain.ts`.
4. Far habitat impostors only after W10 High is under 150.

---

# GFX phone water, second pass (GX-FLOW2) — 2026-12-13

Stacked on #1531. Same switch: `?flow=0` / Low / software. The two extra renders run only on High and Ultra. Medium keeps the sky-pano fallback. One existing GROK:water line now passes the renderer, scene and camera. WORLD `terrain.ts`, `rivers-mesh.ts`, sky, tree and character files were not edited.

## What changed

1. **Reflections.** Half-resolution planar mirror of the live scene, using the virtual-camera math from three's `Reflector` (MIT, already in the tree, no new dependency). Water, the river ribbon and the rapid meshes are hidden during that pass so it cannot recurse. The sample is mixed over the old panorama; if the mirror misses, the panorama stays. Hills show in the lake. Individual trees are soft at this size.
2. **Rapids.** The flat cards are a tumbling sheet (vertex fall + flipbook-style noise), five spray quads per drop, and a pulsing splash ring at the base. Six steepest segments. Hidden when off.
3. **Shallows.** A second camera, water hidden, is sampled with a normal offset so the near shore shows the lakebed bent by the waves, with a moving caustic multiply. The same caustic is added on the terrain under the water line via the live ground material hook.
4. **Beach.** The dark mud stripe is gone. The lip is wet sand `0.62, 0.54, 0.40`, and the existing shore darken (`col *= 1.0 - 0.55 * tfWetK`) is eased on the sand so dry beach does not meet a black edge. #1524's pebble bank is still the other PR; this only matches it from the water and the live material hook.

## Costs (956×440, `?gpu=1&world=2`, High)

| | On | Off |
|---|---|---|
| Main draws | 66 | 60 |
| Main tris | 286924 | 277508 |
| Aux passes | 2 | 0 |
| Aux draws | 72 | 0 |
| Aux tris | 468104 | 0 |

The main-frame gap is the sheet, the spray and the splash (about three draws) plus world-v2 census noise. The mirror and the bed pass are extra `renderer.render` calls at half resolution. They do not go through EffectComposer. `?flow=0` skips them.

Pixel shift, on versus off: lake 13.89, river 10.1, rapid 26.82.

## Still weak

1. The mirror is half resolution and fresnel-weighted. Near water still mostly mirrors the sky, which is correct for a low camera. Trees do not read as sharp reflections.
2. Rapids are animated meshes, not a fluid or a painted flipbook. A still frame can still look like white cards if you are far away. The close rapid shot moves a lot (shift 26.8).
3. Refraction is one extra camera of the scene without water, not a screen grab of the frame you just drew. Caustics are a sine pattern, not a photon map.
4. The beach splat itself is unchanged until #1524 merges. We only lighten the water lip and ease the old shore darken.

## How to see it

High, `?gpu=1`, world v2. Look across the lake: the far hills sit in the water. Walk a steep river: white water tumbles and a ring splashes at the foot. The sand at the edge is damp, not black. Add `?flow=0` to compare.

Shots: `docs/shots/phone-flow2-lake-{on,off}-956x440.png`, `phone-flow2-river-*`, `phone-flow2-rapid-*`.

---

# GFX phone water, cheap aux (GX-FLOW3) — 2026-12-13

Stacked on #1537. Same `?flow=0`. Goal: keep the look, cut the aux cost by ≥3× for iPhone.

## What changed

1. **Mirror.** One quarter-res pass of a reflection layer only: terrain + `tree-impostors` (no grass, fauna, characters, buildings). Updates every 2nd frame, or when the camera moves ≥0.55 m. Oblique clip + 180 m far keep the frustum on water-facing land.
2. **Refraction.** The second scene pass is gone. The previous main frame is blitted into the bed map (0 draws / 0 tris) and sampled in screen space with a normal offset.
3. **Caustics.** Sine pattern replaced by a tiling animated sample of `assets/fx/tf_caustic_256.png` (project CC0 bake).
4. **Rapids.** The sheet samples a 4×4 painted foam flipbook `assets/fx/tf_foam_4x4.png` (project CC0 bake), scrolling downstream.

## Costs (956×440, `?gpu=1&world=2`, High)

| | FLOW2 (before) | FLOW3 (after) |
|---|---|---|
| Aux passes | 2 | 1 (+ blit) |
| Aux draws | 72 | 2 |
| Aux tris | 468104 | 118988 |
| Est. phone ms | ~2.8 | ~0.71 |

Main frame on/off: draws 63/57, tris 286452/277036. Pixel shift: lake 13.59, river 25.31, rapid 28.59.

≈3.9× fewer aux tris; with every-other-frame skip ≈ **0.36 ms/frame** average.

## Still weak

1. Impostors are re-tagged each mirror frame (2 draws when the forest is up); hills still dominate the reflection.
2. Bed blit is the previous frame (1-frame lag) and is not a true depth-refracted grab of the current colour buffer.
3. Foam flipbook is a small procedural atlas — not hand-painted art.
4. #1524 pebble banks still another PR.

## How to see it

High, `?gpu=1`, world v2. Lake hills still sit in the water; a steep river shows atlas foam. Add `?flow=0` to compare.

Shots: `docs/shots/phone-flow3-lake-{on,off}-956x440.png`, `phone-flow3-river-*`, `phone-flow3-rapid-*`.

---

# GFX wet land / weather water (GX-WET2) — 2026-12-13

Stacked on #1541 (FLOW3). Same `?wet=0` as tent soak. No new render passes. WORLD `terrain.ts` / `rivers-mesh` untouched. 0 new `main.ts` lines (hooks from weather + flow + ground).

## What changed

1. **Wet ground.** Terrain inject: rock and dirt darken + gloss at the waterline and after rain (`tfLandRain` / `tfLandEdge`). Roughness drops. No extra pass.
2. **Puddles.** Existing WeatherFx path puddles now sample the FLOW3 mirror (or a sky tint) with fresnel + drip rings in the fragment. Splash rings unchanged.
3. **Rapids.** FLOW3 foam flipbook sheet stays; GX-WET2 adds soft mist billows at the drop (+1 draw / 48 tris) and a soft `splash` sting when the camera is within 28 m.
4. **Lake surf.** Wind-driven breaker foam on the shore lip (`tfLandSurf` from `windU`).

## Costs (956×440, `?gpu=1&world=2`, High, rain + wind)

| | On | Off |
|---|---|---|
| Main draws | 70 | 67 |
| Main tris | 290874 | 282150 |
| Extra (mist) | 1 draw / 48 tris | 0 |

Pixel shift on/off: lake shore 2.11, camp puddles 3.54, rapid mist 12.47.

## Still weak

1. Terrain wetness is ALU on the live material — not a painted wetness mask texture.
2. Puddle reflection is the quarter-res FLOW3 mirror or a sky tint, not a dedicated planar puddle RT.
3. Mist is soft billboards, not volumetric spray.
4. Waterfall audio is a throttled splash sting, not a looping bed.

## How to see it

High, `?gpu=1`, world v2, rain. Stand on the lake bank — rock/dirt go dark and glossy, wind lifts white lip foam. At camp, puddles mirror the sky. Walk a steep river — mist at the foot, a soft splash when close. Add `?wet=0` to compare.

Shots: `docs/shots/phone-landwet-lake-{on,off}-956x440.png`, `phone-landwet-puddle-*`, `phone-landwet-rapid-*`.

## Suggestions

1. Scissor / AABB the FLOW3 mirror to visible water only (FLOW3 leftover).
2. WORLD-authored waterfall drop points for mist placement.
3. Hand-painted foam atlas when art lands.
4. Looping water amb bed near rapids once an audio asset exists.
5. #1524 pebble banks still another PR.

---

# GFX phone atmosphere (GX-ATMO) — 2026-12-13

Stacked on #1544 (WET2). Toggle `?atmo=0`. No new render passes. Does not touch vegetation / forest. 0 new `main.ts` lines (climate bind + WeatherFx).

## What changed

1. **Rain.** Wind-scaled streak lean and density from the weather blend; CSS lens drops on the canvas (0 draws); soft ground splash sheet under the camera (+1 draw / 2 tris). Reuses WeatherFx streaks / splash / puddles — does not fork WET2.
2. **Morning mist.** `tfAtmoMist` on the existing R5 height-fog chunk (valley denser near the ground, light breathe) plus a climate haze nudge over lakes/lowlands. Peaks at dawn, fades by noon; fog weather keeps a little.
3. **Storm.** Flash lifts cloud/haze (underlit clouds). Thunder delay-by-distance stays on the existing `ambience.thunder(dist)` path from the lightning fx event.
4. **Transitions.** Soft blend clear → cloudy → rain → after-rain drives rain target, cloud boost, and WET2 soak (same `fx.wet` clock). Slower rain lerp when ATMO is on.

## Costs (956×440, `?gpu=1&world=2`, High)

| Shot | On draws/tris | Off draws/tris | Shift |
|---|---|---|---|
| Rain (camp, wind) | 167 / 875092 | 162 / 874382 | 1.88 |
| Dawn mist (lake) | 63 / 280538 | 66 / 289166 | 1.94 |
| Storm | 63 / 282360 | 64 / 282148 | 6.29 |

Extra when splash sheet is up: **+1 draw / 2 tris**. Lens drops are CSS (0 draws).

## Still weak

1. Lens drops are a fixed CSS droplet field, not refraction on the post buffer.
2. Ground splash is one soft sheet, not a particle spray map.
3. Mist is height-fog ALU + haze — not a separate volume over the lake mesh.
4. Weather blend is client-side; the sim still flips the weather string in steps.

## How to see it

High, `?gpu=1`. Rain + wind at camp: streaks lean, drops on the glass, soft wet on the ground. Dawn at the lake: valley mist. Storm: brighter cloud flash, thunder follows by distance. Add `?atmo=0`.

Shots: `docs/shots/phone-atmo-rain-{on,off}-956x440.png`, `phone-atmo-mist-*`, `phone-atmo-storm-*`.

## Suggestions

1. WORLD waterfall drop hooks (WET2 leftover).
2. Scissor FLOW3 mirror to water AABB.
3. Looping water amb bed near rapids when an asset exists.
4. Hand-painted foam / droplet atlases when art lands.
5. Keep forest atmosphere on the ART lane — do not merge into ATMO.

---

# GFX phone night (GX-NIGHT) — 2026-12-13

Stacked on #1546 (ATMO). Toggle `?night=0`. No vegetation / forest-air edits. SKYFIT ALU untouched (night block appended after shafts). 0 new `main.ts` lines.

## What changed

1. **Night sky.** Twinkling starfield + milky-way band in shared `tfSkyColor` (lake + FLOW3 pano path inherit for free). Moon phase terminator on the celestial disc; glitter path for water.
2. **Night light.** Cool moonlight boost on hemi/ambient + GX-LIGHT wrap/rim (trail readability). GX-FIRE gets a soft flicker multiplier. Not a black void.
3. **Fireflies.** One `THREE.Points` draw (64 soft dots) on warm clear evenings near the camera / water. Separate from ForestAir.
4. **Twilight + sound.** Dusk/dawn curves; sparse `animal-cricket` / `animal-owl` (new bank synths) with frog/wolf fallbacks. ATMO mist/blend still owns weather rain.

## Costs (956×440, `?gpu=1&world=2`, High)

| Shot | On draws/tris | Off draws/tris | Shift |
|---|---|---|---|
| Night sky (camp) | 92 / 609093 | 90 / 609045 | 78.98 |
| Lake moon path | 63 / 279422 | 64 / 288046 | 1.70 |
| Fireflies | 63 / 279422 | 62 / 279422 | 3.47 |

Fireflies = **+1 draw / 64 points**. Stars/moon/path are ALU (0 draws).

## Still weak

1. Stars are hashed dots, not a catalog / texture atlas.
2. Moon phase is a soft terminator, not a lit sphere mesh.
3. Lake moon path rides `tfSkyColor` glitter + FLOW3 mirror — not a dedicated specular ribbon.
4. Fireflies follow the camera ring, not authored meadow sockets.

## How to see it

High, `?gpu=1`, clear night. Look up — stars twinkle, milky band, moon. Look across the lake — cool path on the water. Warm evening near shore — fireflies. Add `?night=0`.

Shots: `docs/shots/phone-night-sky-{on,off}-956x440.png`, `phone-night-lake-*`, `phone-night-flies-*`.

## Suggestions

1. Hand-painted milky-way / star atlas when art lands.
2. WORLD meadow firefly sockets.
3. Keep forest air on the ART lane.
4. Scissor FLOW3 mirror to water AABB (FLOW3 leftover).

# GFX phone living world (GX-LIFE) — 2026-12-13

Stacked on #1547 (NIGHT). Toggle `?life=0`. No NPC humans / forest / WORLD terrain. 0 new `main.ts` lines (sky.ts hook after NIGHT).

## What changed

1. **Bird flocks.** One InstancedMesh boid flock (day birds / night bats). Flush from bushes when hero or horse comes within 11 m; chirp sting on flush. Hide in rain/storm.
2. **Lake life.** Episodic fish jump + RingGeometry splash (FLOW3-friendly, not a second water pass); splash bank sting. Day dragonflies/butterflies as Points near water and meadows (night fireflies stay on NIGHT).
3. **Distant fauna.** Low-poly deer/hares InstancedMesh; flee beyond 28 m approach. Day meadows; rare night silhouette; hide in rain.
4. **Tod / weather / sound.** Pure gates in `phone-life-model.ts`; existing animal-bird / splash banks (owl path via NIGHT bats). Soft / Low / `?life=0` off.

## Costs (956×440, `?gpu=1&world=2`, High)

| Shot | On draws/tris | Off draws/tris | Shift |
|---|---|---|---|
| Day meadow (flock+insects+fauna) | 123 / 769406 | 115 / 767988 | 1.13 |
| Lake fish jump | 63 / 273398 | 60 / 273744 | 2.18 |
| Night bats | 64 / 273914 | 62 / 273858 | 0.96 |

Steady life extras = **≤3 draws** (flock + insects + fauna); fish ring is episodic (+1 while the splash lives). Reported extraDraws=3 / extraTris≈104.

## Still weak

1. Birds are triangle silhouettes, not wing-flap skinned meshes.
2. Fish jump is a ring + audio, not a leaping mesh.
3. Fauna are low-poly impostors without authored meadow sockets.
4. Owl hoot rides the NIGHT bank; bats reuse the flock mesh with a dark tint.

## How to see it

High, `?gpu=1`, clear day near bushes — a flock lifts when you walk up; insects near the lake. Clear night — bats in the sky. Add `?life=0`.

Shots: `docs/shots/phone-life-day-{on,off}-956x440.png`, `phone-life-fish-*`, `phone-life-night-*`.

## Suggestions

1. Authored bush flush sockets from WORLD undergrowth points.
2. A 2-tri wing flap atlas when art lands (still 1 draw).
3. Keep NPC humans and forest air on their lanes — do not merge into LIFE.
4. Scissor FLOW3 mirror to water AABB (FLOW3 leftover).
5. Soft looping meadow amb bed when an asset exists.

# GFX phone budget (GX-BUDGET) — 2026-12-13

Stacked on #1548 (LIFE). Toggle `?budget=0`. Cap **146 draws**. Sheds FLOW…LIFE (then fauna/decor/Medium) by priority — **never kills sun shadows**. 0 new WORLD/NPC/forest files.

## What changed

1. **Measure.** Five cameras (camp / forest / lake / river-rain / night) with draws/tris/texMB before (`budget` forced off) vs after (ladder). Table in `docs/perf/PHONE_BUDGET.md` + `phone-budget-scenes.json`.
2. **Governor.** Soft 138 / hard 146 / FPS 42 (real devices only). Ladder: life → night-flies → atmo → landwet → flow-rapids → flow-mirror → wet → fauna-thin → decor-thin → quality-medium.
3. **Shadows.** `DrawGovernor.shadowsOff` is ignored while budget is active; sun map stays on.
4. **E2e.** `tests/e2e/phone-budget.spec.ts` fails if any after-scene > 146 or shadows off.

## Costs (956×440 High)

| Camera | Before | After | Level |
|---|---|---|---|
| Camp | 131 | 145 | 1 |
| Forest | 210 | 140 | 0* |
| Lake | 177 | 101 | 0* |
| River rain | 55 | 57 | 0 |
| Night | 199 | **143** | 9 |

## Still weak

1. Night still needs decor-thin (undergrowth/reeds) to clear 146 — hero/shadow casters remain the long pole (W10).
2. Forest/lake after can read under-cap at level 0 from cull timing; night is the honest ladder proof.
3. Material merge across GX meshes not done (each layer already ≤1–3 draws).
4. Tex MB on SwiftShader (~158) is not the iPhone Safari figure (~74).

## How to see it

High, `?gpu=1&world=2`. Overdraw scenes keep shadows; add `?budget=0` to compare the old shadow-kill. Checklist for a real phone: `docs/perf/PHONE_BUDGET.md`.

Shots: `docs/shots/phone-budget-*-{before,after}-956x440.png`.

## Suggestions

1. WORLD/LEAD: caster merge / shadow-keep so night does not need decor-thin.
2. Scissor FLOW3 mirror (FLOW leftover).
3. Keep NPC humans / forest air off this ladder.
4. Device re-bench WD-1 after merge (camp/forest/night 120 s).
5. Optional: painted cloud atlas instead of 8 billboards.
