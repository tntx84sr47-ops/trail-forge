# Climate / environment — ChatGPT delivery register

Owner direction: implement approved suggestions, continue proposing improvements in every commit, and keep shared records current. Branch `chatgpt/world-climate-clock`, PR #365. Do not treat draft code as shipped.

## Delivered in branch
- Configurable 3h daylight / 1h night, independent economy clock; options wired to createGame, deployment configuration still open.
- Smoothed precipitation, clouds, fog, lighting, color grade, wet ground, rainbow, stars, golden hour, moonlight, ambient rain/wind/wildlife.
- Opt-in `?regionalweather=1`: seeded moving fronts, player-coordinate visual weather, distant cloud banks, local lightning/thunder/rainbow.
- Coordinate precipitation history and stationary forecast model (0/2/5/10 minutes).
- Terrain puddles and coordinate-based history in regional preview; sky-tinted surface and animated rain rings (approximation, not real scene reflection).
- World v2 map: regional front overlay and local forecast for now / +2 / +5 / +10 minutes, opt-in only.
- Regional clouds fixed to world altitude, reuse instance tint instead of per-cloud allocation.
- Dawn mist, cosmetic equipped-gear wetness, shelter and nearby campfire drying.
- Pure nature response curves (NOT applied to gameplay/economy yet).
- Test files: world-climate, regional-climate, environment-response. Execution unverified.

## Remaining / handoff requests
- Lead: review hot files main.ts, shared/create-game.ts/types.ts; reconcile current main; run root/client typechecks, focused Vitest, existing suites and deployment. Confirm server-owned timing settings at room creation and authoritative regional climate protocol.
- WORLD: validate v2 water masks, terrain basins, river mist and fixed cloud altitude; evaluate weather-dependent wildlife behavior, no compulsory penalties.
- ITEMS: evaluate bounded regional crop/fish modifiers and waterproof clothing recipes; coordinate before changing economy; no duplicate systems.
- ChatGPT: verify new map overlay and puddle shaders, improve gear material ownership, weather transitions and mobile visual QA. Forecast and puddle visual approximation implemented, unverified.
These are proposed handoffs, not acknowledged assignments.

## Suggestions
- Water-resistant textile/leather treatments, dry clothing by active fire, region-specific flora and pollinators, beekeeping.
- Weather forecasts for sailing/trade and optional irrigation, rainwater storage.
- Wet footprints and leaf droplets, cloud shadows, flowing rivers and wind waves.
- Use bounded regional bonuses rather than frustrating random penalties.
- Preserve saves and existing legacy tests; avoid adding more unverified render features at the expense of integration.

## Latest delivery
- b1ac2f5 / 8451f56 — world map forecast and integration.
- efb3a7e / 02f65ce — sky tint and rain rings.
- Fixed cloud altitude and removed repeated tint allocation.

## Additional Suggestions
- Destination forecast and weather-aware trade route preview, not forced rerouting.
- Regional cloud shadow mask, dawn river mist, shoreline reflections and leaf droplets.
- Add weather lab presets and screenshot comparisons on iPhone and Mac before enabling by default.
- Verify shader hooks cooperate with global height-fog material hooks; profile transparent overdraw and use bounded quality tiers.

## Latest delivery — weather QA and routes
- baa0d3c — wet clothing owns cloned materials, restores and disposes them on equipment/rig changes; shared NPC materials untouched.
- 6178ec2 / 535c4fa — distance-weighted route forecast and map rain-share label; walking-speed assumption (3.4 m/s), no gameplay effects.
- 1e70648 / fcdfbed — `?weatherlab=1` visual preset selector for dawn, noon, sunset, night, mist, rain, storm, rainbow; live R/W/F indicators. Presentation only, no save/command overrides. Existing gfx exposure, audio and regional puddle history may still use actual state; full preset parity is not verified.
- Added route forecast unit tests; not executed.
- CI status: no PR workflow runs returned at start of pass. PR mergeability reported false at that time; Lead must reconcile current main before release.

## New Suggestions / ownership proposals
- QA: capture all weather presets at 956×440 and MacBook; compare baseline and regional preview; verify no saved-state changes.
- WORLD: validate river/coast water masks; add wind-sensitive surface waves and riverbank mist.
- ITEMS: estimate trade departures for cart/horse/boat; define fabric waterproofness and regional agriculture bonuses.
- ChatGPT: cloud shadow mask and leaf droplets, route departure comparison, correct visual-phase consistency in optional gfx path, repair shared shader interactions.
- Lead: run typechecks and targeted tests; resolve PR conflicts and connect server-owned configuration. These are requests, not accepted assignments.

## Release gate
No successful build, test run, device capture or deployment has been verified for this branch. Keep regional preview opt-in until multiplayer authority and QA are proven.
