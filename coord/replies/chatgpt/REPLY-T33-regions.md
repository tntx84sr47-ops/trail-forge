# REPLY T-33 — region packs v2 (supersedes ONLY data/regions part of WORLD-2)
Base: 3ba87d17a746443d76361432690ef405b2889afc.
Files: five data/regions/*.json and tests/region-packs.test.ts, all additions, explicitly assigned T-33 zone. Do NOT apply WORLD2's old five region files and this patch together. WORLD2 geographic overlay/audit is still a design proposal under lead ownership. 
HOOKS: none in patch. Lead maps these packs to G6/T-26 after authoritative local water/space and spawn budget hooks. Use current E1 prices/stock, never the copied base values as a second authority. T-31 kit IDs resolve only once its manifest lands. Protected fauna photo-only is a proposed stricter rule; retain lead rules until approved. 
- lake: 7 discoveries, 21 building recipes, 7 market keys, 4/2 day/night fauna.
- forest: 7 discoveries, 21 building recipes, 7 market keys, 4/3 day/night fauna.
- meadow: 9 discoveries, 21 building recipes, 7 market keys, 4/2 day/night fauna.
- ridge: 7 discoveries, 21 building recipes, 7 market keys, 3/2 day/night fauna.
- lighthouse: 6 discoveries, 21 building recipes, 7 market keys, 6/4 day/night fauna.
Adds normalized cover and resource weights, terrain palettes, habitat-tagged fauna weights, exact 7 E1 shop categories and original specialty/deficit multipliers, craft specialties distinguished from live trade IDs, kit IDs and preliminary visible-object budget. All 36 bilingual optional discoveries preserve exact map anchors; material rewards are once per world after action and survey, not on mere arrival. No new coin/quest authority. Weather/music are preferences, not a replacement of simulation. No fake asset filenames: art semantic labels not yet actual meshes are explicitly marked. 
Tests: 250 isolated data assertions executed on exact pinned JSON and T-31 candidate manifest; all passed. Validator added, tsc/Vitest/e2e, runtime spawn, real-client screenshot not run here. 
How to see: after lead merges T-31 and this data and wires G6, use ?world=2 and visit each village; capture 956x440 daytime/night and check budget and safe spawn; prior ?kitlab=buildings only previews geometry, not regional population.
Suggestions:
- T-26 hydrology and route survey before enabling any discovery/prop. Lead owns claim/spawn/market logic. 
- Grok maps kit style variants to existing footprints; inspect all 5 villages in the same phone tour. 
- Keep T-33 independent of WORLD2 terrain design and do not apply duplicate region files.
