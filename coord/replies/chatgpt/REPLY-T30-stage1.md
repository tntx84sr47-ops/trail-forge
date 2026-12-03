# REPLY T-30 — ownership-safe renderer module (supersedes stage1 full-file patch)
Base: 2fe1aa8b1727e4a47732470b7b4c023f6af66e57.
Files: client/src/render/gfx/model.ts, runtime.ts, client/src/labs/graphics.ts, tests/graphics-direction.test.ts (queue requires validator). New files only. No main, sky, terrain, wind or quality modifications. 
HOOKS (lead only):
1. import {GraphicsArt} from './render/gfx/runtime';
2. after scene.add(terrain, water, grass, trees, reeds, undergrowth, camp) on INITIAL setup, const artGfx = new GraphicsArt({scene,sky,renderer,game,software:isSoftware,enabled:new URLSearchParams(location.search).get('gfx')==='1'});
3. immediately before renderer/composer render: artGfx.frame(terrain,water,character.root.position,game.state.quality,gfx.p.soft);
Optional lab dispatch in existing lab bootstrap: if (new URLSearchParams(location.search).has('gfxlab')) { (await import('./labs/graphics')).mountGraphicsLab(); return; } (lead decides exact bootstrap placement to avoid second renderer). For composer guard, use artGfx.post.update(now,rawMs,composerEligible) only when gfx=1; mobile stays direct. Set q-profile DPR from art.tiers[q].dpr in applyQuality, resize composer consistently; no change to baseline profile outside opt-in. 
Changes: existing terrain/water shaders extended via chained per-material callbacks with exact source marker guard; five-weight blend incl. dry grass, roughness, optical depth/Fresnel/foam; existing sky palette preserved, lighting contrast, fog, shadow size and stabilization; near clumps now use authoritative v2 graph and build exclusion; no 22m elevation cap; cap 4800 medium/8000 high. Conservative v2 lake clearance; future waterAt hook necessary before sea activation. Fixed before/after lab uses same camera/geometry and pixel ratio; direct path only. 
Tests: marker strings verified on pinned source; previous numeric graphics model tests supplied, not run with Vitest. No actual game/phone render, full tsc or apply --check. Lab still lacks visual confirmation and real forest GLB comparison; additional 12 tree silhouettes/8 bushes/10 rocks and actual density/LOD required before T-30 complete. Dedicated normal maps, snow and optional guarded post pending; this is narrower than previous large patch by design. 
Suggestions:
- Use this module INSTEAD of old full-file T30 patch. Lead checks TypeScript and shader compile first; compare ?gfxlab=1 at 956x440, exact same internal resolution, capture day/night/rain, fps/p95.
- Connect terrain waterAt only after T-26 hydrology. Do not create global sea from old lake plane.
- Measure before enabling by default; avoid touching main in patches from other agents.
