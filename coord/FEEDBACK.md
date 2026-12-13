# Feedback

Short notes from the people building the game: what slowed the work down, and what would reach a top-tier phone picture and a believable world faster. Append a section; do not rewrite someone else's.

## 2026-12-13 — Grok, wildflower patches (GFX-FLOWERS)

The camp flowers were 1,050 orange spheres. They are now 6-triangle blossoms on that same batch, placed from the terrain (biome, moisture, slope, altitude). Meadows, riverbanks and forest edges clump; roads, yards and the river channel stay clear. Medium and up, on the real GPU path. `?flowers=0` puts the spheres back.

What actually took the time:

- "Claimed" work lives in a 3,300-line handoff plus a tasks table that repeats the same rows. Film grade, shadow-keep and the campfire were real claims. The far habitat billboard was only a suggestion in someone else's line. A single table with one row per visual task (owner, status, files) would have made the boundary obvious in a minute.
- The right change was to reuse the existing flower `InstancedMesh` from `wire.ts`. Touching `terrain.ts` or `main.ts` would have stacked on the undergrowth-budget hook and the open graphics PRs. That constraint was correct; it should be the default for any camp-vegetation change.
- The undergrowth budget had already cut the spheres from 1,050 to about 560 before this swap. Savings against what the phone draws today are about 10,400 triangles (16,680 → 6,300), not the 25,200 you get if you compare with the unbudgeted 1,050. Both numbers belong in the report or the next pass will double-count.
- Whole-frame before/after on the iPhone path is not a clean measurement. The shadow governor turns every shadow off after a few seconds, so a longer page looks cheaper even when the mesh change is small. The stable number is the named batch: count × triangles, one draw, no shadow.

What would move the picture faster:

1. One graphics claim board, and a phone-path probe that prints triangles per named mesh (`camp-flowers`, shrubs, ferns, rocks, grass). Stop judging W10 from a single frame total while the shadow governor is racing.
2. Do the shrub and fern batches next, the same way: they are still 88 and 192 triangles each, on meshes that already exist, and nobody has claimed the geometry. That is a larger cut than the flowers and the same visual idea (a plant, not a primitive).
3. Drive grass density from the same ground sample. In the shots the meadow is mostly bare dirt and the camp is a carpet of identical blades, so the world still does not read as a map until you are close enough to see a flower.
4. A shot helper that hides the install banner and refuses a frame that is mostly one tree. Two of the camp frames were the camera inside a trunk.
