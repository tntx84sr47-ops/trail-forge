# VISUAL-01 — owner-approved production program

Baseline main 602a516af6292f10791fe0579fc49eb4d15b88a5. Owner approved all prior Suggestions and the 20 visual/gameplay proposals. Deliver playable increments, not reports. Each work package normally 3–6 substantive commits, larger lanes 12–18 across batches. Every commit ends with Suggestions, including an actionable next improvement. No artificial commit splitting. Coordinate shared hot files with Lead. No direct main changes from this branch.

## Golden Scene: camp → lakeside → forest edge
A continuous walk at dawn/noon/dusk/night, with lake, pier, trail, vegetation, cabin/interior, working NPCs, wildlife, interaction and spatial sound. Compare fixed camera poses at 956×440 phone and MacBook M2. Target 30 FPS minimum phone, 60 where feasible; Mac 60 target. Existing 150 draw-call governor is authoritative until Lead approves a revised measured budget. No screenshot or performance claim without actual evidence.

## Lanes and deliverables (requests to team; acknowledgement required)
- ChatGPT GFX01–06: terrain/materials/PBR detail, near-ground vegetation and LOD, clouds/dew/wetness, water and contact shadows, unified grade, golden scene and photo mode. First three code commits: 610cbc1 buffer/near-first fill, abdd681 variation, 0c6cdc8 terrain cloud shade. Follow-up 3–6: terrain blend/normal map, plant variants, dither, tests. Reconcile #364 and #365, do not duplicate hooks.
- Lead INT01–06: reconcile PR #364/365/366, run root/client typechecks and focused/full tests, retain save and protocol compatibility, integrate scene, publish device-test build; attach CI and comparison links. Own hot files main.ts, types.ts, create-game.ts. No merge solely on conflict-free status.
- WORLD W01–06: lake/river/coast water mask; trails and natural terrain transitions; biome vegetation species with stable placement, growth/flowering/recovery; spatial streaming; footprints and physical foliage; architecture aging, interiors and actual modular structure support. Produce route captures and reachability/physics tests. Coordinate geometry with GFX.
- ITEMS I01–06: regional production specializations and real trade routes; agriculture moisture/irrigation, pollinators and honey; weather-resistant fabrics; mill/water power; material aging/repair; professions with useful production chains and bounded climate bonuses. No forced punitive weather mechanics. Balance fixtures and economy exploit tests.
- GROK UX01–06: phone-friendly HUD and map, contextual interaction and camera, photo mode controls, test feedback checklist, NPC gesture/attention UX, onboarding/interior navigation; verify touch targets and 956×440 screenshots. Coordinate with Lead and character lane.
- CHAR/COMBAT C01–06: character silhouettes/wardrobe/material recipes, foot IK and contact with slopes, posture/animation blending, NPC gaze/gestures, animal weather reactions, interaction/impact response. Family mode remains appropriate. Rig lab + walking/contact tests.
- AUDIO A01–06: spatial ambience by region and weather, occlusion behind walls, indoor/cave reverb, wet footstep/hoof/cart surfaces, water/wind/foliage layers, mix and performance; procedural or licensed assets only. Audio lab and device tests.

## Accepted proposal register
PBR, microrelief, contact shadows, plant variation, biological growth, foliage interaction, foot IK, NPC gaze/gestures, tracks, aging materials, living settlements, seamless interiors, spatial acoustics, cinematic camera, adaptive detail, water simulation, regional economy, discoveries, photo mode, automated visual regression. Previous climate proposals: moving regional fronts, localized rain/lightning/rainbows, day/night settings, cloud shadows, dew, mist, wet clothes, drying/fire, puddles/reflections/rings, forecast/map/route, river/wind/waves, weather-dependent wildlife/crops/fish, irrigation, rainwater, waterproof fabrics, migration, forestry, beekeeping, researcher profession. Construction proposal #367 stays accepted. These are backlog goals, not completed claims.

## Definition of done
Integrated playable feature, tests and build pass, compatible saves, actual phone/Mac capture where relevant, performance measurement, cross-review, documentation, Suggestions. Report commit hashes and blockers. Each lane acknowledges scope and identifies conflicting files before editing. Prioritize a single golden scene before expansion.

