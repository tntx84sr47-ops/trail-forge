# ART 06 — actor performance and cinematic blocking

Base a78bddb7ed42de2e7d4ce7cb89ec4d40a4b8b841. Non-canonical candidate: no production story, NPC animation, companion feature flags, save or quest edits. Files actor-performance-data.mjs/.d.mts, actor-performance.ts, actor-performance-study.ts, cinema-art-data.mjs/.d.mts, labs/actor-cinema.ts. HOOKS: one opt-in entry.ts route and three append-only HANDOFF entries (nine suggestions).

## Actor performance
Per-ID deterministic breathing, blinking, subtle gaze, brow, mouth and gesture parameters, four expression states, speaking/listening separation and age/profession gain variations. Mouth animation is amplitude-only, not phoneme sync. Dedicated study rig has movable eyes/brows/mouth/head/chest/arm; eye scaling is a placeholder for genuine eyelids. Never bind the adapter to the baked hero face or an animation-owned joint: rest-relative writes require dedicated overlay pivots. Study poses are not a new locomotion system.

## Cinematic blocking
Three independent staging studies: first hearth, smith's lesson, shore departure. Each has two actors, contiguous shots/beats, timed RU/EN subtitles, reaction pauses, controlled push-ins and cuts on one side of the dialogue axis. Preview uses simple actors and neutral floor; named hearth/workpiece/horizon props and actual object interactions remain to be staged with authored assets. These are not canonical story rewrites. Existing g6/cutscene.ts remains untouched; preserve Jacqueline feature gate and owner story direction.

## Validation
6720 numerical expression assertions and 1083 time-sample assertions executed on the exact authored pure functions before commit, no failures. No client build, WebGL visual review, screenshots or physical hardware testing performed here. Open ?actorcinemalab=1&device=macbook or ?actorcinemalab=1 after building this branch. Next scene/replay/pause, RU/EN, reduced motion, Mac/iPhone toggle, keyboard Space/right arrow/Escape. Read window.__tfActorCinemaLab for scene validation, shot/beat, draw calls, triangles, pixels, p95. Proposed pixel caps 2.304M desktop, 0.95M mobile; no measured FPS claims. Test MacBook M2 8GB Safari/Chrome at 1440x900 and 1512x982, iPhone Safari at 844x390 and 956x440. Check subtitle safe areas, eye contact, camera cuts, readability and device load. Reduced motion holds each shot still but does not eliminate cuts.

## Integration
Lead: reconcile entry.ts and append-only HANDOFF with other drafts, run npm run suggestions after merge, run full TypeScript/client build. Review study rig vs live hero and villager rigs, decide dedicated facial overlay/morph channels with animation owner before integration. Review actual story before replacing any dialogue. Nine ideas recorded in HANDOFF; no mark-done until verified and merged.
