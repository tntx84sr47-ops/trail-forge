# ART 04 — living biomes and secondary movement

Base 374011d7187c03f567d5be63186aab7daf88c8e7. Independent candidate; no production scene, simulation, save or collision changes. Three append-only HANDOFF entries supply nine new ideas to the existing suggestion intake. Merge alongside earlier drafts without dropping any lines.

## Habitat
Five regional compositions, 12 distinct low-poly plant/ground prop meshes, deterministic world-anchored sample IDs. Host supplies authoritative terrain height, slope, water surface and exclusion masks for roads, houses, camp and gameplay objects. Waterline zoning: reeds/sedge/cattails near shore, freshwater lily pads in shallow water, nothing below the depth cap. Instance caps 180/420/760/1000 by quality, at most 12 visible plant-species batches (not a measured whole-scene draw count). Candidate replaces or augments existing GroundCover only after a shared budget decision. It uses existing wind uniforms and does not add per-plant CPU animation or a shadow caster pass. No harvest semantics; deadwood is cosmetic.

## Secondary movement
Critical-damping analytic spring, bounded movement targets, accessory-specific response rates for hair, cloth and bag. Dedicated pivots only, no collision or cloth simulation. Call reset on pooled actor reuse. Do not bind to bones that an existing animation system also controls. Numerical verification: 2295 assertions executed on the exact functions before commit (finite steps, time-partition consistency, bounded targets; monotonic convergence separately checked). No reported failures.

## Review
Opt-in ?biomeartlab=1, one renderer, no network/autosave. Region, quality, wind, storm, orbit, landscape/accessory modes. Read window.__tfLivingBiomesLab; geometry and placement check report, per-species counts, frame times. Preview uses synthetic sloped terrain and water plane, not the authoritative world terrain. Accessory mode is a demonstration rig. CPU regression script: node client/src/render/gfx/living-biomes-check.mjs. Script and browser lab authored but not run here; full repository build is unavailable in this session. Run tsc and actual WebGL lab on emulated mobile, then physical iPhone/M2. Inspect foliage silhouettes, shoreline sampling, no plants on roads and geometry budget, and compare wind motion against original view. Do not enable as another full-density vegetation pass without reducing existing cover or validating whole-world budget.

## Integration
Lead: reconcile entry.ts and HANDOFF with other open ART PRs. Regenerate suggestion database with npm run suggestions after merge. WORLD: supply real water/terrain masks, chunk key includes seed/map/quality/mask revision; check dynamic exclusion updates and compare existing plant batches. ART: verify screen-space readability and actual visual results before approval. No mark-done until merged and verified.