## Suggestions
- Central capture manifest with fixed camera/weather/seed and comparison hashes.
- Shader compile smoke test across quality tiers; record P95 frame time and draw calls rather than FPS alone.
- Material atlas and world-aligned texel density for architecture/terrain; avoid new draw calls per object.
- Route climate overlay and regional economy should share authoritative server climate rather than diverging preview logic.

## Owner-approved extensions — 2026-12-06
All previous Suggestions accepted. VIS-02 materials: consistent physical texel density, wood/stone/leather/cloth normal detail, contact shadows. VIS-03 world aging: worn roads, moss, repaired gear, ecological succession and forest recovery. VIS-04 compositions: distinct old trees, deadwood, waterfalls, caves, natural arches, forest-floor layers and continuous biome edges. VIS-05 living horizons: birds, smoke, sails, pollen and canopy light. VIS-06 profession identity: recognizable tools, workwear, workshop silhouettes; individual village culture, character gait and gestures. VIS-07 repeatable golden-scene captures, photo mode, visual history and regression checks. VIS-08 measured subsystem budgets, adaptive quality and cross-review.
Visual Bible must cover physical proportions, palette, materials, architecture, lighting and texel density; Lead integrates Definition of Done and performance evidence. All lanes must continue Suggestions and deliver 3–4 substantive commits per requested batch, not reports alone.
## Current implementation ledger
- 367521f: distance-faded terrain color microdetail, smooth daylight transition, retain exposure grade.
- e193998: root occlusion and wet foliage roughness (not true contact shadows).
- 8482fe7: interpolated vegetation patches and tapered density (not yet pop-free streaming).
- All three are unverified by compilation or device QA. PR #376 previously reported merge conflicts. No completion claim.
## Suggestions — next implementation
- Extract deterministic patch interpolation and ring iteration into testable pure functions; check capacity and edge continuity.
- Reuse existing blob-shadow system for furniture/props rather than adding a duplicate renderer.
- Establish a fixed camera capture manifest and compare P95 frame time and draw calls for identical scenes.
- Validate all shader hook anchors against current main before integration.

## GFX-01 acceptance handoff — 2026-12-07
- 4fa174a: perimeter enumeration, arithmetic checked 6561 cells at radii 0–40.
- 34b0e89: density rejection before terrain probes.
- 038b245: cover rebuild counters and latency.
- d1f1f07 + ce835cc: shared dry/wet scalar material resolver and runtime cache integration.
- bae35cb: cover diagnostics in existing sceneInfo/stats QA API.
- ed1cbf5: material contract Vitest cases authored, not yet executed.
Implementation delivered for review. GFX-01 remains acceptance-pending until full build, shader compile, visual comparison, device performance and merge. Lead: run npm ci and npm --prefix client ci, npm run test:vitest, npm run build:client; test ?gfx=1 and baseline at identical camera/time/weather on iPhone and MacBook M2. Reconcile main.ts QA changes with concurrent work. No new feature scope before acceptance.
Suggestions (next phase only): authored normal maps at consistent physical texel density, reuse contact shadow system, capture P95 frame time and rebuild latency on golden route.

## Owner correction — parallel feature delivery
GFX-01 acceptance is NOT a freeze on approved features. Develop GFX-02+ on stacked or independent branches while Lead resolves verification and integration. New feature work: 75d0e09 dawn dew; animated shallow-water caustic approximation in this branch. Both unverified in browser. Continue approved proposals, do not mark as shipped before evidence.
Suggestions: foliage transmission, authored normal atlases, shallow-water caustic projection, natural material aging, fixed scene A/B captures. Keep ownership and dependencies explicit.

## GFX-01 owner acceptance — 2026-12-07
Owner explicitly reports checking GFX-01 and confirms all is normal; functional acceptance granted. Owner did not specify devices, exact tested SHA, or automated test results. Do not infer CI passed. Development scope closed; PR #376 integration remains pending until GitHub accepts merge. At acceptance check #376 head 08865c1, mergeable=false, CI runs unavailable. Lead: reconcile any conflict, verify checks, merge without overwriting concurrent work. GFX-02 and approved feature lanes continue in parallel (#381); no feature freeze.
Suggestions: preserve owner-approved baseline capture, attach exact tested build SHA and device metrics when available; carry forward material and environmental improvements in GFX-02.


