# M35-LIT-13 A/B — regional procedural ground materials

Scope: isolated draft #956 targeting M3.5 #849. No runtime/biome registry changes. Four authored study profiles, not canonical biome IDs, species-specific scans or production artwork.

## Results
Four region families (tropical, boreal, temperate, arid), dry/wet states, base and denser variants, 3 RGBA8 maps per state (albedo, normal, ORM). Periodic procedural noise and wrapped shape distance, wrapped finite-difference normals. Dry and wet share normal map; wet darkens color and lowers roughness, no puddles or dynamic simulation. Organic marks are texture masks, not added mesh triangles. Mip filtering: linear-space albedo, renormalized mean unit normals, RMS alpha-squared roughness with bounded variance heuristic; no native compression or specular shimmering benchmark.

Base 174860 executed JS checks; dense comparison 120 additional checks. Dry/wet density values identical by design. Dominant mean soft coverage (not exclusive surface area):
| Region | A | B |
|---|---:|---:|
| Tropical leaves |3.31%|6.47%|
| Boreal needles |5.57%|12.43%|
| Temperate leaves |5.71%|12.66%|
| Arid grit |5.08%|9.76%|

Actual generated albedo-only 32px mip boards (not render captures): [dry](../shots/m35-v11e-regional-dry.svg), [wet](../shots/m35-v11e-regional-wet.svg). Base and dense metrics JSON contain full numerical evidence. Dense max absolute linear luminance drift through mip chain <= .002144 at seed42, not a perceptual threshold. Normal variance correction small in this source, not proven to reduce GPU aliasing. Export CLI and Node fixture provided but not executed through Node. PNGs within board encoded by direct JS, not independently decoded. No actual texture pack PNGs committed; export generates them.

## Budget
128px RGBA8 3-map set with complete mip chain = 262140 raw bytes per state, eight states = 2097120 bytes (~2 MiB). At 64px eight states = 524256 bytes (~512 KiB). These are arithmetic uncompressed texture estimates, excluding padding, staging and duplicate textures; actual GPU memory depends on format/import. Normal sharing is possible but not yet deduplicated by exporter. Tile scale intentionally unspecified; WORLD/ART must calibrate metres per repeat.

## Reproduction
```sh
node --test data/art-manifest/m35-litter-regional-material.test.mjs
node data/art-manifest/m35-litter-regional-export.mjs /tmp/m35-regional 128 42 dense
```

## Recommendations
- P1 ART: review board at native render resolution; improve shape silhouettes, mineral/organic grain scale, wet response, mip anisotropy and texture repetition. Test multiple seeds, directional light and physical tile size. No claim of photorealism.
- P1 WORLD/LEAD: agree actual regional material mapping and shared normals/texture memory budgets. Explicit offline mip files are references, not proof Godot consumes custom mips; coordinate import pipeline.
- P1 M35-LIT-14: consolidated artifact manifest, reproducibility scripts, open defects and native handoff. Keep prior fallback.
- P0 WD-4, native Apple performance, Node CI, terrain masks and independent QA #874 still open. No merge/deploy; canonical task registry unchanged pending LEAD.
