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

## Release gate
No successful build, test run, device capture or deployment has been verified for this branch. Keep regional preview opt-in until multiplayer authority and QA are proven.