## GFX-02 delivery — 2026-12-07
GFX-01 merged (96ec948); owner accepted, independent CI not confirmed. GFX-02 continues on #381. New code: 7948b0b sun-direction leaf-tip transmission; d49453c moisture-responsive moss tint and damp soil; e795ba3 shallow sediment variation and rain-muted leaf transmission. Existing 75d0e09 dew and 6806584 caustic approximation retained. These are cosmetic shader effects, not physical ecology, true refraction or full PBR texture assets. No extra render pass. Browser compilation, actual visual/device results and CI pending. Lead: reconcile #381 against current main, check shader anchors and run build, compare dry/rain/dawn/noon and shallow/deep captures. WORLD: supply biome/soil and shade inputs before claiming ecological realism. Suggestions: true normal maps and atlas-based sediment, canopy occlusion, material-specific drying, leaf litter geometry, and stable contact shadows.

## GFX-02 batch B — 2026-12-07
- cfbb3c4: tangent-space terrain microrelief, weighted by surface and distance, high detail only; existing normal maps preserved.
- 0fb5742: distinct client-side grass/soil/rock/sand drying and roughness; no persistent gameplay state or wood/cloth drying yet.
- dd8fc64: bounded curled-leaf litter geometry (up to 1000 instances, one additional batch on high/ultra), slope alignment; currently cosmetic patch placement, not actual forest biome mask.
Owner requests all Suggestions recorded and continued. Prior suggestions retained: living shorelines with roots/reeds/wet sand, layered litter with twigs/fungi/deadwood, distinct wood/metal/cloth drying, lichens/cracks/erosion, seasonal palette, soil/light/moisture ecological links, stable contact shadows. New Suggestions: shader derivative/texture-based microrelief comparisons, use actual canopy and soil maps for litter, share visual wetness with material instances but do not mutate shared cache globally, add leaf litter stats to existing QA, record P95 frame time before increasing density, route wetness and local fronts into surface model. Lead: reconcile #381 vs main, run client build and browser shader compile; WORLD: provide biome/canopy/water mask contract. No independent tests or device captures completed in this batch.

## Owner rule — default approval and player-first arbitration (2026-12-07)
Applies to ChatGPT and all Claude agents only; does not impose this rule on Grok or other agents. Every Suggestions entry from these agents is automatically accepted into the active work backlog without asking the owner to repeat approval. This is approval to implement in appropriately prioritized batches, not permission to bypass testing, merge gates, or dependencies. If two agents disagree, prefer the proposal that provides better quality for the player; evaluate actual playability, visual/audio quality, performance on target devices, stability, accessibility and meaningful gameplay, not author identity. Where tradeoffs are unclear, implement a measurable A/B comparison and retain the stronger solution. Record decisions and evidence in shared coordination. Continue current package acceptance and new functionality in parallel.
All last suggestions enter work: micro-ecosystems (fungi/ferns/moss/insects/deadwood), weather history, wet bark, erosion, traces, forest strata, adaptive light shafts, coordinated wind. Lead/Claude: apply the rule across your lanes; WORLD: canopy/shore/water masks, erosion and forest strata; CHAR: traces; AUDIO: coherent wind layers. Suggestions: quality arbitration via identical golden-scene captures and P95 performance, not subjective votes.

## GFX-02 batch C
- 30ae3b4: incorporated main at 1f395eb, preserved both docs and all concurrent files; owner auto-approval and player-first arbitration rule recorded.
- d51cec9: wet litter shading, received shadows and QA counts.
- This commit: extracted the moisture integrator into an actual runtime dependency and authored Vitest coverage for bounds, drying, rain and subdivision. CI and browser verification pending. 
Suggestions (automatically accepted for ChatGPT/Claude): add contact shadow diagnostics on furniture/feet, shader smoke tests across all four quality tiers, link wet surfaces to regional history; preserve low-tier fallback and visual baseline. Prioritize acceptance of #381 and parallel features on independent branches.
